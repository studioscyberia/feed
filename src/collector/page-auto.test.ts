import { describe, expect, it } from 'vitest';
import type { FetchRequest, FetchResponse } from '../contracts';
import { buildFeedList, addSource, refresh } from '../profile/operations';
import { MemoryStore } from '../stores/memory';
import { FakeTransport, NOW, RSS, type Canned } from '../testkit';
import { readSediment, readSources, readState } from './collector';
import { makePageAuto, withPageFallback } from './page-auto';
import { feedXml } from './feed-xml';
import { RecipeTimeoutError } from './recipe-runner';
import { TauriTransport } from './tauri-transport';

const SITE = 'https://blog.test/';
const ROBOTS = 'https://blog.test/robots.txt';

const post = (n: number, extra = '') => `<article class="post"><h2><a href="/p/${n}">Entrada de ejemplo número ${n}</a></h2>
  <time datetime="2026-11-${String(10 + n).padStart(2, '0')}T08:00:00Z">${10 + n} de noviembre de 2026</time><p class="excerpt">Un extracto de la entrada ${n} con palabras suficientes.</p>${extra}</article>`;
const home = (ns: number[], head = '') => `<!doctype html><html lang="es"><head><title>Un blog sin feed – notas</title>${head}</head><body>
  <nav><a href="/">Inicio</a><a href="/acerca">Acerca</a></nav><main>${ns.map((n) => post(n)).join('')}</main></body></html>`;

/** Como el transporte de pruebas, pero robots.txt sin respuesta guardada responde 404 («todo permitido»). */
class Site extends FakeTransport {
  robots = 0;
  constructor(private readonly canned: Record<string, Canned>) {
    super(canned);
  }
  override async fetch(req: FetchRequest): Promise<FetchResponse> {
    if (new URL(req.url).pathname !== '/robots.txt') return super.fetch(req);
    this.robots += 1;
    if (req.url in this.canned) return super.fetch(req);
    return { status: 404, headers: {}, body: new Uint8Array(), finalUrl: req.url, notModified: false };
  }
}

async function follow(responses: Record<string, Canned>, url = SITE, title?: string) {
  const store = new MemoryStore();
  const source = await addSource(store, url, NOW, title);
  const transport = new Site(responses);
  const report = await refresh(store, transport, NOW);
  return { store, source, transport, report };
}

