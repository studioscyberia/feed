import { describe, expect, it } from 'vitest';
import { MemoryStore, listPaths } from '../stores/memory';
import { codec, storedFrom } from '../core/codec';
import { newNodeId } from '../core/ids';
import { expireSediment, makeCollector, newSource, readSediment, readSources, readState } from './collector';
import { parseFeed } from './feed-xml';
import { htmlToText } from './text';
import { ATOM, FakeTransport, JSON_FEED, NOW, RSS } from '../testkit';
import { TransportFailure } from './transport';
import type { CollectContext, CollectorBudget } from '../contracts';

const budget: CollectorBudget = { maxRequests: 50, maxMs: 60_000, perHostConcurrency: 1 };

async function withSource(url: string) {
  const store = new MemoryStore();
  const src = newSource(newNodeId(), url, undefined, NOW);
  const s = storedFrom(src);
  await store.apply([{ op: 'put', path: s.path, data: codec.serialize(s) }]);
  return { store, src };
}

describe('texto llano', () => {
  it('descarta marcado, scripts y decodifica entidades', () => {
    const t = htmlToText('<p>Hola <b>mundo</b></p><script>alert(1)</script>&amp; &nbsp;adiós &#233;');
    expect(t).toContain('Hola mundo');
    expect(t).toContain('& adiós é');
    expect(t).not.toMatch(/alert|[<>]/);
  });
  it('no deja pasar etiquetas aunque vengan mal formadas', () => {
    expect(htmlToText('a <img src=x onerror=alert(1)> b <svg/onload=alert(1)> c')).not.toMatch(/[<>]/);
  });
});

describe('conector de feeds', () => {
  const src = newSource(newNodeId(), 'https://ejemplo.test/rss', undefined, NOW);
  const ctx = (): CollectContext => ({ transport: new FakeTransport({}), state: { source: src.id, seen: [] }, now: NOW, maxTextChars: 8000 });
  const bytes = (s: string) => new TextEncoder().encode(s);

  it('lee RSS: título, enlace absoluto, autor, fecha y texto sin marcado', () => {
    const r = parseFeed(src, ctx(), bytes(RSS), 'https://ejemplo.test/rss');
    expect(r.title).toBe('Blog de ejemplo');
    expect(r.items).toHaveLength(3);
    const [a, b, c] = r.items;
    expect(a!.title).toBe('Primer texto & algo más');
    expect(a!.author).toBe('Ana');
    expect(a!.published).toBe('2026-11-12T10:00:00.000Z');
    expect(a!.summary).not.toMatch(/[<>]|alert/);
    expect(a!.summary).toContain('resumen');
    expect(b!.url).toBe('https://ejemplo.test/segundo');
    expect(c!.published).toBeUndefined();
    expect(a!.lang).toBe('es');
  });

  it('lee Atom y JSON Feed', () => {
    const at = parseFeed(src, ctx(), bytes(ATOM), 'https://atom.test/');
    expect(at.items[0]).toMatchObject({ title: 'Entrada Atom', url: 'https://atom.test/uno', author: 'Beto', published: '2026-11-14T08:00:00.000Z' });
    expect(at.items[0]!.text).toBe('Contenido atom');
    const js = parseFeed(src, ctx(), bytes(JSON_FEED), 'https://json.test/');
    expect(js.items[0]).toMatchObject({ title: 'Entrada JSON', text: 'Texto de la entrada' });
  });

  it('rechaza lo que no es un feed con un error claro', () => {
    expect(() => parseFeed(src, ctx(), bytes('<html><body>hola</body></html>'), 'https://x.test')).toThrow(/No parece/);
    expect(() => parseFeed(src, ctx(), bytes('{"a":1}'), 'https://x.test')).toThrow(/JSON Feed/);
  });

  it('las claves son estables y dependen de la fuente', () => {
    const a = parseFeed(src, ctx(), bytes(RSS), 'https://ejemplo.test/rss').items.map((i) => i.key);
    const b = parseFeed(src, ctx(), bytes(RSS), 'https://ejemplo.test/rss').items.map((i) => i.key);
    expect(a).toEqual(b);
    const other = newSource(newNodeId(), 'https://otra.test/rss', undefined, NOW);
    expect(parseFeed(other, { ...ctx(), state: { source: other.id, seen: [] } }, bytes(RSS), 'https://ejemplo.test/rss').items[0]!.key).not.toBe(a[0]);
  });
});

