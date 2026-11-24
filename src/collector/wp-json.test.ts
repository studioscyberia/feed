import { describe, expect, it, vi } from 'vitest';
import { codec, storedFrom } from '../core/codec';
import { newNodeId } from '../core/ids';
import { MemoryStore, putFile } from '../stores/memory';
import { FakeTransport, NOW } from '../testkit';
import { makeCollector, newSource, readSediment, readSources, readState, statePath } from './collector';
import { TauriTransport } from './tauri-transport';
import { RequestBudgetFailure, TransportFailure } from './transport';
import { wpJson } from './wp-json';

const page = 'https://ejemplo.test/';
const endpoint = page + 'wp-json/wp/v2/posts?per_page=20&_embed=wp:featuredmedia&_fields=id,date_gmt,link,title,excerpt,content,_links,_embedded';
const withoutContent = endpoint.replace(',content,', ',');
const budget = { maxRequests: 5, maxMs: 60_000, perHostConcurrency: 1 };
const next = '2026-11-16T12:00:00.000Z';
const retryAfter = '2026-11-22T12:00:00.000Z';
const afterRetry = '2026-11-23T12:00:00.000Z';
const post = { id: 1, link: page + 'entrada', title: { rendered: 'Una entrada' } };
const featured = {
  ...post, id: 2,
  _embedded: { 'wp:featuredmedia': [{ source_url: page + 'destacada.jpg' }] },
};
const withImage = { ...post, content: { rendered: '<img src="/portada.jpg">' } };
const oversized = JSON.stringify([{ ...withImage, content: { rendered: 'x'.repeat(3_000_000) } }]);

async function setup(url = endpoint, params: Record<string, string | boolean> = {}) {
  const store = new MemoryStore();
  const source = {
    ...newSource(newNodeId(), url, 'Blog', NOW),
    connector: url === page ? 'feed-xml' : 'wp-json',
    params: { datoPropio: true, ...params },
  };
  const stored = { ...storedFrom(source), unknown: { campoLibre: ['propio'] } };
  await putFile(store, stored.path, codec.serialize(stored));
  return { source, store, stored };
}

function limitedTransport() {
  const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
    const url = String(input);
    if (url === page) return new Response('<html><head><link rel="https://api.w.org/" href="/wp-json/"></head></html>');
    if (url === endpoint) return new Response(oversized);
    if (url === withoutContent) {
      const headers = { etag: 'reducida' };
      if (new Headers(init?.headers).get('If-None-Match') === 'reducida') return new Response(null, { status: 304, headers });
      return new Response(JSON.stringify([post, featured]), { headers });
    }
    throw new Error('Petición inesperada a ' + url);
  });
  return { fetch, collector: makeCollector({ transport: new TauriTransport(fetch) }) };
}

