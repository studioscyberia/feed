/**
 * El puente dentro de la pestaña de la app (ADR 0029). Corre en las páginas de este equipo
 * (`localhost` y `127.0.0.1`, en cualquier puerto) pero **solo actúa** si el origen de la pestaña es
 * exactamente el de la instancia que la persona configuró (`isInstanceOrigin`). Mientras no llegue un
 * mensaje de la propia extensión no hace nada: no lee la página ni escribe en ella.
 */
import { defineContentScript } from 'wxt/utils/define-content-script';
import { browser } from 'wxt/browser';
import { isInstanceOrigin, isPopupMessage, LOCAL_PATTERNS } from '../../src/bridge/protocol';
import { relayOffer } from '../../src/bridge/relay';
import { loadInstance } from '../../src/bridge/settings';

export default defineContentScript({
  matches: [...LOCAL_PATTERNS],
  main() {
    browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
      // Solo se atiende a la propia extensión (su ventana), nunca a una página.
      if (sender.id !== browser.runtime.id || !isPopupMessage(message)) return undefined;
      void (async () => {
        const instance = await loadInstance(browser.storage.local);
        if (!isInstanceOrigin(location.origin, instance)) {
          // Una pestaña de este equipo que no es la instancia: no contesta como si lo fuera.
          sendResponse({ type: 'rejected', reason: 'invalid' });
          return;
        }
        sendResponse(await relayOffer(message.offer, window));
      })();
      return true; // la respuesta llega después
    });
  },
});
