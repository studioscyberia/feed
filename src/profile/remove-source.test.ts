import { beforeEach, describe, expect, it } from 'vitest';
import type { SedimentItem, SourceNode } from '../contracts';
import { readSources, sedimentPath, statePath } from '../collector/collector';
import { codec, storedFrom } from '../core/codec';
import { MemoryStore, putFile } from '../stores/memory';
import { addSource, buildEdition, buildFeedList, listRetained, removeSource, retainItem, sourceStates } from './operations';
import { openFeedProfile } from './session';

const now = new Date('2026-11-24T12:00:00Z');
const retrieved = now.toISOString();
const day = retrieved.slice(0, 10);
const opts = { now, offset: 0, limit: 30 };

describe('quitar una fuente', () => {
  let store: MemoryStore;
  let source: SourceNode;
  let other: SourceNode;
  let item: SedimentItem;
  let otherItem: SedimentItem;

  beforeEach(async () => {
    ({ store } = await openFeedProfile(() => retrieved));
    source = await addSource(store, 'https://ejemplo.test/feed', retrieved, 'Ejemplo');
    other = await addSource(store, 'https://otra.test/feed', retrieved, 'Otra fuente');
    item = { v: 1, key: 'entrada', source: source.id, url: 'https://ejemplo.test/entrada', retrieved, transport: 'direct' };
    otherItem = { v: 1, key: 'otra', source: other.id, url: 'https://otra.test/otra', retrieved, transport: 'direct' };
    for (const entry of [item, otherItem]) {
      await putFile(store, sedimentPath(entry.source, day), JSON.stringify(entry));
    }
    await putFile(store, statePath(other.id), JSON.stringify({ lastOk: retrieved }));
  });

  it('borra la ficha y el estado de la fuente', async () => {
    await putFile(store, statePath(source.id), JSON.stringify({ lastOk: retrieved }));

    await removeSource(store, source.id);

    expect(await store.stat(codec.pathOf(source))).toBeNull();
    expect(await store.stat(statePath(source.id))).toBeNull();
    expect((await readSources(store)).map((entry) => entry.id)).toEqual([other.id]);
  });

  it('conserva el sedimento de la fuente quitada', async () => {
    await removeSource(store, source.id);

    const bytes = await store.read(sedimentPath(source.id, day));
    expect(bytes).toEqual(new TextEncoder().encode(JSON.stringify(item)));
  });

  it('conserva los fragmentos y las citas retenidos de la fuente quitada', async () => {
    const fragment = await retainItem(store, item, retrieved, 'Fragment');
    const quote = await retainItem(store, item, retrieved, 'Quote');

    await removeSource(store, source.id);

    expect(await listRetained(store)).toEqual(expect.arrayContaining([fragment, quote]));
  });

  it('la lista excluye el sedimento sin fuente aunque se pida su id', async () => {
    await store.apply([{ op: 'delete', path: codec.pathOf(source) }]);

    const result = await buildFeedList(store, opts);
    expect(result).toMatchObject({ entries: [otherItem], total: 1 });
    expect([...result.sources.keys()]).toEqual([other.id]);
    expect(await buildFeedList(store, { ...opts, sourceIds: [source.id] })).toMatchObject({ entries: [], total: 0 });
  });

  it('la edición excluye el sedimento sin fuente y conserva el de una fuente pausada', async () => {
    await store.apply([{ op: 'delete', path: codec.pathOf(source) }]);
    const pausedSource: SourceNode = { ...other, paused: true };
    const paused = storedFrom(pausedSource);
    await putFile(store, paused.path, codec.serialize(paused));

    const { edition, items } = await buildEdition(store, 'semilla', retrieved);

    const refs = edition.blocks.flatMap((block) => block.kind === 'lens' ? block.entries.map(({ ref }) => ref) : []);
    expect(refs).toEqual([{ layer: 'sediment', source: other.id, key: otherItem.key }]);
    expect([...items.values()]).toEqual([otherItem]);
  });

  it('borra también una copia de la ficha guardada con otro nombre', async () => {
    const stored = storedFrom(source);
    await putFile(store, 'feed/sources/copia-a-mano.json', codec.serialize(stored));
    await store.apply([{ op: 'delete', path: stored.path }]);
    await removeSource(store, source.id);
    expect((await readSources(store)).map((s) => s.id)).toEqual([other.id]);
  });

  it('con la ficha duplicada borra las dos y la fuente no reaparece', async () => {
    await putFile(store, 'feed/sources/copia-a-mano.json', codec.serialize(storedFrom(source)));
    await removeSource(store, source.id);
    expect((await readSources(store)).map((s) => s.id)).toEqual([other.id]);
  });

  it.each(['{roto', 'null', '42', '"texto"', '[]', '{"lastError":"sin detalle"}'])('un estado dañado (%s) no impide leer las fuentes', async (raw) => {
    await putFile(store, statePath(other.id), raw);
    expect((await sourceStates(store)).map((s) => s.source.id).sort()).toEqual([source.id, other.id].sort());
  });

  it('lanza un error si la fuente no existe', async () => {
    await expect(removeSource(new MemoryStore(), source.id)).rejects.toThrow('No se encontró esa fuente.');
  });

  it('deja intactos la ficha y el estado de la otra fuente', async () => {
    const otherPath = codec.pathOf(other);
    const otherStatePath = statePath(other.id);
    const otherFile = await store.read(otherPath);
    const otherState = await store.read(otherStatePath);

    await removeSource(store, source.id);

    expect(await store.read(otherPath)).toEqual(otherFile);
    expect(await store.read(otherStatePath)).toEqual(otherState);
  });

  it('permite volver a añadir la misma URL con un id nuevo', async () => {
    await removeSource(store, source.id);

    const added = await addSource(store, source.url, retrieved);

    expect(added.url).toBe(source.url);
    expect(added.id).not.toBe(source.id);
    expect(await store.stat(codec.pathOf(added))).not.toBeNull();
  });
});
