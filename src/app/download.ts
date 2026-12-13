import { appDataDir, join } from '@tauri-apps/api/path';
import { exists, mkdir, readDir, readFile, stat, writeFile } from '@tauri-apps/plugin-fs';

/** Entrega un archivo a la persona; bajo Tauri también conserva la maleta en los datos de la app. */
export async function saveBlob(blob: Blob, filename: string): Promise<string | null> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    const directory = await maletasDirectory();
    await mkdir(directory, { recursive: true });
    const path = await join(directory, safeFilename(filename));
    await writeFile(path, new Uint8Array(await blob.arrayBuffer()));
    return path;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return null;
}

/** Devuelve los bytes de la maleta más recientemente guardada bajo Tauri. */
export async function readLatestSavedBundle(): Promise<Uint8Array | null> {
  const directory = await maletasDirectory();
  if (!(await exists(directory))) return null;

  const entries = await readDir(directory);
  const candidates = entries.filter((entry) => entry.isFile && !entry.isSymlink && entry.name.toLowerCase().endsWith('.mundo'));
  const saved = await Promise.all(
    candidates.map(async (entry) => {
      const path = await join(directory, entry.name);
      const info = await stat(path);
      return { path, modified: info.mtime?.getTime() ?? 0 };
    }),
  );
  saved.sort((a, b) => b.modified - a.modified);
  const latest = saved[0];
  return latest ? readFile(latest.path) : null;
}

async function maletasDirectory(): Promise<string> {
  return join(await appDataDir(), 'maletas');
}

function safeFilename(filename: string): string {
  const safe = filename.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
  return safe.toLowerCase().endsWith('.mundo') ? safe : 'maleta.mundo';
}
