/**
 * Contrato del perfil portátil, el almacén, la sincronización y la identidad
 * (D59, D62, D65, D61). ADR: 0001, 0005, 0006, 0008.
 *
 * Reglas que este archivo fija:
 * - El almacén es un árbol de archivos con capacidades. No es "Git".
 * - El perfil es una carpeta legible. La maleta es esa carpeta en un solo archivo.
 * - La llave viaja cifrada dentro del perfil. Sin frase no hay firmante.
 * - Planificar una sincronización es una función pura. Nunca se pierde una versión en silencio.
 */

import type { Did, IsoDateTime, NodeBase, Proof, SchemaVersion, Sha256 } from './datos';

// ───────────────────────── Almacén ─────────────────────────

/** Ruta relativa dentro del perfil, con `/` y sin `..`. */
export type StorePath = string;

/**
 * Huella de una versión de un archivo: siempre una función del contenido. Casi todos los
 * adaptadores usan el SHA-256; el de GitHub solo conoce el hash de objeto de Git, y lo marca
 * (`git-blob:`) para que nadie lo compare con un SHA-256 (ADR 0028).
 */
export type Etag = Sha256 | `git-blob:${string}`;

export interface StoreEntry {
  path: StorePath;
  size: number;
  etag: Etag;
  modified?: IsoDateTime;
}

/** Lo que un adaptador sabe hacer. El núcleo pregunta antes de usar (ADR 0001). */
export interface StoreCapabilities {
  /** Varias escrituras entran todas o ninguna (un commit, por ejemplo). */
  atomicBatch: boolean;
  /** `write` puede fallar si el archivo cambió desde `ifMatch`. */
  conditionalWrite: boolean;
  /** El adaptador guarda historial propio (Git). Es un extra: la bitácora no depende de él (D81). */
  versions: boolean;
  /** Avisa de cambios hechos por otros programas. */
  watch: boolean;
  /** El navegador puede borrar este almacén sin avisar (E03). */
  evictable: boolean;
  maxFileBytes?: number;
}

export type StoreErrorCode =
  | 'not-found'
  | 'conflict'
  | 'denied'
  | 'offline'
  | 'quota'
  | 'too-large'
  | 'rate-limited'
  | 'corrupt'
  | 'unsupported';

export interface StoreError {
  code: StoreErrorCode;
  path?: StorePath;
  message: string;
  /** Si conviene reintentar, y cuándo. */
  retryAfterMs?: number;
}

export type WriteOp =
  | { op: 'put'; path: StorePath; data: Uint8Array; ifMatch?: Etag | null }
  | { op: 'delete'; path: StorePath; ifMatch?: Etag };

/**
 * Adaptadores de la v1: `memory` (pruebas), `opfs` (copia de trabajo), `folder` (carpeta local,
 * solo Chromium), `node-fs` (recolector y CLI), `github` (API, sin servidor intermedio), `bundle` (maleta).
 */
export interface Store {
  readonly kind: string;
  readonly capabilities: StoreCapabilities;
  read(path: StorePath): Promise<Uint8Array | null>;
  stat(path: StorePath): Promise<StoreEntry | null>;
  list(prefix: StorePath): AsyncIterable<StoreEntry>;
  /** Aplica las operaciones. Si `atomicBatch` es falso, se aplican en orden y se informa dónde paró. */
  apply(ops: WriteOp[], note?: string): Promise<{ applied: StoreEntry[]; failed?: StoreError }>;
  /** Solo si `capabilities.watch`. Devuelve la función que cancela. */
  watch?(prefix: StorePath, onChange: (paths: StorePath[]) => void): () => void;
}

// ───────────────────────── Disposición del perfil ─────────────────────────

/**
 * Carpetas del perfil. Los nombres van en inglés (D16); ver el glosario en `arquitectura/README.md`.
 *
 * TODO(human): estos nombres son lo que verás al abrir tu perfil en una USB. Confírmalos o cámbialos
 * (por ejemplo `territorio/`, `sedimento/`, `mundo/`). Después de M0 cambiarlos exige una migración.
 */
