import { describe, expect, it, vi } from 'vitest';
import { holdProfileLock, keepStorage, makeOpfsProfileFiles, opfsAvailable, saveOnPageHide } from './opfs-autosave';

const notFound = () => Object.assign(new Error('no existe'), { name: 'NotFoundError' });

/** Una carpeta OPFS de mentira, con lo mínimo que usa el módulo. `failNextWrite` simula un disco que falla a medias. */
function fakeRoot() {
  const files = new Map<string, Uint8Array>();
  const calls = { aborted: 0, removed: [] as string[] };
  const state = { failNextWrite: false };
  const folder = {
    async getFileHandle(name: string, options?: { create?: boolean }) {
      if (!files.has(name)) {
        if (!options?.create) throw notFound();
        files.set(name, new Uint8Array());
      }
      return {
        async getFile() {
          const bytes = files.get(name)!;
          return { arrayBuffer: async () => bytes.slice().buffer };
        },
        async createWritable() {
          // Como el real: lo escrito queda aparte y solo reemplaza al archivo al cerrar.
          let pending: Uint8Array | undefined;
          return {
            async write(bytes: Uint8Array) {
              if (state.failNextWrite) {
                state.failNextWrite = false;
                throw new Error('Disco lleno');
              }
              pending = bytes.slice();
            },
            async close() { files.set(name, pending ?? new Uint8Array()); },
            async abort() { calls.aborted += 1; },
          };
        },
      };
    },
    async removeEntry(name: string) {
      calls.removed.push(name);
      files.delete(name);
    },
  };
  let created = false;
  const root = {
    async getDirectoryHandle(_name: string, options?: { create?: boolean }) {
      if (!created && !options?.create) throw notFound();
      created = true;
      return folder;
    },
  };
  return { files, calls, state, files_: makeOpfsProfileFiles(async () => root as unknown as FileSystemDirectoryHandle) };
}

