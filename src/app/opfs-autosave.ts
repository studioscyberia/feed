/**
 * Guardado del perfil en el navegador, sin Tauri. OPFS (origin private file system) es una carpeta
 * que el navegador le da a esta página y que sobrevive al cerrarla: no es visible para la persona
 * en su sistema de archivos, pero sí queda en su equipo. Implementa la misma interfaz
 * `ProfileFiles` que el guardado de Tauri, así que el resto de la app no sabe cuál usa.
 */
import type { ProfileFiles } from './autosave';
import { t } from './i18n';

const directoryName = 'feed';
const profileName = 'perfil.mundo';
const lockName = 'rz-perfil';

type Root = () => Promise<FileSystemDirectoryHandle>;

const isNotFound = (error: unknown) => (error as { name?: string } | null)?.name === 'NotFoundError';

/**
 * ¿Puede este navegador guardar el perfil en OPFS? Se pide `createWritable` porque escribe en un
 * archivo temporal y lo cambia por el original al cerrar: así una escritura cortada no deja el
 * perfil a medias. Sin él (Safari anterior a la 26) la ventana queda sin guardado, como antes.
 */
export function opfsAvailable(env: { navigator?: Navigator; FileSystemFileHandle?: typeof FileSystemFileHandle } = globalThis): boolean {
  return typeof env.navigator?.storage?.getDirectory === 'function'
    && typeof env.FileSystemFileHandle?.prototype?.createWritable === 'function';
}

async function exists(directory: FileSystemDirectoryHandle, name: string): Promise<boolean> {
  try {
    await directory.getFileHandle(name);
    return true;
  } catch (error) {
    if (isNotFound(error)) return false;
    throw error;
  }
}

async function put(file: FileSystemFileHandle, bytes: Uint8Array): Promise<void> {
  const writable = await file.createWritable();
  try {
    await writable.write(bytes as Uint8Array<ArrayBuffer>);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => undefined);
    throw error;
  }
}

export function makeOpfsProfileFiles(root: Root = () => navigator.storage.getDirectory()): ProfileFiles {
  const directory = async (create: boolean) => (await root()).getDirectoryHandle(directoryName, { create });
  return {
    async read() {
      try {
        const file = await (await directory(false)).getFileHandle(profileName);
        return new Uint8Array(await (await file.getFile()).arrayBuffer());
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    async write(bytes) {
      const file = await (await directory(true)).getFileHandle(profileName, { create: true });
      await put(file, bytes);
    },
    async rename(filename) {
      const folder = await directory(false);
      if (await exists(folder, filename)) throw new Error(t('app.autosave.copy-exists', { filename }));
      const original = await (await folder.getFileHandle(profileName)).getFile();
      await put(await folder.getFileHandle(filename, { create: true }), new Uint8Array(await original.arrayBuffer()));
      // Primero la copia y después el borrado: si algo falla en medio, el original sigue en su sitio.
      await folder.removeEntry(profileName);
    },
  };
}

export const opfsProfileFiles = makeOpfsProfileFiles();

/**
 * Una sola pestaña guarda el perfil. Con dos abiertas, cada una escribiría su copia entera y la
 * última pisaría a la otra sin avisar. El candado (Web Locks) se suelta solo al cerrar la pestaña.
 * Devuelve `false` si otra pestaña ya lo tiene. Sin Web Locks no se puede comprobar y se sigue.
 */
export function holdProfileLock(locks: LockManager | undefined = globalThis.navigator?.locks): Promise<boolean> {
  if (!locks) return Promise.resolve(true);
  return new Promise((resolve, reject) => {
    locks
      .request(lockName, { ifAvailable: true }, (lock) => {
        resolve(lock !== null);
        // Mientras esta promesa siga pendiente, el candado sigue tomado.
        return lock ? new Promise<never>(() => undefined) : undefined;
      })
      .catch(reject);
  });
}

/**
 * Guarda lo pendiente cuando la pestaña se oculta o se cierra. Es un esfuerzo: el navegador puede
 * cortar una escritura que no termine a tiempo, por eso el guardado normal ocurre un segundo después
 * de cada cambio y esto solo cubre el último.
 */
export function saveOnPageHide(flush: () => Promise<boolean>, page: Pick<Window, 'addEventListener'> & { document: Document } = window): () => void {
  const onHide = () => { void flush(); };
  const onVisibility = () => { if (page.document.visibilityState === 'hidden') onHide(); };
  page.document.addEventListener('visibilitychange', onVisibility);
  page.addEventListener('pagehide', onHide);
  return () => {
    page.document.removeEventListener('visibilitychange', onVisibility);
    (page as unknown as Window).removeEventListener('pagehide', onHide);
  };
}

/**
 * TODO(human): ¿pedirle al navegador que no borre estos datos cuando le falte espacio?
 * Pedirlo (`persist()`) protege el perfil: Chrome decide solo, Firefox muestra un aviso a la persona
 * y Safari borra los datos de un sitio que no se usa en siete días si no se pide. No pedirlo evita el
 * aviso pero deja el perfil expuesto a ese borrado. Esta versión pide una vez, sin interfaz propia.
 */
export async function keepStorage(storage: Pick<StorageManager, 'persist' | 'persisted'> | undefined = globalThis.navigator?.storage): Promise<boolean> {
  try {
    if (!storage) return false;
    return (await storage.persisted()) || (await storage.persist());
  } catch {
    return false;
  }
}
