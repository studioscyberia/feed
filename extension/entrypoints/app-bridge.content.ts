/**
 * El puente dentro de la pestaña de la app (ADR 0029). Toda la lógica está en `src/bridge/bridge-script.ts`
 * (la comparte la otra extensión); aquí solo se le dan las piezas del navegador.
 */
import { defineContentScript } from 'wxt/utils/define-content-script';
import { browser } from 'wxt/browser';
import { LOCAL_PATTERNS } from '../../src/bridge/protocol';
import { installBridge } from '../../src/bridge/bridge-script';

export default defineContentScript({
  matches: [...LOCAL_PATTERNS],
  main() {
    installBridge({
      extensionId: browser.runtime.id,
      onMessage: (listener) => browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => listener(message, sender.id, sendResponse)),
      storage: browser.storage.local,
      window,
    });
  },
});
