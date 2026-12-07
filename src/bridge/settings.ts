/**
 * La dirección de la instancia de la persona: lo único que la extensión recuerda (ADR 0016: «solo
 * acepta mensajes de la dirección de la instancia, que ella configura»). Se guarda en el
 * almacenamiento local de la extensión (nunca sincronizado con su cuenta del navegador).
 */
import { DEFAULT_INSTANCE } from './protocol';

/** Lo mínimo de `browser.storage.local` que se usa. */
export interface KeyValueStore {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

const KEY = 'instance';

/**
 * Una dirección de instancia válida: http(s) en este equipo (`localhost` o `127.0.0.1`), reducida a su
 * origen. Cualquier otra se rechaza: el script puente de esta versión solo vive en esas direcciones.
 */
export function parseInstance(text: string): string | undefined {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return undefined;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
  if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return undefined;
  return url.origin;
}

export async function loadInstance(store: KeyValueStore): Promise<string> {
  try {
    const saved = (await store.get(KEY))[KEY];
    return (typeof saved === 'string' && parseInstance(saved)) || DEFAULT_INSTANCE;
  } catch {
    return DEFAULT_INSTANCE;
  }
}

/** Guarda la dirección ya limpia y la devuelve; si no es válida no guarda nada. */
export async function saveInstance(store: KeyValueStore, text: string): Promise<string | undefined> {
  const instance = parseInstance(text);
  if (instance) await store.set({ [KEY]: instance });
  return instance;
}