describe('WordPress sin contenido cuando excede el límite', () => {
  it.each([endpoint, withoutContent, page])('persiste la variante reducida y sus validadores al partir de %s', async (url) => {
    const { source, store, stored } = await setup(url);
    const { fetch, collector } = limitedTransport();
    const apply = vi.spyOn(store, 'apply');
    if (url === endpoint) {
      await putFile(store, statePath(source.id), JSON.stringify({ source: source.id, seen: [], etag: 'completa' }));
      apply.mockClear();
    }

    const first = await collector.run(store, { now: NOW, budget });
    expect(first.sources[0]).toMatchObject({ newItems: 2 });
    const requested = fetch.mock.calls.map(([input]) => String(input));
    expect(requested).toEqual([...(url === page ? [page] : []), endpoint, withoutContent]);
    expect(new Headers(fetch.mock.calls.at(-1)?.[1]?.headers).has('If-None-Match')).toBe(false);
    const [plain, declared] = await readSediment(store);
    expect(plain?.media).toBeUndefined();
    expect(declared?.media?.[0]?.url).toBe(page + 'destacada.jpg');
    expect(await readSources(store)).toMatchObject([{
      id: source.id, url: withoutContent, connector: 'wp-json', params: { wpContentRetryAfter: retryAfter, datoPropio: true },
    }]);
    expect((await readSources(store))[0]?.params).not.toHaveProperty('wpContent');
    expect(codec.parse(stored.path, (await store.read(stored.path))!).unknown).toEqual(stored.unknown);
    expect(apply.mock.calls.flatMap(([ops]) => ops).filter((op) => op.path === stored.path)).toHaveLength(1);
    expect(await readState(store, source.id)).toMatchObject({ etag: 'reducida' });

    fetch.mockClear();
    apply.mockClear();
    await collector.run(store, { now: next, budget });
    expect(fetch.mock.calls.map(([input]) => String(input))).toEqual([withoutContent]);
    expect(new Headers(fetch.mock.calls[0]?.[1]?.headers).get('If-None-Match')).toBe('reducida');
    expect(apply).not.toHaveBeenCalled();
  });

  it('vuelve a pedir content al vencer la fecha y la borra en una sola escritura', async () => {
    const { store, stored } = await setup(withoutContent, { wpContentRetryAfter: retryAfter });
    const transport = new FakeTransport({ [endpoint]: { body: JSON.stringify([withImage]), headers: { etag: 'completa' } } });
    await putFile(store, statePath(stored.node.id), JSON.stringify({ source: stored.node.id, seen: [], etag: 'reducida' }));
    const apply = vi.spyOn(store, 'apply');
    const report = await makeCollector({ transport }).run(store, { now: retryAfter, budget });

    expect(report.sources[0]).toMatchObject({ newItems: 1 });
    expect(transport.requests.map(({ url }) => url)).toEqual([endpoint]);
    expect(transport.requests[0]?.conditional).toBeUndefined();
    expect((await readSediment(store))[0]?.media?.[0]?.url).toBe(page + 'portada.jpg');
    expect((await readSources(store))[0]).toMatchObject({ url: endpoint, params: { datoPropio: true } });
    expect((await readSources(store))[0]?.params).not.toHaveProperty('wpContentRetryAfter');
    expect(codec.parse(stored.path, (await store.read(stored.path))!).unknown).toEqual(stored.unknown);
    expect(apply.mock.calls.flatMap(([ops]) => ops).filter((op) => op.path === stored.path)).toHaveLength(1);
    expect(await readState(store, stored.node.id)).toMatchObject({ etag: 'completa' });
  });

  it('renueva siete días desde la corrida cuando content vuelve a resultar excesivo', async () => {
    const { store, stored } = await setup(withoutContent, { wpContentRetryAfter: retryAfter });
    const { fetch, collector } = limitedTransport();
    const apply = vi.spyOn(store, 'apply');
    const report = await collector.run(store, { now: afterRetry, budget });

    expect(report.sources[0]).toMatchObject({ newItems: 2 });
    expect(fetch.mock.calls.map(([input]) => String(input))).toEqual([endpoint, withoutContent]);
    expect((await readSources(store))[0]).toMatchObject({ url: withoutContent, params: {
      datoPropio: true, wpContentRetryAfter: '2026-11-30T12:00:00.000Z',
    } });
    expect(apply.mock.calls.flatMap(([ops]) => ops).filter((op) => op.path === stored.path)).toHaveLength(1);
  });

  it.each([
    ['wpContentRetryAfter', 'basura'],
    ['wpContentRetryAfter', 'December 1, 2030'],
    ['wpContentRetryAfter', '2030-02-30T12:00:00.000Z'],
    ['wpContent', false],
  ] as const)('pide content cuando %s vale %j y se trata como vencido', async (key, value) => {
    const { store } = await setup(withoutContent, { [key]: value });
    const transport = new FakeTransport({ [endpoint]: { body: JSON.stringify([post]) } });
    const report = await makeCollector({ transport }).run(store, { now: NOW, budget });

    expect(report.sources[0]).toMatchObject({ newItems: 1 });
    expect(transport.requests.map(({ url }) => url)).toEqual([endpoint]);
    expect((await readSources(store))[0]?.params).not.toHaveProperty('wpContentRetryAfter');
  });

  it('conserva la consulta personalizada con content para recuperarla al vencer la fecha', async () => {
    const custom = endpoint.replace(/_fields=.*/, '_fields=id,link,title,content&categories=7');
    const { store } = await setup(custom);
    let fullIsTooLarge = true;
    const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
      const fields = new URL(String(input)).searchParams.get('_fields')!.split(',');
      return new Response(fullIsTooLarge && fields.includes('content') ? oversized : JSON.stringify([post]));
    });
    const collector = makeCollector({ transport: new TauriTransport(fetch) });
    await collector.run(store, { now: NOW, budget });
    const reduced = new URL(String(fetch.mock.calls[1]?.[0]));
    expect(reduced.searchParams.get('_fields')?.split(',')).not.toContain('content');
    expect(reduced.searchParams.get('categories')).toBe('7');

    fullIsTooLarge = false;
    fetch.mockClear();
    await collector.run(store, { now: afterRetry, budget });
    expect(fetch.mock.calls.map(([input]) => String(input))).toEqual([custom]);
    expect((await readSources(store))[0]?.params).not.toHaveProperty('wpContentRetryAfter');
  });

  it('si incluso la variante reducida supera 2 MB, cuesta dos peticiones por corrida y no guarda nada', async () => {
    const { source, store } = await setup();
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(oversized));
    const collector = makeCollector({ transport: new TauriTransport(fetch) });
    const apply = vi.spyOn(store, 'apply');

    for (const now of [NOW, next]) {
      fetch.mockClear();
      const report = await collector.run(store, { now, budget });
      expect(report.sources[0]).toMatchObject({ newItems: 0, error: { code: 'too-large' } });
      expect(fetch.mock.calls.map(([input]) => String(input))).toEqual([endpoint, withoutContent]);
    }
    expect(apply).not.toHaveBeenCalled();
    expect(await readSources(store)).toEqual([source]);
  });

  it('conserva el texto del título después de un comentario sin cierre', async () => {
    const { store } = await setup();
    const entry = { ...post, title: { rendered: 'Cómo usar <!-- en HTML' }, excerpt: { rendered: 'Inicio <!-- oculto' } };
    const transport = new FakeTransport({ [endpoint]: { body: JSON.stringify([entry]) } });
    await makeCollector({ transport }).run(store, { now: NOW, budget });

    expect((await readSediment(store))[0]).toMatchObject({ title: 'Cómo usar <!-- en HTML', summary: 'Inicio' });
  });

  it('una respuesta 500 falla sin reintentar ni cambiar la fuente', async () => {
    const { source, store } = await setup();
    const transport = new FakeTransport({ [endpoint]: { body: '', status: 500 } });
    const report = await makeCollector({ transport }).run(store, { now: NOW, budget });

    expect(report.sources[0]).toMatchObject({ error: { code: 'http' } });
    expect(transport.requests.map(({ url }) => url)).toEqual([endpoint]);
    expect(await readSources(store)).toEqual([source]);
    expect(await readSediment(store)).toEqual([]);
  });

  it('mantiene la consulta de una fuente que ya pedía campos concretos sin content', async () => {
    const custom = endpoint.replace(/_fields=.*/, '_fields=id,link,title');
    const { source, store } = await setup(custom);
    const transport = new FakeTransport({
      [custom]: new TransportFailure({ code: 'too-large', url: custom, message: 'Respuesta excesiva' }),
    });
    const report = await makeCollector({ transport }).run(store, { now: NOW, budget });

    expect(report.sources[0]).toMatchObject({ error: { code: 'too-large' } });
    expect(transport.requests.map(({ url }) => url)).toEqual([custom]);
    expect(await readSources(store)).toEqual([source]);
  });

  it('propaga RequestBudgetFailure cuando no queda presupuesto para la variante reducida', async () => {
    const { source } = await setup();
    const exhausted = new RequestBudgetFailure({ code: 'unavailable', url: withoutContent, message: 'Presupuesto agotado' });
    const transport = new FakeTransport({
      [endpoint]: new TransportFailure({ code: 'too-large', url: endpoint, message: 'Respuesta excesiva' }),
      [withoutContent]: exhausted,
    });

    await expect(wpJson.collect(source, {
      transport, state: { source: source.id, seen: [] }, now: NOW, maxTextChars: 8000,
    })).rejects.toBe(exhausted);
    expect(transport.requests.map(({ url }) => url)).toEqual([endpoint, withoutContent]);
  });

  it('deja intactos la fuente y su estado si el reintento supera el presupuesto de la corrida', async () => {
    const { source, store } = await setup();
    const { fetch, collector } = limitedTransport();
    const previous = { source: source.id, seen: ['previo'], etag: 'completa', lastOk: NOW };
    await putFile(store, statePath(source.id), JSON.stringify(previous));

    await collector.run(store, { now: next, budget: { ...budget, maxRequests: 1 } });
    expect(fetch.mock.calls.map(([input]) => String(input))).toEqual([endpoint]);
    expect(await readSources(store)).toEqual([source]);
    expect(await readState(store, source.id)).toEqual(previous);
    expect(await readSediment(store)).toEqual([]);

    fetch.mockClear();
    const retry = await collector.run(store, { now: next, budget: { ...budget, maxRequests: 2 } });
    expect(retry.sources[0]).toMatchObject({ newItems: 2 });
    expect(fetch.mock.calls.map(([input]) => String(input))).toEqual([endpoint, withoutContent]);
  });

  it('con una respuesta normal guarda la primera portada y conserva la imagen ya guardada al rellenar', async () => {
    const { source, store } = await setup();
    const response = { body: JSON.stringify([withImage]) };
    const transport = new FakeTransport({ [endpoint]: response });
    const collector = makeCollector({ transport });
    await collector.run(store, { now: NOW, budget });
    const first = await readSediment(store);
    expect(first[0]?.media?.[0]?.url).toBe(page + 'portada.jpg');

    response.body = JSON.stringify([{ ...featured, id: post.id, date_gmt: '2026-11-14T08:00:00' }]);
    await collector.run(store, { now: next, budget });
    expect(await readSediment(store)).toEqual([{ ...first[0], published: '2026-11-14T08:00:00.000Z' }]);
    expect(await readSources(store)).toEqual([source]);
    expect(transport.requests.map(({ url }) => url)).toEqual([endpoint, endpoint]);
  });
});