export const LAYOUT = {
  manifest: 'profile.json',
  keyring: 'keyring.json',
  agents: 'AGENTS.md',
  vocabulary: 'vocabulary/',
  territoryNodes: 'territory/nodes/',
  territoryMedia: 'territory/media/',
  sediment: 'sediment/',
  humus: 'humus/',
  sources: 'feed/sources/',
  recipes: 'feed/recipes/',
  acts: 'feed/acts/',
  sourceState: 'feed/state/',
  worldCurrent: 'world/current/',
  worldVersions: 'world/versions/',
  worldTemplates: 'world/templates/',
  worldManifest: 'world/world.json',
  suggestions: 'suggestions/',
  /** Versiones que chocaron al sincronizar dos aparatos: cada una con su ruta original dentro (ADR 0028). */
  conflicts: 'conflicts/',
  /** Sobres recibidos que la persona aún no terminó de abrir (D88). */
  envelopes: 'envelopes/',
  plugins: 'plugins/',
  /**
   * Lo que este equipo recuerda de cada sincronización (la base, ADR 0034). Va fuera de `.rz/`
   * porque `.rz/` no entra en la maleta y el guardado solo conserva la maleta: sin esto, cada vez
   * que se abre la app la base se perdería. Es de cada equipo: no viaja a ningún espejo.
   */
  syncState: 'sync/',
  /** Estado local de cada equipo. Nunca se copia a un espejo ni entra en la maleta. */
  local: '.rz/',
} as const;

/**
 * Módulos de un perfil (D86). El núcleo es `world`: lo crea la persona, con o sin su IA.
 * Los demás se añaden al unirse y se pueden quitar sin romper el perfil (prueba n−1).
 */
export type ModuleId = 'world' | 'feed' | 'steps' | 'backup' | 'cartographer' | (string & {});

export interface ProfileManifest {
  schema: SchemaVersion;
  /** Módulos activos. Un perfil recién hecho con el kit puede traer solo `world`. */
  modules: ModuleId[];
  /** Identificador del perfil. No es una identidad pública. */
  id: `urn:uuid:${string}`;
  created: IsoDateTime;
  /** Versión de la app que escribió por última vez. Sirve para avisar de migraciones. */
  writtenBy: { app: string; version: string };
  mirrors: MirrorConfig[];
  /** Días por defecto antes de que el sedimento y lo no tocado caduquen (D60, D74). */
  /**
   * Los plazos los modula la persona (D110). `null`: no caduca. Un perfil nace con 30 días para
   * el sedimento y sin plazo para el territorio.
   */
  decay: { sedimentDays: number | null; territoryDays: number | null };
  /**
   * Cómo avanza el flujo de inicio (D109, D111). Vive aquí y no en la receta para que una receta
   * tomada de otra persona no pueda cambiarlo. Todo lo ausente cuenta como apagado.
   */
  flow?: {
    /** `true` es el modo sin fin: el tramo siguiente carga solo. `false`: por tramos, con un gesto (D38). */
    autoLoad: boolean;
    /** Qué pasa cuando se acaba lo que eligió la receta. Con los dos apagados, el flujo se detiene y lo dice. */
    whenDone?: {
      /** Sigue con entradas al azar de lo que llegó y la receta no eligió, cada una con su porqué. */
      drift?: boolean;
      /** Pide entradas más antiguas a las fuentes que lo permiten. */
      fetchMore?: boolean;
    };
  };
}

// ───────────────────────── Espejos y sincronización ─────────────────────────

/** Qué partes del perfil van a un espejo. Lo local nunca. */
export type MirrorScope = 'all' | 'sediment-and-feed' | 'public-only' | { prefixes: StorePath[] };

export interface MirrorConfig {
  id: string;
  kind: 'folder' | 'github' | 'bundle';
  label: string;
  scope: MirrorScope;
  direction: 'both' | 'push' | 'pull';
  /** El espejo recibe una maleta sellada en vez de archivos legibles (ADR 0006). */
  sealed: boolean;
  /** Parámetros del adaptador. Nunca secretos: esos van en el llavero. */
  params: Record<string, string>;
}

/** Lo que había en ambos lados la última vez que se sincronizó. Vive en `sync/<espejo>.json` (`LAYOUT.syncState`). */
export type SyncBase = Record<StorePath, Etag | null>;

export type SyncOp =
  | { op: 'copy-to-remote'; path: StorePath }
  | { op: 'copy-to-local'; path: StorePath }
  | { op: 'delete-remote'; path: StorePath }
  | { op: 'delete-local'; path: StorePath }
  /** Sedimento y actos: se unen las líneas de ambos lados por su clave. */
  | { op: 'merge-lines'; path: StorePath }
  /** Ambos lados cambiaron un nodo: se conservan las dos versiones y se avisa. */
  | { op: 'keep-both'; path: StorePath; conflictPath: StorePath };

export interface SyncPlan {
  mirror: string;
  ops: SyncOp[];
  conflicts: { path: StorePath; local: Etag | null; remote: Etag | null; base: Etag | null }[];
}

/** Pura: mismas tres listas dan el mismo plan. Se prueba con propiedades (ADR 0008). */
export type PlanSync = (
  local: readonly StoreEntry[],
  remote: readonly StoreEntry[],
  base: SyncBase,
  scope: MirrorScope,
) => SyncPlan;

