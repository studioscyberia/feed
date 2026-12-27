/**
 * El espejo sellado (ADR 0028, D62, D95, D59): un `Store` que guarda cada archivo del perfil
 * cifrado y con un nombre que no dice nada, encima de cualquier otro almacén (hoy el de GitHub).
 * Para el resto de la app es un almacén normal: lista, lee y escribe archivos con su ruta de
 * siempre. Lo que ve quien guarda los bytes (GitHub) es esto:
 *
 * ```
 * rz-sync.json         formato, versión y la semilla cifrada con tu frase (la misma caja del llavero)
 * i.age                el índice: ruta → nombre opaco, huella y tamaño. Cifrado.
 * o/3f/9c04…e1.age     un archivo del perfil, cifrado con age (en texto). Su nombre sale de un HMAC de la ruta.
 * ```
 *
 * - **Cada archivo por separado.** Sincronizar sube solo los que cambiaron, y el historial del
 *   repositorio crece con lo que haces, no con el tamaño del perfil.
 * - **Nombres opacos.** No aparecen fuentes, títulos ni fechas, ni en las rutas ni en el contenido.
 * - **El índice** da la huella de cada archivo sin descargarlo (el plan de sincronización la
 *   necesita para comparar) y se escribe con el mismo lote que los archivos, así que nunca
 *   describe algo que no está.
 * - **Formato age, destinatario secreto.** Cualquier herramienta age abre un archivo con la
 *   identidad. La llave pública no se publica: sin ella, quien pueda escribir en el repositorio
 *   no puede fabricar archivos que la app acepte (age cifra, pero no autentica a quien escribe).
 *
 * Lo que sigue viendo quien guarda los bytes: cuántos archivos hay, su tamaño aproximado y cuándo
 * cambió cada uno. Ver ADR 0028.
 */
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { Decrypter, Encrypter, armor } from 'age-encryption';
import type { Etag, Keyring, Passphrase, SealedBox, Store, StoreCapabilities, StoreEntry, StoreError, StorePath, WriteOp } from '../contracts';
import { sha256Of } from '../core/canonical';
import { open as openBox } from '../identity/keyring';
import { StoreFailure } from './errors';
import { deriveSyncKeys, type SyncKeys } from './keys';

const BOOTSTRAP = 'rz-sync.json';
const INDEX = 'i.age';
const SCHEMA = 1;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

interface IndexEntry {
  /** Dónde está el archivo en el espejo. */
  name: string;
  etag: Etag;
  size: number;
}

interface Index {
  v: typeof SCHEMA;
  files: Record<StorePath, IndexEntry>;
}

interface Bootstrap {
  format: 'rz-sync';
  version: typeof SCHEMA;
  /** La semilla cifrada con la frase: la caja de `keyring.json`. Con ella, en un aparato nuevo, la frase basta. */
  sealedSeed: SealedBox;
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** El nombre de un archivo en el espejo: no se puede deducir la ruta, pero la misma ruta da siempre el mismo. */
export function objectName(nameKey: Uint8Array, path: StorePath): string {
  const h = hex(hmac(sha256, nameKey, encoder.encode(path)).slice(0, 16));
  return `o/${h.slice(0, 2)}/${h.slice(2)}.age`;
}

export class SealedStore implements Store {
  readonly kind = 'sealed';
  readonly capabilities: StoreCapabilities;
  private cache: { etag: Etag | null; index: Index } | null = null;

  constructor(
    private readonly inner: Store,
    private readonly keys: SyncKeys,
  ) {
    this.capabilities = {
      atomicBatch: inner.capabilities.atomicBatch,
      conditionalWrite: true,
      // El historial lo guarda quien aloja los bytes, pero cifrado y sin rutas: esta capa no lo expone.
      versions: false,
      watch: false,
      evictable: inner.capabilities.evictable,
      ...(inner.capabilities.maxFileBytes ? { maxFileBytes: inner.capabilities.maxFileBytes } : {}),
    };
  }

