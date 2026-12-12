/** El camino contrario (ADR 0031): la app le pide a la extensión, por el puente, y la extensión contesta. Sin navegador. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExtensionRequest } from '../contracts';
import { TransportFailure } from '../collector/transport';
import { askExtension } from './ask-extension';
import { installBridge, type BridgeEnv } from './bridge-script';
import { makeExtensionRenderer } from './extension-renderer';
import {
  DEFAULT_INSTANCE, FROM_APP, FROM_EXTENSION, MAX_WAIT_SELECTOR, isAppRequestMessage, isRequestEnvelope, isResponseEnvelope, parseRequest, parseResponse,
  type AppRequestMessage, type BridgeWindow,
} from './protocol';
import { settleAndSnapshot } from './snapshot';
import type { KeyValueStore } from './settings';

const ORIGIN = DEFAULT_INSTANCE;
const page = 'https://spa.test/lecturas/';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** La ventana de la app y de su script puente: lo que uno escribe lo oyen todos, como en el navegador. */
function fakeWindow(origin = ORIGIN) {
  const listeners = new Set<(event: MessageEvent) => void>();
  const sent: unknown[] = [];
  const win: BridgeWindow = {
    location: { origin },
    addEventListener: (_type, listener) => void listeners.add(listener),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
    postMessage: (message) => {
      sent.push(message);
      queueMicrotask(() => deliver(message));
    },
  };
  const deliver = (data: unknown, from: { source?: unknown; origin?: string } = {}) => {
    const event = { data, source: 'source' in from ? from.source : win, origin: from.origin ?? origin } as unknown as MessageEvent;
    for (const listener of [...listeners]) listener(event);
  };
  return { win, sent, deliver, listeners };
}

describe('protocolo: peticiones de la app', () => {
  it('reconoce los sobres de la app y de la extensión, y ningún otro mensaje', () => {
    expect(isRequestEnvelope({ rz: FROM_APP, id: 'a', request: { type: 'ping' } })).toBe(true);
    expect(isRequestEnvelope({ rz: FROM_EXTENSION, id: 'a', request: {} })).toBe(false);
    expect(isRequestEnvelope({ rz: FROM_APP, id: 'a', result: {} })).toBe(false);
    expect(isResponseEnvelope({ rz: FROM_EXTENSION, id: 'a', response: { type: 'pong' } })).toBe(true);
    expect(isResponseEnvelope({ rz: FROM_APP, id: 'a', response: {} })).toBe(false);
    expect(isResponseEnvelope(null)).toBe(false);
    expect(isAppRequestMessage({ rz: FROM_EXTENSION, type: 'app-request', request: { type: 'ping' } })).toBe(true);
    expect(isAppRequestMessage({ rz: FROM_EXTENSION, type: 'offer', request: {} })).toBe(false);
  });

  describe('parseRequest', () => {
    it('acepta «aquí estás» y la lectura de una página pública, con su selector de espera', () => {
      expect(parseRequest({ type: 'ping' })).toEqual({ type: 'ping' });
      expect(parseRequest({ type: 'render', url: 'https://SPA.test/lecturas/#x' })).toEqual({ type: 'render', url: page });
      expect(parseRequest({ type: 'render', url: page, waitFor: 'article.lectura' })).toEqual({ type: 'render', url: page, waitFor: 'article.lectura' });
    });

    it.each([
      ['no es un objeto', 'texto'],
      ['otro tipo (fetch, capture)', { type: 'fetch', request: {} }],
      ['sin dirección', { type: 'render' }],
      ['una dirección que no es texto', { type: 'render', url: 42 }],
      ['una dirección de la red local', { type: 'render', url: 'http://192.168.1.10/' }],
      ['un servidor de este equipo', { type: 'render', url: 'http://localhost:4173/' }],
      ['un esquema que no es de página', { type: 'render', url: 'javascript:alert(1)' }],
      ['un selector que no es texto', { type: 'render', url: page, waitFor: ['a'] }],
      ['un selector vacío', { type: 'render', url: page, waitFor: '' }],
      ['un selector demasiado largo', { type: 'render', url: page, waitFor: 'a'.repeat(MAX_WAIT_SELECTOR + 1) }],
    ])('rechaza %s', (_name, data) => {
      expect(parseRequest(data)).toBeUndefined();
    });
  });

  describe('parseResponse', () => {
    it('acepta lo que la extensión puede contestar', () => {
      expect(parseResponse({ type: 'pong', version: '1', allowedOrigin: ORIGIN })).toEqual({ type: 'pong', version: '1', allowedOrigin: ORIGIN });
      expect(parseResponse({ type: 'rendered', finalUrl: page, html: '<p>x</p>' })).toEqual({ type: 'rendered', finalUrl: page, html: '<p>x</p>' });
      expect(parseResponse({ type: 'error', error: { code: 'blocked', url: page, message: 'no' } })).toEqual({ type: 'error', error: { code: 'blocked', url: page, message: 'no' } });
    });

    it.each([
      ['no es un objeto', 7],
      ['un tipo desconocido', { type: 'otra' }],
      ['un pong sin versión', { type: 'pong', allowedOrigin: ORIGIN }],
      ['una página sin documento', { type: 'rendered', finalUrl: page }],
      ['un documento que no es texto', { type: 'rendered', finalUrl: page, html: ['x'] }],
      ['un error sin mensaje', { type: 'error', error: { code: 'blocked' } }],
      ['un error con un código inventado', { type: 'error', error: { code: 'explotó', url: '', message: 'x' } }],
    ])('rechaza %s', (_name, data) => {
      expect(parseResponse(data)).toBeUndefined();
    });
  });
});

