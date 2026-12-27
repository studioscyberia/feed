/**
 * El almacén de GitHub (D18, D19, D59; ADR 0001, 0028): un repositorio privado como árbol de
 * archivos, hablando con la API de Git de GitHub y nada más (sin servidor intermedio). Cada lote
 * de escrituras es **un solo commit**: o entran todos los archivos o ninguno, y si otro aparato
 * empujó mientras tanto, la actualización de la rama falla (`conflict`) y quien llama vuelve a
 * empezar desde las listas. Esa es toda la coordinación entre aparatos.
 *
 * - Es un almacén de bytes: no sabe qué guarda. Lo normal es envolverlo en un `SealedStore`, que
 *   cifra cada archivo y le pone un nombre opaco antes de que GitHub lo vea.
 * - La huella de un archivo es el hash de objeto de Git (`git-blob:<sha1>`), que GitHub da sin
 *   descargar nada. Se calcula igual aquí, así que escribir lo mismo no crea nada nuevo.
 * - Los archivos de texto de hasta 1 MB viajan dentro de la petición que crea el árbol; el resto
 *   va como objeto aparte. Así un perfil con cientos de archivos son unas pocas peticiones y no
 *   cientos (GitHub limita las que crean contenido: 80 por minuto, 500 por hora).
 * - La petición HTTP la hace quien construye el almacén (`HttpClient`): en la app de escritorio y
 *   en la de Android, el cliente nativo de Tauri; en las pruebas, un GitHub de mentira.
 * - Lo que haya que contar al registro de salidas (D96) pasa por `log`, solo con el servidor.
 * - El permiso (token) se manda solo a `api.github.com` y nunca aparece en un mensaje de error.
 */
import { sha1 } from '@noble/hashes/legacy.js';
import type { Etag, Store, StoreCapabilities, StoreEntry, StoreError, StoreErrorCode, StorePath, WriteOp } from '../contracts';
import { StoreFailure } from './errors';

export interface HttpRequest {
  method: 'GET' | 'POST' | 'PATCH';
  url: string;
  headers: Record<string, string>;
  body?: string;
}

export interface HttpResponse {
  status: number;
  /** Con los nombres en minúsculas. */
  headers: Record<string, string>;
  body: Uint8Array;
}

export type HttpClient = (request: HttpRequest) => Promise<HttpResponse>;

export interface GithubOptions {
  owner: string;
  repo: string;
  /** La rama donde vive la copia. Debe existir: crea el repositorio con un README. */
  branch?: string;
  /** Un permiso de acceso (fine-grained) limitado a este repositorio, con «Contents: lectura y escritura». */
  token: string;
  http: HttpClient;
  log?: (entry: { purpose: 'sync'; host: string; ok: boolean; bytesOut: number }) => void;
}

const API = 'https://api.github.com';
const INLINE_MAX_BYTES = 1_000_000;
const TREE_CHUNK_BYTES = 4_000_000;
const TREE_CHUNK_ENTRIES = 300;
const BLOB_PARALLEL = 4;

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

