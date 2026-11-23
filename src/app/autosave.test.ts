import { afterEach, describe, expect, it, vi } from 'vitest';
import { LAYOUT, SCHEMA_VERSION } from '../contracts';
import { addSource, sourceStates } from '../profile/operations';
import { putFile, listPaths } from '../stores/memory';
import { openAutosavedFeed, type ProfileFiles } from './autosave';

const now = '2026-11-23T12:00:00.000Z';
const clock = () => now;
const url = 'https://ejemplo.org/feed.xml';

function disco(initial: Uint8Array | null = null) {
  let bytes = initial;
  const copies = new Map<string, Uint8Array>();
  const files = {
    read: async () => bytes,
    write: vi.fn(async (next: Uint8Array) => { bytes = next; }),
    rename: async (name: string) => {
      if (!bytes || copies.has(name)) throw new Error('No se pudo mover el archivo');
      copies.set(name, bytes);
      bytes = null;
    },
  } satisfies ProfileFiles;
  return { files, copies, bytes: () => bytes };
}

afterEach(() => vi.useRealTimers());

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

  it.each(['ZIP dañado', 'esquema más nuevo'])('conserva una copia y avisa ante %s', async (cause) => {
    let bytes = new Uint8Array([1, 2, 3]);
    if (cause === 'esquema más nuevo') {
      const original = await openAutosavedFeed(disco().files, () => {}, clock);
      await original.flush();
      const { store, manifest } = original.session;
      await putFile(store, LAYOUT.manifest, JSON.stringify({ ...manifest, schema: SCHEMA_VERSION + 1 }));
      bytes = new Uint8Array(await (await original.session.toBundle()).blob.arrayBuffer());
      await original.flush();
    }
    const disk = disco(bytes);
    const notice = vi.fn();
    const { session, flush } = await openAutosavedFeed(disk.files, notice, clock);
    const name = 'perfil.danado-2026-11-23T12-00-00-000Z.mundo';
    expect(disk.copies.get(name)).toEqual(bytes);
    expect(notice).toHaveBeenCalledWith({ kind: 'corrupt', filename: name, detail: expect.any(String) });
    expect(await sourceStates(session.store)).toEqual([]);
    await flush();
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
    files.rename = async () => { throw new Error('Acceso denegado'); };
    await expect(openAutosavedFeed(files, () => {}, clock)).rejects.toThrow('Acceso denegado');
    expect(disk.bytes()).toEqual(bytes);
    expect(files.write).not.toHaveBeenCalled();
  });
});
