/**
 * Al pulsar el icono se abre la página de señalar (`picker.html`) junto a la pestaña, con su número.
 * No hace nada más: no observa la navegación ni lee páginas por su cuenta. La lectura de la pestaña
 * ocurre en `picker.html`, con el permiso `activeTab` que da el propio gesto de pulsar el icono.
 */
import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';

export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    if (tab.id === undefined) return;
    // La dirección de la página de señalar, dentro de esta misma extensión (`chrome-extension://…` o `moz-extension://…`).
    const picker = new URL('/picker.html', self.location.href);
    picker.searchParams.set('tab', String(tab.id));
    void browser.tabs.create({ url: picker.href, index: tab.index + 1, openerTabId: tab.id });
  });
});
