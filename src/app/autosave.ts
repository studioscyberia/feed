import { OpenError, ProfileSyntaxError, openFeedProfile, openFromBundle, type ProfileSession } from '../profile/session';
import { BundleError, packBundle } from '../stores/bundle';

export interface ProfileFiles {
  read(): Promise<Uint8Array | null>;
  write(bytes: Uint8Array): Promise<void>;
  rename(filename: string): Promise<void>;
}

export type AutosaveNotice =
  | { kind: 'corrupt'; filename: string; detail: string }
  | { kind: 'save-error'; detail: string }
  | { kind: 'saved' };

type Notify = (notice: AutosaveNotice) => void;

export function errorDetail(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function onCorruptProfile(files: ProfileFiles, notify: Notify, clock: () => string, error: unknown): Promise<ProfileSession> {
  // TODO(human): ofrecer abrir la copia dañada puede repetir el fallo o confundir el diagnóstico.
  // Una copia de seguridad rotativa consume espacio y puede desplazar la última copia sana.
  // Detener el arranque y preguntar conserva el control, pero bloquea la lectura.
  const filename = `perfil.danado-${clock().replace(/[:.]/g, '-')}.mundo`;
  await files.rename(filename);
  notify({ kind: 'corrupt', filename, detail: errorDetail(error) });
  return openFeedProfile(clock);
}

export class ProfileBlockedError extends Error {
  constructor(
    readonly reason: 'newer' | 'too-large' | 'unreadable',
    readonly detail: string,
  ) {
    super(detail);
    this.name = 'ProfileBlockedError';
  }
}

export function isProvenCorruption(error: unknown): boolean {
  if (error instanceof BundleError) return error.code === 'corrupt' || error.code === 'bad-path';
  if (error instanceof OpenError) return error.code === 'no-profile' || error.code === 'not-a-bundle';
  return error instanceof ProfileSyntaxError;
}

async function loadProfile(files: ProfileFiles, notify: Notify, clock: () => string): Promise<ProfileSession> {
  let bytes: Uint8Array | null;
  try {
    bytes = await files.read();
  } catch (error) {
    throw new ProfileBlockedError('unreadable', errorDetail(error));
  }
  if (bytes === null) return openFeedProfile(clock);
  try {
    return await openFromBundle(bytes, 'own', clock);
  } catch (error) {
    if (isProvenCorruption(error)) return onCorruptProfile(files, notify, clock, error);
    if ((error instanceof BundleError || error instanceof OpenError) && error.code === 'unknown-schema') {
      throw new ProfileBlockedError('newer', errorDetail(error));
    }
    if (error instanceof BundleError && (error.code === 'too-large' || error.code === 'too-many-files')) {
      throw new ProfileBlockedError('too-large', errorDetail(error));
    }
    throw new ProfileBlockedError('unreadable', errorDetail(error));
  }
}

export async function openAutosavedFeed(files: ProfileFiles, notify: Notify, clock = () => new Date().toISOString()) {
  const session = await loadProfile(files, notify, clock);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<boolean> | undefined;

  async function write(): Promise<boolean> {
    const snapshot = session.store.snapshot();
    try {
      const { blob } = await packBundle(snapshot, clock());
      await files.write(new Uint8Array(await blob.arrayBuffer()));
      session.markSaved(snapshot.version);
    } catch (error) {
      notify({ kind: 'save-error', detail: errorDetail(error) });
      return false;
    }
    notify({ kind: 'saved' });
    return true;
  }

  function save(): Promise<boolean> {
    saving ??= write().finally(() => { saving = undefined; });
    return saving;
  }

  const pending = () => session.backup().unsaved > 0;

  function cancelTimer(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  function schedule(): void {
    cancelTimer();
    const scheduled = setTimeout(async () => {
      await saving;
      if (timer !== scheduled) return;
      timer = undefined;
      if (pending()) await save();
    }, 1000);
    timer = scheduled;
  }

  const stopWatching = session.store.onChange(schedule);
  if (pending()) schedule();

  return {
    session,
    async flush(): Promise<boolean> {
      while (pending()) {
        cancelTimer();
        if (!(await save())) return false;
      }
      return true;
    },
    dispose(): void {
      stopWatching();
      cancelTimer();
    },
  };
}
