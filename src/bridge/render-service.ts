/**
 * Lo que hace la extensión cuando la app le pide leer una página con el navegador (capa 6, ADR 0031).
 * Vive en el proceso de fondo de la extensión de recetas. Todo lo que toca el navegador (pestañas,
 * permisos, inyectar código) llega por `RenderApi`, así que se prueba en Node con un navegador de mentira.
 *
 * Las reglas, de más a menos importante:
 * 1. Solo se le hace caso a una pestaña de la instancia que la persona configuró (`isInstanceOrigin`).
 * 2. Solo se abre un sitio que la persona **autorizó** con el permiso del navegador (se concede en la
 *    ventana de la extensión, sitio por sitio). Sin permiso, no se abre nada.
 * 3. Solo direcciones públicas de páginas (`publicFeedUrl`), y nada más que leerlas: se toma el
 *    documento y la pestaña se cierra.
 * 4. De una en una, con tope de cola y de tiempo, y con un respiro entre dos lecturas del mismo sitio.
 * 5. Mientras lee, la extensión lo dice en su icono. La pestaña se ve abrirse y cerrarse.
 */
import type { ExtensionRequest, ExtensionResponse, TransportErrorCode } from '../contracts';
import { t } from '../app/i18n';
import { publicFeedUrl } from '../collector/feed-common';
import { isInstanceOrigin, MAX_OFFER_BYTES } from './protocol';
import type { Snapshot } from './snapshot';

/** Cuánto se espera a que la página termine de cargar antes de leer lo que haya. */
export const LOAD_MS = 15_000;
/** Cuánto se espera a que su JavaScript termine de pintar, una vez cargada. */
export const SETTLE_MS = 8_000;
/** El documento quieto durante este tiempo cuenta como «terminó». Con la entrada de una receta ya a la vista, basta menos. */
export const QUIET_MS = 1_000;
export const QUIET_WITH_TARGET_MS = 500;
/** Tope de una lectura entera, con la pestaña abierta. */
export const RENDER_BUDGET_MS = 25_000;
/** Lecturas que esperan su turno, además de la que está en curso. */
export const MAX_QUEUE = 20;

/**
 * TODO(human): ¿cuánto espera la extensión entre dos lecturas del mismo sitio?
 * Cada lectura abre el sitio entero en tu navegador (con sus anuncios, sus rastreadores y su carga),
 * así que no es una petición ligera. Esperar poco trae las novedades antes; esperar mucho cuida al sitio
 * y evita que lo tomen por un robot. `host` es el servidor (`blog.test`) y `recent` cuántas veces se leyó
 * en la última hora. Devuelve milisegundos; 0 es no esperar. Esta versión: 3 s siempre.
 */
export function renderGapMs(_host: string, _recent: number): number {
  return 3_000;
}

/** Lo que se usa del navegador, pasado de fuera para probarlo sin navegador. */
export interface RenderApi {
  hasPermission(origin: string): Promise<boolean>;
  /** Abre la página en una pestaña que no se pone al frente, silenciada, junto a la pestaña de la app. */
  openTab(url: string, near?: number): Promise<number>;
  /** Resuelve cuando la pestaña terminó de cargar, o al vencer el plazo (entonces se lee lo que haya). */
  waitForLoad(tabId: number, timeoutMs: number): Promise<void>;
  /** `undefined` si el navegador no dejó leer la pestaña (por ejemplo, porque acabó en un sitio sin permiso). */
  snapshot(tabId: number, args: { waitFor: string | undefined; quietMs: number; maxMs: number }): Promise<Snapshot | undefined>;
  closeTab(tabId: number): Promise<void>;
  /** Enciende o apaga la señal del icono mientras se lee. */
  busy(on: boolean): void;
  sleep(ms: number): Promise<void>;
  now(): number;
}

export interface RenderServiceOptions {
  /** La dirección de la instancia que la persona configuró. */
  instance(): Promise<string>;
  version: string;
}

export interface RenderService {
  /** `senderUrl` es la dirección de la página donde corre el script puente que mandó la petición; `near`, su pestaña. */
  handle(request: ExtensionRequest, senderUrl: string | undefined, near?: number): Promise<ExtensionResponse>;
}

