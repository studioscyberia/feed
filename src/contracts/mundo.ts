/**
 * Contrato del mundo: marca, diseño, puente, caja aislada, versiones y publicador
 * (D26, D41–D45, D64, D68, D77, D78, D81). ADR: 0011, 0012, 0019.
 *
 * Reglas que este archivo fija:
 * - El código del mundo solo recibe la vista pública: lo que la persona ya decidió mostrar (D64, barrera 1).
 * - El mismo código del mundo corre en la caja aislada y publicado: en ambos habla con `window.mundo`.
 * - Publicar exige firmante: sin entrar al perfil no se publica (D62).
 */

import type { Did, Iri, IsoDateTime, Lang, NodeBase, Proof, SchemaVersion, Sha256 } from './datos';
import type { Signer, Store } from './perfil';

// ───────────────────────── Marca y diseño (D44, D77) ─────────────────────────

/** La materia de expresión con la que nace el mundo. No es un formulario. */
export type Mark =
  | { kind: 'color'; value: string }
  | { kind: 'phrase'; value: string; lang?: Lang }
  | { kind: 'image'; path: string }
  | { kind: 'sound'; path: string }
  | { kind: 'object'; url: string; note?: string };

/** Valores de diseño derivados de la marca. Son variables CSS: punto de partida editable. */
export interface DesignTokens {
  colors: { ground: string; ink: string; accent: string; muted: string };
  font: { body: string; display: string };
  /** Unidad de espacio y ritmo de intervalos. */
  space: number;
  title?: string;
}

/** Pura y determinista: la misma marca da los mismos valores. */
export type DeriveTokens = (mark: Mark) => DesignTokens;

// ───────────────────────── Manifiesto del mundo ─────────────────────────

/** Una zona es una consulta con nombre sobre los nodos públicos (D45: "zona de citas"). */
export interface Zone {
  id: string;
  title: Record<Lang, string>;
  query: PublicQuery;
}

// ───────────────────────── Plantillas con perillas (D92) ─────────────────────────

type KnobBase = { id: string; label: Record<Lang, string>; help?: Record<Lang, string> };

/** Lo que una plantilla deja ajustar sin tocar código. La app genera los controles. */
export type Knob = KnobBase &
  (
    | { kind: 'color'; default: string }
    | { kind: 'toggle'; default: boolean }
    | { kind: 'range'; min: number; max: number; step: number; default: number }
    | { kind: 'choice'; options: { value: string; label: Record<Lang, string> }[]; default: string }
    /** Qué zonas se muestran y en qué orden. */
    | { kind: 'zones'; default: string[] }
  );

export type KnobValue = string | number | boolean | string[];

/** `world/templates/<id>/template.json`. Las plantillas son datos reemplazables (D71). */
export interface TemplateManifest {
  schema: SchemaVersion;
  id: string;
  name: Record<Lang, string>;
  license: string;
  knobs: Knob[];
}

/** `world/world.json`. */
export interface WorldManifest {
  schema: SchemaVersion;
  entry: 'index.html';
  mark: Mark;
  tokens: DesignTokens;
  zones: Zone[];
  /** Faceta que firma lo publicado. */
  facet: Did;
  /** Instantánea vigente (D81). */
  current: Sha256;
  contact?: string;
  /** Plantilla de la que salió el mundo, si salió de una, y el valor de cada perilla. */
  template?: string;
  knobs?: Record<string, KnobValue>;
}

// ───────────────────────── Vista pública (barrera 1) ─────────────────────────

/**
 * Lo que el código del mundo puede ver de un nodo. Sin procedencia interna, sin etiquetas privadas,
 * sin rutas del perfil. Los medios ajenos van por referencia (D45).
 */
export interface PublicNode {
  id: Iri;
  type: NodeBase['type'];
  created: IsoDateTime;
  updated: IsoDateTime;
  author?: Did[];
  lang?: Lang;
  license?: string;
  /** Campos propios del tipo, ya filtrados. */
  data: Record<string, unknown>;
  /** HTML ya saneado del cuerpo, si lo hay. */
  html?: string;
  proofs: Proof[];
}

export interface PublicQuery {
  types?: NodeBase['type'][];
  tags?: string[];
  /** Vecinos de un nodo por tipo de enlace. */
  linkedTo?: { id: Iri; rel?: string; dir: 'out' | 'in' | 'both' };
  order?: 'newest' | 'oldest' | 'shuffled';
  limit?: number;
}

// ───────────────────────── Puente (`window.mundo`) ─────────────────────────

/**
 * La API que ve el código del mundo. Hay dos implementaciones con la misma forma:
 * - en la app: habla con la app por mensajes desde la caja aislada;
 * - publicado: lee los archivos estáticos de `data/`.
 */
export interface WorldApi {
  readonly version: 1;
  query(q: PublicQuery): Promise<PublicNode[]>;
  get(id: Iri): Promise<PublicNode | null>;
  zone(id: string): Promise<PublicNode[]>;
  tokens(): Promise<DesignTokens>;
  /** Pide a quien aloja (la app o la cáscara) que abra un nodo o una dirección. No navega por sí mismo. */
  open(target: Iri): void;
  /** Avisa de la altura del contenido para que el contenedor se ajuste. */
  resize(height: number): void;
  on(event: 'changed' | 'tokens', handler: () => void): () => void;
}

