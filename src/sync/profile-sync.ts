/**
 * Sincronizar el perfil de la app con GitHub (ADR 0034, D125, D126): lo que la persona hace
 * desde la pantalla «Sincronizar». Junta las piezas que ya existen (llavero, copia sellada,
 * almacén de GitHub y plan de sincronización) en tres gestos:
 *
 * - **Conectar el primer aparato** (`connectFirst`): crea la frase y las 24 palabras si el perfil
 *   aún no tenía llave, guarda el permiso de GitHub dentro del llavero, deja el repositorio
 *   preparado como copia sellada y hace la primera sincronización.
 * - **Conectar otro aparato** (`connectJoin`): con el repositorio, el permiso y la frase, abre la
 *   copia, adopta el perfil que hay en ella y baja todo.
 * - **Sincronizar** (`syncNow`): sube lo nuevo de este aparato y baja lo nuevo de los demás.
 *
 * Aquí no hay pantallas ni textos: los fallos salen como `SyncProblemError` con un tipo, y la
 * pantalla decide cómo decirlo. Nada de lo que viaja (frase, permiso, semilla) entra en un mensaje.
 *
 * Lo que este aparato recuerda de cada sincronización (la «base») se guarda en `sync/<espejo>.json`,
 * dentro del perfil y fuera de `.rz/`: `.rz/` no entra en la maleta, y sin base cada reinicio
 * trataría todo lo que difiere como un choque.
 */
import type { Keyring, MirrorConfig, Passphrase, Store, StoreError, SyncBase } from '../contracts';
import { LAYOUT, SCHEMA_VERSION } from '../contracts';
import { createKeyring, WrongPassphraseError } from '../identity/keyring';
import { seedToWords } from '../identity/keys';
import type { ProfileSession } from '../profile/session';
import { listPaths, readText } from '../stores/memory';
import { ForeignCopyError, StoreFailure } from './errors';
import { GithubStore, type HttpClient } from './github-store';
import { DEVICE_SYNC_SCOPE } from './plan';
import type { RepoAddress } from './repo-address';
import { ProfileMismatchError, syncOnce } from './run';
import { SealedStore, createSealedMirror, openSealedMirror } from './sealed-store';

/** Por ahora cada perfil tiene un solo espejo de GitHub (ADR 0034: varios espejos, pendiente). */
export const GITHUB_MIRROR_ID = 'github';
/** Dónde guarda el llavero el permiso de GitHub (`SecretName`). */
export const GITHUB_SECRET = 'store:github';

const BOOTSTRAP = 'rz-sync.json';
const FACET_NAME = 'Mi feed';

/** Todo lo que puede salir mal, en tipos que la pantalla traduce. */
export type SyncProblem =
  | { kind: 'locked' }
  | { kind: 'not-connected' }
  | { kind: 'no-token' }
  | { kind: 'wrong-passphrase' }
  | { kind: 'repo-public' }
  | { kind: 'repo-has-copy' }
  | { kind: 'repo-other-profile' }
  | { kind: 'has-own-key' }
  | { kind: 'no-copy' }
  | { kind: 'empty-copy' }
  | { kind: 'newer-version' }
  | { kind: 'mismatch' }
  | { kind: 'store'; error: StoreError };

export class SyncProblemError extends Error {
  constructor(readonly problem: SyncProblem) {
    // El mensaje no lleva datos: la pantalla usa `problem`.
    super(`sync: ${problem.kind}${problem.kind === 'store' ? ` (${problem.error.code})` : ''}`);
    this.name = 'SyncProblemError';
  }
}

export interface SyncDeps {
  http: HttpClient;
  now?: () => string;
  /** Se llama en cuanto existen las 24 palabras, antes de seguir: si algo falla después, ya se mostraron. */
  onWords?: (words: string[]) => void;
}

export interface ConnectInput {
  repo: RepoAddress;
  /** El permiso de GitHub (fine-grained, de un solo repositorio, con «Contents» en lectura y escritura). */
  token: string;
  passphrase: Passphrase;
}

