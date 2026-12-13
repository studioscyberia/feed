import { describe, expect, it, vi } from 'vitest';
import type { CollectContext, CollectorBudget, FetchRequest, FetchResponse, SourceState, WriteOp } from '../contracts';
import { codec, storedFrom } from '../core/codec';
import { newNodeId, uuidV7 } from '../core/ids';
import { addSource, refresh } from '../profile/operations';
import { MemoryStore } from '../stores/memory';
import { ATOM, FakeTransport, JSON_FEED, NOW, RSS, type Canned } from '../testkit';
import { makeCollector, newSource, readSediment, readSources, readState } from './collector';
import * as feeds from './feed-xml';
import * as probes from './probe-candidates';
import { TauriTransport } from './tauri-transport';
import { RequestBudgetFailure } from './transport';

const PAGE = 'https://ejemplo.test/blog/videos';
const FEED = 'https://ejemplo.test/feed.xml';
const NO_FEED = 'Esta dirección es una página web y no anuncia ningún feed.';
// Con el recolector completo, una página sin feed se lee por su contenido; si tampoco hay entradas, el error lo dice.
const NONE_FOUND = 'Esta dirección es una página web: no anuncia ningún feed y tampoco se encontraron entradas que leer en ella.';
const HTML_AFTER_OK = 'Esta fuente devolvió una página web en lugar de su feed. Puede ser un aviso temporal: no se cambió nada.';
const ROUTES = ['/feed/', '/rss', '/rss.xml', '/atom.xml', '/index.xml'].map((path) => new URL(path, PAGE).href);
const wpEndpoint = (root: string) => `${root}wp/v2/posts?per_page=20&_embed=wp:featuredmedia&_fields=id,date_gmt,link,title,excerpt,content,_links,_embedded`;
const WP = wpEndpoint('https://ejemplo.test/wp-json/');
const budget: CollectorBudget = { maxRequests: 50, maxMs: 60_000, perHostConcurrency: 1 };

const page = (links = '') => `<!doctype html><html><head>${links}</head><body>Un blog</body></html>`;
const rssLink = (href: string, title?: string) =>
  `<link rel="alternate" type="application/rss+xml" href="${href}"${title ? ` title="${title}"` : ''}>`;

/**
 * Las peticiones a robots.txt van en una lista aparte («robots») para que las pruebas de la escalera
 * sigan leyendo solo las peticiones de contenido. Sin respuesta guardada, robots.txt responde 404.
 */
class Fake extends FakeTransport {
  robots: string[] = [];
  constructor(private readonly canned: Record<string, Canned>) {
    super(canned);
  }
  override async fetch(req: FetchRequest): Promise<FetchResponse> {
    if (new URL(req.url).pathname !== '/robots.txt') return super.fetch(req);
    this.robots.push(req.url);
    if (req.url in this.canned) {
      const response = await super.fetch(req);
      this.requests.pop();
      return response;
    }
    return { status: 404, headers: {}, body: new Uint8Array(), finalUrl: req.url, notModified: false };
  }
}

/** Todas las peticiones en orden, contando robots.txt donde se pidió. */
const urls = (transport: Fake) => {
  const out = transport.requests.map(({ url }) => url);
  if (transport.robots.length) out.splice(1, 0, ...transport.robots);
  return out;
};

function setup(responses: Record<string, Canned>, url = PAGE) {
  const source = newSource(newNodeId(), url, undefined, NOW);
  const transport = new Fake(responses);
  const state: SourceState = { source: source.id, seen: [] };
  const ctx: CollectContext = { transport, state, now: NOW, maxTextChars: 8000 };
  return { source, transport, state, collect: () => feeds.feedXml.collect(source, ctx) };
}

describe('identificación de feeds de comentarios', () => {
  it.each([
    ['Comments on My Blog', true],
    ['Comments for My Blog', true],
    ['Comment on My Blog', true],
    ['My Blog » Comments Feed', true],
    ['Comentarios en Mi Blog', true],
    ['Comentarios sobre Mi Blog', true],
    ['Comentarios de Mi Blog', true],
    ['Mi Blog » Feed de comentarios', true],
    ['Comment is free', false],
    ['Commentary', false],
    ['Sin comentarios: el blog', false],
  ] as const)('clasifica el título %j', (title, expected) => {
    expect(feeds.isCommentsFeed({ url: FEED, title })).toBe(expected);
  });

  it('reconoce un feed de comentarios por su ruta', () => {
    expect(feeds.isCommentsFeed({ url: `${PAGE}/comments/feed/`, title: 'El blog' })).toBe(true);
  });
});

