import { beforeEach, describe, expect, it } from 'vitest';
import type { SedimentItem, SourceNode } from '../contracts';
import { sedimentPath } from '../collector/collector';
import { codec, storedFrom } from '../core/codec';
import { MemoryStore, putFile } from '../stores/memory';
import { addSource, buildFeedList, retainItem } from './operations';

const now = new Date('2026-11-24T12:00:00Z');
const retrieved = now.toISOString();
const opts = { now, offset: 0, limit: 30 };

describe('lista del perfil', () => {
  let store: MemoryStore;
  let youtube: SourceNode;
  let freelibros: SourceNode;
  let video: SedimentItem;
  let book: SedimentItem;

  beforeEach(async () => {
    store = new MemoryStore();
    youtube = await addSource(store, 'https://youtube.test/feed', retrieved, 'YouTube');
    freelibros = await addSource(store, 'https://freelibros.test/feed', retrieved, 'freelibros.net');
    video = { v: 1, key: 'video', source: youtube.id, url: 'https://youtube.test/video', published: '2026-11-22', retrieved, transport: 'direct' };
    book = { v: 1, key: 'libro', source: freelibros.id, url: 'https://freelibros.test/libro', published: '2026-10-15', retrieved, transport: 'direct' };
    for (const item of [video, book]) {
      await putFile(store, sedimentPath(item.source, retrieved.slice(0, 10)), JSON.stringify(item));
    }
  });

  it('excluye una entrada retenida por su URL original aunque cambie de clave', async () => {
    await retainItem(store, { ...video, key: 'clave-anterior' }, retrieved);
    expect(await buildFeedList(store, opts)).toMatchObject({ entries: [book], total: 1, hasMore: false });
  });

  it('excluye las entradas y el filtro de una fuente pausada aunque se solicite su id', async () => {
    const pausedSource: SourceNode = { ...freelibros, paused: true };
    const paused = storedFrom(pausedSource);
    await putFile(store, paused.path, codec.serialize(paused));
    const result = await buildFeedList(store, opts);
    expect(result).toMatchObject({ entries: [video], total: 1 });
    expect([...result.sources.keys()]).toEqual([youtube.id]);
    expect(await buildFeedList(store, { ...opts, sourceIds: [freelibros.id] })).toMatchObject({ entries: [], total: 0 });
  });

  it('cuenta las entradas antes de paginar y permite filtrar por una fuente activa', async () => {
    expect(await buildFeedList(store, { ...opts, limit: 1 })).toMatchObject({ entries: [video], total: 2, hasMore: true });
    const filtered = await buildFeedList(store, { ...opts, sourceIds: [freelibros.id] });
    expect(filtered).toMatchObject({ entries: [book], total: 1, hasMore: false });
    expect(filtered.sources.size).toBe(2);
  });

  it('conserva la primera aparición en el orden final antes de contar y paginar', async () => {
    const newer = { ...video, published: '2026-11-23', title: 'Versión más reciente' };
    await putFile(store, sedimentPath(video.source, retrieved.slice(0, 10)), [video, newer].map((item) => JSON.stringify(item)).join('\n'));
    expect(await buildFeedList(store, { ...opts, limit: 1 })).toMatchObject({ entries: [newer], total: 2, hasMore: true });
    expect(await buildFeedList(store, { ...opts, offset: 1 })).toMatchObject({ entries: [book], total: 2, hasMore: false });
  });

  it('conserva la misma clave si aparece en fuentes diferentes', async () => {
    const otherSource = { ...book, key: video.key };
    await putFile(store, sedimentPath(book.source, retrieved.slice(0, 10)), JSON.stringify(otherSource));
    expect(await buildFeedList(store, opts)).toMatchObject({ entries: [video, otherSource], total: 2, hasMore: false });
  });
});
