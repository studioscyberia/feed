/**
 * Contrato de recolección: transportes, fuentes, conectores, recolector e importadores
 * (D58, D30, D73, D75). ADR: 0007.
 *
 * Reglas que este archivo fija:
 * - Un conector no hace peticiones por su cuenta: las pide a un transporte.
 * - El mismo recolector corre en la app, en el equipo y en las tareas programadas.
 * - El recolector nunca tiene la llave de la persona (D62): deja sedimento, no firma ni publica.
 */

import type { IsoDateTime, NodeBase, NodeId, SedimentItem, TransportKind } from './datos';
import type { Store } from './perfil';

// ───────────────────────── Transporte ─────────────────────────

export interface FetchRequest {
  url: string;
  method?: 'GET' | 'HEAD';
  headers?: Record<string, string>;
  /** Corta la respuesta si pasa de este tamaño. */
  maxBytes: number;
  timeoutMs: number;
  /** Petición condicional: evita descargar lo que no cambió. */
  conditional?: { etag?: string; lastModified?: string };
}

export interface FetchResponse {
  status: number;
  headers: Record<string, string>;
  body: Uint8Array;
  finalUrl: string;
  notModified: boolean;
}

export type TransportErrorCode = 'cors' | 'blocked' | 'timeout' | 'offline' | 'too-large' | 'unavailable';

export interface TransportError {
  code: TransportErrorCode;
  url: string;
  message: string;
}

/**
 * Quién hace la petición (ADR 0007):
 * - `direct`: la propia página. Solo sirve si el sitio autoriza CORS.
 * - `collector`: un programa fuera del navegador (equipo del usuario o tarea programada).
 * - `extension`: la extensión, a pedido de la app.
 */
export interface Transport {
  readonly kind: TransportKind;
  available(): Promise<boolean>;
  fetch(req: FetchRequest): Promise<FetchResponse>;
}

// ───────────────────────── Fuentes ─────────────────────────

export type SourceKind = 'feed' | 'world' | 'api' | 'page' | 'import';

/** Una fuente es un nodo: se puede enlazar, compartir y bifurcar. Vive en `feed/sources/`. */
export interface SourceNode extends NodeBase<'Source'> {
  kind: SourceKind;
  title: string;
  url: string;
  /** Conector que la entiende, por ejemplo `feed-xml`, `world-static`, `wikipedia-random`. */
  connector: string;
  /** Transportes en orden de preferencia, según la matriz de fuentes. */
  transports: TransportKind[];
  /** Cada cuánto como mínimo. El recolector programado no baja de 60 (D19). */
  everyMinutes: number;
  params?: Record<string, string | number | boolean>;
  /** De dónde salió la fuente: la agregó la persona, la bola de nieve, un paquete o un importador. */
  origin: 'person' | 'snowball' | 'pack' | 'import';
  paused?: boolean;
}

/** Estado volátil de una fuente. Va aparte (`feed/state/<id>.json`) para no reescribir el nodo. */
export interface SourceState {
  source: NodeId;
  etag?: string;
  lastModified?: string;
  lastRun?: IsoDateTime;
  lastOk?: IsoDateTime;
  lastError?: { at: IsoDateTime; code: TransportErrorCode | 'parse' | 'http'; detail: string };
  /** Claves ya vistas, para no repetir ítems. Acotado. */
  seen: string[];
}

// ───────────────────────── Conectores ─────────────────────────

export interface CollectContext {
  transport: Transport;
  state: SourceState;
  now: IsoDateTime;
  /** Límite de texto por ítem. */
  maxTextChars: number;
}

export interface CollectResult {
  items: SedimentItem[];
  state: SourceState;
  /** Fuentes que el conector descubrió (bola de nieve). Se proponen; no se añaden solas. */
  discovered?: SourceCandidate[];
}

export interface SourceCandidate {
  url: string;
  title?: string;
  connector: string;
  /** Por qué se propone: la ruta visible (línea 4). */
  via: { from: string; reason: 'linked-from-retained' | 'feed-autodiscovery' | 'blogroll' | 'world-follows' };
}

/** Un conector convierte una fuente en ítems de sedimento. No guarda nada ni pide red por su cuenta. */
export interface Connector {
  readonly id: string;
  readonly kinds: readonly SourceKind[];
  /** ¿Esta URL es una fuente que entiendo? Devuelve candidatos. */
  discover?(url: string, transport: Transport): Promise<SourceCandidate[]>;
  collect(source: SourceNode, ctx: CollectContext): Promise<CollectResult>;
}

// ───────────────────────── Recolector ─────────────────────────