export interface SyncSummary {
  at: string;
  /** Cuántos cambios se aplicaron (en los dos lados). */
  applied: number;
  /** Cuántos archivos chocaron: de cada uno quedó la copia del otro aparato en `conflicts/`. */
  conflicts: number;
}

export interface SyncStatus {
  connected: boolean;
  /** `dueño/repositorio` */
  label: string | null;
  /** La llave está cerrada: para sincronizar hay que escribir la frase. */
  locked: boolean;
  lastSync: string | null;
  /** Cuántos archivos hay en `conflicts/`, esperando que la persona los mire. */
  conflictCopies: number;
}

const nowIso = (): string => new Date().toISOString();

// ───────────────────────── La base de cada espejo ─────────────────────────

interface BaseFile {
  v: 1;
  lastSync: string;
  base: SyncBase;
}

const baseFileOf = (mirrorId: string): string => `${LAYOUT.syncState}${mirrorId}.json`;

async function loadBaseFile(store: Store, mirrorId: string): Promise<BaseFile | null> {
  const raw = await readText(store, baseFileOf(mirrorId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<BaseFile>;
    if (parsed.v === 1 && typeof parsed.lastSync === 'string' && parsed.base && typeof parsed.base === 'object') return parsed as BaseFile;
  } catch {
    /* un archivo dañado equivale a no tener base: se vuelve a planificar desde cero, sin perder nada */
  }
  return null;
}

async function saveBaseFile(store: Store, mirrorId: string, file: BaseFile): Promise<void> {
  const r = await store.apply([{ op: 'put', path: baseFileOf(mirrorId), data: new TextEncoder().encode(`${JSON.stringify(file)}\n`) }]);
  if (r.failed) throw new SyncProblemError({ kind: 'store', error: r.failed });
}

// ───────────────────────── Piezas ─────────────────────────

function mirrorOf(session: ProfileSession): MirrorConfig | null {
  return session.manifest.mirrors.find((m) => m.id === GITHUB_MIRROR_ID && m.kind === 'github') ?? null;
}

function githubFor(repo: RepoAddress, token: string, http: HttpClient, branch?: string): GithubStore {
  return new GithubStore({ owner: repo.owner, repo: repo.repo, token, http, ...(branch ? { branch } : {}) });
}

/** Traduce lo que lanzan las piezas de abajo a un `SyncProblemError`. */
async function guard<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof SyncProblemError) throw error;
    if (error instanceof WrongPassphraseError) throw new SyncProblemError({ kind: 'wrong-passphrase' });
    if (error instanceof ProfileMismatchError) throw new SyncProblemError({ kind: 'mismatch' });
    if (error instanceof ForeignCopyError) throw new SyncProblemError({ kind: 'repo-other-profile' });
    if (error instanceof StoreFailure) throw new SyncProblemError({ kind: 'store', error: error.error });
    throw error;
  }
}

/**
 * Comprueba el repositorio antes de crear nada: que el permiso llega, que el repositorio es
 * **privado** y que ya tiene un primer commit. Devuelve su rama por defecto.
 *
 * Privado importa aunque todo vaya cifrado: la copia lleva la semilla cerrada con la frase, y en
 * un repositorio público cualquiera podría descargarla y probar frases sin límite.
 */
async function probe(repo: RepoAddress, token: string, http: HttpClient): Promise<{ store: GithubStore; branch: string }> {
  const info = await githubFor(repo, token, http).info();
  if (!info.private) throw new SyncProblemError({ kind: 'repo-public' });
  const store = githubFor(repo, token, http, info.defaultBranch);
  for await (const _ of store.list('')) break; // falla con «repositorio vacío» si no tiene commits
  return { store, branch: info.defaultBranch };
}

function mirrorConfig(repo: RepoAddress, branch: string): MirrorConfig {
  return {
    id: GITHUB_MIRROR_ID,
    kind: 'github',
    label: `${repo.owner}/${repo.repo}`,
    scope: DEVICE_SYNC_SCOPE,
    direction: 'both',
    sealed: true,
    params: { owner: repo.owner, repo: repo.repo, branch },
  };
}

