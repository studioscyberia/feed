import { describe, expect, it } from 'vitest';
import type { CollectContext, CollectorBudget, SourceState } from '../contracts';
import { codec, storedFrom } from '../core/codec';
import { newNodeId, uuidV7 } from '../core/ids';
import { addSource, refresh } from '../profile/operations';
import { MemoryStore } from '../stores/memory';
import { ATOM, FakeTransport, JSON_FEED, NOW, RSS, type Canned } from '../testkit';
import { makeCollector, newSource, readSediment, readSources, readState } from './collector';
import * as feeds from './feed-xml';
import { TauriTransport } from './tauri-transport';

const PAGE = 'https://ejemplo.test/blog/videos';
const FEED = 'https://ejemplo.test/feed.xml';
const NO_FEED = 'Esta dirección es una página web y no anuncia ningún feed.';
const budget: CollectorBudget = { maxRequests: 50, maxMs: 60_000, perHostConcurrency: 1 };

const page = (links = '') => `<!doctype html><html><head>${links}</head><body>Un blog</body></html>`;
const rssLink = (href: string) => `<link rel="alternate" type="application/rss+xml" href="${href}">`;

function setup(responses: Record<string, Canned>, url = PAGE) {
  const source = newSource(newNodeId(), url, undefined, NOW);
  const transport = new FakeTransport(responses);
  const state: SourceState = { source: source.id, seen: [] };
  const ctx: CollectContext = { transport, state, now: NOW, maxTextChars: 8000 };
  return { source, transport, state, collect: () => feeds.feedXml.collect(source, ctx) };
}

describe('autodescubrimiento de feeds', () => {
  it('resuelve un RSS relativo a la página y lo pide sin los validadores de la página', async () => {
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
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE]);
  });

  it.each([['stylesheet', 'application/rss+xml'], ['alternate', 'text/html']])('ignora un enlace con rel=%s y type=%s', async (rel, type) => {
    const link = `<link rel="${rel}" type="${type}" href="${FEED}">`;
    const { collect, transport } = setup({ [PAGE]: { body: page(link) }, [FEED]: { body: RSS } });

    await expect(collect()).rejects.toHaveProperty('message', NO_FEED);
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE]);
  });

  it('se detiene cuando el destino anunciado también devuelve HTML', async () => {
    const { collect, transport } = setup({
      [PAGE]: { body: page(rssLink(FEED)) },
      [FEED]: { body: page(rssLink(PAGE)) },
    });

    const result = collect();
    await expect(result).rejects.toThrow(feeds.FeedParseError);
    await expect(result).rejects.toHaveProperty('message', NO_FEED);
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED]);
  });

  it('ignora destinos con esquemas distintos de HTTP y HTTPS', async () => {
    const { collect, transport } = setup({
      [PAGE]: { body: page(rssLink('javascript:void(0)') + rssLink('data:text/xml,feed') + rssLink(FEED)) },
      [FEED]: { body: RSS },
    });

    expect((await collect()).items).toHaveLength(3);
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED]);
  });

  it('el transporte de Tauri bloquea un anuncio local antes de hacer la petición HTTP', async () => {
    const requests: string[] = [];
    const transport = new TauriTransport(async (input) => {
      requests.push(String(input));
      return new Response(page(rssLink('http://127.0.0.1:8080/x')));
    });
    const source = newSource(newNodeId(), PAGE, undefined, NOW);

    await expect(feeds.feedXml.collect(source, { transport, state: { source: source.id, seen: [] }, now: NOW, maxTextChars: 8000 }))
      .rejects.toMatchObject({ error: { code: 'blocked' } });
    expect(requests).toEqual([PAGE]);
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

  it('conserva el error HTTP del destino anunciado', async () => {
    const { collect, transport } = setup({
      [PAGE]: { body: page(rssLink(FEED)) },
      [FEED]: { status: 404, body: page() },
    });

    await expect(collect()).rejects.toMatchObject({ code: 'http', message: 'La fuente respondió 404' });
    expect(transport.requests.map((r) => r.url)).toEqual([PAGE, FEED]);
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
    const transport = new FakeTransport({ [PAGE]: { body: page(rssLink(FEED)) }, [FEED]: { body: RSS } });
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

  it('conserva la fuente con historial cuando descubre un feed ya seguido', async () => {
    const store = new MemoryStore();
    const earlier = '2026-11-01T12:00:00.000Z';
    const source = await addSource(store, PAGE, earlier, 'Mi fuente antigua');
    const previousCollector = makeCollector({ transport: new FakeTransport({ [PAGE]: { body: ATOM } }) });
    await previousCollector.run(store, { now: earlier, budget });
    const state = await readState(store, source.id);
    const sediment = await readSediment(store);
    expect(state.lastOk).toBe(earlier);
    expect(state.seen).toHaveLength(1);
    expect(sediment).toHaveLength(1);

    const other = await addSource(store, FEED, NOW);
    const transport = new FakeTransport({ [PAGE]: { body: page(rssLink(FEED)) }, [FEED]: { body: RSS } });
    const report = await makeCollector({ transport }).run(store, { now: NOW, budget, only: [source.id] });

    expect(await readSources(store)).toContainEqual(source);
    expect(await readState(store, source.id)).toEqual(state);
    expect(await readSediment(store)).toEqual(sediment);
    expect(report.sources).toEqual([
      { source: source.id, transport: 'collector', newItems: 0, duplicateOf: other.id },
    ]);
  });

  it('una página con descubrimiento consume las dos peticiones del presupuesto', async () => {
    const otherUrl = 'https://ejemplo.test/otro.xml';
    const store = new MemoryStore();
    const transport = new FakeTransport({ [PAGE]: { body: page(rssLink(FEED)) }, [FEED]: { body: RSS }, [otherUrl]: { body: ATOM } });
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
    const transport = new FakeTransport({ [PAGE]: { body: page(rssLink(FEED)) }, [FEED]: { body: RSS } });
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