const failure = (code: TransportErrorCode, url: string, message: string): ExtensionResponse => ({ type: 'error', error: { code, url, message } });

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return 'null';
  }
}

const HOUR_MS = 3_600_000;

export function createRenderService(api: RenderApi, options: RenderServiceOptions): RenderService {
  let tail: Promise<unknown> = Promise.resolve();
  let pending = 0;
  const history = new Map<string, number[]>();

  const recent = (host: string): number[] => {
    const since = api.now() - HOUR_MS;
    const times = (history.get(host) ?? []).filter((time) => time > since);
    history.set(host, times);
    return times;
  };

  /** Una lectura, de principio a fin. Siempre cierra su pestaña. */
  async function read(url: string, waitFor: string | undefined, near: number | undefined): Promise<ExtensionResponse> {
    const page = publicFeedUrl(url);
    if (!page) return failure('blocked', url, t('render.error.public'));
    if (!(await api.hasPermission(page.origin))) return failure('blocked', url, t('render.error.permission', { host: page.host }));

    // Un respiro con el sitio: desde que terminó la lectura anterior de este servidor.
    const times = recent(page.host);
    const wait = renderGapMs(page.host, times.length) - (times.length ? api.now() - times[times.length - 1]! : Infinity);
    if (wait > 0) await api.sleep(wait);

    let tabId: number | undefined;
    const close = async () => {
      if (tabId !== undefined) await api.closeTab(tabId).catch(() => undefined);
    };
    const work = async (): Promise<ExtensionResponse> => {
      try {
        tabId = await api.openTab(page.href, near);
      } catch {
        return failure('unavailable', url, t('render.error.window'));
      }
      try {
        await api.waitForLoad(tabId, LOAD_MS);
        const snapshot = await api.snapshot(tabId, { waitFor, quietMs: waitFor ? QUIET_WITH_TARGET_MS : QUIET_MS, maxMs: SETTLE_MS });
        if (!snapshot) return failure('blocked', url, t('render.error.other-site', { host: page.host }));
        if (!snapshot.ok) return failure('too-large', url, t('render.error.size'));
        const final = publicFeedUrl(snapshot.url);
        if (!final) return failure('blocked', url, t('render.error.public'));
        final.hash = '';
        // Cada carácter ocupa al menos un byte: pasado el tope en caracteres ya no cabe y no hace falta codificar.
        if (snapshot.html.length > MAX_OFFER_BYTES || new TextEncoder().encode(snapshot.html).byteLength > MAX_OFFER_BYTES) return failure('too-large', url, t('render.error.size'));
        return { type: 'rendered', finalUrl: final.href, html: snapshot.html };
      } catch {
        return failure('unavailable', url, t('render.error.load', { host: page.host }));
      } finally {
        await close();
      }
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expired = new Promise<ExtensionResponse>((resolve) => {
      timer = setTimeout(() => resolve(failure('timeout', url, t('render.error.timeout', { host: page.host }))), RENDER_BUDGET_MS);
    });
    try {
      const response = await Promise.race([work(), expired]);
      if (response.type === 'error' && response.error.code === 'timeout') await close();
      return response;
    } finally {
      clearTimeout(timer);
      times.push(api.now());
    }
  }

  function enqueue(url: string, waitFor: string | undefined, near: number | undefined): Promise<ExtensionResponse> {
    if (pending > MAX_QUEUE) return Promise.resolve(failure('unavailable', url, t('render.error.busy')));
    pending += 1;
    api.busy(true);
    const run = tail.then(() => read(url, waitFor, near));
    tail = run.catch(() => undefined).finally(() => {
      pending -= 1;
      if (pending === 0) api.busy(false);
    });
    return run;
  }

  return {
    async handle(request, senderUrl, near) {
      const instance = await options.instance();
      if (!senderUrl || !isInstanceOrigin(originOf(senderUrl), instance)) return failure('blocked', '', t('render.error.instance'));
      if (request.type === 'ping') return { type: 'pong', version: options.version, allowedOrigin: instance };
      if (request.type === 'render') return enqueue(request.url, request.waitFor, near);
      return failure('unavailable', '', t('render.error.unsupported'));
    },
  };
}