  /** En texto (armadura de age): así el espejo puede recibir un lote de archivos en una sola petición. */
  private async encrypt(data: Uint8Array): Promise<Uint8Array> {
    const e = new Encrypter();
    e.addRecipient(this.keys.recipient);
    return encoder.encode(armor.encode(await e.encrypt(data)));
  }

  private async decrypt(data: Uint8Array, what: string): Promise<Uint8Array> {
    const d = new Decrypter();
    d.addIdentity(this.keys.identity);
    try {
      return await d.decrypt(armor.decode(decoder.decode(data)));
    } catch {
      throw new StoreFailure({ code: 'corrupt', message: `No se pudo descifrar ${what}: dañado, o de otro perfil.` });
    }
  }

  /** El índice, con la huella del archivo que lo guarda (para escribirlo solo si nadie lo cambió). */
  private async loadIndex(): Promise<{ etag: Etag | null; index: Index }> {
    const stat = await this.inner.stat(INDEX);
    if (!stat) return { etag: null, index: { v: SCHEMA, files: {} } };
    if (this.cache?.etag === stat.etag) return this.cache;
    const bytes = await this.inner.read(INDEX);
    if (!bytes) return { etag: null, index: { v: SCHEMA, files: {} } };
    let index: Index;
    try {
      index = JSON.parse(decoder.decode(await this.decrypt(bytes, 'el índice'))) as Index;
    } catch (error) {
      if (error instanceof StoreFailure) throw error;
      throw new StoreFailure({ code: 'corrupt', message: 'El índice de la copia está dañado.' });
    }
    if (index.v !== SCHEMA) throw new StoreFailure({ code: 'unsupported', message: 'La copia viene de una versión más nueva de la app.' });
    this.cache = { etag: stat.etag, index };
    return this.cache;
  }

  async read(path: StorePath): Promise<Uint8Array | null> {
    const { index } = await this.loadIndex();
    const entry = index.files[path];
    if (!entry) return null;
    const bytes = await this.inner.read(entry.name);
    if (!bytes) throw new StoreFailure({ code: 'corrupt', path, message: `Falta un archivo de la copia (${path}).` });
    const plain = await this.decrypt(bytes, path);
    if (sha256Of(plain) !== entry.etag) throw new StoreFailure({ code: 'corrupt', path, message: `El archivo ${path} no coincide con el índice.` });
    return plain;
  }

  async stat(path: StorePath): Promise<StoreEntry | null> {
    const entry = (await this.loadIndex()).index.files[path];
    return entry ? { path, size: entry.size, etag: entry.etag } : null;
  }

  async *list(prefix: StorePath): AsyncIterable<StoreEntry> {
    const { index } = await this.loadIndex();
    for (const path of Object.keys(index.files).sort()) {
      const entry = index.files[path]!;
      if (path.startsWith(prefix)) yield { path, size: entry.size, etag: entry.etag };
    }
  }

