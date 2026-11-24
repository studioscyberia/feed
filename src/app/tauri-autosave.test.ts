import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CloseRequestedEvent, type Window } from '@tauri-apps/api/window';
import { BaseDirectory, exists, mkdir, readFile, rename, writeFile } from '@tauri-apps/plugin-fs';
import { saveOnTauriClose, tauriProfileFiles } from './tauri-autosave';

const { onCloseRequested } = vi.hoisted(() => ({ onCloseRequested: vi.fn<Window['onCloseRequested']>() }));

vi.mock('@tauri-apps/api/window', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/window')>(),
  getCurrentWindow: () => ({ onCloseRequested }),
}));

vi.mock('@tauri-apps/plugin-fs', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/plugin-fs')>(),
  exists: vi.fn(),
  mkdir: vi.fn(),
  readFile: vi.fn(),
  rename: vi.fn(),
  writeFile: vi.fn(),
}));

const filename = 'feed/perfil.mundo';
const temporary = 'feed/perfil.mundo.tmp';
const appData = BaseDirectory.AppData;

beforeEach(() => vi.resetAllMocks());

describe('archivos del perfil en Tauri', () => {
  it('devuelve null si no existe el perfil', async () => {
    vi.mocked(exists).mockResolvedValue(false);
    expect(await tauriProfileFiles.read()).toBeNull();
    expect(exists).toHaveBeenCalledExactlyOnceWith(filename, { baseDir: appData });
    expect(readFile).not.toHaveBeenCalled();
  });

  it('lee los bytes si existe el perfil', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    vi.mocked(exists).mockResolvedValue(true);
    vi.mocked(readFile).mockResolvedValue(bytes);
    expect(await tauriProfileFiles.read()).toEqual(bytes);
    expect(readFile).toHaveBeenCalledExactlyOnceWith(filename, { baseDir: appData });
  });

  it('crea la carpeta, escribe el temporal y lo renombra en AppData', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    await tauriProfileFiles.write(bytes);
    expect(mkdir).toHaveBeenCalledExactlyOnceWith('feed', { baseDir: appData, recursive: true });
    expect(writeFile).toHaveBeenCalledExactlyOnceWith(temporary, bytes, { baseDir: appData });
    expect(rename).toHaveBeenCalledExactlyOnceWith(temporary, filename, { oldPathBaseDir: appData, newPathBaseDir: appData });
    expect(mkdir).toHaveBeenCalledBefore(vi.mocked(writeFile));
    expect(writeFile).toHaveBeenCalledBefore(vi.mocked(rename));
  });

  it('no renombra el temporal si falla la escritura', async () => {
    vi.mocked(writeFile).mockRejectedValue(new Error('Disco lleno'));
    await expect(tauriProfileFiles.write(new Uint8Array([1]))).rejects.toThrow('Disco lleno');
    expect(rename).not.toHaveBeenCalled();
  });

  it('rechaza el renombrado sin mover el perfil si el destino ya existe', async () => {
    vi.mocked(exists).mockResolvedValue(true);
    const copyName = 'perfil.danado-2026-11-23.mundo';
    await expect(tauriProfileFiles.rename(copyName)).rejects.toThrow(copyName);
    expect(exists).toHaveBeenCalledExactlyOnceWith(`feed/${copyName}`, { baseDir: appData });
    expect(rename).not.toHaveBeenCalled();
  });
});

describe('cierre de Tauri', () => {
  it('previene el cierre si flush devuelve false', async () => {
    const flush = vi.fn(async () => false);
    await saveOnTauriClose(flush);
    const [handleClose] = onCloseRequested.mock.lastCall!;
    const event = new CloseRequestedEvent({ event: 'tauri://close-requested', id: 1, payload: undefined });
    await handleClose(event);
    expect(flush).toHaveBeenCalledTimes(1);
    expect(event.isPreventDefault()).toBe(true);
  });

  it('previene el segundo cierre mientras se guarda el primero', async () => {
    let finishFlush!: (saved: boolean) => void;
    const pending = new Promise<boolean>((resolve) => { finishFlush = resolve; });
    const flush = vi.fn(() => pending);
    await saveOnTauriClose(flush);
    const [handleClose] = onCloseRequested.mock.lastCall!;
    const first = new CloseRequestedEvent({ event: 'tauri://close-requested', id: 1, payload: undefined });
    const second = new CloseRequestedEvent({ event: 'tauri://close-requested', id: 2, payload: undefined });

    const firstClose = handleClose(first);
    const secondClose = handleClose(second);
    const preventedWhileSaving = second.isPreventDefault();
    finishFlush(true);
    await Promise.all([firstClose, secondClose]);

    expect(preventedWhileSaving).toBe(true);
    expect(first.isPreventDefault()).toBe(false);
    expect(flush).toHaveBeenCalledTimes(1);
  });
});