describe('autodescubrimiento de feeds', () => {
  it('descubre un feed de opinión llamado Comment is free', async () => {
    const opinion = 'https://ejemplo.test/opinion.xml';
    const { collect } = setup({
      [PAGE]: { body: page(rssLink(opinion, 'Comment is free')) },
      [opinion]: { body: RSS },
    });

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: opinion });
  });

  it('sin un éxito anterior resuelve un RSS relativo y lo pide sin los validadores de la página', async () => {
    const { collect, state, transport } = setup({
      [PAGE]: { body: page(rssLink('/feed.xml') + rssLink('/otro.xml')), headers: { etag: 'página' } },
      [FEED]: { body: RSS, headers: { etag: 'feed' } },
    });
    Object.assign(state, { etag: 'página anterior', lastModified: 'fecha de la página' });

    const result = await collect();

    expect(result).toMatchObject({ discoveredUrl: FEED, title: 'Blog de ejemplo' });
    expect(result.items).toHaveLength(3);
    expect(result.state.etag).toBe('feed');
    expect(result.state.lastModified).toBeUndefined();
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED]);
    expect(transport.requests[1]).toEqual({ url: FEED, maxBytes: 2_000_000, timeoutMs: 15_000 });
  });

  it('resuelve el anuncio relativo contra la URL final de la página redirigida', async () => {
    const redirected = { finalUrl: 'https://nuevo.test/archivo/pagina', body: page(rssLink('feed.xml')) };
    const redirectedFeed = 'https://nuevo.test/archivo/feed.xml';
    const { collect, transport } = setup({ [PAGE]: redirected, [redirectedFeed]: { body: RSS } });

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: redirectedFeed });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, redirectedFeed]);
  });

  it('guarda el RSS válido que la página anuncia en otro host', async () => {
    const external = 'http://feeds2.feedburner.com/x';
    const { store, source, transport, report } = await runPage({
      [PAGE]: { body: page(rssLink(external)) },
      [external]: { body: RSS },
    });

    expect(report.sources[0]).toMatchObject({ newItems: 3 });
    expect(await readSources(store)).toMatchObject([{ id: source.id, url: external, connector: 'feed-xml' }]);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, external]);
  });

  it('encuentra Atom con comillas simples y atributos en otro orden', async () => {
    const atomUrl = 'https://ejemplo.test/blog/atom.xml';
    const { collect, transport } = setup({
      [PAGE]: { body: " \uFEFF\n<HTML><head><LINK href='atom.xml' title='Noticias' type='APPLICATION/ATOM+XML' rel='feed alternate'></head></HTML>" },
      [atomUrl]: { body: ATOM.replace('https://atom.test/uno', 'uno') },
    });

    const result = await collect();

    expect(result.items[0]).toMatchObject({ title: 'Entrada Atom', url: 'https://ejemplo.test/blog/uno' });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, atomUrl]);
  });

  it('informa que la página no anuncia ningún feed', async () => {
    const link = rssLink(FEED);
    const { collect, transport } = setup({ [PAGE]: { body: page(`<!-- ${link} --><script>const ejemplo = '${link}';</script>`) } });

    const result = collect();
    await expect(result).rejects.toThrow(feeds.FeedParseError);
    await expect(result).rejects.toHaveProperty('message', NO_FEED);
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, ...ROUTES, WP]);
  });

  it.each([['stylesheet', 'application/rss+xml'], ['alternate', 'text/html']])('ignora un enlace con rel=%s y type=%s', async (rel, type) => {
    const link = `<link rel="${rel}" type="${type}" href="${FEED}">`;
    const { collect, transport } = setup({ [PAGE]: { body: page(link) }, [FEED]: { body: RSS } });

    await expect(collect()).rejects.toHaveProperty('message', NO_FEED);
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, ...ROUTES, WP]);
  });

  it('conserva la fuente si el anunciado devuelve HTML y se agotan las alternativas', async () => {
    const { store, source, report, transport } = await runPage({
      [PAGE]: { body: page(rssLink(FEED)) },
      [FEED]: { body: page(rssLink(PAGE)) },
    });

    expect(report.sources[0]).toMatchObject({ newItems: 0, error: { code: 'parse', detail: NONE_FOUND } });
    expect(await readSources(store)).toEqual([source]);
    expect(await readSediment(store)).toEqual([]);
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED, ...ROUTES, WP]);
  });

  it('ignora destinos con esquemas distintos de HTTP y HTTPS', async () => {
    const { collect, transport } = setup({
      [PAGE]: { body: page(rssLink('javascript:void(0)') + rssLink('data:text/xml,feed') + rssLink(FEED)) },
      [FEED]: { body: RSS },
    });

    expect((await collect()).items).toHaveLength(3);
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED]);
  });

  it('omite un anuncio local y solo hace peticiones públicas con el transporte de Tauri', async () => {
    const requests: string[] = [];
    const transport = new TauriTransport(async (input) => {
      const url = String(input);
      requests.push(url);
      if (url === PAGE) return new Response(page(rssLink('http://127.0.0.1:8080/x')));
      return new Response(RSS);
    });
    const source = newSource(newNodeId(), PAGE, undefined, NOW);

    await expect(feeds.feedXml.collect(source, { transport, state: { source: source.id, seen: [] }, now: NOW, maxTextChars: 8000 }))
      .resolves.toMatchObject({ discoveredUrl: ROUTES[0] });
    expect(requests).toEqual([PAGE, 'https://ejemplo.test/robots.txt', ROUTES[0]]);
  });

  it('conserva solo los cinco primeros feeds anunciados, en orden', () => {
    const links = Array.from({ length: 6 }, (_, i) => rssLink(`/feed-${i}.xml`)).join('');

    expect(feeds).toHaveProperty('discoverFeedLinks');
    expect(feeds.discoverFeedLinks(page(links), PAGE).map((link) => link.url)).toEqual(
      Array.from({ length: 5 }, (_, i) => `https://ejemplo.test/feed-${i}.xml`),
    );
  });

  it('lee un anuncio de JSON Feed y decodifica los atributos', async () => {
    const url = `${FEED}?a=1&b=2`;
    const { collect, transport } = setup({
      [PAGE]: { body: page(`<link href="${FEED}?a=1&amp;b=2" title="Blog &amp; notas" rel="alternate" type="application/feed+json">`) },
      [url]: { body: JSON_FEED },
    });

    expect((await collect()).items[0]?.title).toBe('Entrada JSON');
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, url]);
  });

  it('tras un anuncio que devuelve 404 usa /atom.xml y omite /feed/ ya intentado', async () => {
    const announced = 'https://ejemplo.test/feed';
    const atom = 'https://ejemplo.test/atom.xml';
    const { collect, transport } = setup({
      [PAGE]: { body: page(rssLink('HTTPS://EJEMPLO.TEST:443/feed')) },
      [announced]: { status: 404, body: page() },
      [atom]: { body: ATOM },
    });

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: atom, discoveredConnector: 'feed-xml' });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, announced, ROUTES[1], ROUTES[2], atom]);
  });

  it.each([
    ['HTTP 503', { status: 503, body: RSS }],
    ['un error de parseo', { body: 'no es un feed' }],
    ['cero entradas', { body: '<rss><channel><title>Vacío</title></channel></rss>' }],
    ['un error de red', new Error('La conexión se cortó')],
  ] satisfies [string, Canned][])('omite el feed de comentarios y usa la API si el de artículos falla por %s', async (_, failure) => {
    const comments = 'https://ejemplo.test/comments/feed';
    const { collect, transport } = setup({
      [PAGE]: { body: page(rssLink(FEED) + rssLink(comments) + apiLink('/wp-json/')) },
      [FEED]: failure,
      [comments]: { body: RSS },
      [WP]: posts([post]),
    });

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: WP, discoveredConnector: 'wp-json' });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED, WP]);
  });

  it.each([
    ['/mi-post/feed/', 'Mi blog » Feed de comentarios'],
    ['/otro.xml', 'My Blog » Comments Feed'],
    ['/outro.xml', 'Comentarios sobre el artículo'],
    ['/comments/feed', ''],
    ['/comment/rss', ''],
    ['/comments/atom/', ''],
    ['/feed/comments', ''],
    ['/blog/comments/feed/', ''],
  ])('omite el anunciado de comentarios %s (%s) y sigue con las rutas conocidas', async (path, title) => {
    const { collect, transport } = setup({
      [PAGE]: { body: page(rssLink(path, title)) },
      [new URL(path, PAGE).href]: { body: RSS },
      [ROUTES[0]!]: { body: RSS },
    });

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: ROUTES[0], discoveredConnector: 'feed-xml' });
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, ROUTES[0]]);
  });

  it('acepta un feed de artículos titulado Commentary', async () => {
    const { collect, transport } = setup({
      [PAGE]: { body: page(rssLink(FEED, 'Commentary')) },
      [FEED]: { body: RSS },
    });

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: FEED });
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, FEED]);
  });

  it.each([200, 503])('lanza FeedParseError al recibir HTML con HTTP %i después de un éxito', async (status) => {
    const { collect, state, transport } = setup({
      [PAGE]: { status, body: page(rssLink(FEED)) },
      [FEED]: { body: RSS },
    });
    state.lastOk = NOW;

    const result = collect();
    await expect(result).rejects.toThrow(feeds.FeedParseError);
    await expect(result).rejects.toHaveProperty('message', HTML_AFTER_OK);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE]);
  });

  const rdf = '<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><channel><title>RDF de ejemplo</title></channel><item><title>Entrada RDF</title></item></rdf:RDF>';
  it.each([['RSS', RSS, 3], ['Atom', ATOM, 1], ['RDF', rdf, 1], ['JSON Feed', JSON_FEED, 1]] as const)('lee %s directo con una sola petición', async (_, body, count) => {
    const { collect, transport } = setup({ [FEED]: { body } }, FEED);

    const result = await collect();

    expect(result.items).toHaveLength(count);
    expect(result).not.toHaveProperty('discoveredUrl');
    expect(transport.requests.map((r) => r.url)).toEqual([FEED]);
  });

  it.each([
    ['comentario largo y `<html>`', `\uFEFF \n<!--${'x'.repeat(600)}-->\n<!-- otro -->\n<html>`],
    ['declaración XML y doctype XHTML', '<?xml version="1.0"?>\n<!-- XHTML -->\n<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN">'],
    ['`<head>`', '<head>'],
    ['`<meta>`', '<meta charset="utf-8">'],
    ['`<body>`', '<body>'],
  ])('reconoce HTML que empieza con %s', async (_, prefix) => {
    const { collect, transport } = setup({ [PAGE]: { body: prefix + rssLink('/feed.xml') }, [FEED]: { body: RSS } });

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: FEED });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED]);
  });

  it('aplica el primer base con href a enlaces que aparecen incluso antes del base', async () => {
    const baseFeed = 'https://ejemplo.test/blog/archivo/feed.xml';
    const html = page(`<base target="_blank">${rssLink('feed.xml')}<base href="archivo/"><base href="https://otra.test/">`);
    const { collect, transport } = setup({ [PAGE]: { body: html }, [baseFeed]: { body: RSS } });

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: baseFeed });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, baseFeed]);
  });

  it('usa la URL de la página si el primer base con href tiene un esquema no permitido', () => {
    const html = page(`<base href="file:///ejemplo/"><base href="https://otra.test/">${rssLink('/feed.xml')}`);

    expect(feeds.discoverFeedLinks(html, PAGE).map(({ url }) => url)).toEqual([FEED]);
  });

  const padded = (prefix: string, suffix = '') => `${prefix}${'x'.repeat(2_000_000 - prefix.length - suffix.length)}${suffix}`;
  it.each([
    ['comillas dobles sin cerrar', () => padded('<link href="'), []],
    ['comillas simples sin cerrar', () => padded("<link href='"), []],
    ['un nombre de atributo muy largo', () => padded('<link ', `="ignorado" rel="alternate" type="application/rss+xml" href="${FEED}">`), [FEED]],
    ['etiquetas `<link` sin `>`', () => '<link '.repeat(333_333) + '<l', []],
  ] as const)('revisa 2 MB con %s en menos de tres segundos', (_, input, expected) => {
    const html = input();

    expect(feeds).toHaveProperty('discoverFeedLinks');
    const start = performance.now();
    const links = feeds.discoverFeedLinks(html, PAGE);
    expect(performance.now() - start).toBeLessThan(3_000);
    expect(links.map(({ url }) => url)).toEqual(expected);
  });

  it('guarda la dirección descubierta, conserva los campos desconocidos y actualiza directo', async () => {
    const { source, transport } = setup({
      [PAGE]: { body: page(rssLink(FEED)) },
      [FEED]: { body: RSS, headers: { etag: 'feed' } },
    });
    const store = new MemoryStore();
    const stored = storedFrom(source);
    stored.unknown = { campoFuturo: { valor: 42 } };
    await store.apply([{ op: 'put', path: stored.path, data: codec.serialize(stored) }]);
    const collector = makeCollector({ transport });

    const first = await collector.run(store, { now: NOW, budget });
    expect(first.sources[0]).toMatchObject({ newItems: 3 });
    const updated = codec.parse(stored.path, (await store.read(stored.path))!);
    expect(updated.node).toMatchObject({ url: FEED, title: 'Blog de ejemplo' });
    expect(updated.unknown).toEqual(stored.unknown);

    const second = await collector.run(store, { now: NOW, budget });
    expect(second.sources[0]).toMatchObject({ newItems: 0 });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED, FEED]);
    expect(transport.requests[2]?.conditional?.etag).toBe('feed');
  });

  it('al agregar dos veces la página conserva una fuente y una copia de sus entradas', async () => {
    const store = new MemoryStore();
    const transport = new Fake({ [PAGE]: { body: page(rssLink(FEED)) }, [FEED]: { body: RSS } });
    const first = await addSource(store, PAGE, NOW);
    await refresh(store, transport, NOW, [first.id]);

    const second = await addSource(store, PAGE, NOW);
    const report = await refresh(store, transport, NOW, [second.id]);

    expect((await readSources(store)).map(({ id, url }) => ({ id, url }))).toEqual([{ id: first.id, url: FEED }]);
    const items = await readSediment(store);
    expect(items).toHaveLength(3);
    expect(items.every((item) => item.source === first.id)).toBe(true);
    expect(report.sources).toEqual([
      { source: second.id, transport: 'collector', newItems: 0, duplicateOf: first.id },
    ]);
  });

  it('conserva la fuente y el historial ante HTML y vuelve a leer el feed original cuando se recupera', async () => {
    const store = new MemoryStore();
    const earlier = '2026-11-01T12:00:00.000Z';
    const source = await addSource(store, PAGE, earlier, 'Mi fuente antigua');
    const previousCollector = makeCollector({ transport: new Fake({ [PAGE]: { body: ATOM, headers: { etag: 'original' } } }) });
    await previousCollector.run(store, { now: earlier, budget });
    const state = await readState(store, source.id);
    const sediment = await readSediment(store);
    expect(state.lastOk).toBe(earlier);
    expect(state.seen).toHaveLength(1);
    expect(sediment).toHaveLength(1);

    const responses: Record<string, Canned> = {
      [PAGE]: { body: page(rssLink(FEED)), headers: { etag: 'mantenimiento' } },
      [FEED]: { body: RSS },
    };
    const transport = new Fake(responses);
    const collector = makeCollector({ transport });
    const report = await collector.run(store, { now: NOW, budget, only: [source.id] });
    const error = { at: NOW, code: 'parse', detail: HTML_AFTER_OK };

    expect(report.sources).toEqual([{ source: source.id, transport: 'collector', newItems: 0, error }]);
    expect(await readSources(store)).toEqual([source]);
    expect(await readState(store, source.id)).toEqual({ ...state, lastRun: NOW, lastError: error });
    expect(await readSediment(store)).toEqual(sediment);
    expect(transport.requests).toMatchObject([{ url: PAGE, conditional: { etag: 'original' } }]);

    responses[PAGE] = { body: ATOM.replace('urn:atom:1', 'urn:atom:2'), headers: { etag: 'recuperado' } };
    transport.requests.length = 0;
    const next = '2026-11-16T12:00:00.000Z';
    const retry = await collector.run(store, { now: next, budget, only: [source.id] });

    expect(retry.sources).toEqual([{ source: source.id, transport: 'collector', newItems: 1 }]);
    expect(transport.requests).toMatchObject([{ url: PAGE, conditional: { etag: 'original' } }]);
    expect(await readSources(store)).toEqual([source]);
    expect(await readState(store, source.id)).toMatchObject({ lastOk: next, etag: 'recuperado' });
    expect(await readState(store, source.id)).not.toHaveProperty('lastError');
    expect(await readSediment(store)).toEqual([sediment[0], expect.objectContaining({ source: source.id })]);
  });

  it('una página con descubrimiento consume las dos peticiones del presupuesto', async () => {
    const otherUrl = 'https://ejemplo.test/otro.xml';
    const store = new MemoryStore();
    const transport = new Fake({ [PAGE]: { body: page(rssLink(FEED)) }, [FEED]: { body: RSS }, [otherUrl]: { body: ATOM } });
    const source = newSource(uuidV7(1, new Uint8Array(10)), PAGE, undefined, NOW);
    const other = newSource(uuidV7(2, new Uint8Array(10)), otherUrl, undefined, NOW);
    await store.apply([source, other].map((node) => {
      const stored = storedFrom(node);
      return { op: 'put', path: stored.path, data: codec.serialize(stored) };
    }));
    const collector = makeCollector({ transport });
    const report = await collector.run(store, { now: NOW, budget: { ...budget, maxRequests: 2 } });

    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED]);
    expect(report.sources).toEqual([
      { source: source.id, transport: 'collector', newItems: 3 },
      { source: other.id, transport: null, newItems: 0, skipped: 'budget' },
    ]);
  });

  it('con una sola petición deja la página para reintentar el descubrimiento en la próxima corrida', async () => {
    const store = new MemoryStore();
    const transport = new Fake({ [PAGE]: { body: page(rssLink(FEED)) }, [FEED]: { body: RSS } });
    const source = await addSource(store, PAGE, NOW);
    const collector = makeCollector({ transport });

    const first = await collector.run(store, { now: NOW, budget: { ...budget, maxRequests: 1 } });

    expect(transport.requests.map((r) => r.url)).toEqual([PAGE]);
    expect(first.sources[0]).toMatchObject({ source: source.id, newItems: 0, error: { detail: expect.stringMatching(/límite de peticiones/) } });
    expect(await readSources(store)).toEqual([source]);
    expect(await readSediment(store)).toEqual([]);

    const retry = await collector.run(store, { now: NOW, budget: { ...budget, maxRequests: 2 } });
    expect(retry.sources[0]).toMatchObject({ newItems: 3 });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, PAGE, FEED]);
  });
});

