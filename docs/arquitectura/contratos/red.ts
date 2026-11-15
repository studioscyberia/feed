/**
 * Contrato de red (D27, D68). ADR: 0012.
 *
 * Reglas que este archivo fija:
 * - La v1 trae un solo adaptador: la red cero, que lee carpetas estáticas de otros mundos.
 * - El contrato ya nombra lo que traerá la fase de red (avisos, mensajes, grupos) como capacidades
 *   que un adaptador declara. Añadir Nostr u otro es añadir un adaptador, no reescribir.
 * - Todo lo que llega de la red se verifica antes de usarse, y entra como sedimento.
 */

import type { Did, Iri, IsoDateTime, NodeBase, Proof, SedimentItem } from './datos';
import type { PublicCitation } from './feed';
import type { PublicManifest } from './mundo';
import type { IdentityDocument } from './perfil';

/** Lo que un adaptador de red sabe hacer. La red cero solo lee. */
export interface NetworkCapabilities {
  /** Leer lo público de otros. */
  read: boolean;
  /** Publicar por un canal propio (la red cero publica con el publicador, no por aquí). */
  publish: boolean;
  /** Avisar a alguien que no te sigue. */
  notify: boolean;
  /** Mensajes privados entre perfiles (D52). */
  direct: boolean;
  /** Espacios de grupo (D29, D53). */
  groups: boolean;
  /** Funciona dentro de un navegador sin servidor propio. */
  browser: boolean;
}

/** Dirección de otro mundo: su URL en la red cero; otros adaptadores usarán otras formas. */
export type WorldAddress = string;

export interface SignedNode {
  node: NodeBase & Record<string, unknown>;
  proofs: Proof[];
}

export interface VerifiedNode extends SignedNode {
  /** Facetas cuyas pruebas se verificaron. Vacío: no se pudo verificar nada. */
  verifiedBy: Did[];
  /** La faceta figura como vigente en el documento de identidad del mundo. */
  current: boolean;
}

export interface ResolvedWorld {
  address: WorldAddress;
  manifest: PublicManifest;
  identity: IdentityDocument;
  fetchedAt: IsoDateTime;
}

export type NetworkErrorCode = 'not-a-world' | 'cors' | 'offline' | 'bad-signature' | 'too-new' | 'unavailable';

export interface NetworkAdapter {
  readonly id: 'static' | (string & {});
  readonly capabilities: NetworkCapabilities;
  /** ¿Hay un mundo en esta dirección? */
  resolve(address: WorldAddress): Promise<ResolvedWorld>;
  /** Trae lo público que cambió desde `since`, ya verificado. */
  read(world: ResolvedWorld, since: IsoDateTime | null): AsyncIterable<VerifiedNode>;
  /** Solo si `capabilities.publish`. */
  publish?(nodes: SignedNode[]): Promise<void>;
  /** Solo si `capabilities.notify` o `capabilities.direct`. Fase de red. */
  send?(to: Did, payload: SignedNode): Promise<void>;
  /** Solo si `capabilities.notify` o `capabilities.direct`. Fase de red. */
  inbox?(since: IsoDateTime | null): AsyncIterable<VerifiedNode>;
}

/** Un nodo público ajeno entra al perfil como sedimento: caduca si la persona no lo retiene (D60). */
export type ToSediment = (node: VerifiedNode, world: ResolvedWorld, now: IsoDateTime) => SedimentItem;

// ───────────────────────── Convergencias (D68) ─────────────────────────

/** Una URI que citan varios de los mundos que sigues, o uno de ellos y tú. */
export interface Convergence {
  uri: Iri;
  /** Quién la cita. Siempre relativo a tu posición: nunca un conteo global. */
  citedBy: { world: WorldAddress; node: Iri }[];
  mine: Iri[];
  /** Peso ya corregido en contra de lo muy citado. No se muestra como número. */
  weight: number;
}

/** Pura. `alpha` castiga las URI que cita casi todo el mundo (los concentradores). */
export type FindConvergences = (
  followed: readonly PublicCitation[],
  mine: readonly { node: Iri; cites: Iri }[],
  alpha: number,
) => Convergence[];

// ───────────────────────── Sobres (D88) ─────────────────────────

/**
 * Un sobre lleva nodos firmados por cualquier canal: un archivo adjunto, un enlace, un código.
 * No hay bandeja automática: un sobre solo entra si la persona lo abre.
 */
export interface Envelope {
  format: 'rz-envelope';
  schema: 1;
  created: IsoDateTime;
  kind: 'reply' | 'quote' | 'guest-mark' | 'world-submission' | 'recipe' | 'template';
  /** Faceta que dice enviarlo. Solo se muestra si alguna prueba lo confirma. */
  from?: Did;
  to?: WorldAddress;
  nodes: SignedNode[];
  note?: string;
}

export interface OpenedEnvelope {
  envelope: Envelope;
  verified: VerifiedNode[];
  /** `true` si ninguna prueba es válida: se muestra como anónimo, nunca con el nombre que dice traer. */
  anonymous: boolean;
  problems: ('too-large' | 'bad-format' | 'bad-signature' | 'too-new')[];
}

export interface EnvelopeCodec {
  /** `link` es `null` si el sobre no cabe en un enlace. */
  pack(envelope: Envelope): Promise<{ file: Blob; link: string | null }>;
  /** Abre y verifica sin escribir nada. Lo abierto entra como sedimento si la persona lo acepta. */
  open(input: Blob | string): Promise<OpenedEnvelope>;
}

// ───────────────────────── Anillos, posadas y vecindarios (D87, D89) ─────────────────────────

/**
 * Un anillo es una lista compartida de mundos. Una posada es un anillo cuyo cuidador además los aloja.
 * Hay muchos y ninguno es obligatorio.
 */
export interface Ring {
  schema: 1;
  title: string;
  /** Quien lo cuida. En una posada, quien aloja. */
  keeper?: Did;
  /** `true` si el cuidador aloja los mundos: es una posada. */
  hosts: boolean;
  /** Reglas publicadas del anillo (D53). */
  rules?: string;
  members: { address: WorldAddress; did?: Did; added: IsoDateTime }[];
}

/** Un mundo que siguen tus vecinos y tú no. Siempre con la ruta por la que llegó. */
export interface Neighbor {
  address: WorldAddress;
  via: WorldAddress[];
  /** Peso corregido en contra de los mundos que casi todos siguen. No se muestra como número. */
  weight: number;
}

/** Pura. Mundos a los que se llega por los que siguen tus vecinos, sin directorio central. */
export type FindNeighbors = (followed: readonly ResolvedWorld[], alpha: number) => Neighbor[];
