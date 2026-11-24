import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSION, type Passphrase, type SedimentItem, type WriteOp } from '../contracts';
import { codec, storedFrom } from '../core/codec';
import { newNodeId } from '../core/ids';
import { refKey } from '../feed/fold';
import { buildEdition, refresh } from '../profile/operations';
import { createProfile } from '../profile/session';
import { MemoryStore, putFile } from '../stores/memory';
import { FakeTransport, NOW } from '../testkit';
import { makeCollector, newSource, readSediment, readSources, readState, sedimentPath, statePath } from './collector';
import { itemKey } from './feed-common';

const url = 'https://ejemplo.test/atom';
const image = 'https://ejemplo.test/miniatura.jpg';
const published = '2026-11-14T08:00:00.000Z';
const nextDay = '2026-11-16T12:00:00.000Z';
const budget = { maxRequests: 50, maxMs: 60_000, perHostConcurrency: 1 };
const media = [{ url: image, mediaType: 'image/*', alt: '' }];
const metadata = `<published>${published}</published>
  <media:group><media:thumbnail url="${image}"/><media:content duration="90"/></media:group>`;
const entry = (id: string, fields = '') => `<entry><id>${id}</id><title>Video ${id}</title>${fields}</entry>`;
const feed = (...entries: string[]) =>
  `<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><title>Videos</title>${entries.join('')}</feed>`;

const bytes = (text: string) => new TextEncoder().encode(text);
const jsonl = (item: SedimentItem) => JSON.stringify(item) + '\n';
const backfillWrites = (calls: [WriteOp[], string?][]) => calls
  .map(([ops]) => ops.filter((op) => op.path.startsWith('sediment/')))
  .filter((ops) => ops.length);

async function withSource(store = new MemoryStore(), address = url) {
  const source = newSource(newNodeId(), address, 'Videos', NOW);
  const stored = storedFrom(source);
  await putFile(store, stored.path, codec.serialize(stored));
  const transport = new FakeTransport({ [address]: { body: feed(entry('uno'), entry('dos')) } });
  await makeCollector({ transport }).run(store, { now: NOW, budget, only: [source.id] });
  const items = (await readSediment(store)).filter((item) => item.source === source.id);
  return { store, source, items: [items[0]!, items[1]!] as const };
}