describe('lectura de una página sin feed (capas 2 y 3 detrás de la capa 1)', () => {
  it('agrega un sitio sin feed: trae su listado y la fuente pasa a leer la página', async () => {
    const { store, source, report, transport } = await follow({ [SITE]: { body: home([1, 2, 3]) } });

    expect(report.sources[0]).toMatchObject({ newItems: 3 });
    expect(report.sources[0]!.error).toBeUndefined();
    const [saved] = await readSources(store);
    expect(saved).toMatchObject({ id: source.id, connector: 'page-auto', kind: 'page', url: SITE, title: 'Un blog sin feed – notas' });
    const items = await readSediment(store);
    expect(items.map((i) => i.url).sort()).toEqual([1, 2, 3].map((n) => `https://blog.test/p/${n}`));
    expect(items[0]).toMatchObject({ extra: { via: 'listing' }, transport: 'collector' });
    expect(await readState(store, source.id)).toMatchObject({ lastOk: NOW });
    // Un solo robots.txt: lo que ya se leyó al buscar feeds se reutiliza al leer la página.
    expect(transport.robots).toBe(1);
  });

  it('en las siguientes actualizaciones vuelve a leer la página, no duplica y trae lo nuevo', async () => {
    const store = new MemoryStore();
    const source = await addSource(store, SITE, NOW);
    await refresh(store, new Site({ [SITE]: { body: home([1, 2, 3]) } }), NOW);

    const again = new Site({ [SITE]: { body: home([1, 2, 3]) } });
    const quiet = await refresh(store, again, NOW);
    expect(quiet.sources[0]).toMatchObject({ newItems: 0 });
    // Ya no busca feeds: robots.txt y la página, nada más.
    expect(again.requests.map((r) => r.url)).toEqual([SITE]);
    expect(again.robots).toBe(1);

    const fresh = await refresh(store, new Site({ [SITE]: { body: home([4, 3, 2, 1]) } }), NOW);
    expect(fresh.sources[0]).toMatchObject({ newItems: 1 });
    expect((await readSediment(store)).map((i) => i.url).sort()).toEqual([1, 2, 3, 4].map((n) => `https://blog.test/p/${n}`));
    expect((await readSources(store))[0]).toMatchObject({ id: source.id, connector: 'page-auto' });
  });

  it('las entradas llegan a la lista del feed con su fecha', async () => {
    const { store } = await follow({ [SITE]: { body: home([1, 2, 3]) } });
    const list = await buildFeedList(store, { offset: 0, limit: 10, now: new Date(NOW) });
    expect(list.entries.map((e) => e.title)).toEqual(['Entrada de ejemplo número 3', 'Entrada de ejemplo número 2', 'Entrada de ejemplo número 1']);
  });

  it('prefiere un feed anunciado: la lectura de la página no entra', async () => {
    const link = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">';
    const { store, report } = await follow({ [SITE]: { body: home([1, 2, 3], link) }, 'https://blog.test/feed.xml': { body: RSS } });
    expect(report.sources[0]).toMatchObject({ newItems: 3 });
    expect((await readSources(store))[0]).toMatchObject({ connector: 'feed-xml', url: 'https://blog.test/feed.xml' });
  });

  it('usa los datos estructurados de la página cuando los hay', async () => {
    const ld = `<script type="application/ld+json">{"@type":"ItemList","itemListElement":[
      {"@type":"ListItem","item":{"@type":"BlogPosting","headline":"Primera","url":"/a","datePublished":"2026-11-01","author":"Eva"}},
      {"@type":"ListItem","item":{"@type":"BlogPosting","headline":"Segunda","url":"/b","datePublished":"2026-11-02"}}]}</script>`;
    const { store } = await follow({ [SITE]: { body: `<html><head>${ld}</head><body><p>Hola</p></body></html>` } });
    const items = await readSediment(store);
    expect(items.map((i) => [i.title, i.author, i.extra])).toEqual(expect.arrayContaining([['Primera', 'Eva', { via: 'json-ld' }], ['Segunda', undefined, { via: 'json-ld' }]]));
  });

  it('si el nombre lo puso la persona, la lectura no lo cambia', async () => {
    const { store } = await follow({ [SITE]: { body: home([1, 2, 3]) } }, SITE, 'Mi blog favorito');
    expect((await readSources(store))[0]).toMatchObject({ title: 'Mi blog favorito', connector: 'page-auto' });
  });

  it('una página sin nada que leer deja la fuente como estaba, con el motivo', async () => {
    const { store, source, report } = await follow({ [SITE]: { body: '<html><body><p>Poco.</p></body></html>' } });
    expect(report.sources[0]!.error).toMatchObject({ code: 'parse', detail: expect.stringContaining('no anuncia ningún feed y tampoco se encontraron entradas') });
    expect(await readSources(store)).toEqual([source]);
    expect(await readSediment(store)).toEqual([]);
  });

  it('si robots.txt prohíbe la página, no se lee y se dice por qué', async () => {
    const { store, source, report } = await follow({
      [SITE]: { body: home([1, 2, 3]) },
      [ROBOTS]: { body: 'User-agent: *\nDisallow: /' },
    });
    expect(report.sources[0]!.error).toMatchObject({ code: 'blocked', detail: expect.stringContaining('robots.txt de blog.test no permite leerla') });
    expect(await readSources(store)).toEqual([source]);
    expect(await readSediment(store)).toEqual([]);
  });

  it('si ya se leía la página y robots.txt cambia, deja de leerla y conserva lo traído', async () => {
    const store = new MemoryStore();
    await addSource(store, SITE, NOW);
    await refresh(store, new Site({ [SITE]: { body: home([1, 2, 3]) } }), NOW);

    const blocked = new Site({ [SITE]: { body: home([1, 2, 3, 4]) }, [ROBOTS]: { body: 'User-agent: *\nDisallow: /' } });
    const report = await refresh(store, blocked, NOW);
    expect(report.sources[0]!.error).toMatchObject({ code: 'blocked', detail: 'robots.txt de blog.test no permite leer esta página' });
    // Solo se pide robots.txt: la página no se descarga.
    expect(blocked.requests.map((r) => r.url)).toEqual([ROBOTS]);
    expect(await readSediment(store)).toHaveLength(3);
  });

  it('dos direcciones que acaban en la misma página son una sola fuente', async () => {
    const store = new MemoryStore();
    const first = await addSource(store, SITE, NOW);
    await refresh(store, new Site({ [SITE]: { body: home([1, 2, 3]) } }), NOW);

    const other = await addSource(store, 'https://blog.test/inicio', NOW);
    const transport = new Site({ 'https://blog.test/inicio': { body: home([1, 2, 3]), finalUrl: SITE } });
    const report = await refresh(store, transport, NOW, [other.id]);

    expect(report.sources[0]).toMatchObject({ duplicateOf: first.id });
    expect((await readSources(store)).map((s) => s.id)).toEqual([first.id]);
  });
});

