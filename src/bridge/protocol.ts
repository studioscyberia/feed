/**
 * Puente entre la extensión y la app (ADR 0029). La extensión vive en otra «ventana de ejecución»
 * que la página de la app: no comparten nada salvo mensajes. Estas piezas son las que ambas partes
 * necesitan para entenderse y para no creerle a cualquiera. Todo es puro (sin navegador), así que
 * se prueba en Node.
 *
 * El camino de una oferta: ventana de la extensión → script puente dentro de la pestaña de la app
 * (`window.postMessage`) → la app. La respuesta vuelve por el mismo camino.
 */
import type { ExtensionOffer, ExtensionOfferResult, ExtensionRequest, ExtensionResponse, TransportErrorCode } from '../contracts';
import { publicFeedUrl } from '../collector/feed-common';
import { MAX_RECIPE_BYTES } from '../collector/recipe-parse';

/** Quién escribe cada sobre que cruza `window.postMessage`. Sin esta marca, un mensaje ajeno se ignora. */
export const FROM_EXTENSION = 'rz-extension' as const;
export const FROM_APP = 'rz-app' as const;

/** Dirección donde `pnpm start` abre la app (server/serve.mjs). La persona puede cambiarla en la extensión. */
export const DEFAULT_INSTANCE = 'http://localhost:4173';

/**
 * Dónde puede estar la app: solo en este mismo equipo, por ahora. Un patrón de coincidencia del
 * navegador no lleva puerto: cubre todos los puertos y la comprobación fina la hace `isInstanceOrigin`.
 * Una instancia en otra dirección pediría el permiso de red por sitio que fija el ADR 0016 (queda para después).
 */
export const LOCAL_PATTERNS = ['http://localhost/*', 'http://127.0.0.1/*'] as const;

/**
 * Puertos donde la app de escritorio escucha las ofertas (D123, ADR 0032), en el orden en que ella los
 * toma. Son los mismos de `PORTS` en `src-tauri/src/extension_server.rs`: una prueba comprueba que
 * coinciden. Siempre en `127.0.0.1` (este equipo); el permiso de red de la extensión ya lo cubre.
 */
export const DESKTOP_PORTS = [47319, 47320, 47321, 47322, 47323] as const;

/** Lo que la app de escritorio contesta a `/hola`: así la extensión sabe que quien escucha es la app y no otro programa. */
export const DESKTOP_APP_ID = 'feed-rizomatico';

/** Tope de la página ofrecida: el mismo de una descarga de página (`feedRequest().maxBytes`). */
export const MAX_OFFER_BYTES = 2_000_000;

/** Lo mínimo de `window` que usan los dos lados del puente: así se prueba en Node con una ventana de mentira. */
export interface BridgeWindow {
  location: { origin: string };
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  postMessage(message: unknown, targetOrigin: string): void;
}

/** Cuánto espera el script puente a que la app conteste antes de decirle a la extensión que calló. */
export const BRIDGE_TIMEOUT_MS = 1500;

/** De la ventana de la extensión al script puente. Ambos son de la extensión: viaja por `runtime`, no por la página. */
export interface PopupToBridge {
  rz: typeof FROM_EXTENSION;
  type: 'offer';
  offer: ExtensionOffer;
}

/** Lo que el script puente le devuelve a la ventana: lo que contestó la app, o que no contestó nadie. */
export type BridgeAnswer = ExtensionOfferResult | { type: 'silent' };

export interface OfferEnvelope {
  rz: typeof FROM_EXTENSION;
  id: string;
  offer: ExtensionOffer;
}

export interface ResultEnvelope {
  rz: typeof FROM_APP;
  id: string;
  result: ExtensionOfferResult;
}

/**
 * Lo que la app le pide a la extensión (el camino contrario al de las ofertas, ADR 0031): la app le
 * escribe a su propia ventana, el script puente de la extensión lo recoge y se lo pasa a su proceso de
 * fondo, y la respuesta vuelve por el mismo camino. Los sobres llevan la marca de quien los escribe.
 */
export interface RequestEnvelope {
  rz: typeof FROM_APP;
  id: string;
  request: ExtensionRequest;
}

export interface ResponseEnvelope {
  rz: typeof FROM_EXTENSION;
  id: string;
  response: ExtensionResponse;
}