describe('recolector', () => {
  it('deja sedimento, estado y nombra la fuente con el título del feed', async () => {
    const { store, src } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS, headers: { etag: '"v1"' } } });
    const report = await makeCollector({ transport: t }).run(store, { now: NOW, budget });
    expect(report.sources[0]).toMatchObject({ newItems: 3, transport: 'collector' });
    expect((await readSediment(store))).toHaveLength(3);
    expect((await readState(store, src.id)).etag).toBe('"v1"');
    expect((await readSources(store))[0]!.title).toBe('Blog de ejemplo');
    expect((await listPaths(store, 'sediment/'))[0]).toMatch(/^sediment\/[0-9a-f-]{36}\/2026-11-15\.jsonl$/);
  });

  it('correr dos veces no duplica', async () => {
    const { store } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS } });
    const c = makeCollector({ transport: t });
    await c.run(store, { now: NOW, budget });
    const second = await c.run(store, { now: '2026-11-15T13:00:00.000Z', budget });
    expect(second.sources[0]!.newItems).toBe(0);
    expect(await readSediment(store)).toHaveLength(3);
  });

  it('una respuesta «sin cambios» no escribe nada', async () => {
    const { store } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS, headers: { etag: '"v1"' } } });
    const c = makeCollector({ transport: t });
    await c.run(store, { now: NOW, budget });
    const before = [...(await listPaths(store, ''))].map(async (p) => [p, (await store.stat(p))!.etag]);
    const snapshot = await Promise.all(before);
    const second = await c.run(store, { now: '2026-11-15T14:00:00.000Z', budget });
    expect(t.requests[1]!.conditional?.etag).toBe('"v1"');
    expect(second.sources[0]!.newItems).toBe(0);
    const after = await Promise.all([...(await listPaths(store, ''))].map(async (p) => [p, (await store.stat(p))!.etag]));
    expect(after).toEqual(snapshot);
  });

  it('un fallo de red se anota en el estado y no rompe a las demás fuentes', async () => {
    const store = new MemoryStore();
    for (const url of ['https://mala.test/rss', 'https://buena.test/rss']) {
      const s = storedFrom(newSource(newNodeId(), url, undefined, NOW));
      await store.apply([{ op: 'put', path: s.path, data: codec.serialize(s) }]);
    }
    const t = new FakeTransport({
      'https://mala.test/rss': new TransportFailure({ code: 'timeout', url: '', message: 'tardó demasiado' }),
      'https://buena.test/rss': { body: RSS },
    });
    const report = await makeCollector({ transport: t }).run(store, { now: NOW, budget });
    const bad = report.sources.find((s) => s.error);
    expect(bad!.error).toMatchObject({ code: 'timeout' });
    expect(report.sources.reduce((n, s) => n + s.newItems, 0)).toBe(3);
  });

  it('una fuente que no es un feed deja el error en el estado', async () => {
    const { store, src } = await withSource('https://html.test/');
    const t = new FakeTransport({ 'https://html.test/': { body: '<html>no soy un feed</html>' } });
    await makeCollector({ transport: t }).run(store, { now: NOW, budget });
    expect((await readState(store, src.id)).lastError).toMatchObject({ code: 'parse' });
  });

  it('respeta fuentes en pausa y el presupuesto de peticiones', async () => {
    const { store } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS } });
    const r = await makeCollector({ transport: t }).run(store, { now: NOW, budget: { ...budget, maxRequests: 0 } });
    expect(r.sources[0]!.skipped).toBe('budget');
    expect(t.requests).toHaveLength(0);
  });

  it('el sedimento caduca; lo más nuevo se queda', async () => {
    const { store } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS } });
    await makeCollector({ transport: t }).run(store, { now: '2026-09-01T00:00:00.000Z', budget });
    expect(await expireSediment(store, NOW, 30)).toBe(1);
    expect(await readSediment(store)).toHaveLength(0);
  });
});
