/**
 * Estado de la app. La app es una puerta (D63): no guarda nada de nadie fuera de esta pestaña.
 * Todo lo que importa vive en la sesión del perfil; aquí solo está lo que la pantalla necesita.
 */
import type { BackupStatus, Mark, WorldManifest } from '../contracts';
import { LocalCollectorTransport } from '../collector/transport';
import { TauriTransport } from '../collector/tauri-transport';
import { ProfileSession } from '../profile/session';
import { deriveTokens, DEFAULT_COLOR } from '../world/tokens';

export type View = 'feed' | 'territory' | 'publish';

const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const transport = inTauri ? new TauriTransport() : new LocalCollectorTransport('');
export const nowIso = (): string => new Date().toISOString();

class AppState {
  session = $state.raw<ProfileSession | null>(null);
  /** Sube tras cada cambio para que las pantallas vuelvan a leer. */
  tick = $state(0);
  view = $state<View>('feed');
  /** Las 24 palabras, solo justo después de crear el perfil. */
  words = $state<string[] | null>(null);
  flash = $state<string | null>(null);
  colors = $state(deriveTokens({ kind: 'color', value: DEFAULT_COLOR } as Mark).colors);
  title = $state('');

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
