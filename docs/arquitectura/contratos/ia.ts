/**
 * Contrato de la IA: adaptador, cartógrafa y sugerencias (D36, D46–D48). ADR: 0013.
 *
 * Reglas que este archivo fija:
 * - La IA es opcional: todo funciona sin adaptador (D36).
 * - La IA no escribe: crea sugerencias. La persona acepta, edita o descarta (D47).
 * - Lo que viene de la web se entrega a la IA marcado como no confiable.
 * - La IA propone conexiones entre cosas. No clasifica ni describe personas (D48).
 */

import type { Iri, IsoDateTime, LinkNode, NodeBase, NodeId } from './datos';
import type { RecipeNode, RouteStep } from './feed';
import type { WorldPatch } from './mundo';
import type { SourceCandidate } from './recoleccion';

// ───────────────────────── Adaptador ─────────────────────────

/** Texto que no escribió la persona: un artículo, una página, el código de un mundo ajeno. */
export interface UntrustedBlock {
  /** De dónde viene, para citarlo en la ruta. */
  origin: Iri | string;
  text: string;
}

export interface AiRequest {
  /** Instrucciones del sistema: las escribe la app, nunca el contenido. */
  system: string;
  /** Lo que pide la persona. */
  prompt: string;
  /** Material para trabajar. El adaptador lo delimita y lo marca como datos, no como órdenes. */
  untrusted: UntrustedBlock[];
  maxOutputTokens: number;
  /** Forma esperada de la respuesta, como esquema JSON. */
  responseSchema?: Record<string, unknown>;
}

export type AiChunk = { type: 'text'; text: string } | { type: 'done'; usage?: { input: number; output: number } };

export type AiErrorCode = 'no-key' | 'unauthorized' | 'rate-limited' | 'offline' | 'refused' | 'bad-response';

/**
 * Dos adaptadores en la v1 (A06): la API de Anthropic y la interfaz compatible con OpenAI,
 * que cubre modelos locales. Sin SDK: llamadas directas.
 */
export interface AiAdapter {
  readonly id: string;
  /** `true` si el modelo corre en el equipo de la persona: nada sale. */
  readonly local: boolean;
  models(): Promise<string[]>;
  complete(model: string, request: AiRequest, signal?: AbortSignal): AsyncIterable<AiChunk>;
}

// ───────────────────────── Zonas de autonomía (D47) ─────────────────────────

export type AiZone = 'suggestions' | 'territory' | 'feed-config' | 'world-code' | 'keys';

/**
 * Valor inicial: todo en `propose`. La persona puede abrir `territory` a `apply`.
 * `feed-config`, `world-code` y `keys` quedan siempre en `propose`.
 */
export type AiPolicy = Record<AiZone, 'propose' | 'apply'>;

// ───────────────────────── Sugerencias ─────────────────────────

export type Proposal =
  | { kind: 'link'; link: Omit<LinkNode, 'id' | 'proofs' | 'status'> }
  | { kind: 'node'; node: Omit<NodeBase, 'id' | 'proofs'> & Record<string, unknown> }
  | { kind: 'world-patch'; patch: WorldPatch }
  | { kind: 'source'; candidate: SourceCandidate }
  | { kind: 'recipe-change'; recipe: NodeId; after: RecipeNode };

/** Vive en `suggestions/`. Nunca entra al territorio sin que la persona la acepte. */
export interface SuggestionNode extends NodeBase<'Suggestion'> {
  proposal: Proposal;
  /** El porqué, como ruta visible entre cosas (línea 4). */
  rationale: RouteStep[];
  /** Explicación en palabras de la IA. Se muestra como texto, nunca como HTML. */
  note?: string;
  model: string;
  /** Nodos y textos que la IA leyó para proponer esto. */
  basedOn: Iri[];
  status: 'pending' | 'accepted' | 'edited' | 'discarded';
  resolvedAt?: IsoDateTime;
}

// ───────────────────────── Cartógrafa (D48) ─────────────────────────

export interface Cartographer {
  /** Propone enlaces entre un nodo y otros del territorio. */
  suggestLinks(around: NodeId, limit: number): Promise<SuggestionNode[]>;
  /** Propone un cambio al código del mundo como parche revisable (D12). */
  suggestWorldPatch(request: string): Promise<SuggestionNode>;
  /** Propone una ruta entre dos nodos lejanos (X10 de `propuestas.md`; fuera de la v1). */
  suggestRoute?(from: NodeId, to: NodeId): Promise<SuggestionNode[]>;
}

/** Aplicar una sugerencia aceptada es un acto de la persona: aquí no hay IA. */
export type AcceptSuggestion = (
  suggestion: SuggestionNode,
  edited: Proposal | null,
  now: IsoDateTime,
) => { writes: string[]; suggestion: SuggestionNode };
