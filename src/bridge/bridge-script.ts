/**
 * El script puente de la pestaña de la app (ADR 0029), común a las dos extensiones (la de las capas
 * 1 a 3 y la de las recetas, ADR 0030). Corre en las páginas de este equipo (`localhost` y
 * `127.0.0.1`, en cualquier puerto) pero **solo actúa** si el origen de la pestaña es exactamente el
 * de la instancia que la persona configuró (`isInstanceOrigin`). Mientras no llegue un mensaje de la
 * propia extensión no hace nada: no lee la página ni escribe en ella.
 *
 * Recibe lo que usa del navegador, en lugar de importarlo, para poder probarse en Node.
 */
import { isInstanceOrigin, isPopupMessage, type BridgeAnswer, type BridgeWindow } from './protocol';
import { relayOffer, type RelayOptions } from './relay';
import { loadInstance, type KeyValueStore } from './settings';

export interface BridgeEnv {
  /** Id de esta extensión: lo único de quien se acepta un mensaje. */
  extensionId: string;
  /** Registra quien atiende los mensajes de la extensión (`runtime.onMessage`). Devolver `true` es «contesto después». */
  onMessage(listener: (message: unknown, senderId: string | undefined, respond: (answer: unknown) => void) => boolean | undefined): void;
  storage: KeyValueStore;
  window: BridgeWindow;
  relay?: RelayOptions;
}

export function installBridge(env: BridgeEnv): void {
  env.onMessage((message, senderId, respond) => {
    // Solo se atiende a la propia extensión (su ventana), nunca a una página.
    if (senderId !== env.extensionId || !isPopupMessage(message)) return undefined;
    void (async () => {
      const instance = await loadInstance(env.storage);
      // Una pestaña de este equipo que no es la instancia: no contesta como si lo fuera.
      const answer: BridgeAnswer = isInstanceOrigin(env.window.location.origin, instance)
        ? await relayOffer(message.offer, env.window, env.relay)
        : { type: 'rejected', reason: 'invalid' };
      respond(answer);
    })();
    return true; // la respuesta llega después
  });
}