export interface CollectorBudget {
  maxRequests: number;
  maxMs: number;
  /** Peticiones simultáneas por servidor. La v1 usa 1. */
  perHostConcurrency: number;
}

export interface RunReport {
  started: IsoDateTime;
  finished: IsoDateTime;
  sources: {
    source: NodeId;
    transport: TransportKind | null;
    newItems: number;
    error?: SourceState['lastError'];
    skipped?: 'paused' | 'not-due' | 'no-transport' | 'budget';
  }[];
  /** Archivos de sedimento que caducaron y se borraron en esta corrida. */
  expired: number;
}

export interface Collector {
  /** Escribe sedimento y estado en `store`. Idempotente: correrlo dos veces no duplica. */
  run(store: Store, opts: { now: IsoDateTime; budget: CollectorBudget; only?: NodeId[] }): Promise<RunReport>;
}

// ───────────────────────── Matriz de fuentes ─────────────────────────

export type Probe =
  | { ok: true; ms: number }
  | { ok: false; code: TransportErrorCode | 'http' | 'parse'; detail: string };

/** Resultado de probar un conector con cada transporte. Resuelve A04 con hechos (D58). */
export interface SourceMatrixEntry {
  connector: string;
  exampleUrl: string;
  checkedAt: IsoDateTime;
  direct: Probe;
  collector: Probe;
  extension: Probe | { ok: null; detail: 'not-run' };
  /** Si la fuente pide llave o cuenta. */
  needsAuth: boolean;
}

// ───────────────────────── Importadores ─────────────────────────

/** Arrancar con el pasado propio (D73). Lo importado entra como sedimento o como fuentes. */
export interface Importer {
  readonly id: string;
  /** Tipos de archivo que acepta, por ejemplo `.opml`, `.html` (marcadores), `.zip`. */
  readonly accepts: readonly string[];
  sniff(file: Blob, name: string): Promise<boolean>;
  import(file: Blob, now: IsoDateTime): Promise<{ sources: SourceNode[]; items: SedimentItem[]; notes: string[] }>;
}

// ───────────────────────── Extensión (pieza de núcleo, D66) ─────────────────────────

/** Mensajes entre la app y la extensión. La extensión solo actúa cuando la persona o la app lo piden. */
export type ExtensionRequest =
  | { type: 'ping' }
  | { type: 'fetch'; request: FetchRequest }
  /** La persona pulsó "guardar esta página" o "citar selección". */
  | { type: 'capture'; mode: 'page' | 'selection' }
  /**
   * La app pide leer una página con el navegador de la persona, ya pintada por su JavaScript (capa 6,
   * ADR 0031). `waitFor` es un selector CSS que debe encontrarse antes de leer, si se conoce (la
   * entrada de una receta).
   */
  | { type: 'render'; url: string; waitFor?: string };

export type ExtensionResponse =
  | { type: 'pong'; version: string; allowedOrigin: string }
  | { type: 'fetched'; response: FetchResponse }
  | { type: 'captured'; item: SedimentItem; selection?: { exact: string; prefix?: string; suffix?: string } }
  /** El documento de la pestaña que se abrió, tal como quedó: `finalUrl` es donde acabó tras las redirecciones. */
  | { type: 'rendered'; finalUrl: string; html: string }
  | { type: 'error'; error: TransportError };

/**
 * Quien sabe leer una página pintada con JavaScript (la extensión, por el puente). El recolector lo usa
 * para las fuentes que se leen con el navegador de la persona (`SourceNode.transports` empieza por
 * `extension`). Falla con `TransportFailure` si no se pudo.
 */
export interface PageRenderer {
  render(url: string, options?: { waitFor?: string }): Promise<{ finalUrl: string; html: string }>;
}

/**
 * Lo que la extensión le ofrece a la app cuando la persona pulsa «mandar a mi Feed» en su ventana
 * (ADR 0029). Va en sentido contrario a `ExtensionRequest`: la app no pidió nada. Por eso la app
 * solo lo muestra como propuesta: agregar el sitio lo decide la persona en el formulario de siempre.
 * En `site`, `html` es la página tal como la ve el navegador (ya con lo que escribió su JavaScript).
 */
export type ExtensionOffer =
  | { type: 'site'; url: string; html: string }
  /** Una receta (D112) escrita como JSON, que la app pone en el formulario de recetas para que la persona la revise. */
  | { type: 'recipe'; recipe: string };

export type ExtensionOfferResult =
  | { type: 'received' }
  | { type: 'rejected'; reason: 'invalid' | 'busy' };