/** Mensajes del puente dentro de la app. Todo lo que no encaje se descarta. */
export type BridgeRequest =
  | { id: number; method: 'query'; params: PublicQuery }
  | { id: number; method: 'get'; params: { id: Iri } }
  | { id: number; method: 'zone'; params: { id: string } }
  | { id: number; method: 'tokens' }
  | { id: number; method: 'open'; params: { target: Iri } }
  | { id: number; method: 'resize'; params: { height: number } };

export type BridgeResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: 'denied' | 'not-found' | 'bad-request' | 'rate-limited' };

export type BridgeEvent = { event: 'changed' } | { event: 'tokens' };

/** Lo que la caja aislada tiene permitido. La v1 no concede red (barrera 2). */
export interface SandboxPolicy {
  /** Atributo `sandbox` del iframe. Nunca incluye `allow-same-origin`. */
  sandbox: 'allow-scripts';
  /** Política de contenido que se inyecta en el documento del mundo. */
  csp: string;
  /** Peticiones por segundo que el puente atiende. */
  rateLimit: number;
}

// ───────────────────────── Fuente del mundo y versiones (D81) ─────────────────────────

export interface WorldSource {
  /** Ruta → contenido. `index.html` es la entrada. */
  files: Record<string, Uint8Array>;
}

export interface WorldVersions {
  /** Guarda una instantánea en `world/versions/<hash>/` y devuelve su hash. */
  snapshot(source: WorldSource): Promise<Sha256>;
  load(hash: Sha256): Promise<WorldSource | null>;
  list(): Promise<{ hash: Sha256; at: IsoDateTime; note?: string; by: 'person' | 'ai' | 'template' }[]>;
  /** Vuelve a una versión anterior. Crea un cambio de diseño nuevo: deshacer también deja traza. */
  restore(hash: Sha256, now: IsoDateTime): Promise<void>;
  /** Copia una versión como plantilla en `world/templates/` (D43). */
  forkAsTemplate(hash: Sha256, name: string): Promise<string>;
}

/** Un parche propuesto al código del mundo, por la IA o por una plantilla (D12: intercala, no reemplaza). */
export interface WorldPatch {
  note: string;
  changes: { path: string; before: string | null; after: string | null }[];
}

// ───────────────────────── Publicador (D26, D68) ─────────────────────────

/** `mundo.json` en la raíz de la carpeta pública: el manifiesto de la red cero. */
export interface PublicManifest {
  schema: SchemaVersion;
  generator: { name: string; version: string };
  updated: IsoDateTime;
  title?: string;
  tokens: DesignTokens;
  facets: Did[];
  identity: 'identity.json';
  feeds: { atom: 'feed.atom'; json: 'feed.json' };
  /** Índice de los nodos públicos firmados. */
  data: { index: 'data/index.json' };
  /** Recetas que la persona comparte (D39). */
  recipes?: string[];
  contact?: string;
  /** Otras direcciones donde vive este mismo mundo. */
  mirrors?: string[];
  /** A quién sigue este mundo. Opcional: publicarlo es decisión de la persona (D89). */
  follows?: string[];
  /** Anillos y posadas a los que pertenece (D87, D89). */
  rings?: string[];
  /** Marcas de huéspedes que la persona decidió publicar (D88). */
  guests?: 'data/guests.json';
}

/** `data/index.json`. */
export interface PublicIndex {
  schema: SchemaVersion;
  nodes: { id: Iri; type: NodeBase['type']; updated: IsoDateTime; path: string; cites?: Iri[] }[];
}

export type PublishIssue =
  | { level: 'block'; code: 'third-party-media'; node: Iri; path: string }
  | { level: 'block'; code: 'unsigned'; node: Iri }
  | { level: 'block'; code: 'private-reference'; node: Iri; refersTo: Iri }
  | { level: 'warn'; code: 'no-license' | 'no-contact' | 'same-origin-as-app'; node?: Iri }
  /** Una imagen pública no tiene copia reducida: saldría con sus metadatos, quizá con ubicación (D107). */
  | { level: 'block'; code: 'media-not-reduced'; node: Iri; path: string }
  /** Una imagen pública no tiene texto alternativo (D84, D107). */
  | { level: 'warn'; code: 'no-alt'; node: Iri; path: string }
  /** Un medio supera lo que cabe por archivo en un hosting gratuito (D107). */
  | { level: 'warn'; code: 'media-too-large'; node: Iri; path: string; bytes: number };

export interface PublishPlan {
  /** Archivos de la carpeta pública: cáscara, mundo, datos, feeds, identidad, cabeceras. */
  files: Record<string, Uint8Array>;
  removed: string[];
  issues: PublishIssue[];
  /** Lo que un visitante verá. Es la materia de "cómo me ven" (D78). */
  visible: { nodes: number; zones: Record<string, number> };
}

export interface Publisher {
  /** Arma la carpeta pública sin escribirla. Sirve para la vista previa "cómo me ven". */
  plan(profile: Store, signer: Signer | null, now: IsoDateTime): Promise<PublishPlan>;
  /** Escribe el plan en el destino. Falla si hay algún problema de nivel `block` o no hay firmante. */
  publish(plan: PublishPlan, target: Store, signer: Signer): Promise<{ written: number; removed: number }>;
}
