/**
 * Contrato de plugins y de su manifiesto de permisos (D49, D67). ADR: 0017.
 *
 * Reglas que este archivo fija:
 * - En la v1 la API es interna: los módulos de fábrica la usan y declaran su manifiesto,
 *   para que el contrato se ejercite antes de abrirse a terceros.
 * - Un plugin recibe solo lo que su manifiesto pide y la persona concede.
 * - Ningún plugin recibe el firmante. Firmar es un acto de la persona (D62).
 */

import type { Lang, SchemaVersion, Sha256 } from './datos';
import type { Lens } from './feed';
import type { Connector, Importer, Transport } from './recoleccion';
import type { Store, StorePath } from './perfil';
import type { AiAdapter } from './ia';
import type { NetworkAdapter } from './red';

/**
 * Dos niveles (D49):
 * - `sandboxed`: corre aislado, sin red ni almacén. Vistas, lentes, plantillas, instrumentos del mundo.
 * - `privileged`: toca red, almacén o IA, con permisos declarados. Fuentes, almacenes, red, IA.
 */
export type PluginLevel = 'sandboxed' | 'privileged';

export type Permission =
  /** Pedir a estos servidores, y solo a estos. */
  | { kind: 'net'; hosts: string[] }
  | { kind: 'store.read'; prefixes: StorePath[] }
  | { kind: 'store.write'; prefixes: StorePath[] }
  /** Usar el adaptador de IA que la persona conectó. */
  | { kind: 'ai' }
  /** Ocupar un lugar de la interfaz. */
  | { kind: 'ui'; slots: ('view' | 'settings' | 'item-action')[] };

export type Contribution =
  | { kind: 'lens'; id: string }
  | { kind: 'connector'; id: string }
  | { kind: 'importer'; id: string }
  | { kind: 'transport'; id: string }
  | { kind: 'store'; id: string }
  | { kind: 'ai'; id: string }
  | { kind: 'network'; id: string }
  | { kind: 'view'; id: string }
  | { kind: 'template'; id: string }
  | { kind: 'world-instrument'; id: string };

export interface PluginManifest {
  schema: SchemaVersion;
  /** Nombre inverso, por ejemplo `rz.connector.feed-xml`. */
  id: string;
  name: Record<Lang, string>;
  version: string;
  /** Identificador SPDX. */
  license: string;
  level: PluginLevel;
  provides: Contribution[];
  permissions: Permission[];
  /** Hash del código. Un plugin que cambia de hash vuelve a pedir permiso (D63). */
  integrity?: Sha256;
}

/** Lo que la persona concedió. Vive en `plugins/grants.json`. */
export interface Grant {
  plugin: string;
  integrity?: Sha256;
  granted: Permission[];
  at: string;
}

/** Lo que el anfitrión entrega a un plugin privilegiado: ya recortado a sus permisos. */
export interface PluginContext {
  /** Transporte que solo llega a los servidores concedidos. */
  transport?: Transport;
  /** Almacén que solo ve los prefijos concedidos. */
  store?: Store;
  ai?: AiAdapter;
  log(level: 'info' | 'warn' | 'error', message: string): void;
}

export interface PluginModule {
  manifest: PluginManifest;
  activate(ctx: PluginContext): PluginExports;
}

export interface PluginExports {
  lenses?: Lens[];
  connectors?: Connector[];
  importers?: Importer[];
  transports?: Transport[];
  stores?: ((params: Record<string, string>) => Store)[];
  ai?: AiAdapter[];
  network?: NetworkAdapter[];
}

export interface PluginHost {
  /** Registra un módulo. Devuelve los permisos que aún no están concedidos. */
  register(mod: PluginModule): { missing: Permission[] };
  grant(plugin: string, permissions: Permission[]): void;
  revoke(plugin: string): void;
  list(): { manifest: PluginManifest; grant: Grant | null; active: boolean }[];
}
