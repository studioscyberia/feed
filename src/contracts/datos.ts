/**
 * Contrato del modelo de datos (D20, D21, D60, D61, D74, D81).
 * ADR: 0002 (dos capas), 0003 (identificadores, hash y pruebas), 0004 (formato y migraciones).
 *
 * Reglas que este archivo fija:
 * - Todo lo durable es un nodo. El enlace también es un nodo.
 * - Un nodo propio se identifica con `urn:uuid:` (versión 7). Una URI externa es su propio identificador.
 * - La firma va en `proofs`, fuera de lo que se firma. Se exige al cruzar la membrana (publicar, exportar, enviar).
 * - Los campos que el programa no conoce se conservan al reescribir (línea 1: margen de descodificación).
 * - El sedimento NO son nodos: son líneas compactas que caducan.
 */

// ───────────────────────── Tipos básicos ─────────────────────────

/** Versión vigente del esquema. Sube cuando cambia la forma de un archivo. */
export const SCHEMA_VERSION = 1 as const;
export type SchemaVersion = typeof SCHEMA_VERSION;

/** Identificador de un nodo propio: aleatorio, ordenable por fecha, sin proveedor. */
export type NodeId = `urn:uuid:${string}`;
/** Cualquier URI absoluta: un nodo propio o algo de la web (D21: "cualquier URI es un nodo"). */
export type Iri = NodeId | `https://${string}` | `http://${string}` | `did:key:${string}` | (string & {});
/** Identificador de una faceta: su propia llave pública, sin registro central (D65). */
export type Did = `did:key:${string}`;
/** Hash SHA-256 en base64url de la forma canónica (JCS, RFC 8785). */
export type Sha256 = `sha256-${string}`;
/** Fecha y hora ISO 8601 en UTC, por ejemplo `2026-11-11T16:20:00Z`. */
export type IsoDateTime = string;
/** Etiqueta de idioma BCP 47, por ejemplo `es` o `en`. */
export type Lang = string;

// ───────────────────────── Visibilidad y procedencia ─────────────────────────

/**
 * La membrana. `private` nunca sale del perfil. `public` entra a la carpeta pública.
 * `zone` nombra una zona del mundo definida por la persona (D45); la zona dice si es pública.
 */
export type Visibility = 'private' | 'public' | { zone: string };

/** Por dónde llegó algo al perfil. */
export type ProvenanceVia = 'collector' | 'extension' | 'import' | 'manual' | 'ai' | 'world' | 'network';

export interface Provenance {
  via: ProvenanceVia;
  /** Fuente (nodo `Source`) de la que vino, si aplica. */
  source?: NodeId;
  /** Dirección original, tal como se pidió. */
  originalUrl?: string;
  retrievedAt?: IsoDateTime;
  /** Nodos o URI de los que deriva (recontextualizar no copia: enlaza). */
  derivedFrom?: Iri[];
  /** Modelo de IA que lo propuso, si `via` es `ai`. */
  agent?: string;
  /** Hash del contenido original en el momento de la copia. */
  originalHash?: Sha256;
}

// ───────────────────────── Pruebas (firmas) ─────────────────────────

/**
 * Una prueba es una firma con su algoritmo y su llave. Un nodo admite varias,
 * de varios algoritmos (ADR 0003): así la red futura no ata a la v1.
 */
export interface Proof {
  /** Algoritmo y canonicalización. La v1 emite `ed25519-jcs-2026`. Otros valores se conservan. */
  type: 'ed25519-jcs-2026' | (string & {});
  /** Llave que firmó. */
  verificationMethod: Did;
  created: IsoDateTime;
  /** Hash de lo firmado: el nodo en forma canónica, sin `proofs`. */
  covers: Sha256;
  /** Firma en base64url. */
  proofValue: string;
}

// ───────────────────────── Anclas (W3C Web Annotation) ─────────────────────────

export interface TextQuoteSelector {
  type: 'TextQuoteSelector';
  exact: string;
  prefix?: string;
  suffix?: string;
}
export interface TextPositionSelector {
  type: 'TextPositionSelector';
  start: number;
  end: number;
}
/** Fragmentos de medios: `t=10,20` (tiempo) o `xywh=…` (región de imagen). */
export interface FragmentSelector {
  type: 'FragmentSelector';
  value: string;
  conformsTo?: string;
}
export type Selector = (TextQuoteSelector | TextPositionSelector | FragmentSelector) & {
  refinedBy?: Selector;
};