function repoOf(mirror: MirrorConfig): RepoAddress {
  return { owner: mirror.params.owner ?? '', repo: mirror.params.repo ?? '' };
}

/** Una pasada de sincronización contra un espejo ya abierto. Guarda la base si todo salió bien. */
async function runSync(session: ProfileSession, remote: Store, mirror: MirrorConfig, now: () => string, base?: SyncBase): Promise<SyncSummary> {
  const previous = base ?? (await loadBaseFile(session.store, mirror.id))?.base ?? {};
  const { result } = await syncOnce(session.store, remote, {
    mirror: mirror.id,
    scope: mirror.scope,
    base: previous,
    // GitHub no sabe de aparatos: la copia de un choque se nombra por lo que es.
    remoteName: 'otro-aparato',
    note: 'sync',
  });
  if (result.error) throw new SyncProblemError({ kind: 'store', error: result.error });
  const at = now();
  await saveBaseFile(session.store, mirror.id, { v: 1, lastSync: at, base: result.newBase });
  // La sincronización pudo traer un `profile.json` o un `keyring.json` nuevos.
  await session.reload();
  return { at, applied: result.applied, conflicts: result.conflicts };
}

// ───────────────────────── Los tres gestos ─────────────────────────

/**
 * Conecta este aparato como el primero: crea la llave si no la había, prepara el repositorio y
 * sincroniza. Si el perfil ya tenía llave, la frase tiene que abrirla.
 */
export async function connectFirst(session: ProfileSession, input: ConnectInput, deps: SyncDeps): Promise<SyncSummary> {
  const now = deps.now ?? nowIso;
  const token = input.token.trim();
  return guard(async () => {
    const { store: inner, branch } = await probe(input.repo, token, deps.http);

    if (!session.keyring) {
      // Un repositorio que ya guarda una copia es de otro aparato o de otra vez: no se le pone una llave nueva encima.
      if (await inner.read(BOOTSTRAP)) throw new SyncProblemError({ kind: 'repo-has-copy' });
      const { keyring, seed } = await createKeyring({ passphrase: input.passphrase, facetName: FACET_NAME, now: now(), workFactor: session.workFactor });
      // Las palabras se entregan antes de seguir: si la red falla ahora, la persona ya las tiene.
      deps.onWords?.(seedToWords(seed));
      await session.attachKeyring(keyring, input.passphrase);
    } else {
      await session.unlock(input.passphrase);
    }

    const sealed = await session.withPassphrase((passphrase) => createSealedMirror(inner, session.keyring as Keyring, passphrase));
    await session.signer!.setSecret(GITHUB_SECRET, token);
    const mirror = mirrorConfig(input.repo, branch);
    await session.updateManifest((m) => ({ ...m, mirrors: [...m.mirrors.filter((x) => x.id !== mirror.id), mirror] }));
    return runSync(session, sealed, mirror, now);
  });
}

/**
 * Conecta un aparato nuevo a una copia que ya existe. El perfil de este aparato adopta el
 * identificador y los ajustes del perfil de la copia; lo que este aparato ya tuviera se une con
 * lo de la copia, sin borrar nada.
 */
