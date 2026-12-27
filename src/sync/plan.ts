/**
 * El plan de sincronización (ADR 0008, 0028; D59, D62): una función pura que, dadas la lista de
 * archivos de este aparato, la del espejo y la **base** (lo que había en ambos tras la última
 * sincronización), dice qué hay que copiar, borrar o unir. No toca nada: aplicarlo es aparte
 * (`run.ts`) y se puede repetir sin daño.
 *
 * Tres lados porque con dos no se distingue «lo borré aquí» de «lo creó el otro»:
 *
 * | Local | Remoto | Qué pasó | Plan |
 * |---|---|---|---|
 * | igual | igual | nada | nada |
 * | cambió | igual a la base | solo aquí | copiar al espejo (o borrar allí) |
 * | igual a la base | cambió | solo allá | copiar aquí (o borrar aquí) |
 * | borrado | cambió | borré y el otro editó | **gana el cambio**: vuelve el archivo |
 * | cambió | borrado | editó y el otro borró | **gana el cambio**: se vuelve a subir |
 * | cambió | cambió distinto, archivo de líneas | los dos escribieron | unir las líneas |
 * | cambió | cambió distinto, cualquier otro | los dos escribieron | conservar las dos versiones |
 *
 * Propiedad que se prueba con datos al azar: ninguna versión escrita desde la última
 * sincronización desaparece (`plan.test.ts`).
 */
import type { Etag, MirrorScope, StoreEntry, StorePath, SyncBase, SyncOp, SyncPlan } from '../contracts';
import { isLinesFile } from './lines';

/**
 * Qué parte del perfil viaja entre los aparatos de la misma persona. Todo lo que ella hace o
 * guarda; lo que es de cada aparato se queda en él:
 * - `.rz/`: estado local (nunca se copia).
 * - `feed/state/`: lo que cada aparato recuerda de sus propias lecturas (huella de la última
 *   respuesta, qué claves ya vio). Cada aparato lo reconstruye, y el sedimento no se duplica
 *   porque sus líneas se unen por clave. Sincronizarlo chocaría en casi cada lectura (C06).
 * - `plugins/` y `envelopes/`: permisos y sobres a medio abrir, que son de cada aparato.
 */
export const DEVICE_SYNC_SCOPE: MirrorScope = {
  prefixes: [
    'profile.json',
    'keyring.json',
    'AGENTS.md',
    'vocabulary/',
    'territory/',
    'sediment/',
    'humus/',
    'feed/sources/',
    'feed/recipes/',
    'feed/acts/',
    'world/',
    'suggestions/',
    'conflicts/',
  ],
};

const LOCAL_ONLY_PREFIX = '.rz/';

const FEED_PREFIXES = ['sediment/', 'feed/'];
const PUBLIC_PREFIXES = ['world/current/'];

function under(path: StorePath, prefixes: readonly string[]): boolean {
  return prefixes.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));
}

/** ¿Este archivo entra en el espejo? Lo local nunca, sea cual sea el alcance. */
export function inScope(path: StorePath, scope: MirrorScope): boolean {
  if (path.startsWith(LOCAL_ONLY_PREFIX)) return false;
  if (scope === 'all') return true;
  if (scope === 'sediment-and-feed') return under(path, FEED_PREFIXES);
  if (scope === 'public-only') return under(path, PUBLIC_PREFIXES);
  return under(path, scope.prefixes);
}

export interface PlanOptions {
  /** Id del espejo, para el plan. */
  mirror?: string;
  /** Cómo se llama el otro lado (el espejo o el aparato que escribió ahí). Va en el nombre de la copia de un choque. */
  remoteName?: string;
}

/**
 * Dónde queda la versión del otro lado cuando los dos cambiaron el mismo archivo. Va en una
 * carpeta aparte y con la misma ruta dentro, para que restaurarla sea moverla de vuelta, y para
 * que ningún lector de `feed/sources/` o `sediment/` la tome por un archivo vivo (un `.json` al
 * lado del original contaría la fuente dos veces). Lleva la huella: dos choques del mismo
 * archivo no se pisan entre sí, y repetir el mismo choque da la misma ruta.
 */
export function conflictPath(path: StorePath, remoteName: string, remoteEtag: Etag): StorePath {
  const label = remoteName.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'otro';
  const short = remoteEtag.replace(/^[a-z0-9]+[-:]/, '').slice(0, 8);
  return `conflicts/${label}-${short}/${path}`;
}

/** Pura: las mismas tres listas dan el mismo plan. */
export function planSync(
  local: readonly StoreEntry[],
  remote: readonly StoreEntry[],
  base: SyncBase,
  scope: MirrorScope,
  opts: PlanOptions = {},
): SyncPlan {
  const l = new Map<StorePath, Etag>();
  const r = new Map<StorePath, Etag>();
  for (const e of local) if (inScope(e.path, scope)) l.set(e.path, e.etag);
  for (const e of remote) if (inScope(e.path, scope)) r.set(e.path, e.etag);

  const paths = new Set<StorePath>([...l.keys(), ...r.keys(), ...Object.keys(base).filter((p) => inScope(p, scope))]);
  const ops: SyncOp[] = [];
  const conflicts: SyncPlan['conflicts'] = [];

  for (const path of [...paths].sort()) {
    const L = l.get(path) ?? null;
    const R = r.get(path) ?? null;
    if (L === R) continue;
    const B = base[path] ?? null;
    const localChanged = L !== B;
    const remoteChanged = R !== B;

    if (!remoteChanged) {
      // Solo cambió este aparato (L ≠ B porque L ≠ R = B).
      ops.push(L === null ? { op: 'delete-remote', path } : { op: 'copy-to-remote', path });
    } else if (!localChanged) {
      ops.push(R === null ? { op: 'delete-local', path } : { op: 'copy-to-local', path });
    } else if (L === null) {
      // Borré aquí y el otro cambió el archivo: gana el cambio.
      ops.push({ op: 'copy-to-local', path });
    } else if (R === null) {
      // Cambié aquí y el otro lo borró: gana el cambio.
      ops.push({ op: 'copy-to-remote', path });
    } else if (isLinesFile(path)) {
      ops.push({ op: 'merge-lines', path });
    } else {
      ops.push({ op: 'keep-both', path, conflictPath: conflictPath(path, opts.remoteName ?? 'otro', R) });
      conflicts.push({ path, local: L, remote: R, base: base[path] ?? null });
    }
  }
  return { mirror: opts.mirror ?? '', ops, conflicts };
}
