/**
 * Contrato del feed: actos, aprendizaje, lentes, recetas, ediciones, vista previa e índice
 * (D31–D40, D56, D69, D72, D74, D79, D80, D82). ADR: 0009, 0010, 0020.
 *
 * Reglas que este archivo fija:
 * - Plegar es una función pura: mismos datos, receta, estado y semilla dan la misma edición (D69).
 * - Cada entrada lleva su porqué con la ruta visible (línea 4). El puntaje nunca se muestra.
 * - El aprendizaje se calcula solo a partir de actos explícitos (D32, D82).
 */

import type { Aspect, Iri, IsoDateTime, Lang, LinkNode, NodeBase, NodeId, SedimentItem, Stored } from './datos';

// ───────────────────────── Actos y aprendizaje ─────────────────────────

/** Un acto explícito de la persona. Línea de `feed/acts/<AAAA-MM>.jsonl`. Lo único que alimenta el aprendizaje. */
export interface Act {
  at: IsoDateTime;
  kind: 'more' | 'less' | 'retain' | 'quote' | 'link' | 'dismiss' | 'helped';
  /** Sobre qué: una clave de sedimento o un nodo. */
  target: ItemRef;
  /** Para `more` y `less`: el aspecto concreto (D33). */
  aspect?: Aspect;
  /** Para `helped`: el "hacer" al que sirvió (D80). */
  make?: NodeId;
}

export type ItemRef = { layer: 'sediment'; key: string; source: NodeId } | { layer: 'territory'; id: NodeId };

/** Peso de cada aspecto, con el rastro de qué actos lo produjeron (D32: la persona ve qué influye). */
export interface LearningState {
  computedAt: IsoDateTime;
  aspects: Record<string, { aspect: Aspect; weight: number; touched: IsoDateTime; acts: number }>;
}

/** Pura. Los pesos decaen con el tiempo: memoria corta (D56). */
export type Learn = (acts: readonly Act[], now: IsoDateTime, halfLifeDays: number) => LearningState;

/**
 * Indagación inferida (D35, D82): se calcula al momento, se muestra como sugerencia con su ruta,
 * y no se guarda como rasgo de la persona.
 */
export interface InferredInquiry {
  query: string;
  route: RouteStep[];
}

// ───────────────────────── Texto: palabras clave y relevancia (D72) ─────────────────────────

export interface TextTools {
  /** Palabras clave por estadística (YAKE), sin IA ni corpus. */
  aspectsOf(text: string, lang: Lang, max: number): Aspect[];
  /** Divide y normaliza un texto para buscar. */
  tokenize(text: string, lang: Lang): string[];
}

// ───────────────────────── Vista del territorio (índice, ADR 0010) ─────────────────────────

export interface Hit {
  ref: ItemRef;
  /** Relevancia local frente a la consulta. No es una métrica pública. */
  score: number;
  /** Términos que coincidieron: materia del porqué. */
  terms: string[];
}

/** Lectura del grafo. El índice vive en memoria y se reconstruye desde los archivos. */
export interface TerritoryView {
  get(id: Iri): Stored | null;
  byType<T extends NodeBase>(type: T['type']): Iterable<Stored<T>>;
  /** Enlaces que salen de un nodo o llegan a él. Los cortados no cuentan. */
  links(id: Iri, dir: 'out' | 'in' | 'both', rel?: string): Iterable<Stored<LinkNode>>;
  degree(id: Iri): number;
  /** Búsqueda de texto (BM25) sobre territorio y sedimento. */
  search(query: string, opts: { layer: 'territory' | 'sediment' | 'both'; limit: number }): Hit[];
}

export interface Index extends TerritoryView {
  /** Reconstruye desde los archivos. Borrar el índice y reconstruir da el mismo estado (M1). */
  rebuild(): Promise<{ nodes: number; sediment: number; ms: number }>;
  /** Actualiza con los archivos que cambiaron. */
  update(paths: string[]): Promise<void>;
  /** Instantánea para abrir rápido. Se guarda en `.rz/`. */
  snapshot(): Uint8Array;
  restore(snapshot: Uint8Array): boolean;
}

// ───────────────────────── Lentes ─────────────────────────

export type LensId = 'novelties' | 'interests' | 'inquiry' | 'drift' | 'reencounter' | 'convergence' | (string & {});