  async apply(ops: WriteOp[], note?: string): Promise<{ applied: StoreEntry[]; failed?: StoreError }> {
    if (ops.length === 0) return { applied: [] };
    let loaded: { etag: Etag | null; index: Index };
    try {
      loaded = await this.loadIndex();
    } catch (error) {
      if (error instanceof StoreFailure) return { applied: [], failed: error.error };
      throw error;
    }
    const files: Record<StorePath, IndexEntry> = { ...loaded.index.files };
    const puts = new Map<string, Uint8Array>();
    const replaced = new Set<string>();
    const applied: StoreEntry[] = [];

    for (const op of ops) {
      const have = files[op.path];
      if (op.ifMatch !== undefined && (have?.etag ?? null) !== op.ifMatch) return { applied: [], failed: { code: 'conflict', path: op.path, message: 'El archivo cambió' } };
      if (op.op === 'delete') {
        if (!have) return { applied: [], failed: { code: 'not-found', path: op.path, message: 'No existe' } };
        delete files[op.path];
        replaced.add(have.name);
        continue;
      }
      const name = objectName(this.keys.nameKey, op.path);
      const entry: IndexEntry = { name, etag: sha256Of(op.data), size: op.data.length };
      files[op.path] = entry;
      puts.set(name, await this.encrypt(op.data));
      applied.push({ path: op.path, size: entry.size, etag: entry.etag });
    }
    // Un archivo borrado y vuelto a escribir en el mismo lote conserva su nombre: no se borra.
    const stillUsed = new Set(Object.values(files).map((e) => e.name));
    const deletes: WriteOp[] = [...replaced].filter((name) => !stillUsed.has(name)).sort().map((name) => ({ op: 'delete', path: name }));

    const index: Index = { v: SCHEMA, files };
    const indexBytes = await this.encrypt(encoder.encode(JSON.stringify(index)));
    // Primero los archivos, después el índice y al final los borrados: si algo se corta, el índice
    // no describe nada que no esté, y lo que sobra es solo un archivo sin dueño.
    const objects: WriteOp[] = [...puts].map(([path, data]) => ({ op: 'put', path, data }));
    const result = await this.inner.apply([...objects, { op: 'put', path: INDEX, data: indexBytes, ifMatch: loaded.etag }, ...deletes], note);
    if (result.failed) return { applied: [], failed: result.failed };
    const written = result.applied.find((e) => e.path === INDEX);
    this.cache = written ? { etag: written.etag, index } : null;
    return { applied };
  }
}

// ───────────────────────── Crear y abrir el espejo ─────────────────────────

async function readBootstrap(inner: Store): Promise<Bootstrap | null> {
  const bytes = await inner.read(BOOTSTRAP);
  if (!bytes) return null;
  try {
    const parsed = JSON.parse(decoder.decode(bytes)) as Partial<Bootstrap>;
    if (parsed.format !== 'rz-sync' || !parsed.sealedSeed) throw new Error('formato');
    if (parsed.version !== SCHEMA) throw new StoreFailure({ code: 'unsupported', message: 'La copia viene de una versión más nueva de la app.' });
    return parsed as Bootstrap;
  } catch (error) {
    if (error instanceof StoreFailure) throw error;
    throw new StoreFailure({ code: 'corrupt', message: 'Este repositorio no es una copia de este programa.' });
  }
}

/**
 * Abre la copia que ya existe en `inner` con la frase: la caja de la semilla está en claro en
 * `rz-sync.json` (cifrada con la frase) y de ella salen las llaves. Es lo que hace un aparato
 * nuevo: solo necesita el acceso al repositorio y la frase.
 */
export async function openSealedMirror(inner: Store, passphrase: Passphrase): Promise<SealedStore> {
  const boot = await readBootstrap(inner);
  if (!boot) throw new StoreFailure({ code: 'not-found', message: 'Este repositorio todavía no tiene una copia sellada.' });
  const seed = await openBox(boot.sealedSeed, passphrase);
  return new SealedStore(inner, await deriveSyncKeys(seed));
}

/**
 * Prepara `inner` como espejo sellado del perfil de `keyring` (el primer aparato). Si ya había
 * una copia, la abre, pero solo si es de la misma semilla: no mezcla dos perfiles en un repositorio.
 */
export async function createSealedMirror(inner: Store, keyring: Keyring, passphrase: Passphrase): Promise<SealedStore> {
  const seed = await openBox(keyring.sealedSeed, passphrase);
  const keys = await deriveSyncKeys(seed);
  const existing = await readBootstrap(inner);
  const store = new SealedStore(inner, keys);
  if (existing) {
    const theirs = await openBox(existing.sealedSeed, passphrase).catch(() => null);
    if (!theirs || hex(theirs) !== hex(seed)) throw new StoreFailure({ code: 'denied', message: 'Este repositorio ya guarda la copia de otro perfil.' });
    return store;
  }
  const boot: Bootstrap = { format: 'rz-sync', version: SCHEMA, sealedSeed: keyring.sealedSeed };
  const r = await inner.apply([{ op: 'put', path: BOOTSTRAP, data: encoder.encode(`${JSON.stringify(boot, null, 2)}\n`), ifMatch: null }], 'sync');
  if (r.failed) throw new StoreFailure(r.failed);
  return store;
}