const post = {
  id: 1,
  link: 'https://ejemplo.test/primero',
  title: { rendered: ' <em>&#8220;Libros&#8221; &amp; notas</em> ' },
};
const posts = (body: unknown) => ({ body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
const apiLink = (href: string) => `<link href='${href}' rel='https://api.w.org/'>`;
const withImage = (source_url: string) => ({ 'wp:featuredmedia': [{ source_url }] });

async function runPage(responses: Record<string, Canned>, url = PAGE) {
  const store = new MemoryStore();
  const source = await addSource(store, url, NOW);
  const transport = new Fake(responses);
  const report = await refresh(store, transport, NOW, [source.id]);
  return { store, source, transport, report };
}

describe('descubrimiento ampliado', () => {
  it('recupera Free Libros por su API cuando el feed anunciado redirige a HTML', async () => {
    const home = 'https://www.freelibros.net/';
    const feed = `${home}feed`;
    const comments = `${home}comments/feed`;
    const endpoint = wpEndpoint(`${home}wp-json/`);
    const abandoned = '<!doctype html><html><body>' + ' '.repeat(1021) + '</body></html>';
    const { store, source, transport, report } = await runPage({
      [home]: { body: page(`
        <link rel="alternate" type="application/rss+xml" title="Free Libros &raquo; Feed" href="${feed}" />
        <link rel="alternate" type="application/rss+xml" title="Free Libros &raquo; Feed de los comentarios" href="${comments}" />
        <link rel="https://api.w.org/" href="${home}wp-json/" />
      `) },
      [feed]: { status: 200, body: abandoned, finalUrl: 'http://feeds2.feedburner.com/Ebookss' },
      [comments]: { status: 404, body: '' },
      [endpoint]: posts([{ ...post, link: `${home}primero` }]),
    }, home);

    expect({ report: report.sources[0], requests: transport.requests.map(({ url }) => url) }).toEqual({
      report: { source: source.id, transport: 'collector', newItems: 1 },
      requests: [home, feed, endpoint],
    });
    expect(await readSources(store)).toMatchObject([{ id: source.id, url: endpoint, connector: 'wp-json' }]);
    expect(await readSediment(store)).toMatchObject([{ source: source.id, url: `${home}primero` }]);
  });

  it('tras un único anuncio dañado pide la API declarada en tres peticiones en total', async () => {
    const { store, transport } = await runPage({
      [PAGE]: { body: page(rssLink(FEED) + apiLink('/wp-json/')) },
      [FEED]: { body: page() },
      [WP]: posts([post]),
    });

    expect(await readSources(store)).toMatchObject([{ url: WP, connector: 'wp-json' }]);
    expect(await readSediment(store)).toHaveLength(1);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, FEED, WP]);
  });

  it('omite rutas ya visitadas como portada o destino de una redirección', async () => {
    const home = 'https://ejemplo.test/feed/';
    const redirected = 'https://ejemplo.test/rss';
    const fallback = 'https://ejemplo.test/rss.xml';
    const { collect, transport } = setup({
      [home]: { body: page(rssLink(FEED)) },
      [FEED]: { body: page(), finalUrl: redirected },
      [fallback]: { body: RSS },
    }, home);

    await expect(collect()).resolves.toMatchObject({ discoveredUrl: fallback });
    expect(transport.requests.map(({ url }) => url)).toEqual([home, FEED, fallback]);
  });

  it('prueba /feed/ sobre el origen final y guarda la ruta válida con el lector XML', async () => {
    const route = 'https://nuevo.test/feed/';
    const { store, transport, report } = await runPage({
      [PAGE]: { body: page('<base href="https://otro.test/">'), finalUrl: 'https://nuevo.test/blog/portada' },
      [route]: { body: RSS, finalUrl: 'https://nuevo.test/rss.xml' },
    });

    expect(report.sources[0]).toMatchObject({ newItems: 3 });
    expect(await readSources(store)).toMatchObject([{ url: route, connector: 'feed-xml' }]);
    expect(await readSediment(store)).toHaveLength(3);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, route]);
  });

  it('tras una redirección a otro host pide las rutas conocidas y la API por defecto en el origen final', async () => {
    const finalUrl = 'https://nuevo.test/blog/portada';
    const routes = ROUTES.map((route) => new URL(new URL(route).pathname, finalUrl).href);
    const endpoint = wpEndpoint('https://nuevo.test/wp-json/');
    const { store, transport } = await runPage({
      [PAGE]: { body: page(), finalUrl },
      [endpoint]: posts([post]),
    });

    expect(await readSources(store)).toMatchObject([{ url: endpoint, connector: 'wp-json' }]);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, ...routes, endpoint]);
  });

  it('descarta HTML redirigido, HTTP, feeds vacíos y excepciones antes de leer WordPress', async () => {
    const { store, source, transport, report } = await runPage({
      [PAGE]: { body: page() },
      'https://ejemplo.test/feed/': { body: page(), finalUrl: 'http://feedburner.test/abandonado' },
      'https://ejemplo.test/atom.xml': { status: 503, body: RSS },
      'https://ejemplo.test/rss': { body: '<rss><channel><title>Vacío</title></channel></rss>' },
      'https://ejemplo.test/rss.xml': new Error('La conexión se cortó'),
      'https://ejemplo.test/index.xml': { body: 'no es un feed' },
      [WP]: posts([post]),
    });

    expect(report.sources[0]).toMatchObject({ newItems: 1 });
    expect(await readSources(store)).toMatchObject([{ id: source.id, url: WP, connector: 'wp-json' }]);
    expect(await readSediment(store)).toMatchObject([{ title: '“Libros” & notas', url: post.link }]);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, ...ROUTES, WP]);
  });

  it('usa primero la API declarada en el origen final aunque tenga una ruta personalizada', async () => {
    const endpoint = wpEndpoint('https://nuevo.test:8443/blog/wp-json/');
    const { store, transport } = await runPage({
      [PAGE]: { body: page(apiLink('/blog/wp-json/')), finalUrl: 'https://nuevo.test:8443/blog/' },
      [endpoint]: posts([post]),
    });

    expect(await readSources(store)).toMatchObject([{ url: endpoint, connector: 'wp-json' }]);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, endpoint]);
  });

  it('tras dos anuncios y la API declarada fallidos prueba rutas sin pedir la API por defecto', async () => {
    const second = 'https://ejemplo.test/segundo.xml';
    const third = 'https://ejemplo.test/tercero.xml';
    const endpoint = wpEndpoint('https://ejemplo.test/otra-api/');
    const { store, source, report, transport } = await runPage({
      [PAGE]: { body: page(rssLink(FEED) + rssLink(second) + rssLink(third) + apiLink('/otra-api/')) },
      [third]: { body: RSS },
      [WP]: posts([post]),
    });

    expect(report.sources[0]).toMatchObject({ newItems: 0, error: { detail: NONE_FOUND } });
    expect(await readSources(store)).toEqual([source]);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, FEED, second, endpoint, ...ROUTES]);
  });

  it.each([
    'https://otro.test/wp-json/', 'http://ejemplo.test/wp-json/', 'https://ejemplo.test:8443/wp-json/',
    'http://localhost:8080/wp-json/', 'https://192.168.1.3/wp-json/', 'javascript:void(0)',
  ])(
    'ignora el anuncio de API %s y prueba una vez el endpoint del propio sitio', async (href) => {
      const { store, transport } = await runPage({ [PAGE]: { body: page(apiLink(href)) }, [WP]: posts([post]) });

      expect(await readSources(store)).toMatchObject([{ url: WP, connector: 'wp-json' }]);
      expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, ...ROUTES, WP]);
    },
  );

  it('ignora enlaces de API que estén fuera del head', async () => {
    const { store, transport } = await runPage({
      [PAGE]: { body: page().replace('</body>', apiLink('/otra-api/') + '</body>') },
      [WP]: posts([post]),
    });

    expect(await readSources(store)).toMatchObject([{ url: WP, connector: 'wp-json' }]);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, ...ROUTES, WP]);
  });

  it('saca la portada del contenido de WordPress y conserva el resumen del extracto', async () => {
    const cover = 'https://i1.wp.com/blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjemplo/portada.jpg';
    const featured = 'https://imagenes.test/destacada.jpg';
    const data = {
      ...post,
      featured_media: 0,
      excerpt: { rendered: '<p>Resumen del libro.</p>' },
      content: { rendered: `<p>Texto completo</p><img src="${cover}">` },
    };
    const { store, transport } = await runPage({
      [PAGE]: { body: page(apiLink('/wp-json/')) },
      [WP]: posts([
        data,
        { ...data, id: 2, featured_media: 23, _embedded: withImage(featured) },
        { ...data, id: 3, content: { rendered: ['<img src="/ignorada.jpg">'] } },
        { ...data, id: 4, content: { rendered: '<img src="/sin-cerrar.jpg' } },
        { ...data, id: 5, link: 'https://ejemplo.test/libros/otro', content: { rendered: '<img src="portada.jpg">' } },
      ]),
    });

    const items = await readSediment(store);
    expect(items.map((item) => item.summary)).toEqual(Array(5).fill('Resumen del libro.'));
    expect(items.map((item) => item.text)).toEqual(Array(5).fill(undefined));
    expect(items.map((item) => item.media)).toEqual([
      [{ url: cover, mediaType: 'image/*', alt: '' }],
      [{ url: featured, mediaType: 'image/*', alt: '' }],
      undefined, undefined,
      [{ url: 'https://ejemplo.test/libros/portada.jpg', mediaType: 'image/*', alt: '' }],
    ]);
    expect(new URL(transport.requests[1]!.url).searchParams.get('_fields')?.split(',')).toContain('content');
  });

  it('convierte fechas UTC, texto e imagen y omite datos opcionales inválidos', async () => {
    const image = 'https://imagenes.test/uno.jpg';
    const { store } = await runPage({
      [PAGE]: { body: page() },
      [WP]: posts([
        { ...post, date_gmt: '2026-10-15T03:35:04', excerpt: { rendered: '<p>Esto &amp; <b>aquello</b>.</p>' }, _embedded: withImage(image), author: 5, content: { rendered: 'Texto completo' } },
        { ...post, id: 2, date_gmt: '2026-02-30T03:35:04', date: '2026-10-15T09:35:04', _embedded: withImage('http://imagenes.test/dos.jpg') },
        { ...post, id: 3, date_gmt: 123, _embedded: withImage('javascript:void(0)') },
        { ...post, id: 4, _embedded: withImage('https://127.0.0.1/privada.jpg') },
        { ...post, id: 5, excerpt: { rendered: 'a'.repeat(600) } },
      ]),
    });

    const items = await readSediment(store);
    expect(items).toHaveLength(5);
    expect(items[0]).toMatchObject({
      title: '“Libros” & notas', summary: 'Esto & aquello .', published: '2026-10-15T03:35:04.000Z',
      media: [{ url: image, alt: '', mediaType: 'image/*' }],
    });
    expect(items[0]).not.toHaveProperty('text');
    expect(items[0]).not.toHaveProperty('author');
    for (const item of items.slice(1)) {
      expect(item).not.toHaveProperty('media');
      expect(item).not.toHaveProperty('published');
    }
    expect(items[4]?.summary).toBe(`${'a'.repeat(500)}…`);
  });

  it.each([
    ['A &amp;amp; B &#8220;x&#8221;', 'A &amp; B “x”'],
    ['&amp;lt;b&amp;gt;', '&lt;b&gt;'],
  ])('decodifica una sola vez el título de WordPress %s', async (rendered, expected) => {
    const { store } = await runPage({
      [PAGE]: { body: page(apiLink('/wp-json/')) },
      [WP]: posts([{ ...post, title: { rendered } }]),
    });

    expect(await readSediment(store)).toMatchObject([{ title: expected }]);
  });

  it('omite date_gmt con un desfase horario y conserva la entrada y las fechas UTC válidas', async () => {
    const zoned = { ...post, link: 'https://ejemplo.test/con-desfase', date_gmt: '2026-10-15T03:35:04+02:00' };
    const utc = { ...post, id: 2, date_gmt: '2026-10-15T03:35:04Z' };
    const { store } = await runPage({
      [PAGE]: { body: page(apiLink('/wp-json/')) },
      [WP]: posts([zoned, utc]),
    });

    const items = await readSediment(store);
    expect(items).toMatchObject([{ url: zoned.link }, { url: utc.link, published: '2026-10-15T03:35:04.000Z' }]);
    expect(items[0]).not.toHaveProperty('published');
  });

  it('aísla entradas hostiles e ignora campos desconocidos del JSON', async () => {
    const giant = 'x'.repeat(1_000_000);
    const hostile = JSON.parse('{"id":7,"link":"https://ejemplo.test/falso","title":{"__proto__":{"rendered":"Heredado"}}}') as unknown;
    const valid = JSON.parse('{"id":8,"link":"https://ejemplo.test/fin","title":{"rendered":"Último"},"__proto__":{"author":"Intruso"}}') as unknown;
    const { store } = await runPage({
      [PAGE]: { body: page() },
      [WP]: posts([post, null, 42, { ...post, id: 2, title: {} }, { ...post, id: 3, title: { rendered: giant } },
        { ...post, id: 4, link: 'javascript:void(0)' }, { ...post, id: 5, title: { rendered: 42 } }, hostile, valid]),
    });

    expect((await readSediment(store)).map(({ title, author }) => ({ title, author }))).toEqual([
      { title: '“Libros” & notas', author: undefined }, { title: 'Último', author: undefined },
    ]);
  });

  it.each([{ posts: [post] }, [null, 9, { ...post, title: {} }]])(
    'si WordPress no trae posts válidos, conserva la fuente y el error actual', async (body) => {
      const { store, source, report, transport } = await runPage({ [PAGE]: { body: page() }, [WP]: posts(body) });

      expect(report.sources[0]).toMatchObject({ newItems: 0, error: { detail: NONE_FOUND } });
      expect(await readSources(store)).toEqual([source]);
      expect(await readSediment(store)).toEqual([]);
      expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, ...ROUTES, WP]);
    },
  );

  it.each([['sin anuncios', []], ['con un anuncio', [FEED]]] as const)(
    'limita a ocho sondeos %s', async (_, announced) => {
      const routes = Array.from({ length: 9 }, (_, i) => `https://ejemplo.test/ruta-${i}`);
      const candidates = vi.spyOn(probes, 'probeCandidates').mockReturnValue(routes);
      try {
        const { collect, transport } = setup({
          [PAGE]: { body: page(announced.map((url) => rssLink(url)).join('')) },
          [FEED]: { body: page() },
        });

        await expect(collect()).rejects.toThrow(/límite de.*sondeo/i);
        expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, ...[...announced, ...routes].slice(0, 8)]);
      } finally {
        candidates.mockRestore();
      }
    },
  );

  it('propaga el error de presupuesto que recibe al pedir un anunciado', async () => {
    const exhausted = new RequestBudgetFailure({ code: 'unavailable', url: FEED, message: 'Presupuesto agotado' });
    const { collect, transport } = setup({ [PAGE]: { body: page(rssLink(FEED) + apiLink('/wp-json/')) }, [FEED]: exhausted });

    await expect(collect()).rejects.toBe(exhausted);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE, FEED]);
  });

  it('respeta el presupuesto de la corrida y deja la fuente para reintentar', async () => {
    const store = new MemoryStore();
    const source = await addSource(store, PAGE, NOW);
    const transport = new Fake({ [PAGE]: { body: page() } });
    const report = await makeCollector({ transport }).run(store, { now: NOW, budget: { ...budget, maxRequests: 2 } });

    expect(report.sources[0]).toMatchObject({ error: { code: 'unavailable', detail: expect.stringMatching(/límite de peticiones/) } });
    // robots.txt cuenta para el presupuesto: la página y robots.txt agotan las dos peticiones.
    expect(urls(transport)).toEqual([PAGE, 'https://ejemplo.test/robots.txt']);
    expect(await readSources(store)).toEqual([source]);
  });

  it('actualiza por la API en una petición condicional y rellena sin duplicar', async () => {
    const storedResponse = { ...posts([post]), headers: { etag: 'posts-v1', 'last-modified': 'fecha-v1' } };
    const responses: Record<string, Canned> = { [PAGE]: { body: page(), headers: { etag: 'portada' } }, [WP]: storedResponse };
    const { store, source, transport } = await runPage(responses);
    const [first] = await readSediment(store);
    expect(first).toMatchObject({ source: source.id, title: '“Libros” & notas' });
    const atomWithSameId = ATOM.replace('urn:atom:1', 'wp:1');
    const { transport: atomTransport } = setup({ [FEED]: { body: atomWithSameId } }, FEED);
    const fromAtom = await feeds.feedXml.collect({ ...source, url: FEED }, {
      transport: atomTransport, state: { source: source.id, seen: [] }, now: NOW, maxTextChars: 8000,
    });
    expect(first?.key).toBe(fromAtom.items[0]?.key);

    const image = 'https://imagenes.test/uno.jpg';
    responses[WP] = { ...posts([{ ...post, date_gmt: '2026-10-15T03:35:04', _embedded: withImage(image) }]), headers: { etag: 'posts-v2' } };
    transport.requests.length = 0;
    const second = await refresh(store, transport, NOW, [source.id]);

    expect(second.sources[0]).toMatchObject({ newItems: 0 });
    expect(transport.requests).toMatchObject([{ url: WP, conditional: { etag: 'posts-v1', lastModified: 'fecha-v1' } }]);
    expect(await readSediment(store)).toMatchObject([{ ...first, published: '2026-10-15T03:35:04.000Z', media: [{ url: image }] }]);

    transport.requests.length = 0;
    const third = await refresh(store, transport, NOW, [source.id]);
    expect(third.sources[0]).toMatchObject({ newItems: 0 });
    expect(transport.requests).toMatchObject([{ url: WP, conditional: { etag: 'posts-v2' } }]);
  });

  it('no sondea WordPress tras recibir HTML para una fuente con historial aunque ya se siga el endpoint', async () => {
    const { store, source } = await runPage({ [PAGE]: { body: ATOM } });
    const before = await readSediment(store);
    const sourcesBefore = await readSources(store);
    const state = await readState(store, source.id);
    const other = await addSource(store, WP, NOW);
    const transport = new Fake({ [PAGE]: { body: page() }, [WP]: posts([post]) });
    const report = await refresh(store, transport, NOW, [source.id]);

    const error = { at: NOW, code: 'parse', detail: HTML_AFTER_OK };
    expect(report.sources).toEqual([{ source: source.id, transport: 'collector', newItems: 0, error }]);
    expect(transport.requests.map(({ url }) => url)).toEqual([PAGE]);
    // El almacén lista por ruta y las rutas llevan UUID v7 casi simultáneos: el orden entre las dos fuentes es azaroso.
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
    expect([...(await readSources(store))].sort(byId)).toEqual([...sourcesBefore, other].sort(byId));
    expect(await readSediment(store)).toEqual(before);
    expect(await readState(store, source.id)).toEqual({ ...state, lastRun: NOW, lastError: error });
  });

  it('si falla la reescritura, reintenta sin dejar sedimento duplicado ni validadores del destino', async () => {
    class RejectSourceWrite extends MemoryStore {
      rejectedPath?: string;

      override async apply(ops: WriteOp[]) {
        const path = this.rejectedPath;
        if (path && ops.some((op) => op.path === path)) {
          return { applied: [], failed: { code: 'denied' as const, path, message: 'Escritura rechazada' } };
        }
        return super.apply(ops);
      }
    }
    const store = new RejectSourceWrite();
    const source = await addSource(store, PAGE, NOW);
    const transport = new Fake({
      [PAGE]: { body: page() },
      [WP]: { ...posts([post]), headers: { etag: 'posts-v1' } },
    });
    store.rejectedPath = storedFrom(source).path;

    const first = await refresh(store, transport, NOW, [source.id]);
    expect(first.sources[0]?.error?.detail).toContain('Escritura rechazada');
    expect(await readSources(store)).toEqual([source]);
    expect(await readSediment(store)).toEqual([]);
    expect(await readState(store, source.id)).not.toHaveProperty('etag');

    delete store.rejectedPath;
    const retry = await refresh(store, transport, NOW, [source.id]);
    expect(retry.sources[0]).toMatchObject({ newItems: 1 });
    expect(await readSources(store)).toMatchObject([{ url: WP, connector: 'wp-json' }]);
    expect(await readSediment(store)).toHaveLength(1);
  });
});

