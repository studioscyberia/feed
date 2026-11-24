/**
 * La puerta (D62, D63; ADR 0005 y 0006): crear un perfil desde una marca, abrirlo desde una
 * maleta, entrar con la frase y cerrar guardando. La puerta no guarda nada de nadie: el perfil
 * vive en la copia de trabajo (memoria) mientras se usa, y su hogar es el archivo `.mundo`.
 *
 * Esta clase cumple, en lo que M0 necesita, el contrato `Session`; lo que falta (registro de
 * salidas, hoja de rescate, sincronización) queda para M1 (ver docs/decisiones-provisionales.md).
 */
import type { BackupStatus, DeviceTrust, Keyring, Mark, Passphrase, ProfileManifest, Signer, WorldManifest } from '../contracts';
import { LAYOUT, SCHEMA_VERSION } from '../contracts';
import { sha256Of, canonicalBytes } from '../core/canonical';
import { newNodeId } from '../core/ids';
import { starterRecipe } from '../feed/fold';
import { codec, storedFrom } from '../core/codec';
import { createKeyring, unlock as unlockKeyring, WrongPassphraseError } from '../identity/keyring';
import { seedToWords } from '../identity/keys';
import { MemoryStore, putFile, readText } from '../stores/memory';
import { packBundle, unpackBundle, BUNDLE_EXTENSION } from '../stores/bundle';
import { deriveTokens } from '../world/tokens';

export const APP = { app: 'feed-rizomatico', version: '0.0.1' } as const;
const defaultDecay = (): ProfileManifest['decay'] => ({ sedimentDays: 30, territoryDays: null });

export class ProfileSession {
  private savedVersion: number;
  private _signer: Signer | null;

  constructor(
    readonly store: MemoryStore,
    readonly manifest: ProfileManifest,
    readonly keyring: Keyring | null,
    readonly device: DeviceTrust,
    signer: Signer | null,
    private readonly clock: () => string,
  ) {
    this._signer = signer;
    // Quien construye decide si lo que hay ya está guardado (`markSaved`); por defecto, no.
    this.savedVersion = 0;
  }

  get signer(): Signer | null {
    return this._signer;
  }

  async unlock(passphrase: Passphrase): Promise<Signer> {
    if (!this.keyring) throw new Error('Este perfil no trae llavero.');
    this._signer = await unlockKeyring(this.keyring, passphrase, this.clock);
    return this._signer;
  }

  lock(): void {
    this._signer = null;
  }

  /** El indicador de resguardo (D59): siempre visible. M0 solo tiene una copia de trabajo y la maleta. */
  backup(): BackupStatus {
    const unsaved = this.store.version - this.savedVersion;
    return { state: unsaved === 0 ? 'safe' : 'pending', unsaved, mirrors: [], workingCopyEvictable: this.store.capabilities.evictable };
  }

  /** Empaca el perfil en una maleta. El llamador la entrega a la persona (descarga) y confirma con `markSaved`. */
  async toBundle(): Promise<{ blob: Blob; filename: string; files: number }> {
    const now = this.clock();
    const { blob, files } = await packBundle(this.store, now);
    return { blob, filename: `mundo-${now.slice(0, 10)}${BUNDLE_EXTENSION}`, files };
  }

  markSaved(version = this.store.version): void {
    this.savedVersion = version;
  }

  /** En un equipo ajeno no queda nada: la copia de trabajo está en memoria, así que cerrar la suelta. */
  async close(): Promise<{ wiped: boolean }> {
    this.lock();
    this.store.wipe();
    return { wiped: true };
  }
}

export interface CreateOptions {
  mark: Mark;
  passphrase: Passphrase;
  name?: string;
  clock?: () => string;
  /** Solo para pruebas: baja el costo de derivar la llave. */
  workFactor?: number;
}

export interface Created {
  session: ProfileSession;
  /** Las 24 palabras de la semilla. Se muestran una sola vez (D65, ADR 0005). */
  words: string[];
}