/** Referencia a un nodo o a una parte de él. */
export interface Ref {
  id: Iri;
  selector?: Selector;
  /** Estado del destino cuando se creó la referencia: permite mostrar "origen retirado" o "cambió". */
  state?: { hash?: Sha256; at?: IsoDateTime };
}

// ───────────────────────── Caducidad (memoria corta) ─────────────────────────

/** D56 y D74: lo que no se toca pasa al humus. Nada se borra sin que la persona lo pida. */
export interface Decay {
  /** Última vez que la persona tocó el nodo (abrió, citó, enlazó, marcó). */
  touched: IsoDateTime;
  /** Días sin tocar tras los cuales pasa al humus. `null`: no caduca. */
  ttlDays: number | null;
}

// ───────────────────────── Nodo base ─────────────────────────

export type NodeType =
  | 'Fragment'
  | 'Quote'
  | 'Entity'
  | 'Facet'
  | 'Link'
  | 'Map'
  | 'Interest'
  | 'Make'
  | 'Source'
  | 'Recipe'
  | 'Edition'
  | 'DesignChange'
  | 'Suggestion'
  /** Un servicio o un producto que la persona muestra (D106, D108). */
  | 'Offer';

export interface NodeBase<T extends NodeType = NodeType> {
  /** Nombre del vocabulario local. Nunca una URL que haya que descargar (ADR 0004). */
  '@context': 'rz:v1';
  schema: SchemaVersion;
  id: NodeId;
  type: T;
  created: IsoDateTime;
  updated: IsoDateTime;
  /** Facetas autoras. Autoría plural (D03). Vacío en lo privado sin firmar. */
  author?: Did[];
  visibility: Visibility;
  /** Etiquetas libres de la persona. */
  tags?: string[];
  lang?: Lang;
  /** Identificador SPDX o texto libre. Importa al publicar (D45). */
  license?: string;
  provenance?: Provenance;
  decay?: Decay;
  proofs?: Proof[];
}

// ───────────────────────── Tipos de nodo ─────────────────────────

export type FragmentKind = 'text' | 'image' | 'audio' | 'video' | 'link' | 'code';

/** Un contenido. Si tiene `body`, el archivo es Markdown con metadatos (ADR 0004). */
export interface FragmentNode extends NodeBase<'Fragment'> {
  kind: FragmentKind;
  title?: string;
  /** Cuerpo en Markdown. En el archivo va debajo de los metadatos. */
  body?: string;
  /** Dirección del original, si es algo de la web. */
  url?: string;
  /** Copia local opcional: ruta dentro de `territory/media/`. */
  media?: MediaRef[];
  /** Palabras clave extraídas sin IA (D72). */
  aspects?: Aspect[];
}

export interface MediaRef {
  /** Ruta dentro del perfil (copia local) o URL remota (por referencia). */
  src: string;
  mediaType: string;
  alt?: string;
  hash?: Sha256;
  /**
   * `true` si la copia es de una obra ajena: no sale a lo público (D45). Lo declara la persona
   * al traer el medio; la app no lo adivina (D107).
   */
  thirdParty?: boolean;
  /** Tamaño del archivo local. Sirve para avisar del límite de los hostings gratuitos (D107). */
  bytes?: number;
  /** `true` si es la copia reducida y sin metadatos. Solo estas llegan a la carpeta pública (D107). */
  reduced?: boolean;
}

/** Aspecto sobre el que la persona puede decir "más / menos" (D33). */
export interface Aspect {
  /** Clave normalizada, por ejemplo `kw:cartografia` o `tag:urbanismo` o `src:<uuid>`. */
  key: string;
  label: string;
  origin: 'keyword' | 'tag' | 'source' | 'author' | 'entity';
  /** Relevancia dentro del texto, de 0 a 1. No es una métrica pública. */
  weight?: number;
}

/** Cita por referencia (D45): fragmento, atribución y ancla al original. */
export interface QuoteNode extends NodeBase<'Quote'> {
  target: Ref;
  excerpt: string;
  attribution: { name?: string; url?: string };
  /** Comentario propio, en Markdown. */
  body?: string;
}

