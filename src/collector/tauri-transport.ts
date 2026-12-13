/** Transporte nativo: el cliente HTTP de Rust trae feeds sin depender de CORS. */
import { fetch as pluginFetch } from '@tauri-apps/plugin-http';
import type { FetchResponse, Transport, TransportError } from '../contracts';
import { TransportFailure, type FetchRequestWithRedirect, type OutboundLog } from './transport';
import { allowFeedUrl } from './url-policy';

export { allowFeedUrl };

const MAX_REDIRECTIONS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export class TauriTransport implements Transport {
  readonly kind = 'collector' as const;

  constructor(
    private readonly doFetch: typeof pluginFetch = pluginFetch,
    private readonly log?: OutboundLog,
  ) {}

  async available(): Promise<boolean> {
    return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  async fetch(req: FetchRequestWithRedirect): Promise<FetchResponse> {
    const host = safeHost(req.url);
    let logged = false;
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const record = (ok: boolean) => {
      if (logged) return;
      logged = true;
      this.log?.({ purpose: 'collect', host, ok, bytesOut: 0 });
    };

    try {
      let currentUrl: URL;
      try {
        currentUrl = new URL(req.url);
      } catch {
        throw failure(req, 'unavailable', 'La dirección no es válida.');
      }
      if (!allowFeedUrl(currentUrl)) {
        throw failure(req, 'blocked', 'La app bloqueó esta dirección por seguridad.');
      }

      const timeoutMs = Number.isFinite(req.timeoutMs) ? Math.max(1, Math.floor(req.timeoutMs)) : 15_000;
      const maxBytes = Number.isFinite(req.maxBytes) ? Math.max(0, req.maxBytes) : 0;
      const controller = new AbortController();
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      const headers = new Headers(req.headers);
      if (req.conditional?.etag) headers.set('If-None-Match', req.conditional.etag);
      if (req.conditional?.lastModified) headers.set('If-Modified-Since', req.conditional.lastModified);
      const method = req.method ?? 'GET';
      let response: Response;

      for (let redirects = 0; ; redirects += 1) {
        response = await this.doFetch(currentUrl.href, {
          method,
          headers,
          signal: controller.signal,
          connectTimeout: timeoutMs,
          maxRedirections: 0,
        });

        const location = response.headers.get('location');
        if (req.redirect === 'manual' || !REDIRECT_STATUSES.has(response.status) || !location) break;
        if (redirects >= MAX_REDIRECTIONS) {
          await discardBody(response);
          throw failure(req, 'blocked', 'La fuente redirigió demasiadas veces.');
        }

        let nextUrl: URL;
        try {
          nextUrl = new URL(location, currentUrl);
        } catch {
          await discardBody(response);
          throw failure(req, 'blocked', 'La fuente intentó redirigir a una dirección inválida.');
        }
        if (!allowFeedUrl(nextUrl)) {
          await discardBody(response);
          throw failure(req, 'blocked', 'La app bloqueó la dirección a la que intentó redirigir la fuente.');
        }

        await discardBody(response);
        if (currentUrl.origin !== nextUrl.origin) {
          for (const name of ['authorization', 'cookie', 'host', 'proxy-authorization']) headers.delete(name);
        }
        currentUrl = nextUrl;
      }

      const finalUrl = response.url || currentUrl.href;
      let parsedFinalUrl: URL;
      try {
        parsedFinalUrl = new URL(finalUrl);
      } catch {
        throw failure(req, 'blocked', 'La respuesta indicó una dirección final inválida.');
      }
      if (!allowFeedUrl(parsedFinalUrl)) {
        throw failure(req, 'blocked', 'La app bloqueó la dirección final de la fuente.');
      }

      const skipBody = response.status === 304 || (req.redirect === 'manual' && response.status >= 300);
      if (skipBody) await discardBody(response);
      const body = skipBody ? new Uint8Array() : await readBoundedBody(response, maxBytes, req.url);
      const responseHeaders: Record<string, string> = {};
      const etag = response.headers.get('etag');
      const lastModified = response.headers.get('last-modified');
      if (etag) responseHeaders.etag = etag;
      if (lastModified) responseHeaders['last-modified'] = lastModified;
      if (req.redirect === 'manual') {
        const location = response.headers.get('location');
        if (location) responseHeaders.location = location;
      }

      record(response.status < 400);
      return { status: response.status, headers: responseHeaders, body, finalUrl, notModified: response.status === 304 };
    } catch (error) {
      record(false);
      if (error instanceof TransportFailure) throw error;
      if (timedOut) throw failure(req, 'timeout', 'La fuente tardó demasiado.');

      const detail = errorMessage(error);
      const code = classifyFailure(error);
      throw failure(req, code, code === 'offline' ? 'No se pudo llegar a la fuente.' : `No se pudo traer la fuente: ${detail}`);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }
}

async function readBoundedBody(response: Response, maxBytes: number, url: string): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();

  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new TransportFailure({ code: 'too-large', url, message: 'La respuesta es demasiado grande.' });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function discardBody(response: Response): Promise<void> {
  if (response.body) await response.body.cancel().catch(() => undefined);
}

function failure(req: FetchRequestWithRedirect, code: TransportError['code'], message: string): TransportFailure {
  return new TransportFailure({ code, url: req.url, message });
}

function classifyFailure(error: unknown): TransportError['code'] {
  const detail = errorMessage(error).toLowerCase();
  if (/scope|permission|not allowed|denied|blocked/.test(detail)) return 'blocked';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  return 'unavailable';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}