describe('robots.txt en las rutas adivinadas', () => {
  const ROBOTS = 'https://ejemplo.test/robots.txt';
  const robots = (body: string) => ({ [ROBOTS]: { body } });
  const guessed = [...ROUTES, WP];

  it('con «Disallow: /» pide solo la página y robots.txt, sin rutas adivinadas ni /wp-json/', async () => {
    const { collect, transport } = setup({ [PAGE]: { body: page() }, ...robots('User-agent: *\nDisallow: /\n') });
    await expect(collect()).rejects.toThrow(NO_FEED);
    expect(urls(transport)).toEqual([PAGE, ROBOTS]);
  });

  it('salta solo la ruta prohibida y prueba la siguiente', async () => {
    const rss = ROUTES[1]!;
    const { collect, transport } = setup({ [PAGE]: { body: page() }, ...robots('User-agent: *\nDisallow: /feed/\n'), [rss]: { body: RSS } });
    await expect(collect()).resolves.toMatchObject({ discoveredUrl: rss });
    // «Disallow: /feed/» no cubre «/feed»: robots.txt compara prefijos.
    expect(urls(transport)).toEqual([PAGE, ROBOTS, 'https://ejemplo.test/feed', rss]);
  });

  it('con robots.txt 404 prueba todas las rutas adivinadas como antes', async () => {
    const { collect, transport } = setup({ [PAGE]: { body: page() } });
    await expect(collect()).rejects.toThrow(NO_FEED);
    expect(urls(transport)).toEqual([PAGE, ROBOTS, ...guessed]);
  });

  it('con robots.txt 503 no prueba ninguna ruta adivinada', async () => {
    const { collect, transport } = setup({ [PAGE]: { body: page() }, [ROBOTS]: { status: 503, body: '' } });
    await expect(collect()).rejects.toThrow(NO_FEED);
    expect(urls(transport)).toEqual([PAGE, ROBOTS]);
  });

  it('un feed anunciado se pide aunque robots.txt lo prohíba, sin consultar robots.txt', async () => {
    const { collect, transport } = setup({ [PAGE]: { body: page(rssLink(FEED)) }, [FEED]: { body: RSS }, ...robots('User-agent: *\nDisallow: /\n') });
    await expect(collect()).resolves.toMatchObject({ discoveredUrl: FEED });
    expect(urls(transport)).toEqual([PAGE, FEED]);
  });

  it('la API anunciada por la página no consulta robots.txt', async () => {
    const { collect, transport } = setup({ [PAGE]: { body: page(apiLink('/wp-json/')) }, [WP]: posts([post]), ...robots('User-agent: *\nDisallow: /\n') });
    await expect(collect()).resolves.toMatchObject({ discoveredConnector: 'wp-json' });
    expect(urls(transport)).toEqual([PAGE, WP]);
  });

  it('respeta una regla para nuestro agente aunque «*» lo permita', async () => {
    const { collect, transport } = setup({ [PAGE]: { body: page() }, ...robots('User-agent: *\nAllow: /\n\nUser-agent: feed-rizomatico\nDisallow: /\n') });
    await expect(collect()).rejects.toThrow(NO_FEED);
    expect(urls(transport)).toEqual([PAGE, ROBOTS]);
  });
});