/** Lo que el script puente le manda al proceso de fondo de la extensión: la petición de la app, con su marca. */
export interface AppRequestMessage {
  rz: typeof FROM_EXTENSION;
  type: 'app-request';
  request: ExtensionRequest;
}

/** Lo que la extensión contesta cuando la app calló o no es de confianza. */
export type AppAnswer = ExtensionResponse | { type: 'silent' };

/** Cuánto espera la app a que la extensión conteste a una pregunta rápida (¿estás ahí?). */
export const PING_TIMEOUT_MS = BRIDGE_TIMEOUT_MS;
/** Cuánto espera la app a que la extensión lea una página: el tope de la lectura más lo que espere en la cola. */
export const RENDER_TIMEOUT_MS = 45_000;
/** Selectores de espera: el mismo tope que los de una receta. */
export const MAX_WAIT_SELECTOR = 200;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/**
 * TODO(human): ¿de qué dirección acepta mensajes la extensión, y a qué pestañas les manda los suyos?
 * `origin` es el origen de la pestaña (esquema + servidor + puerto, como `http://localhost:4173`);
 * `instance` es la dirección que la persona configuró para su Feed. Aquí se decide en quién se confía:
 * - Exacto (esta versión): solo el mismo esquema, servidor y puerto. Es lo más estricto.
 * - Cualquier puerto de `localhost`: sirve si la persona cambia de puerto a menudo, pero entonces
 *   cualquier otro programa suyo que abra un servidor local recibiría lo que se ofrece.
 * - `localhost` y `127.0.0.1` como la misma máquina: cómodo, pero son orígenes distintos para el navegador.
 * Una dirección que no se pueda leer nunca es de confianza.
 */
export function isInstanceOrigin(origin: string, instance: string): boolean {
  try {
    return new URL(instance).origin === origin;
  } catch {
    return false;
  }
}

/**
 * Lo que la app acepta como oferta: un sitio público con su HTML (dentro del tope) o una receta de
 * tamaño razonable. Devuelve la oferta ya limpia, o nada. La app no confía en la forma del mensaje:
 * lo que llega por un puente es entrada externa, igual que una página descargada.
 */
export function parseOffer(data: unknown): ExtensionOffer | undefined {
  if (!isRecord(data)) return undefined;
  if (data.type === 'recipe') return parseRecipeOffer(data);
  if (data.type !== 'site') return undefined;
  const { url, html } = data;
  if (typeof url !== 'string' || typeof html !== 'string' || html.length === 0) return undefined;
  const page = publicFeedUrl(url);
  if (!page) return undefined;
  // El fragmento (#seccion) no es otra página: no viaja al servidor y no debe separar dos direcciones iguales.
  page.hash = '';
  // Cada carácter ocupa al menos un byte: pasado el tope en caracteres, ya no cabe y no hace falta codificar.
  if (html.length > MAX_OFFER_BYTES || new TextEncoder().encode(html).byteLength > MAX_OFFER_BYTES) return undefined;
  return { type: 'site', url: page.href, html };
}

/**
 * Una receta ofrecida debe ser un JSON de receta (versión 1) sobre una página pública y caber en el
 * tope de las recetas. Solo se mira lo imprescindible: quien la valida de verdad, al agregarla, es
 * `parseRecipe`, con la persona delante.
 */
function parseRecipeOffer(data: Record<string, unknown>): ExtensionOffer | undefined {
  const { recipe } = data;
  if (typeof recipe !== 'string' || recipe.length > MAX_RECIPE_BYTES || new TextEncoder().encode(recipe).byteLength > MAX_RECIPE_BYTES) return undefined;
  let json: unknown;
  try {
    json = JSON.parse(recipe);
  } catch {
    return undefined;
  }
  if (!isRecord(json) || json.receta !== 1 || typeof json.pagina !== 'string' || !publicFeedUrl(json.pagina)) return undefined;
  return { type: 'recipe', recipe };
}

export function isPopupMessage(data: unknown): data is PopupToBridge {
  return isRecord(data) && data.rz === FROM_EXTENSION && data.type === 'offer' && isRecord(data.offer);
}