describe('askExtension (lado de la app)', () => {
  it('escribe el sobre en su ventana y devuelve lo que la extensión contesta con ese número', async () => {
    const { win, sent, deliver, listeners } = fakeWindow();
    const answer = askExtension({ type: 'ping' }, win, { timeoutMs: 1000, newId: () => 'n1' });
    expect(sent).toEqual([{ rz: FROM_APP, id: 'n1', request: { type: 'ping' } }]);
    deliver({ rz: FROM_EXTENSION, id: 'n1', response: { type: 'pong', version: '1', allowedOrigin: ORIGIN } });
    expect(await answer).toMatchObject({ type: 'pong' });
    expect(listeners.size).toBe(0);
  });

  it('ignora respuestas de otra pregunta, de otra ventana o de otro origen, y una con forma rara cuenta como silencio', async () => {
    const { win, deliver } = fakeWindow();
    const answer = askExtension({ type: 'ping' }, win, { timeoutMs: 1000, newId: () => 'n1' });
    deliver({ rz: FROM_EXTENSION, id: 'otra', response: { type: 'pong', version: '1', allowedOrigin: ORIGIN } });
    deliver({ rz: FROM_EXTENSION, id: 'n1', response: { type: 'pong', version: '1', allowedOrigin: ORIGIN } }, { source: {} });
    deliver({ rz: FROM_EXTENSION, id: 'n1', response: { type: 'pong', version: '1', allowedOrigin: ORIGIN } }, { origin: 'https://otro.test' });
    deliver({ rz: FROM_EXTENSION, id: 'n1', response: { type: 'rendered' } });
    expect(await answer).toEqual({ type: 'silent' });
  });

  it('si nadie contesta en el plazo, dice que calló y limpia su escucha', async () => {
    vi.useFakeTimers();
    const { win, listeners } = fakeWindow();
    const answer = askExtension({ type: 'ping' }, win, { timeoutMs: 500 });
    await vi.advanceTimersByTimeAsync(500);
    expect(await answer).toEqual({ type: 'silent' });
    expect(listeners.size).toBe(0);
  });
});