export interface SyncResult {
  mirror: string;
  applied: number;
  conflicts: number;
  error?: StoreError;
  newBase: SyncBase;
}

/** El indicador de resguardo (D59): siempre visible. */
export interface BackupStatus {
  state: 'safe' | 'pending' | 'at-risk';
  /** Archivos que solo existen en la copia de trabajo de este equipo. */
  unsaved: number;
  mirrors: { id: string; label: string; lastSync: IsoDateTime | null; pending: number; error?: StoreErrorCode }[];
  /** `true` si la copia de trabajo vive en un almacén que el navegador puede borrar. */
  workingCopyEvictable: boolean;
}

// ───────────────────────── Maleta ─────────────────────────

/**
 * La maleta es la carpeta del perfil en un solo archivo `.mundo` (un ZIP legible por cualquier sistema).
 * Sellada, va cifrada con la frase de la persona (ADR 0006).
 */
export interface BundlePart {
  /** `core`: lo que cambia (textos, enlaces, configuración). `media`: medios, que solo se añaden (D98). */
  kind: 'core' | 'media';
  name: string;
  hash: Sha256;
  bytes: number;
}

export interface BundleHeader {
  format: 'rz-bundle';
  schema: SchemaVersion;
  /** Sellada: cada parte es un archivo age cifrado con la frase (D95, ADR 0024). */
  sealed: boolean;
  created: IsoDateTime;
  /** Todas las partes que forman la maleta. Al abrir se comprueba que estén. */
  parts: BundlePart[];
}

export interface Bundler {
  /** Devuelve solo las partes que cambiaron respecto de `previous`: los medios ya escritos no se reescriben. */
  pack(
    store: Store,
    opts: { sealWith?: Passphrase; scope?: MirrorScope; previous?: BundleHeader },
  ): Promise<{ header: BundleHeader; written: { part: BundlePart; file: Blob }[] }>;
  inspect(core: Blob): Promise<BundleHeader>;
  unpack(
    files: Blob[],
    into: Store,
    opts: { passphrase?: Passphrase },
  ): Promise<{ files: number; missingParts: string[] }>;
}

// ───────────────────────── Llavero e identidad ─────────────────────────

/** La frase que solo la persona sabe. Nunca se guarda ni se registra. */
export type Passphrase = string & { readonly __brand: 'passphrase' };

/**
 * Una caja cifrada con la frase, en el formato estándar age (D95, ADR 0024).
 * Se puede abrir con cualquier herramienta age, aunque esta app no exista.
 */
export interface SealedBox {
  format: 'age';
  /** El archivo age en su forma de texto ("armadura"). */
  armored: string;
}

/** La hoja de rescate (D97): se imprime una vez. Quien la tiene, tiene la llave. */
export interface RescueSheet {
  profile: ProfileManifest['id'];
  created: IsoDateTime;
  /** Las 24 palabras de la semilla. */
  words: string[];
  /** Las mismas palabras como texto para un código QR. */
  code: string;
}

export interface FacetEntry {
  /** Índice de derivación desde la semilla. */
  index: number;
  did: Did;
  name: string;
  created: IsoDateTime;
  /** Si se retiró: desde cuándo y qué faceta la sucede. */
  retired?: { at: IsoDateTime; successor?: Did };
}

/**
 * `keyring.json`. Lo único secreto está dentro de las cajas selladas.
 * La semilla también existe como 24 palabras que la persona anota aparte (ADR 0005).
 */
export interface Keyring {
  schema: SchemaVersion;
  sealedSeed: SealedBox;
  /** Tokens de almacenes y claves de IA. Viajan cifrados; nunca van a un espejo sin sellar. */
  sealedSecrets: SealedBox;
  facets: FacetEntry[];
}

export type SecretName = `store:${string}` | `ai:${string}` | (string & {});

/** Solo existe mientras la persona está dentro y escribió su frase. */
export interface Signer {
  readonly facets: readonly FacetEntry[];
  sign(node: NodeBase, as: Did): Promise<Proof>;
  secret(name: SecretName): Promise<string | null>;
  setSecret(name: SecretName, value: string | null): Promise<void>;
  addFacet(name: string): Promise<FacetEntry>;
  retireFacet(did: Did, successor?: Did): Promise<void>;
}

export interface Verifier {
  /** Comprueba cada prueba que entiende. Las de tipo desconocido se informan, no fallan. */
  verify(node: NodeBase): Promise<{ valid: Proof[]; invalid: Proof[]; unknown: Proof[] }>;
}

/** `identity.json` del mundo publicado: llaves vigentes y retiradas (D65). */
export interface IdentityDocument {
  schema: SchemaVersion;
  updated: IsoDateTime;
  facets: {
    did: Did;
    name?: string;
    since: IsoDateTime;
    retired?: { at: IsoDateTime; successor?: Did };
    /** Firmado por la propia faceta. */
    proofs: Proof[];
  }[];
}

