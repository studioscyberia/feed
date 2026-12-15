/** El script puente compartido por las dos extensiones: a quién le contesta y a quién no. Sin navegador. */
import { describe, expect, it } from 'vitest';
import { installBridge, type BridgeEnv } from './bridge-script';
import { DEFAULT_INSTANCE, FROM_APP, FROM_EXTENSION, type BridgeWindow } from './protocol';
import type { KeyValueStore } from './settings';

const EXTENSION = 'mi-extension';
const offer = { type: 'recipe', recipe: '{"receta":1,"pagina":"https://blog.test/"}' } as const;

function setup(origin: string, saved?: string) {
  const listeners = new Set<(event: MessageEvent) => void>();
  const posted: unknown[] = [];
  const win: BridgeWindow = {
    location: { origin },
    addEventListener: (_type, listener) => void listeners.add(listener),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
    postMessage: (message) => {
      posted.push(message);
      // La app contesta como contesta la de verdad: con el mismo id.
      const { id } = message as { id: string };
      for (const listener of [...listeners]) listener({ data: { rz: FROM_APP, id, result: { type: 'received' } }, source: win, origin } as unknown as MessageEvent);
    },
  };
  const storage: KeyValueStore = { get: async () => (saved ? { instance: saved } : {}), set: async () => undefined };
  let handler: Parameters<BridgeEnv['onMessage']>[0] | undefined;
  installBridge({ extensionId: EXTENSION, onMessage: (listener) => void (handler = listener), storage, window: win, relay: { timeoutMs: 50 } });
  /** `sender: null` es un mensaje sin remitente conocido. */
  const send = (message: unknown, sender: string | null = EXTENSION) =>
    new Promise<{ returned: boolean | undefined; answer?: unknown }>((resolve) => {
      let returned: boolean | undefined;
      returned = handler!(message, sender ?? undefined, (answer) => resolve({ returned, answer }));
      if (!returned) resolve({ returned });
    });
  return { send, posted };
}

const popupMessage = { rz: FROM_EXTENSION, type: 'offer', offer };

describe('installBridge', () => {
  it('en la pestaña de la instancia, le pasa la oferta a la app y devuelve lo que contesta', async () => {
    const { send, posted } = setup(DEFAULT_INSTANCE);
    expect(await send(popupMessage)).toEqual({ returned: true, answer: { type: 'received' } });
    expect(posted).toHaveLength(1);
  });

  it('en otra pestaña de este equipo (otro puerto), contesta que la rechaza y no le pasa nada a la página', async () => {
    const { send, posted } = setup('http://localhost:3000');
    expect(await send(popupMessage)).toEqual({ returned: true, answer: { type: 'rejected', reason: 'invalid' } });
    expect(posted).toEqual([]);
  });

  it('usa la dirección que la persona guardó', async () => {
    const { send } = setup('http://127.0.0.1:5000', 'http://127.0.0.1:5000');
    expect(await send(popupMessage)).toMatchObject({ answer: { type: 'received' } });
  });

  it('no atiende lo que no viene de la propia extensión ni lo que no es una oferta', async () => {
    const { send, posted } = setup(DEFAULT_INSTANCE);
    expect(await send(popupMessage, 'otra-extension')).toEqual({ returned: undefined });
    expect(await send(popupMessage, null)).toEqual({ returned: undefined });
    expect(await send({ rz: FROM_EXTENSION, type: 'ping' })).toEqual({ returned: undefined });
    expect(await send('hola')).toEqual({ returned: undefined });
    expect(posted).toEqual([]);
  });
});