/** La respuesta de la app, leída con el mismo cuidado: lo que sale de la página no se da por bueno. */
export function parseResult(data: unknown): ExtensionOfferResult | undefined {
  if (!isRecord(data)) return undefined;
  if (data.type === 'received') return { type: 'received' };
  if (data.type === 'rejected' && (data.reason === 'invalid' || data.reason === 'busy')) return { type: 'rejected', reason: data.reason };
  return undefined;
}

/** ¿Quien contestó en ese puerto es la app de escritorio? Lo que cruza una conexión local se lee con el mismo cuidado. */
export function parseHello(data: unknown): boolean {
  return isRecord(data) && data.app === DESKTOP_APP_ID && data.puente === 1;
}

export function parseAnswer(data: unknown): BridgeAnswer | undefined {
  if (isRecord(data) && data.type === 'silent') return { type: 'silent' };
  return parseResult(data);
}

export function isOfferEnvelope(data: unknown): data is OfferEnvelope {
  return isRecord(data) && data.rz === FROM_EXTENSION && typeof data.id === 'string' && isRecord(data.offer);
}

export function isResultEnvelope(data: unknown): data is ResultEnvelope {
  return isRecord(data) && data.rz === FROM_APP && typeof data.id === 'string' && isRecord(data.result);
}

/** ¿Es la misma dirección? Compara ya normalizadas (`https://a.org` y `https://a.org/` son una). */
export function sameAddress(a: string, b: string): boolean {
  try {
    return new URL(a).href === new URL(b).href;
  } catch {
    return false;
  }
}

export function isRequestEnvelope(data: unknown): data is RequestEnvelope {
  return isRecord(data) && data.rz === FROM_APP && typeof data.id === 'string' && isRecord(data.request);
}

export function isResponseEnvelope(data: unknown): data is ResponseEnvelope {
  return isRecord(data) && data.rz === FROM_EXTENSION && typeof data.id === 'string' && isRecord(data.response);
}

export function isAppRequestMessage(data: unknown): data is AppRequestMessage {
  return isRecord(data) && data.rz === FROM_EXTENSION && data.type === 'app-request' && isRecord(data.request);
}

/**
 * Lo que la extensión de recetas sabe hacer por la app: contestar «aquí estoy» y leer una página.
 * Lo demás que prevé el contrato (`fetch`, `capture`) no lo hace esta extensión y se rechaza. La
 * dirección ha de ser de una página pública; quien lee comprueba además el permiso del sitio.
 */
export function parseRequest(data: unknown): ExtensionRequest | undefined {
  if (!isRecord(data)) return undefined;
  if (data.type === 'ping') return { type: 'ping' };
  if (data.type !== 'render' || typeof data.url !== 'string') return undefined;
  const page = publicFeedUrl(data.url);
  if (!page) return undefined;
  page.hash = '';
  const { waitFor } = data;
  if (waitFor === undefined) return { type: 'render', url: page.href };
  if (typeof waitFor !== 'string' || waitFor.length === 0 || waitFor.length > MAX_WAIT_SELECTOR) return undefined;
  return { type: 'render', url: page.href, waitFor };
}

const ERROR_CODES: readonly TransportErrorCode[] = ['cors', 'blocked', 'timeout', 'offline', 'too-large', 'unavailable'];

/** La respuesta de la extensión, leída con el mismo cuidado: lo que cruza un puente es entrada externa. */
export function parseResponse(data: unknown): ExtensionResponse | undefined {
  if (!isRecord(data)) return undefined;
  if (data.type === 'pong') {
    return typeof data.version === 'string' && typeof data.allowedOrigin === 'string' ? { type: 'pong', version: data.version, allowedOrigin: data.allowedOrigin } : undefined;
  }
  if (data.type === 'rendered') {
    return typeof data.finalUrl === 'string' && typeof data.html === 'string' ? { type: 'rendered', finalUrl: data.finalUrl, html: data.html } : undefined;
  }
  if (data.type === 'error' && isRecord(data.error)) {
    const { code, url, message } = data.error;
    if (typeof code !== 'string' || !ERROR_CODES.includes(code as TransportErrorCode) || typeof message !== 'string') return undefined;
    return { type: 'error', error: { code: code as TransportErrorCode, url: typeof url === 'string' ? url : '', message } };
  }
  return undefined;
}
