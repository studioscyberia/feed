/**
 * El puente dentro de la pestaña de la app (ADR 0029). Es el mismo de la primera extensión: toda la
 * lógica está en `src/bridge/bridge-script.ts`; aquí solo se le dan las piezas del navegador. Esta
 * extensión, además, le pasa a su proceso de fondo lo que la app le pide (ADR 0031).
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
      forwardRequest: (message) => browser.runtime.sendMessage(message),
    });
  },
});
