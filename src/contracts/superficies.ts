/**
 * Contrato de superficies e intenciones (D90). ADR: 0025.
 *
 * Una superficie es un aparato con su forma de mostrar y de recibir: la web, el teléfono,
 * la terminal y, más adelante, unas gafas. Reglas que este archivo fija:
 * - El núcleo no sabe de pantallas. Toda superficie pide lo mismo: una intención.
 * - Todo lo que se muestra tiene una forma breve que cabe en un vistazo o en una frase dicha en voz alta.
 * - Ninguna superficie puede más que otra: las reglas contra la hipnosis (D38) valen en todas.
 */

import type { Iri, Lang, NodeId } from './datos';
import type { ItemRef, Why } from './feed';
import type { OpenedEnvelope } from './red';

export interface SurfaceCapabilities {
  /** `glance`: una línea a la vez (un reloj, unas gafas). `none`: solo voz. */
  screen: 'full' | 'small' | 'glance' | 'none';
  input: ('keys' | 'touch' | 'voice' | 'camera' | 'share')[];
  /** Puede abrir una carpeta o un archivo del equipo. */
  files: boolean;
}

export interface Surface {
  readonly id: 'web' | 'mobile' | 'cli' | 'glasses' | (string & {});
  readonly capabilities: SurfaceCapabilities;
}

/** Lo que una persona puede pedir desde cualquier superficie. */
export type Intent =
  | { type: 'capture'; url?: string; text?: string; file?: Blob; note?: string }
  | { type: 'write'; title?: string; body: string }
  | { type: 'read-edition'; recipe?: NodeId; page?: number }
  | { type: 'retain'; ref: ItemRef }
  | { type: 'respond'; to: Iri; rel: string; text?: string }
  | { type: 'open-envelope'; input: Blob | string }
  | { type: 'workshop'; action: 'open' | 'close'; make?: NodeId }
  | { type: 'backup-status' };

/** La forma breve de cualquier cosa: sirve a un lector de pantalla, a una voz y a un vistazo. */
export interface Brief {
  title: string;
  /** Una línea. */
  line: string;
  /** El porqué, también en una línea. */
  why?: string;
  lang?: Lang;
}

export type IntentResult =
  | { ok: true; briefs: Brief[]; refs?: ItemRef[]; why?: Why[]; envelope?: OpenedEnvelope }
  | { ok: false; reason: 'locked' | 'not-found' | 'offline' | 'denied' | 'unsupported'; brief: Brief };

/** Lo implementa el núcleo una sola vez. Cada superficie lo llama y pinta el resultado a su manera. */
export interface Intents {
  handle(intent: Intent, surface: Surface): Promise<IntentResult>;
}
