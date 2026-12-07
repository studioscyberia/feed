/** El lado de la extensión: el script puente, la ventana y los ajustes. Todo sin navegador. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { feedRequest } from '../collector/feed-common';
import { RecipeTimeoutError } from '../collector/recipe-runner';
import type { PageOutput } from '../collector/page-extract';
import type { PageRunner } from '../collector/page-runner';
import { DEFAULT_INSTANCE, FROM_APP, FROM_EXTENSION, MAX_OFFER_BYTES, parseAnswer, parseOffer, type BridgeWindow, type PopupToBridge } from './protocol';
import { readSite } from './read-site';
import { relayOffer } from './relay';
import { sendOffer, type OfferApi, type TabInfo } from './send-offer';
import { loadInstance, parseInstance, saveInstance, type KeyValueStore } from './settings';
import { snapshotDocument } from './snapshot';

const ORIGIN = 'http://localhost:4173';
const offer = { type: 'site', url: 'https://blog.test/', html: '<html><body>hola</body></html>' } as const;

function fakeWindow() {
  const listeners = new Set<(event: MessageEvent) => void>();
  const sent: unknown[] = [];
  const win: BridgeWindow = {
    location: { origin: ORIGIN },
    addEventListener: (_type, listener) => void listeners.add(listener),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
    postMessage: (message) => void sent.push(message),
  };
  const deliver = (data: unknown, from: { source?: unknown; origin?: string } = {}) => {
    const event = { data, source: 'source' in from ? from.source : win, origin: from.origin ?? ORIGIN } as unknown as MessageEvent;
    for (const listener of [...listeners]) listener(event);
  };
  return { win, sent, deliver, listeners };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('relayOffer (el script puente dentro de la pestaña de la app)', () => {
  it('le pasa la oferta a la página con un sobre y devuelve lo que ella contesta', async () => {
    const { win, sent, deliver, listeners } = fakeWindow();
    const answer = relayOffer(offer, win, { newId: () => 'id-1' });
    expect(sent).toEqual([{ rz: FROM_EXTENSION, id: 'id-1', offer }]);

    deliver({ rz: FROM_APP, id: 'id-1', result: { type: 'received' } });

    expect(await answer).toEqual({ type: 'received' });
    expect(listeners.size).toBe(0);
  });

  it('ignora respuestas de otra oferta, de otra ventana o de otro origen, y espera la buena', async () => {
    const { win, deliver } = fakeWindow();
    const answer = relayOffer(offer, win, { newId: () => 'id-1' });
    deliver({ rz: FROM_APP, id: 'otro', result: { type: 'received' } });
    deliver({ rz: FROM_APP, id: 'id-1', result: { type: 'received' } }, { source: {} });
    deliver({ rz: FROM_APP, id: 'id-1', result: { type: 'received' } }, { origin: 'https://otro.test' });
    deliver({ rz: FROM_EXTENSION, id: 'id-1', offer });
    deliver({ rz: FROM_APP, id: 'id-1', result: { type: 'rejected', reason: 'busy' } });
    expect(await answer).toEqual({ type: 'rejected', reason: 'busy' });
  });

  it('una respuesta con forma rara cuenta como rechazo, no como éxito', async () => {
    const { win, deliver } = fakeWindow();
    const answer = relayOffer(offer, win, { newId: () => 'id-1' });
    deliver({ rz: FROM_APP, id: 'id-1', result: { type: 'received-ok' } });
    expect(await answer).toEqual({ type: 'rejected', reason: 'invalid' });
  });

  it('si nadie contesta en el plazo, dice que la página calló y limpia su escucha', async () => {
    vi.useFakeTimers();
    const { win, listeners } = fakeWindow();
    const answer = relayOffer(offer, win, { timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await answer).toEqual({ type: 'silent' });
    expect(listeners.size).toBe(0);
  });
});

describe('sendOffer (la ventana busca la pestaña de la app)', () => {
  function api(tabs: TabInfo[], answers: Record<number, unknown>) {
    const calls: { tabId: number; message: PopupToBridge }[] = [];
    const shown: TabInfo[] = [];
    const impl: OfferApi = {
      queryTabs: async () => tabs,
      sendToTab: async (tabId, message) => {
        calls.push({ tabId, message });
        const answer = answers[tabId];
        if (answer instanceof Error) throw answer;
        return answer;
      },
      show: async (tab) => void shown.push(tab),
    };
    return { impl, calls, shown };
  }

  it('manda la oferta a la pestaña de la instancia y la pone al frente', async () => {
    const { impl, calls, shown } = api([{ id: 7, url: `${ORIGIN}/` }], { 7: { type: 'received' } });
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('received');
    expect(calls).toEqual([{ tabId: 7, message: { rz: FROM_EXTENSION, type: 'offer', offer } }]);
    expect(shown).toEqual([{ id: 7, url: `${ORIGIN}/` }]);
  });

  it('no le habla a otro puerto de localhost ni a otro servidor local', async () => {
    const { impl, calls } = api([{ id: 1, url: 'http://localhost:3000/' }, { id: 2, url: 'http://127.0.0.1:4173/' }, { id: 3, url: 'no es una dirección' }, { id: 4 }, { url: `${ORIGIN}/` }], {});
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('no-app');
    expect(calls).toEqual([]);
  });

  it('sin pestaña de la instancia, o con una pestaña sin puente, dice que no hay app', async () => {
    expect(await sendOffer(api([], {}).impl, DEFAULT_INSTANCE, offer)).toBe('no-app');
    const noBridge = api([{ id: 7, url: `${ORIGIN}/` }], { 7: new Error('Could not establish connection') });
    expect(await sendOffer(noBridge.impl, DEFAULT_INSTANCE, offer)).toBe('no-app');
  });

  it('distingue la app que calla (bloqueada), la ocupada y la que rechaza', async () => {
    const tab = [{ id: 7, url: `${ORIGIN}/` }];
    expect(await sendOffer(api(tab, { 7: { type: 'silent' } }).impl, DEFAULT_INSTANCE, offer)).toBe('silent');
    expect(await sendOffer(api(tab, { 7: { type: 'rejected', reason: 'busy' } }).impl, DEFAULT_INSTANCE, offer)).toBe('busy');
    expect(await sendOffer(api(tab, { 7: { type: 'rejected', reason: 'invalid' } }).impl, DEFAULT_INSTANCE, offer)).toBe('invalid');
    expect(await sendOffer(api(tab, { 7: 'basura' }).impl, DEFAULT_INSTANCE, offer)).toBe('no-app');
  });

  it('prueba la siguiente pestaña si la primera no contestó, y se queda con la que recibe', async () => {
    const { impl, shown } = api([{ id: 1, url: `${ORIGIN}/` }, { id: 2, url: `${ORIGIN}/otra` }], { 1: { type: 'silent' }, 2: { type: 'received' } });
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('received');
    expect(shown.map((t) => t.id)).toEqual([2]);
  });

  it('que no se pueda poner al frente no cambia el resultado', async () => {
    const impl: OfferApi = { queryTabs: async () => [{ id: 7, url: `${ORIGIN}/` }], sendToTab: async () => ({ type: 'received' }), show: async () => { throw new Error('x'); } };
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('received');
  });
});

describe('parseAnswer', () => {
  it('lee solo las respuestas conocidas', () => {
    expect(parseAnswer({ type: 'silent' })).toEqual({ type: 'silent' });
    expect(parseAnswer({ type: 'received' })).toEqual({ type: 'received' });
    expect(parseAnswer({ type: 'rejected', reason: 'busy' })).toEqual({ type: 'rejected', reason: 'busy' });
    expect(parseAnswer({ type: 'rejected', reason: 'otra' })).toBeUndefined();
    expect(parseAnswer(undefined)).toBeUndefined();
  });
});

describe('ajustes de la instancia', () => {
  const memory = (initial: Record<string, unknown> = {}): KeyValueStore & { data: Record<string, unknown> } => {
    const data = { ...initial };
    return { data, get: async (key) => (key in data ? { [key]: data[key] } : {}), set: async (items) => void Object.assign(data, items) };
  };

  it('parseInstance reduce a origen y solo admite este equipo', () => {
    expect(parseInstance(' http://localhost:4173/algo?x=1 ')).toBe('http://localhost:4173');
    expect(parseInstance('http://127.0.0.1:5173')).toBe('http://127.0.0.1:5173');
    expect(parseInstance('https://localhost:8443/')).toBe('https://localhost:8443');
    for (const bad of ['https://mi-feed.example/', 'http://192.168.1.4:4173', 'ftp://localhost/', 'localhost:4173', '', 'texto']) {
      expect(parseInstance(bad), bad).toBeUndefined();
    }
  });

  it('sin nada guardado usa la dirección de `pnpm start`; con algo guardado, eso', async () => {
    expect(await loadInstance(memory())).toBe(DEFAULT_INSTANCE);
    expect(await loadInstance(memory({ instance: 'http://localhost:5173' }))).toBe('http://localhost:5173');
  });

  it('un valor guardado que ya no sirve, o un almacenamiento que falla, vuelven al valor por defecto', async () => {
    expect(await loadInstance(memory({ instance: 'https://otro.example' }))).toBe(DEFAULT_INSTANCE);
    expect(await loadInstance(memory({ instance: 42 }))).toBe(DEFAULT_INSTANCE);
    expect(await loadInstance({ get: async () => { throw new Error('x'); }, set: async () => undefined })).toBe(DEFAULT_INSTANCE);
  });

  it('saveInstance guarda la dirección limpia, y no guarda una inválida', async () => {
    const store = memory();
    expect(await saveInstance(store, 'http://localhost:5173/')).toBe('http://localhost:5173');
    expect(store.data).toEqual({ instance: 'http://localhost:5173' });
    expect(await saveInstance(store, 'https://otro.example')).toBeUndefined();
    expect(store.data).toEqual({ instance: 'http://localhost:5173' });
  });
});

describe('snapshotDocument (se inyecta en la pestaña)', () => {
  it('devuelve la dirección, el título y el HTML tal como están ahora', () => {
    vi.stubGlobal('document', { title: 'Mi blog', documentElement: { outerHTML: '<html><body>hoy</body></html>' } });
    vi.stubGlobal('location', { href: 'https://blog.test/#parte' });
    expect(snapshotDocument(1000)).toEqual({ ok: true, url: 'https://blog.test/#parte', title: 'Mi blog', html: '<html><body>hoy</body></html>' });
  });

  it('avisa si no cabe en el tope', () => {
    vi.stubGlobal('document', { title: '', documentElement: { outerHTML: 'a'.repeat(11) } });
    vi.stubGlobal('location', { href: 'https://blog.test/' });
    expect(snapshotDocument(10)).toEqual({ ok: false, reason: 'too-large' });
  });

  it('no usa nada de fuera de sí misma: sobrevive a copiarse como texto', () => {
    vi.stubGlobal('document', { title: 'T', documentElement: { outerHTML: '<p>x</p>' } });
    vi.stubGlobal('location', { href: 'https://blog.test/' });
    const copy = new Function(`return (${snapshotDocument.toString()})`)() as typeof snapshotDocument;
    expect(copy(1000)).toMatchObject({ ok: true, title: 'T' });
  });
});

describe('readSite (lo que se ve en la pestaña, con las capas de la app)', () => {
  const post = (n: number) => `<article class="post"><h2><a href="/p/${n}">Entrada de ejemplo número ${n}</a></h2>
    <time datetime="2026-11-${String(10 + n).padStart(2, '0')}T08:00:00Z">${10 + n} de noviembre de 2026</time><p class="excerpt">Un extracto de la entrada ${n} con palabras suficientes.</p></article>`;
  const page = (head = '', n = 7) => ({
    url: 'https://blog.test/',
    html: `<!doctype html><html lang="es"><head><title>Un blog</title>${head}</head><body><nav><a href="/">Inicio</a><a href="/acerca">Acerca</a></nav>
      <main>${Array.from({ length: n }, (_, i) => post(i + 1)).join('')}</main></body></html>`,
  });
  const never: PageRunner = async () => { throw new Error('no debía leer la página'); };

  it('capa 1: un feed anunciado manda y no se lee la página', async () => {
    const reading = await readSite(page('<link rel="alternate" type="application/atom+xml" title="Notas" href="/feed.xml">'), never);
    expect(reading).toEqual({ kind: 'feed', feed: { url: 'https://blog.test/feed.xml', title: 'Notas' } });
  });

  it('los feeds de comentarios no cuentan: se lee la página', async () => {
    const head = '<link rel="alternate" type="application/rss+xml" title="Comentarios en Un blog" href="/comments.xml">';
    const reading = await readSite(page(head));
    expect(reading.kind).toBe('page');
  });

  it('capas 2 y 3: sin feed, lee el listado y adelanta las primeras entradas', async () => {
    const reading = await readSite(page());
    expect(reading).toMatchObject({ kind: 'page', via: 'listing', total: 7, title: 'Un blog' });
    if (reading.kind !== 'page') return;
    expect(reading.entries).toHaveLength(5);
    expect(reading.entries[0]).toMatchObject({ url: expect.stringMatching(/^https:\/\/blog\.test\/p\/\d$/), title: expect.stringContaining('Entrada de ejemplo') });
  });

  it('lee los datos estructurados cuando la página los trae', async () => {
    const ld = `<script type="application/ld+json">{"@type":"ItemList","itemListElement":[
      {"@type":"BlogPosting","headline":"Primero","url":"/uno","datePublished":"2026-11-02"},
      {"@type":"BlogPosting","headline":"Segundo","url":"/dos","datePublished":"2026-11-03"}]}</script>`;
    const reading = await readSite({ url: 'https://blog.test/', html: `<html><head><title>Con datos</title>${ld}</head><body><p>x</p></body></html>` });
    expect(reading).toMatchObject({ kind: 'page', via: 'json-ld', total: 2 });
  });

  it('una página sin nada que leer dice que no hay nada', async () => {
    expect(await readSite({ url: 'https://blog.test/', html: '<html><body><p>poco</p></body></html>' })).toEqual({ kind: 'nothing' });
  });

  it('traduce los fallos del hilo en motivos', async () => {
    const run = (error: unknown): PageRunner => async () => { throw error; };
    expect(await readSite(page(), run(new RecipeTimeoutError(5000)))).toEqual({ kind: 'failed', reason: 'timeout' });
    expect(await readSite(page(), run(new Error('boom')))).toEqual({ kind: 'failed', reason: 'worker', detail: 'boom' });
    const heavy: PageRunner = async (): Promise<PageOutput> => ({ ok: false, error: 'too-many-elements' });
    expect(await readSite(page(), heavy)).toEqual({ kind: 'failed', reason: 'too-many-elements' });
  });

  it('una página que no cabe en el tope no se lee', async () => {
    expect(await readSite({ url: 'https://blog.test/', html: 'a'.repeat(MAX_OFFER_BYTES + 1) }, never)).toEqual({ kind: 'too-large' });
  });

  it('lo que adelanta es lo que la app aceptaría como oferta', async () => {
    const tab = page();
    expect(parseOffer({ type: 'site', ...tab })).toBeDefined();
    expect(feedRequest(tab.url).maxBytes).toBe(MAX_OFFER_BYTES);
  });
});