describe('makeExtensionRenderer (lado de la app)', () => {
  /** Una extensión de mentira del otro lado de la ventana. */
  function extension(win: ReturnType<typeof fakeWindow>, handle: (request: ExtensionRequest) => unknown) {
    const asked: ExtensionRequest[] = [];
    win.win.addEventListener('message', (event) => {
      const data = event.data as { rz: string; id: string; request?: ExtensionRequest };
      if (data.rz !== FROM_APP || !data.request) return;
      asked.push(data.request);
      const response = handle(data.request);
      if (response !== undefined) win.deliver({ rz: FROM_EXTENSION, id: data.id, response });
    });
    return asked;
  }
  const pong = { type: 'pong', version: '1', allowedOrigin: ORIGIN };

  it('pregunta si la extensión está y luego pide la página, con su selector de espera', async () => {
    const w = fakeWindow();
    const asked = extension(w, (request) => (request.type === 'ping' ? pong : { type: 'rendered', finalUrl: page, html: '<p>pintada</p>' }));
    const renderer = makeExtensionRenderer(w.win);
    expect(await renderer.render(page, { waitFor: 'article' })).toEqual({ finalUrl: page, html: '<p>pintada</p>' });
    expect(asked).toEqual([{ type: 'ping' }, { type: 'render', url: page, waitFor: 'article' }]);
    // Ya contestó: la segunda lectura no vuelve a preguntar.
    await renderer.render(page);
    expect(asked.filter((request) => request.type === 'ping')).toHaveLength(1);
  });

  it('sin extensión, dice que no pudo hablar con ella y no pide la lectura', async () => {
    const w = fakeWindow();
    const asked = extension(w, () => undefined);
    const renderer = makeExtensionRenderer(w.win, { pingTimeoutMs: 5 });
    await expect(renderer.render(page)).rejects.toMatchObject({ error: { code: 'unavailable', message: expect.stringContaining('extensión de recetas') } });
    expect(asked).toEqual([{ type: 'ping' }]);
    expect(await renderer.available()).toBe(false);
  });

  it('un error de la extensión llega como un fallo de transporte con su mensaje', async () => {
    const w = fakeWindow();
    extension(w, (request) => (request.type === 'ping' ? pong : { type: 'error', error: { code: 'blocked', url: '', message: 'La extensión no tiene permiso para abrir spa.test.' } }));
    const error = await makeExtensionRenderer(w.win).render(page).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransportFailure);
    expect(error).toMatchObject({ error: { code: 'blocked', url: page, message: 'La extensión no tiene permiso para abrir spa.test.' } });
  });

  it('si contestó al «¿estás ahí?» y calla con la lectura, dice que tardó demasiado y vuelve a preguntar la próxima vez', async () => {
    const w = fakeWindow();
    let silent = true;
    const asked = extension(w, (request) => (request.type === 'ping' ? pong : silent ? undefined : { type: 'rendered', finalUrl: page, html: 'x' }));
    const renderer = makeExtensionRenderer(w.win, { renderTimeoutMs: 5 });
    await expect(renderer.render(page)).rejects.toMatchObject({ error: { code: 'timeout' } });
    silent = false;
    await expect(renderer.render(page)).resolves.toMatchObject({ html: 'x' });
    expect(asked.filter((request) => request.type === 'ping')).toHaveLength(2);
  });
});

describe('installBridge: las peticiones de la app', () => {
  function setup(origin: string, options: { saved?: string; forward?: BridgeEnv['forwardRequest'] } = {}) {
    const w = fakeWindow(origin);
    const forwarded: AppRequestMessage[] = [];
    const storage: KeyValueStore = { get: async () => (options.saved ? { instance: options.saved } : {}), set: async () => undefined };
    installBridge({
      extensionId: 'yo',
      onMessage: () => undefined,
      storage,
      window: w.win,
      forwardRequest: options.forward ?? (async (message) => {
        forwarded.push(message);
        return { type: 'pong', version: '1', allowedOrigin: origin };
      }),
    });
    const ask = (request: unknown, from?: { source?: unknown; origin?: string }) => {
      w.sent.length = 0;
      w.deliver({ rz: FROM_APP, id: 'n1', request }, from);
      return vi.waitFor(() => expect(w.sent.length).toBeGreaterThan(0)).then(() => w.sent[0]);
    };
    return { ...w, forwarded, ask };
  }

  it('en la pestaña de la instancia, le pasa a la extensión lo que la app pide y devuelve la respuesta en un sobre', async () => {
    const { ask, forwarded } = setup(ORIGIN);
    expect(await ask({ type: 'ping' })).toEqual({ rz: FROM_EXTENSION, id: 'n1', response: { type: 'pong', version: '1', allowedOrigin: ORIGIN } });
    expect(forwarded).toEqual([{ rz: FROM_EXTENSION, type: 'app-request', request: { type: 'ping' } }]);
  });

  it('en otra pestaña de este equipo (otro puerto) no contesta ni le pasa nada a la extensión', async () => {
    const { deliver, sent, forwarded } = setup('http://localhost:3000');
    deliver({ rz: FROM_APP, id: 'n1', request: { type: 'ping' } });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(sent).toEqual([]);
    expect(forwarded).toEqual([]);
  });

  it('ignora lo que no viene de esta misma ventana y origen, y lo que no es un sobre de la app', async () => {
    const { deliver, sent, forwarded } = setup(ORIGIN);
    deliver({ rz: FROM_APP, id: 'n1', request: { type: 'ping' } }, { source: {} });
    deliver({ rz: FROM_APP, id: 'n1', request: { type: 'ping' } }, { origin: 'https://otro.test' });
    deliver({ rz: FROM_EXTENSION, id: 'n1', request: { type: 'ping' } });
    deliver('hola');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(sent).toEqual([]);
    expect(forwarded).toEqual([]);
  });

  it('una petición que no entiende (o que no es de una página pública) se rechaza sin llegar a la extensión', async () => {
    const { ask, forwarded } = setup(ORIGIN);
    expect(await ask({ type: 'render', url: 'http://192.168.1.10/' })).toMatchObject({ response: { type: 'error', error: { code: 'unavailable' } } });
    expect(await ask({ type: 'fetch' })).toMatchObject({ response: { type: 'error' } });
    expect(forwarded).toEqual([]);
  });

  it('si la extensión falla o contesta algo raro, la app recibe un error y no se queda esperando', async () => {
    const failing = setup(ORIGIN, { forward: async () => { throw new Error('el proceso de fondo no está'); } });
    expect(await failing.ask({ type: 'ping' })).toMatchObject({ response: { type: 'error', error: { message: expect.stringContaining('Recarga') } } });
    const odd = setup(ORIGIN, { forward: async () => ({ type: 'rendered' }) });
    expect(await odd.ask({ type: 'ping' })).toMatchObject({ response: { type: 'error' } });
  });

  it('sin `forwardRequest` (la extensión de las capas 1 a 3) el puente solo reparte ofertas', async () => {
    const w = fakeWindow(ORIGIN);
    installBridge({ extensionId: 'yo', onMessage: () => undefined, storage: { get: async () => ({}), set: async () => undefined }, window: w.win });
    expect(w.listeners.size).toBe(0);
  });
});

