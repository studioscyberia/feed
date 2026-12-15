import { describe, expect, it } from 'vitest';
import type { ExtensionOffer, ExtensionOfferResult } from '../contracts';
import { listenForDesktopOffers, type DesktopBridge } from './desktop-offer';

const site = { type: 'site', url: 'https://blog.test/', html: '<html><body>hola</body></html>' };

/** Un Tauri de mentira: guarda quién escucha y lo que se contesta. */
function fakeBridge(options: { slowListen?: boolean } = {}) {
  let handler: ((id: number, body: string) => void) | undefined;
  let release: (() => void) | undefined;
  const answers: { id: number; result: string }[] = [];
  const state = { unlistened: 0 };
  const bridge: DesktopBridge = {
    listen: (onOffer) => {
      handler = onOffer;
      const stop = () => void state.unlistened++;
      if (!options.slowListen) return Promise.resolve(stop);
      return new Promise((resolve) => {
        release = () => resolve(stop);
      });
    },
    answer: async (id, result) => void answers.push({ id, result }),
  };
  return { bridge, answers, state, deliver: (id: number, body: string) => handler?.(id, body), release: () => release?.() };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('la app de escritorio escucha a la extensión', () => {
  it('entrega la oferta válida y le dice al servidor lo que decidió la app', async () => {
    const { bridge, answers, deliver } = fakeBridge();
    const received: ExtensionOffer[] = [];
    listenForDesktopOffers((o) => { received.push(o); return { type: 'received' }; }, bridge);
    await flush();

    deliver(5, JSON.stringify({ ...site, url: 'https://BLOG.test' }));
    await flush();

    expect(received).toEqual([site]);
    expect(answers).toEqual([{ id: 5, result: 'received' }]);
  });

  it('la app puede rechazar una oferta (ocupada) y el servidor se lo dice a la extensión', async () => {
    const { bridge, answers, deliver } = fakeBridge();
    const busy: ExtensionOfferResult = { type: 'rejected', reason: 'busy' };
    listenForDesktopOffers(() => busy, bridge);
    await flush();
    deliver(1, JSON.stringify(site));
    await flush();
    expect(answers).toEqual([{ id: 1, result: 'busy' }]);
  });

  it.each([
    ['texto que no es JSON', '{ no es json'],
    ['JSON que no es una oferta', JSON.stringify({ type: 'fetch' })],
    ['un sitio de la red local', JSON.stringify({ ...site, url: 'http://192.168.1.10/' })],
    ['un sitio sin HTML', JSON.stringify({ ...site, html: '' })],
  ])('no le pasa a la app %s y contesta que es inválido', async (_name, body) => {
    const { bridge, answers, deliver } = fakeBridge();
    const received: ExtensionOffer[] = [];
    listenForDesktopOffers((o) => { received.push(o); return { type: 'received' }; }, bridge);
    await flush();
    deliver(9, body);
    await flush();
    expect(received).toEqual([]);
    expect(answers).toEqual([{ id: 9, result: 'invalid' }]);
  });

  it('al cerrar la pantalla se da de baja', async () => {
    const { bridge, state } = fakeBridge();
    const stop = listenForDesktopOffers(() => ({ type: 'received' }), bridge);
    await flush();
    stop();
    expect(state.unlistened).toBe(1);
  });

  it('si la pantalla se cierra antes de que Tauri conteste, se da de baja en cuanto pueda', async () => {
    const { bridge, state, release } = fakeBridge({ slowListen: true });
    const stop = listenForDesktopOffers(() => ({ type: 'received' }), bridge);
    stop();
    expect(state.unlistened).toBe(0);
    release();
    await flush();
    expect(state.unlistened).toBe(1);
  });

  it('si Tauri no está o falla, no rompe la pantalla', async () => {
    const bridge: DesktopBridge = { listen: () => Promise.reject(new Error('sin Tauri')), answer: async () => undefined };
    const stop = listenForDesktopOffers(() => ({ type: 'received' }), bridge);
    await flush();
    expect(() => stop()).not.toThrow();
  });
});