export async function createProfile(opts: CreateOptions): Promise<Created> {
  const clock = opts.clock ?? (() => new Date().toISOString());
  const now = clock();
  const store = new MemoryStore(clock);
  const name = opts.name?.trim() || 'Mi mundo';
  const { keyring, seed } = await createKeyring({ passphrase: opts.passphrase, facetName: name, now, ...(opts.workFactor ? { workFactor: opts.workFactor } : {}) });
  const facet = keyring.facets[0]!;

  const manifest: ProfileManifest = {
    schema: SCHEMA_VERSION,
    modules: ['world', 'feed'],
    id: newNodeId(),
    created: now,
    writtenBy: { ...APP },
    mirrors: [],
    decay: defaultDecay(),
  };
  const tokens = { ...deriveTokens(opts.mark), title: name };
  const world: WorldManifest = {
    schema: SCHEMA_VERSION,
    entry: 'index.html',
    mark: opts.mark,
    tokens,
    zones: [{ id: 'shared', title: { es: 'Lo que comparto' }, query: { order: 'newest' } }],
    facet: facet.did,
    // En M0 el mundo no tiene código propio: la instantánea vigente resume el diseño derivado.
    current: sha256Of(canonicalBytes(tokens)),
  };
  const recipe = storedFrom(starterRecipe(newNodeId(), now));

  await store.apply([
    { op: 'put', path: LAYOUT.manifest, data: json(manifest) },
    { op: 'put', path: LAYOUT.keyring, data: json(keyring) },
    { op: 'put', path: LAYOUT.agents, data: new TextEncoder().encode(AGENTS_TEXT) },
    { op: 'put', path: LAYOUT.worldManifest, data: json(world) },
    { op: 'put', path: recipe.path, data: codec.serialize(recipe) },
  ]);

  // Un perfil recién creado todavía no tiene maleta: queda "pendiente" hasta que la persona la guarde.
  const signer = await unlockKeyring(keyring, opts.passphrase, clock);
  return { session: new ProfileSession(store, manifest, keyring, 'own', signer, clock), words: seedToWords(seed) };
}

/** Abre un perfil local dedicado al feed. */
export async function openFeedProfile(clock: () => string = () => new Date().toISOString()): Promise<ProfileSession> {
  const now = clock();
  const store = new MemoryStore(clock);
  const manifest: ProfileManifest = {
    schema: SCHEMA_VERSION,
    modules: ['feed'],
    id: newNodeId(),
    created: now,
    writtenBy: { ...APP },
    mirrors: [],
    decay: defaultDecay(),
  };
  const recipe = storedFrom(starterRecipe(newNodeId(), now));
  await store.apply([
    { op: 'put', path: LAYOUT.manifest, data: json(manifest) },
    { op: 'put', path: recipe.path, data: codec.serialize(recipe) },
  ]);
  return new ProfileSession(store, manifest, null, 'own', null, clock);
}

export class OpenError extends Error {
  constructor(
    readonly code: 'not-a-bundle' | 'unknown-schema' | 'no-profile',
    message: string,
  ) {
    super(message);
  }
}

/** Identifica el JSON roto de profile.json durante la apertura. */
export class ProfileSyntaxError extends SyntaxError {}

export async function openFromBundle(bytes: Uint8Array, device: DeviceTrust = 'own', clock: () => string = () => new Date().toISOString()): Promise<ProfileSession> {
  const store = new MemoryStore(clock);
  await unpackBundle(bytes, store);
  const raw = await readText(store, LAYOUT.manifest);
  if (!raw) throw new OpenError('no-profile', 'La maleta no trae profile.json: no parece un perfil.');
  let manifest: ProfileManifest;
  try {
    manifest = JSON.parse(raw) as ProfileManifest;
  } catch (error) {
    if (error instanceof SyntaxError) throw new ProfileSyntaxError(error.message, { cause: error });
    throw error;
  }
  if (typeof manifest.schema !== 'number' || manifest.schema > SCHEMA_VERSION) {
    throw new OpenError('unknown-schema', 'Este perfil viene de una versión más nueva de la app. No se abre para no dañarlo.');
  }
  const kr = await readText(store, LAYOUT.keyring);
  const session = new ProfileSession(store, manifest, kr ? (JSON.parse(kr) as Keyring) : null, device, null, clock);
  session.markSaved();
  return session;
}

function json(v: unknown): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(v, null, 2)}\n`);
}

const AGENTS_TEXT = `# Instrucciones para agentes externos

Este es un perfil del feed rizomático: una carpeta de archivos legibles.
- Los nodos viven en territory/nodes/ (Markdown con metadatos en JSON, o JSON).
- No leas ni pidas keyring.json: la llave es solo de la persona.
- Conserva los campos que no conozcas al reescribir un archivo.
`;

export { putFile, WrongPassphraseError };