// ───────────────────────── Entrar y salir ─────────────────────────

export type ProfileSource =
  | { kind: 'folder'; handle: unknown /* FileSystemDirectoryHandle */ }
  | { kind: 'bundle'; file: Blob }
  | { kind: 'working-copy' }
  /** "Mundo en un texto": lo que entrega una IA con el kit cuando no puede dar archivos (D86). */
  | { kind: 'text-bundle'; text: string }
  | { kind: 'mirror'; mirror: MirrorConfig }
  | { kind: 'new'; mark: unknown /* Mark, ver mundo.ts */ };

/** D62: al entrar se elige qué queda en el equipo. */
export type DeviceTrust = 'own' | 'foreign';

// ───────────────────────── Revisión de entrada (D86, amenaza 21) ─────────────────────────

export interface EntryLimits {
  maxFiles: number;
  maxBytes: number;
  maxFileBytes: number;
}

export type EntryFindingCode =
  | 'too-large'
  | 'too-many-files'
  | 'bad-path'
  | 'unknown-schema'
  | 'invalid-node'
  /** Trae un llavero: no se hereda. La llave la crea la persona en su puerta, nunca una IA ni un tercero. */
  | 'has-keyring'
  /** Trae permisos de plugins o espejos configurados: no se heredan. */
  | 'has-grants'
  | 'has-mirrors'
  /** El mundo trae código: correrá solo en la caja aislada. Se informa, no se bloquea. */
  | 'world-has-script'
  /**
   * El código pide algo a otro servidor (un script, un estilo, una tipografía, un marco). No se
   * cargará: el mundo corre sin red (D105). Se informa con el servidor en `detail`, para que la
   * persona se lo pida a su IA. Se detecta leyendo el código, sin ejecutarlo (ADR 0027).
   */
  | 'external-reference'
  /**
   * El mundo nombra un medio que no vino con él: lo normal cuando una IA escribe la página y las
   * fotos las tiene la persona. La app las pide; no bloquea (D107).
   */
  | 'missing-media'
  /** Un video o un audio supera el tamaño que cabe en un hosting gratuito (D107). Se informa. */
  | 'media-too-large';

export interface EntryFinding {
  level: 'block' | 'strip' | 'info';
  code: EntryFindingCode;
  path?: StorePath;
  detail?: string;
}

/** Lo que la app muestra antes de dejar entrar un perfil que no creó esta puerta. */
export interface EntryReview {
  files: number;
  bytes: number;
  modules: ModuleId[];
  findings: EntryFinding[];
  /** Rutas que se dejarán fuera al entrar. */
  stripped: StorePath[];
  /** `false` si algún hallazgo bloquea. */
  admissible: boolean;
}

export interface Door {
  /** Revisa un perfil ajeno o hecho con el kit, sin ejecutar nada. Siempre antes de `open`. */
  review(source: ProfileSource, limits: EntryLimits): Promise<EntryReview>;
  /** Abre el perfil sin llave: se puede leer, no actuar. */
  open(source: ProfileSource, device: DeviceTrust): Promise<Session>;
}

// ───────────────────────── Registro de salidas (D96) ─────────────────────────

/** Una petición que la app hizo a la red. Vive solo en `.rz/outbound/`: no viaja ni se sincroniza. */
export interface OutboundEntry {
  at: IsoDateTime;
  purpose: 'collect' | 'follow' | 'publish' | 'sync' | 'ai' | 'version-check';
  /** Solo el servidor, nunca la dirección completa ni el contenido. */
  host: string;
  bytesOut: number;
  ok: boolean;
  /** Módulo que la pidió. */
  module?: string;
}

export interface Session {
  readonly manifest: ProfileManifest;
  readonly device: DeviceTrust;
  /** Copia de trabajo. En "equipo ajeno" vive solo en memoria o se borra al cerrar. */
  readonly store: Store;
  /** `null` hasta que la persona escribe su frase. */
  readonly signer: Signer | null;
  unlock(passphrase: Passphrase): Promise<Signer>;
  lock(): void;
  backup(): BackupStatus;
  /** Lo que salió de este equipo, de lo más reciente a lo más antiguo. */
  outbound(limit: number): Promise<OutboundEntry[]>;
  /** Solo con llave: genera la hoja de rescate para imprimir. */
  rescueSheet(): Promise<RescueSheet>;
  sync(mirrorId: string): Promise<SyncResult>;
  /** Guarda lo pendiente en el origen (carpeta o maleta) y, si el equipo es ajeno, borra todo rastro. */
  close(): Promise<{ wiped: boolean; savedTo: string | null }>;
}
