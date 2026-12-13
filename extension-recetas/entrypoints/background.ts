/**
 * El proceso de fondo de la extensión de recetas. Hace dos cosas, y solo cuando se las piden:
 *
 * 1. Al pulsar el icono abre la página de señalar (`picker.html`) junto a la pestaña, con su número.
 *    La lectura de la pestaña ocurre allí, con el permiso `activeTab` que da el propio gesto.
 * 2. Cuando la app le pide leer una página con el navegador (capa 6, ADR 0031), la abre en una pestaña
 *    de fondo, espera a que su JavaScript la pinte y devuelve el documento. Solo sitios que la persona
 *    autorizó, y solo si la petición viene de la pestaña de su Feed (`render-service.ts`).
 *
 * No observa la navegación ni lee páginas por su cuenta.
 */
import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { isAppRequestMessage, MAX_OFFER_BYTES, parseRequest } from '../../src/bridge/protocol';
import { createRenderService, type RenderApi } from '../../src/bridge/render-service';
import { loadInstance } from '../../src/bridge/settings';
import { settleAndSnapshot, type Snapshot } from '../../src/bridge/snapshot';
import { t } from '../../src/app/i18n';

const api: RenderApi = {
  hasPermission: (origin) => browser.permissions.contains({ origins: [`${origin}/*`] }),
  async openTab(url, near) {
    const tab = await browser.tabs.create({ url, active: false, ...(near === undefined ? {} : { openerTabId: near }) });
    if (tab.id === undefined) throw new Error('sin pestaña');
    void browser.tabs.update(tab.id, { muted: true }).catch(() => undefined);
    return tab.id;
  },
  waitForLoad: (tabId, timeoutMs) =>
    new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        browser.tabs.onUpdated.removeListener(onUpdated);
        resolve();
      };
      const onUpdated = (id: number, info: { status?: string }) => {
        if (id === tabId && info.status === 'complete') done();
      };
      const timer = setTimeout(done, timeoutMs);
      browser.tabs.onUpdated.addListener(onUpdated);
      // Puede haber terminado antes de empezar a escuchar. La pestaña recién creada pasa un instante en blanco.
      browser.tabs.get(tabId).then((tab) => {
        if (tab.status === 'complete' && tab.url && tab.url !== 'about:blank') done();
      }, done);
    }),
  async snapshot(tabId, { waitFor, quietMs, maxMs }) {
    try {
      const [injected] = await browser.scripting.executeScript({ target: { tabId }, func: settleAndSnapshot, args: [MAX_OFFER_BYTES, waitFor ?? null, quietMs, maxMs] });
      return injected?.result as Snapshot | undefined;
    } catch {
      return undefined;
    }
  },
  closeTab: (tabId) => browser.tabs.remove(tabId),
  busy(on) {
    void browser.action.setBadgeText({ text: on ? '…' : '' });
    if (on) void browser.action.setBadgeBackgroundColor({ color: '#2f6b55' });
  },
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
};

export default defineBackground(() => {
  const service = createRenderService(api, {
    instance: () => loadInstance(browser.storage.local),
    version: browser.runtime.getManifest().version,
  });

  browser.action.onClicked.addListener((tab) => {
    if (tab.id === undefined) return;
    // La dirección de la página de señalar, dentro de esta misma extensión (`chrome-extension://…` o `moz-extension://…`).
    const picker = new URL('/picker.html', self.location.href);
    picker.searchParams.set('tab', String(tab.id));
    void browser.tabs.create({ url: picker.href, index: tab.index + 1, openerTabId: tab.id });
  });

  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    // Solo se atiende al script puente de esta extensión, nunca a una página.
    if (sender.id !== browser.runtime.id || !isAppRequestMessage(message)) return undefined;
    const request = parseRequest(message.request);
    if (!request) {
      sendResponse({ type: 'error', error: { code: 'unavailable', url: '', message: t('render.error.unsupported') } });
      return undefined;
    }
    void service.handle(request, sender.url, sender.tab?.id).then(sendResponse);
    return true; // la respuesta llega después
  });
});
