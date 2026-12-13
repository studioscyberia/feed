/**
 * Transporte `collector` (ADR 0007): la app le pide al recolector local (server/proxy.mjs) que
 * haga la petición, porque el navegador no puede leer casi ninguna fuente por CORS.
 * Toda petición a la red pasa por un transporte (convención "Red") y deja una nota en el
 * registro de salidas si se le pasa uno.
 */
import type { FetchRequest, FetchResponse, Transport, TransportError } from '../contracts';

export interface FetchRequestWithRedirect extends FetchRequest {
  /** Devuelve la primera respuesta, sin pedir el destino de una redirección. */
  redirect?: 'manual';
}

export class TransportFailure extends Error {
  // Una recolección fallida puede mantener en disco los datos de la corrida anterior.
  preserveSourceState = false;

  constructor(readonly error: TransportError) {
    super(error.message);
  }
}

export class RequestBudgetFailure extends TransportFailure {}

export interface OutboundLog {
  (entry: { purpose: 'collect'; host: string; ok: boolean; bytesOut: number }): void;
}

export class LocalCollectorTransport implements Transport {
  readonly kind = 'collector' as const;
  constructor(
    private readonly base = '',
    private readonly doFetch: typeof fetch = (...a) => fetch(...a),
    private readonly log?: OutboundLog,
  ) {}

  async available(): Promise<boolean> {
    try {
      const r = await this.doFetch(`${this.base}/api/fetch?url=`);
      return r.status === 400; // responde "dirección inválida": está vivo
    } catch {
      return false;
    }
  }

  async fetch(req: FetchRequestWithRedirect): Promise<FetchResponse> {
    const q = new URLSearchParams({ url: req.url, maxBytes: String(req.maxBytes), timeoutMs: String(req.timeoutMs) });
    // El recolector local no sigue la redirección: devuelve su `Location` y quien pidió decide (robots.txt, mismo sitio).
    if (req.redirect === 'manual') q.set('redirect', 'manual');
    if (req.conditional?.etag) q.set('etag', req.conditional.etag);
    if (req.conditional?.lastModified) q.set('lastModified', req.conditional.lastModified);
    const host = safeHost(req.url);
    let res: Response;
    try {
      res = await this.doFetch(`${this.base}/api/fetch?${q}`);
    } catch {
      this.log?.({ purpose: 'collect', host, ok: false, bytesOut: 0 });
      throw new TransportFailure({ code: 'unavailable', url: req.url, message: 'No se pudo hablar con el recolector local. ¿Abriste la app con «pnpm start»?' });
    }
    if (res.headers.get('x-rz-status') === null) {
      const err = (await res.json().catch(() => ({}))) as { code?: TransportError['code']; message?: string };
      this.log?.({ purpose: 'collect', host, ok: false, bytesOut: 0 });
      throw new TransportFailure({ code: err.code ?? 'unavailable', url: req.url, message: err.message ?? 'El recolector no pudo traer la fuente.' });
    }
    const status = Number(res.headers.get('x-rz-status'));
    const dec = (h: string) => {
      const v = res.headers.get(h);
      return v ? decodeURIComponent(v) : undefined;
    };
    this.log?.({ purpose: 'collect', host, ok: status < 400, bytesOut: 0 });
    const headers: Record<string, string> = {};
    const etag = dec('x-rz-etag');
    const lm = dec('x-rz-last-modified');
    const location = dec('x-rz-location');
    if (location) headers.location = location;
    if (etag) headers.etag = etag;
    if (lm) headers['last-modified'] = lm;
    return {
      status,
      headers,
      body: new Uint8Array(await res.arrayBuffer()),
      finalUrl: dec('x-rz-final-url') ?? req.url,
      notModified: status === 304,
    };
  }
}

function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}