describe('relleno del sedimento', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rellena la miniatura de entradas ya vistas sin pedirla por separado ni duplicar entradas', async () => {
    const { store, items } = await withSource();
    expect(items).toHaveLength(2);
    expect(items.every((item) => item.media === undefined && item.extra === undefined)).toBe(true);
    const transport = new FakeTransport({ [url]: { body: feed(entry('uno', metadata), entry('dos', metadata)) } });

    const report = await makeCollector({ transport }).run(store, { now: nextDay, budget });

    expect(transport.requests.map((request) => request.url)).toEqual([url]);
    expect(report.sources[0]?.newItems).toBe(0);
    const saved = await readSediment(store);
    expect(saved.map((item) => item.key)).toEqual(items.map((item) => item.key));
    expect(saved.map((item) => item.media)).toEqual([media, media]);
    expect(saved.map((item) => item.extra?.durationSeconds)).toEqual([90, 90]);
    expect(saved.map((item) => item.published)).toEqual([published, published]);
  });

  it('rellena las 20 portadas de WordPress guardadas con la URL de la API anterior', async () => {
    const store = new MemoryStore();
    const legacy = 'https://ejemplo.test/wp-json/wp/v2/posts?per_page=20&_embed=wp:featuredmedia&_fields=id,date_gmt,link,title,excerpt,_links,_embedded';
    const endpoint = legacy.replace('excerpt,', 'excerpt,content,');
    const source = { ...newSource(newNodeId(), legacy, 'Libros', NOW), connector: 'wp-json' };
    const stored = storedFrom(source);
    await putFile(store, stored.path, codec.serialize(stored));
    const previous: SedimentItem[] = Array.from({ length: 20 }, (_, index) => ({
      v: SCHEMA_VERSION, key: itemKey(source.id, `wp:${index + 1}`), source: source.id,
      url: `https://ejemplo.test/libros/${index + 1}`, title: `Libro ${index + 1}`,
      retrieved: NOW, transport: 'collector',
    }));
    const path = sedimentPath(source.id, NOW.slice(0, 10));
    await putFile(store, path, previous.map(jsonl).join(''));
    await putFile(store, statePath(source.id), JSON.stringify({
      source: source.id, seen: previous.map((item) => item.key), etag: 'posts', lastModified: 'fecha anterior',
    }));
    const posts = previous.map((item, index) => ({
      id: index + 1, link: item.url, title: { rendered: item.title }, featured_media: 0,
      content: { rendered: `<img src="https://cdn.ejemplo.test/libro-${index + 1}.jpg">` },
    }));
    const transport = new FakeTransport({
      [endpoint]: { body: JSON.stringify(posts), headers: { etag: 'posts' } },
    });
    const collector = makeCollector({ transport });

    const report = await collector.run(store, { now: nextDay, budget });

    expect(transport.requests.map(({ url, conditional }) => [url, conditional])).toEqual([[endpoint, undefined]]);
    expect(report.sources[0]).toEqual({ source: source.id, transport: 'collector', newItems: 0 });
    expect(await readSources(store)).toMatchObject([{ id: source.id, url: endpoint }]);
    expect(await readSediment(store)).toEqual(previous.map((item, index) => ({
      ...item, media: [{ url: `https://cdn.ejemplo.test/libro-${index + 1}.jpg`, mediaType: 'image/*', alt: '' }],
    })));

    const apply = vi.spyOn(store, 'apply');
    await collector.run(store, { now: nextDay, budget });
    expect(transport.requests.slice(1)).toMatchObject([{ url: endpoint, conditional: { etag: 'posts' } }]);
    expect(apply).not.toHaveBeenCalled();
  });

  it('conserva valores previos y bytes ajenos a la línea rellenada', async () => {
    const { store, source, items: [first, second] } = await withSource();
    const kept = { ...second, media: [{ url: 'https://ejemplo.test/propia.jpg' }], published: NOW, extra: { durationSeconds: 0 } };
    const firstLine = JSON.stringify({ ...first, extra: { dato: 'propio' }, campoLibre: { marca: 'sí' } });
    const otherLines = bytes(` \t{ "campoLibre": "ñ", ${JSON.stringify(kept).slice(1)}  \r\n\r\n{ rota\r\n`);
    const invalid = Uint8Array.of(0xff, 0xfe);
    const original = Uint8Array.from([...bytes(`\uFEFF${firstLine}\r\n`), ...otherLines, ...invalid]);
    const path = sedimentPath(source.id, NOW.slice(0, 10));
    await putFile(store, path, original);
    const calls = vi.spyOn(store, 'apply');
    const transport = new FakeTransport({ [url]: { body: feed(entry('uno', metadata), entry('dos', metadata)) } });
    const collector = makeCollector({ transport });

    await collector.run(store, { now: nextDay, budget });

    const raw = (await store.read(path))!;
    expect(raw.slice(0, 3)).toEqual(original.slice(0, 3));
    const end = raw.indexOf(10);
    expect(raw[end - 1]).toBe(13);
    expect(raw.slice(end + 1)).toEqual(Uint8Array.from([...otherLines, ...invalid]));
    expect(await readSediment(store)).toEqual([
      { ...first, extra: { dato: 'propio', durationSeconds: 90 }, campoLibre: { marca: 'sí' }, media, published },
      { ...kept, campoLibre: 'ñ' },
    ]);
    expect(backfillWrites(calls.mock.calls).flat().map((op) => op.path)).toEqual([path]);

    calls.mockClear();
    await collector.run(store, { now: nextDay, budget });
    expect(calls).not.toHaveBeenCalled();
    expect(await store.read(path)).toEqual(raw);
  });

  it('reescribe solo los días que cambian de la fuente recogida, en un lote', async () => {
    const { store, source, items: [first, second] } = await withSource();
    const { source: other } = await withSource(store, 'https://otra.test/atom');
    const firstPath = sedimentPath(source.id, NOW.slice(0, 10));
    const secondPath = sedimentPath(source.id, '2026-11-14');
    const untouchedPath = sedimentPath(source.id, '2026-11-13');
    const otherPath = sedimentPath(other.id, NOW.slice(0, 10));
    const untouched = ' { "key": "ajena-al-feed" } \r\n';
    await putFile(store, firstPath, jsonl(first));
    await putFile(store, secondPath, JSON.stringify(second));
    await putFile(store, untouchedPath, untouched);
    await putFile(store, otherPath, jsonl({ ...first, source: other.id }));
    const calls = vi.spyOn(store, 'apply');
    const reads = vi.spyOn(store, 'read');
    const transport = new FakeTransport({ [url]: { body: feed(entry('uno', metadata), entry('dos', metadata)) } });

    await makeCollector({ transport }).run(store, { now: nextDay, budget, only: [source.id] });

    expect(reads).not.toHaveBeenCalledWith(otherPath);
    expect(backfillWrites(calls.mock.calls).map((ops) => ops.map((op) => op.path))).toEqual([[secondPath, firstPath]]);
    expect((await store.read(secondPath))?.at(-1)).toBe(125);
    expect(await store.read(untouchedPath)).toEqual(bytes(untouched));
    expect(await store.read(otherPath)).toEqual(bytes(jsonl({ ...first, source: other.id })));
  });

  it('agrupa las reescrituras de todas las fuentes de una corrida', async () => {
    const address = 'https://otra.test/atom';
    const { store, source } = await withSource();
    const { source: other } = await withSource(store, address);
    const calls = vi.spyOn(store, 'apply');
    const response = { body: feed(entry('uno', metadata)) };
    const transport = new FakeTransport({ [url]: response, [address]: response });

    await makeCollector({ transport }).run(store, { now: nextDay, budget });

    const batches = backfillWrites(calls.mock.calls);
    expect(batches).toHaveLength(1);
    expect(batches[0]?.map((op) => op.path).sort()).toEqual([
      sedimentPath(source.id, NOW.slice(0, 10)), sedimentPath(other.id, NOW.slice(0, 10)),
    ].sort());
  });

  it.each([5000, 5001])('respeta el límite con %i líneas repartidas entre archivos', async (count) => {
    const { store, source, items: [first] } = await withSource();
    const target = sedimentPath(source.id, NOW.slice(0, 10));
    await putFile(store, sedimentPath(source.id, '2026-11-13'), 'rota\n'.repeat(count - 2));
    await putFile(store, target, jsonl(first));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const transport = new FakeTransport({ [url]: { body: feed(entry('uno', metadata), entry('nuevo')) } });

    const report = await makeCollector({ transport }).run(store, { now: nextDay, budget });

    expect(report.sources[0]?.newItems).toBe(1);
    const saved = await readSediment(store);
    expect(saved.find((item) => item.key === first.key)?.media).toEqual(count === 5000 ? media : undefined);
    expect(saved.some((item) => item.title === 'Video nuevo')).toBe(true);
    if (count === 5001) {
      expect(warning).toHaveBeenCalledWith(expect.stringContaining('5.000 líneas'));
      expect(await store.read(target)).toEqual(bytes(jsonl(first)));
    } else {
      expect(warning).not.toHaveBeenCalled();
    }
  });

  it.each(['devuelve un fallo', 'lanza un error', 'detecta una escritura concurrente'])(
    'conserva el sedimento anterior y guarda el nuevo si el lote %s',
    async (failure) => {
      const { store, source, items: [first, second] } = await withSource();
      const todayPath = sedimentPath(source.id, NOW.slice(0, 10));
      const oldPath = sedimentPath(source.id, '2026-11-14');
      const previousToday = Uint8Array.from([...bytes(jsonl(first)), 0xff, 10]);
      const previousOld = jsonl(second);
      await putFile(store, todayPath, previousToday);
      await putFile(store, oldPath, previousOld);
      const apply = store.apply.bind(store);
      const concurrentLine = '{"key":"otra-escritura"}\n';
      const calls = vi.spyOn(store, 'apply').mockImplementation(async (ops) => {
        if (ops.length !== 2) return apply(ops);
        if (failure === 'lanza un error') throw new Error('escritura rechazada');
        if (failure === 'detecta una escritura concurrente') {
          await apply([{ op: 'put', path: oldPath, data: bytes(previousOld + concurrentLine) }]);
          return apply(ops);
        }
        return { applied: [], failed: { code: 'denied', message: 'escritura rechazada' } };
      });
      const transport = new FakeTransport({ [url]: { body: feed(entry('uno', metadata), entry('dos', metadata), entry('nuevo')) } });

      const report = await makeCollector({ transport }).run(store, { now: NOW, budget });

      expect(report.sources[0]?.newItems).toBe(1);
      expect(report.sources[0]?.error?.detail).toMatch(/relleno.*(rechazada|cambió)/i);
      expect(backfillWrites(calls.mock.calls).map((ops) => ops.length)).toEqual([1, 2]);
      const extraLine = failure === 'detecta una escritura concurrente' ? concurrentLine : '';
      expect(await store.read(oldPath)).toEqual(bytes(previousOld + extraLine));
      expect((await store.read(todayPath))?.slice(0, previousToday.length)).toEqual(previousToday);
      const saved = await readSediment(store);
      expect(saved.find((item) => item.key === first.key)?.media).toBeUndefined();
      const fresh = saved.find((item) => item.title === 'Video nuevo');
      expect(fresh).toBeDefined();
      expect((await readState(store, source.id)).seen).toContain(fresh?.key);
    },
  );

  it('entrega la miniatura a la edición cuando se vuelve a cargar tras actualizar', async () => {
    const { session } = await createProfile({
      mark: { kind: 'color', value: '#c2410c' },
      passphrase: 'frase larga para la prueba' as Passphrase,
      name: 'Ana',
      workFactor: 10,
    });
    const { store, source, items: [first] } = await withSource(session.store);
    const key = refKey({ layer: 'sediment', key: first.key, source: source.id });
    const before = await buildEdition(store, 'semilla', NOW);
    expect(before.items.get(key)?.media).toBeUndefined();
    const transport = new FakeTransport({ [url]: { body: feed(entry('uno', metadata)) } });

    await refresh(store, transport, nextDay);
    const after = await buildEdition(store, 'semilla', nextDay);

    expect(after.edition.blocks.some((block) =>
      block.kind === 'lens' && block.entries.some((item) => refKey(item.ref) === key))).toBe(true);
    expect(after.items.get(key)?.media?.find((item) => item.mediaType?.startsWith('image/') && item.url.startsWith('https://'))?.url)
      .toBe(image);
  });
});