/** De qué clase es una obra. Lista abierta: un valor que el programa no conoce se conserva. */
export type WorkMedium = 'book' | 'music' | 'film' | 'series' | 'game' | 'artwork' | (string & {});

/**
 * Una cosa del mundo con nombre. La clase `work` es la materia de la biblioteca y de los gustos
 * (D106): un libro, un disco, una película. Lo que la persona opina de ella es un `Link`
 * («lo leí», «lo recomiendo») o un `Quote`, no un campo de la obra.
 */
export interface EntityNode extends NodeBase<'Entity'> {
  kind: 'concept' | 'place' | 'work' | 'event' | 'person' | 'collective';
  name: string;
  sameAs?: Iri[];
  body?: string;
  /** Solo para `work`: quién la hizo, como texto libre. */
  creator?: string;
  /** Solo para `work`. */
  medium?: WorkMedium;
}

/**
 * TODO(human): cómo se contacta a quien ofrece algo. Es lo único que une mirar con tratar:
 * la app no procesa pedidos ni pagos (D108). Esta versión provisional solo admite una dirección
 * web. Decide qué canales caben (¿correo?, ¿mensajería?, ¿un enlace de pago de la persona?) y
 * qué texto ve quien visita. Todo lo que pongas aquí es público.
 */
export type OfferContact = { kind: 'url'; url: string; label?: string };

/**
 * Un servicio o un producto que la persona muestra (D106, D108). No es un artículo de tienda:
 * no hay existencias, carrito ni pago. El trato ocurre fuera, por `contact`.
 */
export interface OfferNode extends NodeBase<'Offer'> {
  kind: 'service' | 'product';
  title: string;
  /** Descripción en Markdown. */
  body?: string;
  media?: MediaRef[];
  /** Texto libre: «desde 80.000 COP», «a convenir», «trueque». La app no lo interpreta ni lo suma. */
  price?: string;
  contact: OfferContact[];
}

/** Una identidad pública de la persona (D25). */
export interface FacetNode extends NodeBase<'Facet'> {
  did: Did;
  name: string;
  body?: string;
}

/** Estado de un enlace. `suggested` viene de la IA o de una inferencia (D47). `cut` no borra el nodo. */
export type LinkStatus = 'accepted' | 'suggested' | 'cut';

/** El enlace es un nodo: se puede enlazar, comentar o cortar. */
export interface LinkNode extends NodeBase<'Link'> {
  from: Ref;
  to: Ref;
  /** Clave del vocabulario del perfil (`vocabulary/link-types.json`) o `free`. */
  rel: string;
  /** Etiqueta libre (D21). */
  label?: string;
  /** Mapa, edición o "hacer" donde nació. */
  context?: Iri;
  status: LinkStatus;
}

/**
 * Selección de nodos y enlaces. Una traza es un mapa generado al recorrer. Una colección es una
 * selección ordenada que la persona muestra junta: galería, biblioteca, portafolio, catálogo (D106).
 * El orden de `members` es el orden en que se muestra y se lee.
 */
export interface MapNode extends NodeBase<'Map'> {
  kind: 'map' | 'trace' | 'collection';
  title: string;
  members: Ref[];
  body?: string;
}

/** Interés declarado o aceptado (D33). Caduca (D56). */
export interface InterestNode extends NodeBase<'Interest'> {
  aspect: Aspect;
  /** De −1 ("menos") a 1 ("más"). */
  weight: number;
}

/** Lo que la persona hace (D57). `mode` orienta la praxis. */
export interface MakeNode extends NodeBase<'Make'> {
  title: string;
  mode: 'ask' | 'build';
  body?: string;
  /** Sesiones de taller (D80). Sin duración: no se mide el tiempo. */
  sessions?: { opened: IsoDateTime; closed?: IsoDateTime }[];
}

/** Cambio de diseño del mundo (D43, D81). `before` y `after` nombran instantáneas. */
export interface DesignChangeNode extends NodeBase<'DesignChange'> {
  before: Sha256 | null;
  after: Sha256;
  note?: string;
  by: 'person' | 'ai' | 'template';
}

