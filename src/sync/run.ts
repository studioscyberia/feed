/**
 * Aplicar el plan (ADR 0008, 0028): une un almacén local con un espejo y devuelve la nueva base.
 *
 * Orden: primero lo local, después el espejo. Cada operación del plan es **idempotente**: si algo
 * se corta a medias, la siguiente sincronización vuelve a planificar sobre lo que quedó y termina
 * el trabajo sin duplicar ni pisar nada. Si alguien escribió mientras tanto (otro aparato en el
 * espejo, o la persona aquí), el almacén lo dice con `conflict` y se vuelve a empezar desde las
 * listas, hasta `maxAttempts` veces.
 *
 * El espejo es un `Store`: puede ser una carpeta, otra copia en memoria o el espejo sellado de
 * GitHub (`sealed-store.ts`). Este archivo no sabe cuál.
 */
import type { Etag, MirrorScope, Store, StoreEntry, StoreError, StorePath, SyncBase, SyncPlan, SyncResult, WriteOp } from '../contracts';
import { sha256Of } from '../core/canonical';
import { inScope, planSync } from './plan';
import { StoreFailure } from './errors';
import { mergeLines } from './lines';

export class ProfileMismatchError extends Error {
  constructor() {
    super('Este aparato y el espejo tienen perfiles distintos. Para unirlos, abre primero el del espejo en este aparato.');
    this.name = 'ProfileMismatchError';
  }
}

export interface SyncRunOptions {
  mirror: string;
  scope: MirrorScope;
  /** Lo que había en ambos lados tras la última sincronización (`.rz/sync/<espejo>.json`). Vacío la primera vez. */
  base: SyncBase;
  /** Cómo se llama el aparato dueño del espejo, para nombrar las copias de un choque. */
  remoteName?: string;
  maxAttempts?: number;
  /** Mensaje del lote en el espejo. Sin datos de la persona: GitHub lo ve. */
  note?: string;
}

export interface SyncRun {
  result: SyncResult;
  plan: SyncPlan;
}

async function listAll(store: Store): Promise<StoreEntry[]> {
  const out: StoreEntry[] = [];
  for await (const e of store.list('')) out.push(e);
  return out;
}

const MANIFEST = 'profile.json';

function profileIdOf(bytes: Uint8Array | null): string | null {
  if (!bytes) return null;
  try {
    const id = (JSON.parse(new TextDecoder().decode(bytes)) as { id?: unknown }).id;
    return typeof id === 'string' ? id : null;
  } catch {
    return null;
  }
}

/** Una operación no pudo seguir porque el almacén cambió mientras se planificaba. */
class Stale extends Error {}

/** Una corrida que no pudo terminar: la base queda como estaba, para que la siguiente reintente. */
function failed(o: SyncRunOptions, error: StoreError): SyncRun {
  return { plan: { mirror: o.mirror, ops: [], conflicts: [] }, result: { mirror: o.mirror, applied: 0, conflicts: 0, error, newBase: o.base } };
}

