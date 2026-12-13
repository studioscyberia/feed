import { getCurrentWindow } from '@tauri-apps/api/window';
import { BaseDirectory, exists, mkdir, readFile, rename, writeFile } from '@tauri-apps/plugin-fs';
import type { ProfileFiles } from './autosave';
import { t } from './i18n';

const directory = 'feed';
const path = `${directory}/perfil.mundo`;
const temporary = `${path}.tmp`;
const base = { baseDir: BaseDirectory.AppData };
const moveBase = { oldPathBaseDir: base.baseDir, newPathBaseDir: base.baseDir };

export const tauriProfileFiles: ProfileFiles = {
  async read() {
    return (await exists(path, base)) ? readFile(path, base) : null;
  },
  async write(bytes) {
    await mkdir(directory, { ...base, recursive: true });
    await writeFile(temporary, bytes, base);
    await rename(temporary, path, moveBase);
  },
  async rename(filename) {
    const destination = `${directory}/${filename}`;
    if (await exists(destination, base)) throw new Error(t('app.autosave.copy-exists', { filename }));
    await rename(path, destination, moveBase);
  },
};

export function setFeedWindowTitle(title: string): Promise<void> {
  return getCurrentWindow().setTitle(title);
}

export async function saveOnTauriClose(flush: () => Promise<boolean>): Promise<void> {
  let closing = false;
  await getCurrentWindow().onCloseRequested(async (event) => {
    if (closing) {
      event.preventDefault();
      return;
    }
    closing = true;
    if (!(await flush())) {
      event.preventDefault();
      closing = false;
    }
  });
}