/** Un paso de la ruta que llevó a una entrada. La interfaz lo traduce (D16). */
export interface RouteStep {
  /** Clave de mensaje, por ejemplo `why.interest.keyword`. */
  key: string;
  args?: Record<string, string | number>;
  /** Nodo, fuente o aspecto por el que pasa la ruta. Permite recolocar la entrada en el mapa. */
  through?: Iri | string;
}

export interface Why {
  lens: LensId;
  route: RouteStep[];
}

export interface Candidate {
  ref: ItemRef;
  /** Orden local dentro de la lente. Nunca sale a la interfaz como número. */
  score: number;
  why: Why;
}

export interface LensInput<P> {
  params: P;
  sediment: readonly SedimentItem[];
  territory: TerritoryView;
  learning: LearningState;
  /** Lo ya mostrado o descartado. */
  seen: ReadonlySet<string>;
  /** Azar con semilla: el mismo valor da la misma secuencia. */
  random: () => number;
  now: IsoDateTime;
  /** Mundos seguidos, para la lente de convergencias (D68). */
  followed?: readonly PublicCitation[];
}

export interface PublicCitation {
  world: string;
  node: Iri;
  cites: Iri;
}

/** Una lente es una función pura con sus parámetros. */
export interface Lens<P = Record<string, unknown>> {
  readonly id: LensId;
  readonly defaults: P;
  fold(input: LensInput<P>): Candidate[];
}

// ───────────────────────── Recetas ─────────────────────────

export type BlockSpec =
  | { kind: 'lens'; lens: LensId; take: number }
  /** Intervalo: una pausa entre bloques (D37b). Puede traer algo del propio mundo. */
  | { kind: 'interval'; with?: 'own-world' | 'nothing' };

export interface Rhythm {
  mode: 'bounded' | 'continuous';
  /** En modo continuo: cuántas entradas trae cada gesto de "cargar más" (D38). */
  pageSize: number;
  blocks: BlockSpec[];
}

/** Una receta es un nodo: visible, versionable, compartible y bifurcable (D39). Vive en `feed/recipes/`. */
export interface RecipeNode extends NodeBase<'Recipe'> {
  title: string;
  lenses: { lens: LensId; params: Record<string, unknown> }[];
  rhythm: Rhythm;
  filters: {
    mutedAspects?: string[];
    mutedSources?: NodeId[];
    langs?: Lang[];
  };
  /** De qué receta se bifurcó. */
  forkedFrom?: Iri;
}

// ───────────────────────── Ediciones ─────────────────────────

export interface Entry {
  ref: ItemRef;
  why: Why;
}

export type Block = { kind: 'lens'; lens: LensId; entries: Entry[] } | { kind: 'interval'; with?: Entry };

/** La edición es un objeto (D79): si la persona la retiene, se guarda como nodo. */
export interface EditionNode extends NodeBase<'Edition'> {
  recipe: NodeId;
  seed: string;
  blocks: Block[];
  title?: string;
  body?: string;
}

export interface FoldInput {
  sediment: readonly SedimentItem[];
  territory: TerritoryView;
  recipe: RecipeNode;
  learning: LearningState;
  seen: ReadonlySet<string>;
  seed: string;
  now: IsoDateTime;
  followed?: readonly PublicCitation[];
}

/** Pura (D69). `lenses` es el registro de lentes disponibles. */
export type Fold = (input: FoldInput, lenses: ReadonlyMap<LensId, Lens>) => EditionNode;

// ───────────────────────── Vista previa de consecuencias (D39) ─────────────────────────

export interface EditionDiff {
  entered: Entry[];
  left: Entry[];
  /** Entradas que cambian de bloque o de posición. */
  moved: { ref: ItemRef; from: number; to: number }[];
  /** Cuántas entradas aporta cada lente antes y después. */
  byLens: Record<string, { before: number; after: number }>;
}

/** Pura: la diferencia entre plegar con la configuración actual y con la propuesta. */
export type Preview = (
  before: FoldInput,
  after: FoldInput,
  lenses: ReadonlyMap<LensId, Lens>,
) => EditionDiff;

// ───────────────────────── Modo taller (D80) ─────────────────────────

export interface Workshop {
  /** Abre una sesión: el feed calla. */
  open(make: NodeId, now: IsoDateTime): void;
  /** Cierra y registra qué sirvió. No devuelve duración: no se mide el tiempo. */
  close(helped: ItemRef[], now: IsoDateTime): Act[];
  current(): NodeId | null;
}
