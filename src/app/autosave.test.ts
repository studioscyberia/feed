import { afterEach, describe, expect, it, vi } from 'vitest';
import { LAYOUT, SCHEMA_VERSION } from '../contracts';
import { addSource, sourceStates } from '../profile/operations';
import { OpenError, ProfileSyntaxError, openFeedProfile } from '../profile/session';
import * as bundle from '../stores/bundle';
import { MemoryStore, putFile, listPaths } from '../stores/memory';
import { ProfileBlockedError, isProvenCorruption, openAutosavedFeed, type ProfileFiles } from './autosave';

const now = '2026-11-23T12:00:00.000Z';
const clock = () => now;
const url = 'https://ejemplo.org/feed.xml';

function disco(initial: Uint8Array | null = null) {
  let bytes = initial;
  const copies = new Map<string, Uint8Array>();
  const files = {
    read: vi.fn(async () => bytes),
    write: vi.fn(async (next: Uint8Array) => { bytes = next; }),
    rename: vi.fn(async (name: string) => {
      if (!bytes || copies.has(name)) throw new Error('No se pudo mover el archivo');
      copies.set(name, bytes);
      bytes = null;
    }),
  } satisfies ProfileFiles;
  return { files, copies, bytes: () => bytes };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('isProvenCorruption', () => {
  it.each([
    ['BundleError corrupt', () => new bundle.BundleError('corrupt', 'ZIP roto'), true],
    ['BundleError bad-path', () => new bundle.BundleError('bad-path', 'Ruta inválida'), true],
    ['BundleError unknown-schema', () => new bundle.BundleError('unknown-schema', 'Esquema nuevo'), false],
    ['BundleError too-large', () => new bundle.BundleError('too-large', 'Demasiados bytes'), false],
    ['BundleError too-many-files', () => new bundle.BundleError('too-many-files', 'Demasiados archivos'), false],
    ['OpenError no-profile', () => new OpenError('no-profile', 'Falta el perfil'), true],
    ['OpenError not-a-bundle', () => new OpenError('not-a-bundle', 'No es una maleta'), true],
    ['OpenError unknown-schema', () => new OpenError('unknown-schema', 'Esquema nuevo'), false],
    ['SyntaxError de profile.json', () => new ProfileSyntaxError('JSON roto'), true],
    ['SyntaxError de origen desconocido', () => new SyntaxError('JSON roto'), false],
    ['error inesperado', () => new Error('Fallo inesperado'), false],
    ['objeto con code corrupt', () => ({ code: 'corrupt' }), false],
  ] as const)('clasifica %s', (_name, error, expected) => {
    expect(isProvenCorruption(error())).toBe(expected);
  });
});

describe('perfil local del feed', () => {
  it('crea una receta y guarda un perfil de feed sin llave ni mundo', async () => {
    const disk = disco();
    const { session, flush } = await openAutosavedFeed(disk.files, () => {}, clock);
    expect(session.manifest.modules).toEqual(['feed']);
    expect(session.manifest.decay).toEqual({ sedimentDays: 30, territoryDays: null });
    expect(session.keyring).toBeNull();
    expect(session.signer).toBeNull();
    expect(await session.store.read(LAYOUT.keyring)).toBeNull();
    expect(await session.store.read(LAYOUT.worldManifest)).toBeNull();
    expect(await listPaths(session.store, 'feed/recipes/')).toHaveLength(1);
    expect(await flush()).toBe(true);
    expect(disk.bytes()).toBeInstanceOf(Uint8Array);
  });

  it('recupera la fuente al volver a abrir los bytes guardados al cerrar', async () => {
    const disk = disco();
    const first = await openAutosavedFeed(disk.files, () => {}, clock);
    await addSource(first.session.store, url, now);
    await first.flush();

    const reopened = await openAutosavedFeed(disco(disk.bytes()).files, () => {}, clock);
    expect((await sourceStates(reopened.session.store)).map(({ source }) => source.url)).toEqual([url]);
  });

  it('detiene un perfil de esquema más nuevo sin renombrarlo ni guardarlo', async () => {
    vi.useFakeTimers();
    const { store, manifest } = await openFeedProfile(clock);
    await putFile(store, LAYOUT.manifest, JSON.stringify({ ...manifest, schema: SCHEMA_VERSION + 1 }));
    const { blob } = await bundle.packBundle(store, now);
    const disk = disco(new Uint8Array(await blob.arrayBuffer()));
    const failure = await openAutosavedFeed(disk.files, () => {}, clock).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    expect(disk.files.rename).not.toHaveBeenCalled();
    expect(disk.files.write).not.toHaveBeenCalled();
    expect(failure).toMatchObject({ reason: 'newer' });
    expect(failure).toBeInstanceOf(ProfileBlockedError);
  });

  it('detiene el arranque si la lectura falla, sin renombrar ni guardar', async () => {
    vi.useFakeTimers();
    const { files } = disco();
    files.read.mockRejectedValueOnce(new Error('Acceso denegado'));
    const failure = await openAutosavedFeed(files, () => {}, clock).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    expect(files.rename).not.toHaveBeenCalled();
    expect(files.write).not.toHaveBeenCalled();
    expect(failure).toMatchObject({ reason: 'unreadable', detail: 'Acceso denegado' });
    expect(failure).toBeInstanceOf(ProfileBlockedError);
  });

  it.each([
    ['esquema nuevo de la maleta', new bundle.BundleError('unknown-schema', 'Esquema nuevo'), 'newer'],
    ['límite de tamaño', new bundle.BundleError('too-large', 'Demasiados bytes'), 'too-large'],
    ['límite de archivos', new bundle.BundleError('too-many-files', 'Demasiados archivos'), 'too-large'],
    ['fallo inesperado', new Error('Fallo inesperado'), 'unreadable'],
  ] as const)('detiene el arranque ante %s sin renombrar ni guardar', async (_name, error, reason) => {
    vi.useFakeTimers();
    vi.spyOn(bundle, 'unpackBundle').mockRejectedValueOnce(error);
    const { files } = disco(new Uint8Array([1, 2, 3]));
    const failure = await openAutosavedFeed(files, () => {}, clock).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    expect(files.rename).not.toHaveBeenCalled();
    expect(files.write).not.toHaveBeenCalled();
    expect(failure).toMatchObject({ reason, detail: error.message });
    expect(failure).toBeInstanceOf(ProfileBlockedError);
  });

  it('detiene el arranque si el JSON del llavero es ilegible', async () => {
    vi.useFakeTimers();
    const { store } = await openFeedProfile(clock);
    await putFile(store, LAYOUT.keyring, '{');
    const { blob } = await bundle.packBundle(store, now);
    const { files } = disco(new Uint8Array(await blob.arrayBuffer()));
    const failure = await openAutosavedFeed(files, () => {}, clock).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    expect(files.rename).not.toHaveBeenCalled();
    expect(files.write).not.toHaveBeenCalled();
    expect(failure).toMatchObject({ reason: 'unreadable' });
    expect(failure).toBeInstanceOf(ProfileBlockedError);
  });

  it.each([
    ['ZIP dañado', async () => new Uint8Array([1, 2, 3])],
    ['profile.json roto', async () => {
      const store = new MemoryStore(clock);
      await putFile(store, LAYOUT.manifest, '{');
      const { blob } = await bundle.packBundle(store, now);
      return new Uint8Array(await blob.arrayBuffer());
    }],
  ] as const)('conserva una copia y avisa ante %s', async (_name, makeBytes) => {
    const bytes = await makeBytes();
    const disk = disco(bytes);
    const notice = vi.fn();
    const { session, flush } = await openAutosavedFeed(disk.files, notice, clock);
    const name = 'perfil.danado-2026-11-23T12-00-00-000Z.mundo';
    expect(disk.copies.get(name)).toEqual(bytes);
    expect(notice).toHaveBeenCalledWith({ kind: 'corrupt', filename: name, detail: expect.any(String) });
    expect(await sourceStates(session.store)).toEqual([]);
    expect(await flush()).toBe(true);
    expect(disk.copies.get(name)).toEqual(bytes);
  });

  it('agrupa cambios y guarda una sola vez un segundo después del último', async () => {
    vi.useFakeTimers();
    const disk = disco();
    const { session, flush } = await openAutosavedFeed(disk.files, () => {}, clock);
    await addSource(session.store, url, now);
    await vi.advanceTimersByTimeAsync(600);
    await addSource(session.store, 'https://otra.org/rss', now);
    await vi.advanceTimersByTimeAsync(999);
    expect(disk.files.write).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(disk.files.write).toHaveBeenCalledTimes(1);
    await flush();
    expect(disk.files.write).toHaveBeenCalledTimes(1);
  });

  it('avisa si el escritor falla y conserva la fuente para reintentar', async () => {
    vi.useFakeTimers();
    const disk = disco();
    disk.files.write.mockRejectedValueOnce(new Error('Disco lleno'));
    const notice = vi.fn();
    const { session, flush } = await openAutosavedFeed(disk.files, notice, clock);
    await addSource(session.store, url, now);
    await vi.advanceTimersByTimeAsync(1000);
    expect(notice).toHaveBeenCalledWith({ kind: 'save-error', detail: 'Disco lleno' });
    expect((await sourceStates(session.store))[0]?.source.url).toBe(url);
    expect(await flush()).toBe(true);
    const reopened = await openAutosavedFeed(disk.files, () => {}, clock);
    expect((await sourceStates(reopened.session.store))[0]?.source.url).toBe(url);
  });

  it('conserva el original cuando no puede mover la maleta dañada', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const disk = disco(bytes);
    const { files } = disk;
    files.rename.mockRejectedValueOnce(new Error('Acceso denegado'));
    await expect(openAutosavedFeed(files, () => {}, clock)).rejects.toThrow('Acceso denegado');
    expect(disk.bytes()).toEqual(bytes);
    expect(files.write).not.toHaveBeenCalled();
  });
});
