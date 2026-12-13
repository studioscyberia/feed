/**
 * El script puente de la pestaña de la app (ADR 0029), común a las dos extensiones (la de las capas
 * 1 a 3 y la de las recetas, ADR 0030). Corre en las páginas de este equipo (`localhost` y
 * `127.0.0.1`, en cualquier puerto) pero **solo actúa** si el origen de la pestaña es exactamente el
 * de la instancia que la persona configuró (`isInstanceOrigin`). Mientras no llegue un mensaje de la
 * propia extensión no hace nada: no lee la página ni escribe en ella.
 *
 * Recibe lo que usa del navegador, en lugar de importarlo, para poder probarse en Node.
 */
import type { ExtensionResponse } from '../contracts';
import { t } from '../app/i18n';
import {
  FROM_EXTENSION, isInstanceOrigin, isPopupMessage, isRequestEnvelope, parseRequest, parseResponse,
  type AppRequestMessage, type BridgeAnswer, type BridgeWindow, type ResponseEnvelope,
} from './protocol';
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
  /**
   * Solo la extensión que atiende pedidos de la app (la de recetas, ADR 0031) lo da: le pasa la petición
   * a su proceso de fondo y devuelve lo que este contesta. Sin esto, el puente solo reparte ofertas.
   */
  forwardRequest?(message: AppRequestMessage): Promise<unknown>;
}

const refusal = (message: string): ExtensionResponse => ({ type: 'error', error: { code: 'unavailable', url: '', message } });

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

  const { forwardRequest, window: win } = env;
  if (!forwardRequest) return;
  // El camino contrario: la app le escribe a su propia ventana y este script recoge lo que cumple tres
  // cosas (viene de esta ventana, con el origen de esta página y con el sobre de la app). Lo demás se
  // ignora sin contestar, y si la pestaña no es la instancia configurada, también.
  win.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== (win as unknown) || event.origin !== win.location.origin) return;
    const envelope: unknown = event.data;
    if (!isRequestEnvelope(envelope)) return;
    void (async () => {
      if (!isInstanceOrigin(win.location.origin, await loadInstance(env.storage))) return;
      const request = parseRequest(envelope.request);
      let response: ExtensionResponse;
      if (!request) response = refusal(t('render.error.unsupported'));
      else {
        try {
          response = parseResponse(await forwardRequest({ rz: FROM_EXTENSION, type: 'app-request', request })) ?? refusal(t('render.error.unsupported'));
        } catch {
          response = refusal(t('render.error.background'));
        }
      }
      const reply: ResponseEnvelope = { rz: FROM_EXTENSION, id: envelope.id, response };
      win.postMessage(reply, win.location.origin);
    })();
  });
}
