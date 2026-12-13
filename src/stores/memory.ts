/**
 * Almacén en memoria (D59, ADR 0001): la copia de trabajo de la app y el doble de pruebas.
 * Cumple el contrato `Store`: escritura condicional con `ifMatch` y lotes atómicos.
 */
import type { Store, StoreCapabilities, StoreEntry, StoreError, WriteOp, StorePath } from '../contracts';
import { sha256Of } from '../core/canonical';

export function isSafePath(path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('\\') || path.includes('\0')) return false;
  return path.split('/').every((seg) => seg !== '' && seg !== '.' && seg !== '..');
}

export class MemoryStore implements Store {
  readonly kind = 'memory';
  readonly capabilities: StoreCapabilities = { atomicBatch: true, conditionalWrite: true, versions: false, watch: false, evictable: true };
  private files = new Map<StorePath, { data: Uint8Array; modified: string }>();
  private readonly listeners = new Set<() => void>();
  /** Cuenta los lotes aplicados: sirve para saber si hay algo sin guardar en la maleta. */
  version = 0;

  constructor(private readonly clock: () => string = () => new Date().toISOString()) {}

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  snapshot(): MemoryStore {
    const snapshot = new MemoryStore(this.clock);
    // Los lotes reemplazan el mapa y las lecturas copian los bytes.
    snapshot.files = this.files;
    snapshot.version = this.version;
    return snapshot;
  }

  private changed(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  /** Suelta todo lo que hay en la copia de trabajo. */
  wipe(): void {
    this.files = new Map();
    this.changed();
  }

  async read(path: StorePath): Promise<Uint8Array | null> {
    const f = this.files.get(path);
    return f ? f.data.slice() : null;
  }

  async stat(path: StorePath): Promise<StoreEntry | null> {
    const f = this.files.get(path);
    return f ? { path, size: f.data.length, etag: sha256Of(f.data), modified: f.modified } : null;
  }

  async *list(prefix: StorePath): AsyncIterable<StoreEntry> {
    for (const path of [...this.files.keys()].sort()) {
      if (path.startsWith(prefix)) yield (await this.stat(path))!;
    }
  }

  async apply(ops: WriteOp[]): Promise<{ applied: StoreEntry[]; failed?: StoreError }> {
    // Primero se comprueba todo: el lote entra completo o no entra.
    const staged = new Map(this.files);
    for (const op of ops) {
      if (!isSafePath(op.path)) return { applied: [], failed: { code: 'denied', path: op.path, message: 'Ruta no permitida' } };
      const current = staged.get(op.path);
      if (op.ifMatch !== undefined) {
        const have = current ? sha256Of(current.data) : null;
        if (have !== op.ifMatch) return { applied: [], failed: { code: 'conflict', path: op.path, message: 'El archivo cambió' } };
      }
      if (op.op === 'put') staged.set(op.path, { data: op.data.slice(), modified: this.clock() });
      else if (current) staged.delete(op.path);
      else return { applied: [], failed: { code: 'not-found', path: op.path, message: 'No existe' } };
    }
    this.files = staged;
    if (ops.length > 0) this.changed();
    const applied: StoreEntry[] = [];
    for (const op of ops) {
      const e = op.op === 'put' ? await this.stat(op.path) : null;
      if (e) applied.push(e);
    }
    return { applied };
  }
}

/** Atajos de uso común; devuelven valores, no lanzan por fallos esperados. */
export async function putFile(store: Store, path: string, data: Uint8Array | string): Promise<void> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const r = await store.apply([{ op: 'put', path, data: bytes }]);
  if (r.failed) throw new Error(`${r.failed.code}: ${r.failed.message}`);
}

export async function readText(store: Store, path: string): Promise<string | null> {
  const b = await store.read(path);
  return b ? new TextDecoder().decode(b) : null;
}

export async function listPaths(store: Store, prefix: string): Promise<string[]> {
  const out: string[] = [];
  for await (const e of store.list(prefix)) out.push(e.path);
  return out;
}