async function attempt(local: Store, remote: Store, o: SyncRunOptions): Promise<SyncRun | StoreError> {
  const localList = await listAll(local);
  const remoteList = await listAll(remote);
  const l = new Map(localList.map((e) => [e.path, e.etag]));
  const r = new Map(remoteList.map((e) => [e.path, e.etag]));

  if (inScope(MANIFEST, o.scope) && l.has(MANIFEST) && r.has(MANIFEST) && l.get(MANIFEST) !== r.get(MANIFEST)) {
    const a = profileIdOf(await local.read(MANIFEST));
    const b = profileIdOf(await remote.read(MANIFEST));
    if (a && b && a !== b) throw new ProfileMismatchError();
  }

  const plan = planSync(localList, remoteList, o.base, o.scope, { mirror: o.mirror, ...(o.remoteName ? { remoteName: o.remoteName } : {}) });

  const read = async (store: Store, path: StorePath): Promise<Uint8Array> => {
    const bytes = await store.read(path);
    if (!bytes) throw new Stale();
    return bytes;
  };

  // Una sola operación por ruta y por lado: si dos operaciones del plan caen en la misma ruta
  // (una copia de choque que la persona había borrado y vuelve a hacer falta), manda la última.
  const localOps = new Map<StorePath, WriteOp>();
  const remoteOps = new Map<StorePath, WriteOp>();
  const final = new Map<StorePath, Etag | null>();
  const putLocal = (path: StorePath, data: Uint8Array) => localOps.set(path, { op: 'put', path, data, ifMatch: l.get(path) ?? null });
  const putRemote = (path: StorePath, data: Uint8Array) => remoteOps.set(path, { op: 'put', path, data, ifMatch: r.get(path) ?? null });
  const copies: { conflictPath: StorePath; theirs: Uint8Array; source: Etag | null }[] = [];

  try {
    for (const op of plan.ops) {
      switch (op.op) {
        case 'copy-to-remote':
          putRemote(op.path, await read(local, op.path));
          final.set(op.path, l.get(op.path) ?? null);
          break;
        case 'copy-to-local':
          putLocal(op.path, await read(remote, op.path));
          final.set(op.path, r.get(op.path) ?? null);
          break;
        case 'delete-remote':
          remoteOps.set(op.path, { op: 'delete', path: op.path, ifMatch: r.get(op.path)! });
          final.set(op.path, null);
          break;
        case 'delete-local':
          localOps.set(op.path, { op: 'delete', path: op.path, ifMatch: l.get(op.path)! });
          final.set(op.path, null);
          break;
        case 'merge-lines': {
          const mine = await read(local, op.path);
          const theirs = await read(remote, op.path);
          const merged = mergeLines(mine, theirs);
          const etag = sha256Of(merged);
          if (etag !== l.get(op.path)) putLocal(op.path, merged);
          if (etag !== r.get(op.path)) putRemote(op.path, merged);
          final.set(op.path, etag);
          break;
        }
        case 'keep-both': {
          // La versión de este aparato se queda en su sitio y sube; la del otro lado queda a salvo
          // en `conflicts/`, en los dos lados, antes de que nada la pise.
          const mine = await read(local, op.path);
          const theirs = await read(remote, op.path);
          copies.push({ conflictPath: op.conflictPath, theirs, source: r.get(op.path) ?? null });
          putRemote(op.path, mine);
          final.set(op.path, l.get(op.path) ?? null);
          break;
        }
      }
    }
    // Las copias de los choques van al final: ninguna operación de arriba puede deshacerlas.
    for (const c of copies) {
      for (const [ops, have] of [[localOps, l], [remoteOps, r]] as const) {
        const pending = ops.get(c.conflictPath);
        if (pending?.op === 'put') continue;
        if (!pending && have.get(c.conflictPath) === c.source) continue;
        const put: WriteOp = { op: 'put', path: c.conflictPath, data: c.theirs, ifMatch: have.get(c.conflictPath) ?? null };
        ops.set(c.conflictPath, put);
      }
      final.set(c.conflictPath, c.source);
    }
  } catch (error) {
    if (error instanceof Stale) return { code: 'conflict', message: 'Un archivo cambió mientras se sincronizaba.' };
    throw error;
  }

  if (localOps.size > 0) {
    const applied = await local.apply([...localOps.values()], o.note);
    if (applied.failed) return applied.failed;
  }
  if (remoteOps.size > 0) {
    const applied = await remote.apply([...remoteOps.values()], o.note ?? 'sync');
    if (applied.failed) return applied.failed;
  }

  // La base nueva: lo que quedó igual en los dos lados. Lo de fuera del alcance no se toca.
  const newBase: SyncBase = {};
  for (const [path, etag] of Object.entries(o.base)) if (!inScope(path, o.scope)) newBase[path] = etag;
  const settled = new Map<StorePath, Etag | null>();
  for (const path of new Set([...l.keys(), ...r.keys()])) {
    if (inScope(path, o.scope)) settled.set(path, l.get(path) === r.get(path) ? (l.get(path) ?? null) : null);
  }
  for (const [path, etag] of final) settled.set(path, etag);
  for (const [path, etag] of settled) if (etag !== null) newBase[path] = etag;

  return { plan, result: { mirror: o.mirror, applied: plan.ops.length, conflicts: plan.conflicts.length, newBase } };
}

/**
 * Sincroniza una vez. Nunca lanza por un fallo del espejo (sin red, sin permiso…): lo devuelve en
 * `result.error` con la base intacta, para que la siguiente corrida reintente. Lo único que lanza
 * es `ProfileMismatchError`, porque no es un fallo transitorio sino una decisión de la persona.
 */
export async function syncOnce(local: Store, remote: Store, options: SyncRunOptions): Promise<SyncRun> {
  const attempts = options.maxAttempts ?? 3;
  let last: StoreError = { code: 'conflict', message: 'No se pudo sincronizar.' };
  for (let i = 0; i < attempts; i += 1) {
    let outcome: SyncRun | StoreError;
    try {
      outcome = await attempt(local, remote, options);
    } catch (error) {
      if (error instanceof ProfileMismatchError) throw error;
      if (error instanceof StoreFailure) return failed(options, error.error);
      return failed(options, { code: 'offline', message: error instanceof Error ? error.message : String(error) });
    }
    if ('result' in outcome) return outcome;
    last = outcome;
    if (outcome.code !== 'conflict') break;
  }
  return failed(options, last);
}

