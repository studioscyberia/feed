/** Transporte nativo: el cliente HTTP de Rust trae feeds sin depender de CORS. */
import { fetch as pluginFetch } from '@tauri-apps/plugin-http';
import type { FetchRequest, FetchResponse, Transport, TransportError } from '../contracts';
import { TransportFailure, type OutboundLog } from './transport';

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

  async fetch(req: FetchRequest): Promise<FetchResponse> {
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
        if (!REDIRECT_STATUSES.has(response.status) || !location) break;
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

      const body = response.status === 304 ? new Uint8Array() : await readBoundedBody(response, maxBytes, req.url);
      const responseHeaders: Record<string, string> = {};
      const etag = response.headers.get('etag');
      const lastModified = response.headers.get('last-modified');
      if (etag) responseHeaders.etag = etag;
      if (lastModified) responseHeaders['last-modified'] = lastModified;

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

export function allowFeedUrl(url: URL): boolean {
  // TODO(human): Resolver DNS y bloquear IP privadas mitiga SSRF, pero deja una carrera si la respuesta cambia;
  // aceptar nombres sin resolver es simple, pero permite DNS rebinding hacia la red local;
  // fijar la IP en un proxy Rust evita esa carrera, pero puede bloquear feeds legítimos con balanceo o redirecciones.
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password && !isLocalHostname(host) && !isBlockedIp(host);
}

function isLocalHostname(host: string): boolean {
  return host === 'localhost' || host.endsWith('.localhost') || host === 'local' || host.endsWith('.local') || host.endsWith('.lan') || host.endsWith('.home.arpa') || host.endsWith('.internal');
}

function isBlockedIp(host: string): boolean {
  if (host.includes(':')) {
    const firstGroup = Number.parseInt(host.split(':')[0] || '0', 16);
    const globalUnicast = firstGroup >= 0x2000 && firstGroup <= 0x3fff;
    return !globalUnicast || host.startsWith('2002:') || host.startsWith('2001:db8:');
  }

  const parts = host.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d+$/.test(part))) return false;
  const [a = 0, b = 0, c = 0] = parts.map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 168)) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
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

function failure(req: FetchRequest, code: TransportError['code'], message: string): TransportFailure {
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
