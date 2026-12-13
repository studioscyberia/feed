/**
 * La maleta (D62, ADR 0006): el perfil entero en un solo archivo `.mundo`, que es un ZIP
 * corriente: cualquier herramienta ZIP lo abre. En esta primera versión va sin sellar (la
 * semilla y los secretos ya viajan cifrados dentro de `keyring.json`) y en una sola parte.
 *
 * `.rz/` (estado local del equipo) nunca entra. Al abrir se validan rutas y tamaños antes de
 * escribir nada: es la mínima "revisión de entrada" (amenaza 21) contra rutas que escapan de
 * la carpeta y archivos que se expanden sin fin.
 */
import { FlateErrorCode, unzipSync, zipSync, type UnzipOptions, type Zippable } from 'fflate';
import type { BundleHeader, IsoDateTime, Store, StoreEntry } from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { canonicalBytes, sha256Of } from '../core/canonical';
import { isSafePath, putFile } from './memory';

export const BUNDLE_HEADER_PATH = 'bundle.json';
export const BUNDLE_EXTENSION = '.mundo';

export interface BundleLimits {
  maxFiles: number;
  maxBytes: number;
  maxFileBytes: number;
}

/** Tres límites iniciales. TODO(human): decídelos tú (qué es "demasiado" para un perfil personal). */
export const DEFAULT_LIMITS: BundleLimits = { maxFiles: 20_000, maxBytes: 200_000_000, maxFileBytes: 50_000_000 };

/**
 * TODO(human): el filtro que decide qué rutas entran en la maleta. Ahora: todo menos el estado
 * local del equipo (`.rz/`) y cualquier archivo oculto del sistema.
 */
export function entersBundle(path: string): boolean {
  if (path.startsWith('.rz/')) return false;
  if (path === BUNDLE_HEADER_PATH) return false;
  return !path.split('/').some((seg) => seg === '.DS_Store' || seg === 'Thumbs.db');
}

export class BundleError extends Error {
  constructor(
    readonly code: 'too-large' | 'too-many-files' | 'bad-path' | 'corrupt' | 'unknown-schema',
    message: string,
  ) {
    super(message);
  }
}

export async function packBundle(store: Store, now: IsoDateTime): Promise<{ blob: Blob; header: BundleHeader; files: number }> {
  const entries: StoreEntry[] = [];
  for await (const e of store.list('')) if (entersBundle(e.path)) entries.push(e);
  const zippable: Zippable = {};
  for (const e of entries) {
    const data = await store.read(e.path);
    if (data) zippable[e.path] = [data, { level: 6, mtime: new Date(946684800000) }];
  }
  // El hash de la parte resume el contenido: lista ordenada de rutas y huellas.
  const hash = sha256Of(canonicalBytes(entries.map((e) => [e.path, e.etag])));
  const header: BundleHeader = {
    format: 'rz-bundle',
    schema: SCHEMA_VERSION,
    sealed: false,
    created: now,
    parts: [{ kind: 'core', name: 'main', hash, bytes: entries.reduce((n, e) => n + e.size, 0) }],
  };
  zippable[BUNDLE_HEADER_PATH] = [new TextEncoder().encode(JSON.stringify(header, null, 2)), { level: 6, mtime: new Date(946684800000) }];
  const zipped = zipSync(zippable);
  return { blob: new Blob([zipped as BlobPart], { type: 'application/zip' }), header, files: entries.length };
}

function unzipBundle(bytes: Uint8Array, options: UnzipOptions) {
  try {
    return unzipSync(bytes, options);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === FlateErrorCode.InvalidZipData) {
      throw new BundleError('corrupt', 'El archivo ZIP de la maleta está dañado.');
    }
    throw error;
  }
}

export async function readHeader(bytes: Uint8Array): Promise<BundleHeader> {
  const files = unzipBundle(bytes, { filter: (f) => f.name === BUNDLE_HEADER_PATH && f.originalSize < 1_000_000 });
  const raw = files[BUNDLE_HEADER_PATH];
  if (!raw) throw new BundleError('corrupt', 'Esto no parece una maleta: falta bundle.json.');
  let header: BundleHeader;
  try {
    header = JSON.parse(new TextDecoder().decode(raw)) as BundleHeader;
  } catch {
    throw new BundleError('corrupt', 'La cabecera de la maleta está dañada.');
  }
  if (header.format !== 'rz-bundle') throw new BundleError('corrupt', 'Esto no es una maleta de este programa.');
  if (typeof header.schema !== 'number' || header.schema > SCHEMA_VERSION) {
    throw new BundleError('unknown-schema', 'La maleta viene de una versión más nueva de la app. No se abre para no dañarla.');
  }
  return header;
}

export async function unpackBundle(bytes: Uint8Array, into: Store, limits: BundleLimits = DEFAULT_LIMITS): Promise<{ files: number; header: BundleHeader }> {
  const header = await readHeader(bytes);
  let count = 0;
  let total = 0;
  const reject = (err: BundleError): never => {
    throw err;
  };
  // El filtro corre antes de descomprimir: un archivo que declara ser enorme no llega a expandirse.
  const files = unzipBundle(bytes, {
    filter: (f) => {
      if (f.name.endsWith('/')) return false;
      if (f.name === BUNDLE_HEADER_PATH) return false;
      if (!isSafePath(f.name)) reject(new BundleError('bad-path', `Ruta no permitida en la maleta: ${f.name}`));
      count += 1;
      total += f.originalSize;
      if (count > limits.maxFiles) reject(new BundleError('too-many-files', 'La maleta trae demasiados archivos.'));
      if (f.originalSize > limits.maxFileBytes || total > limits.maxBytes) reject(new BundleError('too-large', 'La maleta es demasiado grande.'));
      return entersBundle(f.name);
    },
  });
  const ops = Object.entries(files).map(([path, data]) => ({ op: 'put' as const, path, data }));
  const r = await into.apply(ops);
  if (r.failed) throw new BundleError('corrupt', `No se pudo copiar la maleta: ${r.failed.message}`);
  return { files: ops.length, header };
}

export { putFile };