export async function connectJoin(session: ProfileSession, input: ConnectInput, deps: SyncDeps): Promise<SyncSummary> {
  const now = deps.now ?? nowIso;
  const token = input.token.trim();
  return guard(async () => {
    if (session.keyring) throw new SyncProblemError({ kind: 'has-own-key' });
    const { store: inner, branch } = await probe(input.repo, token, deps.http);

    let sealed: SealedStore;
    try {
      sealed = await openSealedMirror(inner, input.passphrase);
    } catch (error) {
      if (error instanceof StoreFailure && error.error.code === 'not-found') throw new SyncProblemError({ kind: 'no-copy' });
      throw error;
    }
    const remoteManifest = await sealed.read(LAYOUT.manifest);
    if (!remoteManifest) throw new SyncProblemError({ kind: 'empty-copy' });
    const parsed = JSON.parse(new TextDecoder().decode(remoteManifest)) as { schema?: unknown };
    if (typeof parsed.schema !== 'number' || parsed.schema > SCHEMA_VERSION) throw new SyncProblemError({ kind: 'newer-version' });

    await dropUntouchedStarter(session.store);
    const put = await session.store.apply([{ op: 'put', path: LAYOUT.manifest, data: remoteManifest }]);
    if (put.failed) throw new SyncProblemError({ kind: 'store', error: put.failed });
    await session.reload();
    const mirror = mirrorOf(session) ?? mirrorConfig(input.repo, branch);

    // Primera vez en este aparato: base vacía, así que lo que difiere se une y nada se da por borrado.
    const summary = await runSync(session, sealed, mirror, now, {});
    if (!session.keyring) throw new SyncProblemError({ kind: 'empty-copy' });
    const signer = await session.unlock(input.passphrase);
    if ((await signer.secret(GITHUB_SECRET)) !== token) await signer.setSecret(GITHUB_SECRET, token);
    if (!mirrorOf(session)) await session.updateManifest((m) => ({ ...m, mirrors: [...m.mirrors, mirror] }));
    return summary;
  });
}

/** Sube lo nuevo de este aparato y baja lo nuevo de los demás. Pide la llave abierta. */
export async function syncNow(session: ProfileSession, deps: SyncDeps): Promise<SyncSummary> {
  const now = deps.now ?? nowIso;
  const mirror = mirrorOf(session);
  if (!mirror) throw new SyncProblemError({ kind: 'not-connected' });
  const signer = session.signer;
  if (!signer) throw new SyncProblemError({ kind: 'locked' });
  const token = await signer.secret(GITHUB_SECRET);
  if (!token) throw new SyncProblemError({ kind: 'no-token' });
  return guard(async () => {
    const inner = githubFor(repoOf(mirror), token, deps.http, mirror.params.branch);
    const sealed = new SealedStore(inner, await session.syncKeys());
    return runSync(session, sealed, mirror, now);
  });
}

/** Quita la conexión de este aparato. La copia en GitHub y los datos de aquí se quedan como están. */
export async function disconnect(session: ProfileSession): Promise<void> {
  if (!mirrorOf(session)) return;
  await session.updateManifest((m) => ({ ...m, mirrors: m.mirrors.filter((x) => x.id !== GITHUB_MIRROR_ID) }));
  await session.signer?.setSecret(GITHUB_SECRET, null);
  await session.store.apply([{ op: 'delete', path: baseFileOf(GITHUB_MIRROR_ID) }]); // si no existía, no pasa nada
}

export async function syncStatus(session: ProfileSession): Promise<SyncStatus> {
  const mirror = mirrorOf(session);
  if (!mirror) return { connected: false, label: null, locked: session.signer === null, lastSync: null, conflictCopies: 0 };
  const file = await loadBaseFile(session.store, mirror.id);
  return {
    connected: true,
    label: mirror.label,
    locked: session.signer === null,
    lastSync: file?.lastSync ?? null,
    conflictCopies: (await listPaths(session.store, LAYOUT.conflicts)).length,
  };
}

/**
 * Un aparato recién instalado trae una receta de fábrica con otro identificador. Si es lo único
 * que tiene (ninguna fuente, ninguna entrada) y nadie la tocó, se quita para que no quede junto a la de la
 * copia. Si la persona ya usó este aparato, no se borra nada: las dos se unen.
 */
async function dropUntouchedStarter(store: Store): Promise<void> {
  const paths = await listPaths(store, '');
  const others = paths.filter((p) => p !== LAYOUT.manifest && !p.startsWith(LAYOUT.recipes) && !p.startsWith(LAYOUT.syncState));
  const recipes = paths.filter((p) => p.startsWith(LAYOUT.recipes));
  if (others.length > 0 || recipes.length !== 1) return;
  try {
    const recipe = JSON.parse((await readText(store, recipes[0]!)) ?? '{}') as { created?: unknown; updated?: unknown };
    if (typeof recipe.created === 'string' && recipe.created === recipe.updated) await store.apply([{ op: 'delete', path: recipes[0]! }]);
  } catch {
    /* una receta que no se entiende se deja donde está */
  }
}
