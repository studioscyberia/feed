/**
 * Estado de la app. La app es una puerta (D63): no guarda nada de nadie fuera de esta pestaña.
 * Todo lo que importa vive en la sesión del perfil; aquí solo está lo que la pantalla necesita.
 */
import type { BackupStatus, WorldManifest } from '../contracts';
import { LocalCollectorTransport } from '../collector/transport';
import { ProfileSession } from '../profile/session';
import { DEFAULT_SKIN, deriveSkin, type Skin } from '../world/skin';

export type View = 'feed' | 'territory' | 'publish';

const prefersCalm = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce), (prefers-contrast: more)').matches;

export const transport = new LocalCollectorTransport('');
export const nowIso = (): string => new Date().toISOString();

class AppState {
  session = $state.raw<ProfileSession | null>(null);
  /** Sube tras cada cambio para que las pantallas vuelvan a leer. */
  tick = $state(0);
  view = $state<View>('feed');
  /** Las 24 palabras, solo justo después de crear el perfil. */
  words = $state<string[] | null>(null);
  flash = $state<string | null>(null);
  /** La piel de la app: sale del color de la persona (D44, D112). */
  skin = $state<Skin>(DEFAULT_SKIN);
  /**
   * Modo sobrio: sin brillos, hilos ni esquinas (D112). Arranca encendido si el sistema pide menos movimiento
   * o más contraste; la persona lo cambia en esta sesión. No se guarda: la app no guarda nada fuera de la pestaña (D63).
   */
  sober = $state(prefersCalm());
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

  /** Vista previa en vivo mientras se elige el color, antes de que exista el perfil. */
  previewColor(value: string): void {
    this.skin = deriveSkin({ kind: 'color', value });
  }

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
      this.skin = deriveSkin(world.mark);
      this.title = world.tokens.title ?? '';
    }
    this.bump();
  }

  async leave(): Promise<void> {
    await this.session?.close();
    this.session = null;
    this.words = null;
    this.flash = null;
    this.skin = DEFAULT_SKIN;
    this.title = '';
    this.bump();
  }
}

export const app = new AppState();
