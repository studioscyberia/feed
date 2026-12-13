import { describe, expect, it } from 'vitest';
import type { ExtensionOffer, ExtensionOfferResult } from '../contracts';
import { FROM_APP, FROM_EXTENSION, type BridgeWindow } from '../bridge/protocol';
import { listenForExtension } from './extension-listener';

const ORIGIN = 'http://localhost:4173';

/** Una ventana de mentira: guarda a quién escucha y lo que se le manda. */
function fakeWindow() {
  const listeners = new Set<(event: MessageEvent) => void>();
  const sent: { message: unknown; targetOrigin: string }[] = [];
  const win: BridgeWindow = {
    location: { origin: ORIGIN },
    addEventListener: (_type, listener) => void listeners.add(listener),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
    postMessage: (message, targetOrigin) => void sent.push({ message, targetOrigin }),
  };
  const deliver = (data: unknown, from: { source?: unknown; origin?: string } = {}) => {
    const event = { data, source: 'source' in from ? from.source : win, origin: from.origin ?? ORIGIN } as unknown as MessageEvent;
    for (const listener of [...listeners]) listener(event);
  };
  return { win, sent, deliver, listeners };
}

const offer = { type: 'site', url: 'https://blog.test/', html: '<html><body>hola</body></html>' };
const envelope = (extra: Record<string, unknown> = {}) => ({ rz: FROM_EXTENSION, id: 'abc', offer, ...extra });

describe('la app escucha a la extensión', () => {
  it('entrega la oferta válida y contesta con lo que decide la app, por el mismo origen', () => {
    const { win, sent, deliver } = fakeWindow();
    const received: ExtensionOffer[] = [];
    listenForExtension((o) => { received.push(o); return { type: 'received' }; }, win);

    deliver(envelope());

    expect(received).toEqual([{ type: 'site', url: 'https://blog.test/', html: '<html><body>hola</body></html>' }]);
    expect(sent).toEqual([{ message: { rz: FROM_APP, id: 'abc', result: { type: 'received' } }, targetOrigin: ORIGIN }]);
  });

  it('la app puede rechazar una oferta (por ejemplo, ocupada) y se lo dice a la extensión', () => {
    const { win, sent, deliver } = fakeWindow();
    const busy: ExtensionOfferResult = { type: 'rejected', reason: 'busy' };
    listenForExtension(() => busy, win);
    deliver(envelope());
    expect(sent[0]!.message).toMatchObject({ result: busy });
  });

  it('contesta «inválida» sin molestar a la app cuando la oferta no es un sitio público', () => {
    const { win, sent, deliver } = fakeWindow();
    let called = false;
    listenForExtension(() => { called = true; return { type: 'received' }; }, win);

    deliver(envelope({ offer: { ...offer, url: 'javascript:alert(1)' } }));

    expect(called).toBe(false);
    expect(sent[0]!.message).toMatchObject({ id: 'abc', result: { type: 'rejected', reason: 'invalid' } });
  });

  it.each([
    ['de otra ventana (un iframe, otra pestaña)', envelope(), { source: {} }],
    ['de otro origen', envelope(), { origin: 'https://otro.test' }],
    ['sin la marca de la extensión', { ...envelope(), rz: 'otra-cosa' }, {}],
    ['con la marca de la propia app (su eco)', { rz: FROM_APP, id: 'abc', result: { type: 'received' } }, {}],
    ['sin id', { rz: FROM_EXTENSION, offer }, {}],
    ['que no es un objeto', 'hola', {}],
  ])('ignora en silencio un mensaje %s', (_name, data, from) => {
    const { win, sent, deliver } = fakeWindow();
    let called = false;
    listenForExtension(() => { called = true; return { type: 'received' }; }, win);

    deliver(data, from);

    expect(called).toBe(false);
    expect(sent).toEqual([]);
  });

  it('deja de escuchar cuando se le pide', () => {
    const { win, listeners, deliver, sent } = fakeWindow();
    const stop = listenForExtension(() => ({ type: 'received' }), win);
    expect(listeners.size).toBe(1);
    stop();
    expect(listeners.size).toBe(0);
    deliver(envelope());
    expect(sent).toEqual([]);
  });
});