/** Los nodos `Source`, `Recipe`, `Edition` y `Suggestion` se definen en sus contratos. */
export type CoreNode =
  | FragmentNode
  | QuoteNode
  | EntityNode
  | FacetNode
  | LinkNode
  | MapNode
  | InterestNode
  | MakeNode
  | DesignChangeNode
  | OfferNode;

// ───────────────────────── Archivo en disco ─────────────────────────

/**
 * Un nodo tal como se leyó de su archivo. `unknown` guarda los campos que esta versión
 * no conoce; se reescriben intactos. `raw` permite reescribir sin cambiar el orden original.
 */
export interface Stored<N extends NodeBase = NodeBase> {
  node: N;
  unknown: Record<string, unknown>;
  path: string;
  /** Hash del contenido canónico, sin `proofs`. */
  hash: Sha256;
}

/** Regla de formato (D20): con cuerpo de texto, Markdown con metadatos; sin él, JSON. */
export type FileFormat = 'markdown' | 'json';

export interface Codec {
  formatOf(node: NodeBase): FileFormat;
  /** Ruta del archivo de un nodo dentro del perfil. */
  pathOf(node: NodeBase): string;
  parse(path: string, bytes: Uint8Array): Stored;
  serialize(stored: Stored): Uint8Array;
  /** Forma canónica (JCS) sin `proofs`. Es lo que se hashea y se firma. */
  canonicalize(node: NodeBase): Uint8Array;
  hash(node: NodeBase): Promise<Sha256>;
}

// ───────────────────────── Migraciones ─────────────────────────

/** Una migración lleva un archivo de una versión de esquema a la siguiente. Es pura. */
export interface Migration {
  from: number;
  to: number;
  description: string;
  up(raw: Record<string, unknown>): Record<string, unknown>;
}

export interface MigrationReport {
  migrated: { path: string; from: number; to: number }[];
  /** Archivos de una versión MÁS NUEVA que la app: se leen sin tocar. */
  skippedNewer: string[];
  failed: { path: string; error: string }[];
}

// ───────────────────────── Sedimento ─────────────────────────

/** De dónde hizo la petición quien trajo el ítem. Ver `recoleccion.ts`. */
export type TransportKind = 'direct' | 'collector' | 'extension';

/**
 * Una línea de `sediment/<fuente>/<AAAA-MM-DD>.jsonl`. Compacta, sin firma, caduca (D60).
 */
export interface SedimentItem {
  v: SchemaVersion;
  /** Estable por fuente: hash del identificador del ítem o de su URL. Evita duplicados. */
  key: string;
  source: NodeId;
  url?: string;
  title?: string;
  summary?: string;
  /** Texto legible, recortado a un máximo que fija el recolector. */
  text?: string;
  author?: string;
  published?: IsoDateTime;
  retrieved: IsoDateTime;
  lang?: Lang;
  media?: { url: string; mediaType?: string; alt?: string }[];
  tags?: string[];
  /** Enlaces salientes: materia de la bola de nieve (D30). */
  links?: string[];
  transport: TransportKind;
  /** Campos de la fuente que el conector no entiende. Se conservan. */
  extra?: Record<string, unknown>;
}

/** Entrada del humus: `humus/<AAAA>.jsonl`. Fuera del índice; se puede exhumar (D74). */
export interface HumusEntry {
  retiredAt: IsoDateTime;
  reason: 'decay' | 'manual';
  /** El archivo tal como estaba, para devolverlo intacto. */
  path: string;
  node: NodeBase & Record<string, unknown>;
}

/** Retener: un ítem del sedimento pasa al territorio como nodo durable. */
export type Retain = (item: SedimentItem, as: 'Fragment' | 'Quote', now: IsoDateTime) => FragmentNode | QuoteNode;

// ───────────────────────── Vocabulario (dato editable, D71) ─────────────────────────

/** `vocabulary/link-types.json`: la persona lo edita, lo reemplaza o lo borra. */
export interface LinkTypeDef {
  key: string;
  /** Texto por idioma. */
  label: Record<Lang, string>;
  inverseLabel?: Record<Lang, string>;
  /** Equivalencia con un vocabulario externo, si existe. */
  sameAs?: string;
}
export interface Vocabulary {
  schema: SchemaVersion;
  linkTypes: LinkTypeDef[];
}
