/**
 * Estado de la app. Tauri conserva el perfil local y el navegador lo mantiene en memoria.
 * Todo lo que importa vive en la sesión del perfil; aquí solo está lo que la pantalla necesita.
 */
import type { BackupStatus, Mark, WorldManifest } from '../contracts';
import { makeExtensionRenderer } from '../bridge/extension-renderer';
import { LocalCollectorTransport } from '../collector/transport';
import { TauriTransport } from '../collector/tauri-transport';
import { openFeedProfile, type ProfileSession } from '../profile/session';
import { deriveTokens, DEFAULT_COLOR } from '../world/tokens';
import { ProfileBlockedError, errorDetail, openAutosavedFeed, type AutosaveNotice } from './autosave';
import { holdProfileLock, keepStorage, opfsAvailable, opfsProfileFiles, saveOnPageHide } from './opfs-autosave';
import { t } from './i18n';

export type View = 'feed' | 'territory' | 'publish';
export type FeedMode = 'list' | 'edition';

export const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const transport = inTauri ? new TauriTransport() : new LocalCollectorTransport('');
/**
 * Quien lee con el navegador de la persona, por la extensión (capa 6, ADR 0031). Solo existe en la
 * versión web: la app de escritorio no tiene un puente a una extensión.
 */
export const renderer = typeof window !== 'undefined' && !inTauri ? makeExtensionRenderer(window) : undefined;
export const nowIso = (): string => new Date().toISOString();

class AppState {
  session = $state.raw<ProfileSession | null>(null);
  /** Sube tras cada cambio para que las pantallas vuelvan a leer. */
  tick = $state(0);
  view = $state<View>('feed');
  feedMode = $state<FeedMode>('list');
  /** Las 24 palabras, solo justo después de crear el perfil. */
  words = $state<string[] | null>(null);
  flash = $state<string | null>(null);
  colors = $state(deriveTokens({ kind: 'color', value: DEFAULT_COLOR } as Mark).colors);
  title = $state('');
  persistent = $state(false);
  profileNotice = $state<string | null>(null);
  autosaveError = $state<string | null>(null);
  startupError = $state<string | null>(null);
  blocked = $state<string | null>(null);

  backup = $derived.by<BackupStatus | null>(() => {
    void this.tick;
    return this.session?.backup() ?? null;
  });

  /** ¿Está abierta la llave? Depende de `tick` porque el firmante cambia dentro de la sesión, fuera del alcance de Svelte. */
  unlocked = $derived.by<boolean>(() => {
    void this.tick;
    return this.session?.signer != null;
  });

  bump(): void {
    this.tick += 1;
  }

  say(message: string): void {
    this.flash = message;
  }

  async start(): Promise<void> {
    if (this.session || this.blocked) return;
    if (inTauri) {
      try {
        const { tauriProfileFiles, saveOnTauriClose, setFeedWindowTitle } = await import('./tauri-autosave');
        void setFeedWindowTitle(t('app.name')).catch((error: unknown) => {
          this.startupError = t('app.title.failed', { detail: errorDetail(error) });
        });
        const autosave = await openAutosavedFeed(tauriProfileFiles, (notice) => this.reportAutosave(notice), nowIso);
        try {
          await saveOnTauriClose(autosave.flush);
        } catch (error) {
          autosave.dispose();
          throw error;
        }
        this.persistent = true;
        this.session = autosave.session;
        return;
      } catch (error) {
        if (this.failStart(error)) return;
      }
    } else if (opfsAvailable()) {
      try {
        if (!(await holdProfileLock())) throw new Error(t('app.autosave.other-tab'));
        const autosave = await openAutosavedFeed(opfsProfileFiles, (notice) => this.reportAutosave(notice), nowIso);
        saveOnPageHide(autosave.flush);
        void keepStorage();
        this.persistent = true;
        this.session = autosave.session;
        return;
      } catch (error) {
        if (this.failStart(error)) return;
      }
    }
    const session = await openFeedProfile(nowIso);
    // La receta de fábrica no cuenta como un cambio de la persona.
    session.markSaved();
    this.session = session;
  }

  /** Un perfil que no se puede abrir bloquea la app; cualquier otro fallo la deja abrir sin guardado. */
  private failStart(error: unknown): boolean {
    if (error instanceof ProfileBlockedError) {
      this.blocked = t(`app.autosave.blocked.${error.reason}`, { detail: error.detail });
      return true;
    }
    this.startupError = t('app.autosave.unavailable', { detail: errorDetail(error) });
    return false;
  }

  private reportAutosave(notice: AutosaveNotice): void {
    if (notice.kind === 'corrupt') {
      this.profileNotice = t('app.autosave.corrupt', { filename: notice.filename, detail: notice.detail });
    } else {
      this.autosaveError = notice.kind === 'save-error' ? t('app.autosave.failed', { detail: notice.detail }) : null;
    }
  }

  async enter(session: ProfileSession, words: string[] | null = null): Promise<void> {
    this.session = session;
    this.words = words;
    this.view = 'feed';
    this.flash = null;
    const raw = await session.store.read('world/world.json');
    if (raw) {
      const world = JSON.parse(new TextDecoder().decode(raw)) as WorldManifest;
      this.colors = world.tokens.colors;
      this.title = world.tokens.title ?? '';
    }
    this.bump();
  }

  async leave(): Promise<void> {
    await this.session?.close();
    this.session = null;
    this.words = null;
    this.flash = null;
    this.colors = deriveTokens({ kind: 'color', value: DEFAULT_COLOR }).colors;
    this.title = '';
    this.bump();
  }
}

export const app = new AppState();