describe('descarga de la página ya adoptada', () => {
  const adopted = async (responses: Record<string, Canned>) => {
    const store = new MemoryStore();
    const source = await addSource(store, SITE, NOW);
    await refresh(store, new Site({ [SITE]: { body: home([1, 2, 3]) } }), NOW);
    const transport = new Site(responses);
    return { store, source, transport, report: await refresh(store, transport, NOW) };
  };

  it('sigue una redirección dentro del mismo sitio', async () => {
    const { report, transport } = await adopted({
      [SITE]: { body: '', status: 301, headers: { location: '/es/' } },
      'https://blog.test/es/': { body: home([1, 2, 3, 4]) },
    });
    expect(report.sources[0]).toMatchObject({ newItems: 1 });
    expect(transport.requests.map((r) => r.url)).toEqual([SITE, 'https://blog.test/es/']);
  });

  it('no sigue una redirección a otro sitio', async () => {
    const { report, transport } = await adopted({ [SITE]: { body: '', status: 302, headers: { location: 'https://otro.test/' } } });
    expect(report.sources[0]!.error).toMatchObject({ code: 'blocked', detail: 'La página redirige a otro sitio (otro.test) y no se sigue. Agrega la dirección final.' });
    expect(transport.requests.map((r) => r.url)).toEqual([SITE]);
  });

  it('corta una cadena de redirecciones infinita', async () => {
    const { report, transport } = await adopted({ [SITE]: { body: '', status: 302, headers: { location: SITE } } });
    expect(report.sources[0]!.error).toMatchObject({ code: 'blocked' });
    // Una petición inicial y tres redirecciones.
    expect(transport.requests).toHaveLength(4);
  });
});

describe('plazo y fallos del hilo', () => {
  const setup = async (run: Parameters<typeof makePageAuto>[0]) => {
    const store = new MemoryStore();
    const transport = new Site({ [SITE]: { body: home([1, 2, 3]) } });
    const source = await addSource(store, SITE, NOW);
    const { adopt } = makePageAuto(run);
    const connector = withPageFallback(feedXml, { adopt });
    return { connector, source, ctx: { transport, state: { source: source.id, seen: [] }, now: NOW, maxTextChars: 8000 } };
  };

  it('un plazo agotado se informa como tal y no como página sin entradas', async () => {
    const { connector, source, ctx } = await setup(async () => { throw new RecipeTimeoutError(5000); });
    await expect(connector.collect(source, ctx)).rejects.toMatchObject({ code: 'timeout', message: expect.stringContaining('5 s') });
  });

  it('un fallo del hilo se informa como «no disponible»', async () => {
    const { connector, source, ctx } = await setup(async () => { throw new Error('se rompió'); });
    await expect(connector.collect(source, ctx)).rejects.toMatchObject({ code: 'unavailable', message: expect.stringContaining('se rompió') });
  });

  it('una página con demasiados elementos se informa sin leerla', async () => {
    const { connector, source, ctx } = await setup(async () => ({ ok: false, error: 'too-many-elements' }));
    await expect(connector.collect(source, ctx)).rejects.toMatchObject({ code: 'parse', message: expect.stringContaining('demasiados elementos') });
  });
});

describe('con el transporte de escritorio', () => {
  it('lee la página con las mismas reglas: robots.txt primero, sin seguir redirecciones por su cuenta', async () => {
    const requests: { url: string; redirect?: number }[] = [];
    const transport = new TauriTransport(async (input, init) => {
      const url = String(input);
      requests.push({ url, ...(init?.maxRedirections === undefined ? {} : { redirect: init.maxRedirections }) });
      if (url.endsWith('/robots.txt')) return new Response('', { status: 404 });
      if (url === SITE) return new Response(home([1, 2, 3]));
      return new Response('', { status: 404 });
    });
    const store = new MemoryStore();
    await addSource(store, SITE, NOW);
    const report = await refresh(store, transport, NOW);
    expect(report.sources[0]).toMatchObject({ newItems: 3 });
    expect(requests.every((r) => r.redirect === 0)).toBe(true);
    expect(requests[0]!.url).toBe(SITE);
  });
});