describe('settleAndSnapshot (se inyecta en la página que se lee)', () => {
  /** Un documento de mentira: cambia cuando se le dice, y avisa a quien observa. */
  function documentWith(html: string, matches: () => boolean = () => true) {
    const state = { observer: undefined as undefined | (() => void), disconnected: false };
    class FakeObserver {
      constructor(callback: () => void) {
        state.observer = callback;
      }
      observe() {}
      disconnect() {
        state.disconnected = true;
      }
    }
    vi.stubGlobal('MutationObserver', FakeObserver);
    vi.stubGlobal('location', { href: 'https://spa.test/final' });
    vi.stubGlobal('document', {
      title: 'Una página',
      documentElement: { outerHTML: html },
      querySelector: (selector: string) => {
        if (selector === '!!mal') throw new SyntaxError('selector inválido');
        return matches() ? {} : null;
      },
    });
    return state;
  }

  it('sin selector, espera a que el documento lleve quieto el tiempo pedido y entonces lo toma', async () => {
    vi.useFakeTimers();
    const state = documentWith('<html>pintada</html>');
    const done = settleAndSnapshot(1000, null, 800, 8000);
    await vi.advanceTimersByTimeAsync(600);
    state.observer!(); // el JavaScript de la página sigue escribiendo
    await vi.advanceTimersByTimeAsync(600);
    let settled = false;
    void done.then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(400);
    expect(await done).toEqual({ ok: true, url: 'https://spa.test/final', title: 'Una página', html: '<html>pintada</html>' });
    expect(state.disconnected).toBe(true);
  });

  it('con selector, no termina mientras no aparezca, y al aparecer espera solo el respiro corto', async () => {
    vi.useFakeTimers();
    let there = false;
    documentWith('<html>x</html>', () => there);
    const done = settleAndSnapshot(1000, 'article', 250, 8000);
    let settled = false;
    void done.then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(3000);
    expect(settled).toBe(false);
    there = true;
    await vi.advanceTimersByTimeAsync(300);
    expect(await done).toMatchObject({ ok: true });
  });

  it('a los {maxMs} lee lo que haya aunque el selector no aparezca', async () => {
    vi.useFakeTimers();
    documentWith('<html>poco</html>', () => false);
    const done = settleAndSnapshot(1000, 'article', 250, 2000);
    await vi.advanceTimersByTimeAsync(2100);
    expect(await done).toMatchObject({ ok: true, html: '<html>poco</html>' });
  });

  it('un selector que el navegador no entiende no se espera', async () => {
    vi.useFakeTimers();
    documentWith('<html>x</html>');
    const done = settleAndSnapshot(1000, '!!mal', 250, 8000);
    await vi.advanceTimersByTimeAsync(400);
    expect(await done).toMatchObject({ ok: true });
  });

  it('un documento que pasa del tope no se devuelve', async () => {
    vi.useFakeTimers();
    documentWith('x'.repeat(50));
    const done = settleAndSnapshot(10, null, 100, 1000);
    await vi.advanceTimersByTimeAsync(300);
    expect(await done).toEqual({ ok: false, reason: 'too-large' });
  });
});