/** El hash de objeto que Git da a un archivo: sha1 de «blob <largo>\0» seguido de los bytes. */
export function gitBlobEtag(data: Uint8Array): Etag {
  const header = encoder.encode(`blob ${data.length}\0`);
  const all = new Uint8Array(header.length + data.length);
  all.set(header);
  all.set(data, header.length);
  return `git-blob:${Array.from(sha1(all), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const shaOf = (etag: string) => etag.slice('git-blob:'.length);
const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

function utf8Text(data: Uint8Array): string | null {
  if (data.length > INLINE_MAX_BYTES) return null;
  try {
    return decoder.decode(data);
  } catch {
    return null;
  }
}

function base64(data: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return btoa(binary);
}

interface Reply {
  status: number;
  headers: Record<string, string>;
  body: Uint8Array;
  json: () => unknown;
}

export class GithubStore implements Store {
  readonly kind = 'github';
  readonly capabilities: StoreCapabilities = {
    atomicBatch: true,
    conditionalWrite: true,
    versions: true,
    watch: false,
    evictable: false,
    maxFileBytes: 100_000_000,
  };
  private readonly branch: string;

  constructor(private readonly o: GithubOptions) {
    this.branch = o.branch ?? 'main';
  }

  // ───────────── HTTP ─────────────

  private async call(method: HttpRequest['method'], path: string, opts: { body?: unknown; accept?: string; allow?: number[] } = {}): Promise<Reply> {
    const body = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    const request: HttpRequest = {
      method,
      url: `${API}/repos/${encodeURIComponent(this.o.owner)}/${encodeURIComponent(this.o.repo)}${path}`,
      headers: {
        Authorization: `Bearer ${this.o.token}`,
        Accept: opts.accept ?? 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'feed-rizomatico',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body }),
    };
    let response: HttpResponse;
    try {
      response = await this.o.http(request);
    } catch {
      this.o.log?.({ purpose: 'sync', host: 'api.github.com', ok: false, bytesOut: body?.length ?? 0 });
      throw new StoreFailure({ code: 'offline', message: 'No se pudo llegar a GitHub.' });
    }
    const ok = (response.status >= 200 && response.status < 300) || (opts.allow ?? []).includes(response.status);
    this.o.log?.({ purpose: 'sync', host: 'api.github.com', ok, bytesOut: body?.length ?? 0 });
    const reply: Reply = {
      status: response.status,
      headers: response.headers,
      body: response.body,
      json: () => {
        try {
          return JSON.parse(decoder.decode(response.body)) as unknown;
        } catch {
          throw new StoreFailure({ code: 'corrupt', message: 'GitHub respondió algo que no se entiende.' });
        }
      },
    };
    if (!ok) throw new StoreFailure(this.errorFor(method, reply));
    return reply;
  }

  private errorFor(method: string, r: Reply): StoreError {
    let detail = '';
    try {
      const m = (JSON.parse(decoder.decode(r.body)) as { message?: unknown }).message;
      if (typeof m === 'string') detail = m;
    } catch {
      /* sin cuerpo útil */
    }
    const make = (code: StoreErrorCode, message: string, retryAfterMs?: number): StoreError => ({ code, message, ...(retryAfterMs !== undefined ? { retryAfterMs } : {}) });
    const s = r.status;
    if (s === 401) return make('denied', 'GitHub no aceptó el permiso: venció o no es válido.');
    if (s === 403 || s === 429) {
      const wait = Number(r.headers['retry-after']);
      const reset = Number(r.headers['x-ratelimit-reset']);
      if (s === 429 || r.headers['x-ratelimit-remaining'] === '0' || /rate limit/i.test(detail)) {
        const ms = Number.isFinite(wait) && wait > 0 ? wait * 1000 : Number.isFinite(reset) && reset > 0 ? Math.max(0, reset * 1000 - Date.now()) : undefined;
        return make('rate-limited', 'GitHub pide esperar un poco antes de volver a sincronizar.', ms);
      }
      return make('denied', 'El permiso no alcanza para este repositorio: necesita «Contents» con lectura y escritura.');
    }
    if (s === 404) return make('not-found', 'GitHub no encontró el repositorio o el archivo, o el permiso no llega a él.');
    if (s === 409 && /empty/i.test(detail)) return make('unsupported', 'El repositorio está vacío. Créalo con un README para poder usarlo.');
    if (s === 409) return make('conflict', 'El repositorio cambió mientras se sincronizaba.');
    if (s === 413) return make('too-large', 'GitHub rechazó un archivo por su tamaño.');
    if (s === 422 && method === 'PATCH') return make('conflict', 'Otro aparato sincronizó al mismo tiempo.');
    if (s >= 500) return make('offline', 'GitHub no responde ahora mismo.', 30_000);
    return make('unsupported', `GitHub respondió ${s}${detail ? `: ${detail}` : ''}.`);
  }

  /**
   * Lo que hay que saber del repositorio antes de usarlo: si es privado y cuál es su rama por
   * defecto. Falla con el mismo código que el resto si el permiso o el nombre no sirven.
   */
  async info(): Promise<{ private: boolean; defaultBranch: string }> {
    const body = (await this.call('GET', '')).json() as { private?: unknown; default_branch?: unknown };
    return { private: body.private === true, defaultBranch: typeof body.default_branch === 'string' ? body.default_branch : 'main' };
  }

  // ───────────── Store ─────────────

  private async tree(treeish: string): Promise<Map<StorePath, { etag: Etag; size: number }>> {
    const r = await this.call('GET', `/git/trees/${encodeURIComponent(treeish)}?recursive=1`);
    const body = r.json() as { truncated?: boolean; tree?: { path: string; type: string; sha: string; size?: number }[] };
    if (body.truncated) throw new StoreFailure({ code: 'too-large', message: 'El repositorio tiene demasiados archivos para listarlo.' });
    const out = new Map<StorePath, { etag: Etag; size: number }>();
    for (const e of body.tree ?? []) if (e.type === 'blob') out.set(e.path, { etag: `git-blob:${e.sha}`, size: e.size ?? 0 });
    return out;
  }

  async *list(prefix: StorePath): AsyncIterable<StoreEntry> {
    const files = await this.tree(this.branch);
    for (const path of [...files.keys()].sort()) {
      if (path.startsWith(prefix)) yield { path, ...files.get(path)! };
    }
  }

  async stat(path: StorePath): Promise<StoreEntry | null> {
    const r = await this.call('GET', `/contents/${encodePath(path)}?ref=${encodeURIComponent(this.branch)}`, { allow: [404] });
    if (r.status === 404) return null;
    const body = r.json() as { type?: string; sha?: string; size?: number } | unknown[];
    if (Array.isArray(body) || body.type !== 'file' || !body.sha) return null;
    return { path, size: body.size ?? 0, etag: `git-blob:${body.sha}` };
  }

  async read(path: StorePath): Promise<Uint8Array | null> {
    const r = await this.call('GET', `/contents/${encodePath(path)}?ref=${encodeURIComponent(this.branch)}`, { accept: 'application/vnd.github.raw+json', allow: [404] });
    return r.status === 404 ? null : r.body;
  }

  async apply(ops: WriteOp[], note?: string): Promise<{ applied: StoreEntry[]; failed?: StoreError }> {
    if (ops.length === 0) return { applied: [] };
    try {
      return { applied: await this.commit(ops, note ?? 'sync') };
    } catch (error) {
      if (error instanceof StoreFailure) return { applied: [], failed: error.error };
      throw error;
    }
  }

  private async commit(ops: WriteOp[], message: string): Promise<StoreEntry[]> {
    const ref = (await this.call('GET', `/git/ref/heads/${encodeURIComponent(this.branch)}`).catch((error: unknown) => {
      if (error instanceof StoreFailure && error.error.code === 'not-found') throw new StoreFailure({ code: 'not-found', message: `La rama «${this.branch}» no existe en el repositorio.` });
      throw error;
    })).json() as { object: { sha: string } };
    const head = ref.object.sha;
    const commit = (await this.call('GET', `/git/commits/${head}`)).json() as { tree: { sha: string } };
    const current = await this.tree(commit.tree.sha);

    // Un solo cambio por ruta (el último manda). Cada condición se comprueba contra lo que habría
    // en ese momento del lote: lo que hay ahora, más lo que ya cambiaron las operaciones de antes.
    const view = new Map<StorePath, Etag | null>([...current].map(([path, f]) => [path, f.etag]));
    const entries = new Map<StorePath, { sha: string | null; data?: Uint8Array }>();
    const applied: StoreEntry[] = [];
    for (const op of ops) {
      const seen = view.get(op.path) ?? null;
      if (op.ifMatch !== undefined && seen !== op.ifMatch) throw new StoreFailure({ code: 'conflict', path: op.path, message: 'El archivo cambió' });
      if (op.op === 'delete') {
        if (seen === null) throw new StoreFailure({ code: 'not-found', path: op.path, message: 'No existe' });
        view.set(op.path, null);
        entries.set(op.path, { sha: null });
        continue;
      }
      const etag = gitBlobEtag(op.data);
      view.set(op.path, etag);
      entries.set(op.path, { sha: shaOf(etag), data: op.data });
      applied.push({ path: op.path, size: op.data.length, etag });
    }

    // Lo que ya está igual no se vuelve a subir.
    const changes = [...entries].filter(([path, e]) => (e.sha === null ? current.has(path) : current.get(path)?.etag !== `git-blob:${e.sha}`));
    if (changes.length === 0) return applied;

    // Los archivos grandes o que no son texto van como objetos aparte, unos pocos a la vez.
    const blobs = new Map<StorePath, string>();
    const binary = changes.filter(([, e]) => e.data && utf8Text(e.data) === null);
    for (let i = 0; i < binary.length; i += BLOB_PARALLEL) {
      await Promise.all(
        binary.slice(i, i + BLOB_PARALLEL).map(async ([path, e]) => {
          const r = (await this.call('POST', '/git/blobs', { body: { content: base64(e.data!), encoding: 'base64' } })).json() as { sha: string };
          blobs.set(path, r.sha);
        }),
      );
    }

    // El árbol se arma por tandas (cada una parte del árbol que dejó la anterior).
    let tree = commit.tree.sha;
    let batch: Record<string, unknown>[] = [];
    let bytes = 0;
    const flush = async () => {
      if (batch.length === 0) return;
      tree = ((await this.call('POST', '/git/trees', { body: { base_tree: tree, tree: batch } })).json() as { sha: string }).sha;
      batch = [];
      bytes = 0;
    };
    for (const [path, e] of changes) {
      if (e.sha === null) batch.push({ path, mode: '100644', type: 'blob', sha: null });
      else if (blobs.has(path)) batch.push({ path, mode: '100644', type: 'blob', sha: blobs.get(path) });
      else {
        batch.push({ path, mode: '100644', type: 'blob', content: utf8Text(e.data!) });
        bytes += e.data!.length;
      }
      if (batch.length >= TREE_CHUNK_ENTRIES || bytes >= TREE_CHUNK_BYTES) await flush();
    }
    await flush();

    const created = (await this.call('POST', '/git/commits', { body: { message, tree, parents: [head] } })).json() as { sha: string };
    // Sin `force`: si la rama avanzó mientras tanto, GitHub lo rechaza y no se pisa nada.
    await this.call('PATCH', `/git/refs/heads/${encodeURIComponent(this.branch)}`, { body: { sha: created.sha, force: false } });
    return applied;
  }
}