describe('archivos del perfil en OPFS', () => {
  it('devuelve null si todavía no hay carpeta ni perfil', async () => {
    expect(await fakeRoot().files_.read()).toBeNull();
  });

  it('guarda y vuelve a leer los mismos bytes; guardar otra vez reemplaza al anterior', async () => {
    const { files_ } = fakeRoot();
    await files_.write(new Uint8Array([1, 2, 3]));
    expect(await files_.read()).toEqual(new Uint8Array([1, 2, 3]));
    await files_.write(new Uint8Array([9]));
    expect(await files_.read()).toEqual(new Uint8Array([9]));
  });

  it('si la escritura falla, aborta, propaga el error y deja intacto el perfil anterior', async () => {
    const { files_, calls, state } = fakeRoot();
    await files_.write(new Uint8Array([1, 2, 3]));
    state.failNextWrite = true;
    await expect(files_.write(new Uint8Array([7, 7]))).rejects.toThrow('Disco lleno');
    expect(calls.aborted).toBe(1);
    expect(await files_.read()).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('renombrar copia el perfil a otro nombre y quita el original', async () => {
    const { files_, files, calls } = fakeRoot();
    await files_.write(new Uint8Array([4, 5]));
    await files_.rename('perfil.danado.mundo');
    expect(files.get('perfil.danado.mundo')).toEqual(new Uint8Array([4, 5]));
    expect(calls.removed).toEqual(['perfil.mundo']);
    expect(await files_.read()).toBeNull();
  });

  it('no renombra ni quita nada si ya existe una copia con ese nombre', async () => {
    const { files_, files, calls } = fakeRoot();
    await files_.write(new Uint8Array([4, 5]));
    await files_.rename('copia.mundo');
    await files_.write(new Uint8Array([6]));
    await expect(files_.rename('copia.mundo')).rejects.toThrow(/copia.mundo/);
    expect(files.get('copia.mundo')).toEqual(new Uint8Array([4, 5]));
    expect(await files_.read()).toEqual(new Uint8Array([6]));
    expect(calls.removed).toEqual(['perfil.mundo']);
  });

  it('un error que no es «no existe» se propaga en vez de tomarse por perfil vacío', async () => {
    const root = { getDirectoryHandle: async () => { throw Object.assign(new Error('sin permiso'), { name: 'SecurityError' }); } };
    await expect(makeOpfsProfileFiles(async () => root as unknown as FileSystemDirectoryHandle).read()).rejects.toThrow('sin permiso');
  });
});

describe('¿hay OPFS?', () => {
  const writable = { prototype: { createWritable: () => undefined } } as unknown as typeof FileSystemFileHandle;
  it('pide getDirectory y createWritable', () => {
    const navigator = { storage: { getDirectory: () => undefined } } as unknown as Navigator;
    expect(opfsAvailable({ navigator, FileSystemFileHandle: writable })).toBe(true);
    expect(opfsAvailable({ navigator, FileSystemFileHandle: { prototype: {} } as unknown as typeof FileSystemFileHandle })).toBe(false);
    expect(opfsAvailable({ navigator: { storage: {} } as unknown as Navigator, FileSystemFileHandle: writable })).toBe(false);
    expect(opfsAvailable({})).toBe(false);
  });
});

describe('una sola pestaña guarda', () => {
  /** Web Locks de mentira: con `ifAvailable`, el segundo que pide el mismo candado recibe null. */
  function fakeLocks() {
    const held = new Set<string>();
    return {
      request: (name: string, _options: unknown, callback: (lock: unknown) => unknown) => {
        if (held.has(name)) return Promise.resolve(callback(null));
        held.add(name);
        return Promise.resolve(callback({ name }));
      },
    } as unknown as LockManager;
  }

  it('la primera pestaña toma el candado y la segunda no', async () => {
    const locks = fakeLocks();
    expect(await holdProfileLock(locks)).toBe(true);
    expect(await holdProfileLock(locks)).toBe(false);
  });

  it('sin Web Locks no se puede comprobar y se sigue guardando', async () => {
    expect(await holdProfileLock(undefined)).toBe(true);
  });
});

describe('guardar al ocultar o cerrar la pestaña', () => {
  function fakePage(visibility: 'hidden' | 'visible') {
    const listeners = new Map<string, () => void>();
    const documentListeners = new Map<string, () => void>();
    const page = {
      document: {
        visibilityState: visibility,
        addEventListener: (type: string, fn: () => void) => documentListeners.set(type, fn),
        removeEventListener: (type: string) => documentListeners.delete(type),
      },
      addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type),
    };
    return { page: page as unknown as Parameters<typeof saveOnPageHide>[1], listeners, documentListeners, set: (v: 'hidden' | 'visible') => { page.document.visibilityState = v; } };
  }

  it('guarda cuando la pestaña pasa a oculta y no cuando vuelve a verse', () => {
    const flush = vi.fn(async () => true);
    const { page, documentListeners, set } = fakePage('visible');
    saveOnPageHide(flush, page);
    documentListeners.get('visibilitychange')!();
    expect(flush).not.toHaveBeenCalled();
    set('hidden');
    documentListeners.get('visibilitychange')!();
    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('guarda en pagehide y deja de escuchar al retirarlo', () => {
    const flush = vi.fn(async () => true);
    const { page, listeners, documentListeners } = fakePage('visible');
    const stop = saveOnPageHide(flush, page);
    listeners.get('pagehide')!();
    expect(flush).toHaveBeenCalledTimes(1);
    stop();
    expect(listeners.size + documentListeners.size).toBe(0);
  });
});

describe('almacenamiento persistente', () => {
  it('pide persistencia una vez y no vuelve a pedirla si ya la tiene', async () => {
    const persist = vi.fn(async () => true);
    expect(await keepStorage({ persisted: async () => false, persist })).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
    persist.mockClear();
    expect(await keepStorage({ persisted: async () => true, persist })).toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  it('si el navegador falla o no ofrece el servicio, no rompe nada', async () => {
    expect(await keepStorage({ persisted: async () => { throw new Error('no'); }, persist: async () => true })).toBe(false);
    expect(await keepStorage(undefined)).toBe(false);
  });
});
