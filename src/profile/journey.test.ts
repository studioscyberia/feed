/**
 * El recorrido completo del hito, sin navegador y contra una fuente de mentira:
 * perfil desde un color → fuente RSS → edición con su porqué → retener → maleta → reabrir →
 * hacer público → publicar la carpeta y comprobar que todo lo publicado verifica.
 */
import { describe, expect, it } from 'vitest';
import type { Passphrase, PublicNode } from '../contracts';
import { createProfile, openFromBundle } from './session';
import { addSource, buildEdition, listRetained, normalizeFeedUrl, refresh, retainItem, setVisibility, InvalidUrlError } from './operations';
import { planPublish, publish, verifyPublished } from '../publisher/publish';
import { MemoryStore } from '../stores/memory';
import { FakeTransport, NOW, RSS } from '../testkit';
import { WrongPassphraseError } from '../identity/keyring';
import { unzipSync, zipSync } from 'fflate';

const pass = 'frase larga para la prueba' as Passphrase;
const transport = () => new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS } });

async function bytesOf(blob: Blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

describe('recorrido completo', () => {
  it('perfil → fuente → edición → retener → maleta → reabrir → público → publicar', async () => {
    // 1. Crear un perfil a partir de un color
    const { session, words } = await createProfile({ mark: { kind: 'color', value: '#c2410c' }, passphrase: pass, name: 'Ana', workFactor: 10 });
    expect(words).toHaveLength(24);
    expect(session.signer).not.toBeNull();
    expect(session.backup().state).toBe('pending'); // todavía sin maleta

    // 2. Agregar una fuente RSS y recolectar
    await addSource(session.store, 'ejemplo.test/rss', NOW);
    const report = await refresh(session.store, transport(), NOW);
    expect(report.sources[0]!.newItems).toBe(3);

    // 3. Ver una edición donde cada entrada dice por qué aparece
    const view = await buildEdition(session.store, 'semilla-1', NOW);
    const lensBlock = view.edition.blocks.find((b) => b.kind === 'lens');
    expect(lensBlock && lensBlock.kind === 'lens' && lensBlock.entries.length).toBe(3);
    if (lensBlock?.kind !== 'lens') throw new Error('sin bloque');
    for (const e of lensBlock.entries) {
      expect(e.why.route.length).toBeGreaterThan(0);
      expect(e.why.route[0]!.key).toBe('why.novelty.source');
    }
    // Sin fecha, una entrada cuenta como llegada al recolectarla; con fecha, manda la fecha
    const titles = lensBlock.entries.map((e) => view.items.get(e.ref.layer === 'sediment' ? `s:${e.ref.source}:${e.ref.key}` : '')!.title);
    expect(titles).toEqual(['Tercero, sin fecha', 'Segundo texto', 'Primer texto & algo más']);
    const first = [...view.items.values()].find((i) => i.title === 'Segundo texto')!;

    // 4. Retener una entrada
    const kept = await retainItem(session.store, first!, NOW);
    expect((await listRetained(session.store)).map((n) => n.id)).toEqual([kept.id]);
    // ya es territorio: sale de la edición siguiente
    const again = await buildEdition(session.store, 'semilla-1', NOW);
    const ids = again.edition.blocks.flatMap((b) => (b.kind === 'lens' ? b.entries : []));
    expect(ids).toHaveLength(2);

    // 5. Cerrar guardando la maleta
    const { blob, filename, files } = await session.toBundle();
    expect(filename).toMatch(/\.mundo$/);
    expect(files).toBeGreaterThan(5);
    session.markSaved();
    expect(session.backup().state).toBe('safe');
    await session.close();
    expect(await session.store.stat('profile.json')).toBeNull(); // nada queda

    // 6. Volver a abrirla (sin llave: se puede leer, no actuar)
    const reopened = await openFromBundle(await bytesOf(blob));
    expect(reopened.signer).toBeNull();
    expect(reopened.backup().state).toBe('safe');
    expect((await listRetained(reopened.store)).map((n) => n.id)).toEqual([kept.id]);
    await expect(reopened.unlock('frase equivocada, de verdad' as Passphrase)).rejects.toBeInstanceOf(WrongPassphraseError);
    expect(reopened.signer).toBeNull();

    // 7. Marcar como público, entrar con la frase y publicar
    await setVisibility(reopened.store, kept.id, 'public', NOW);
    expect(reopened.backup().state).toBe('pending');
    const unsignedPlan = await planPublish(reopened.store, null, NOW);
    expect(unsignedPlan.issues.some((i) => i.level === 'block' && i.code === 'unsigned')).toBe(true);
    await expect(publish(unsignedPlan, new MemoryStore(), null)).rejects.toThrow(/frase/);

    await reopened.unlock(pass);
    const plan = await planPublish(reopened.store, reopened.signer, NOW);
    expect(plan.issues.filter((i) => i.level === 'block')).toEqual([]);
    expect(plan.visible.nodes).toBe(1);

    const target = new MemoryStore();
    const done = await publish(plan, target, reopened.signer);
    expect(done.written).toBe(Object.keys(plan.files).length);

    // 8. La carpeta pública
    const paths = [];
    for await (const e of target.list('')) paths.push(e.path);
    for (const expected of ['index.html', 'mundo.json', 'identity.json', 'feed.atom', 'feed.json', 'data/index.json', 'LEEME.txt']) expect(paths).toContain(expected);
    const html = new TextDecoder().decode((await target.read('index.html'))!);
    expect(html).toContain('Segundo texto');
    expect(html).not.toContain('Primer texto'); // lo que no se marcó público no sale
    expect(html).not.toContain('<script');
    const verified = await verifyPublished(plan.files);
    expect(verified).toEqual({ ok: 1, bad: [] });

    // Lo publicado nunca lleva la llave, la procedencia interna ni los secretos
    const everything = paths.map((p) => p);
    for (const p of everything) {
      const text = new TextDecoder().decode((await target.read(p))!);
      expect(text).not.toContain('sealedSeed');
      expect(text).not.toContain('AGE ENCRYPTED');
      expect(text).not.toContain('provenance');
      expect(text).not.toContain('retrievedAt');
    }
    const node = JSON.parse(new TextDecoder().decode((await target.read(plan.files['data/index.json'] ? `data/nodes/${kept.id.slice('urn:uuid:'.length)}.json` : ''))!)) as PublicNode;
    expect(node.proofs).toHaveLength(1);
  });

  it('el ZIP de la carpeta pública se puede armar y abrir con una herramienta estándar', async () => {
    const { session } = await createProfile({ mark: { kind: 'color', value: '#336699' }, passphrase: pass, workFactor: 10 });
    const plan = await planPublish(session.store, session.signer, NOW);
    const zipped = zipSync(Object.fromEntries(Object.entries(plan.files)));
    expect(Object.keys(unzipSync(zipped))).toContain('index.html');
  });

  it('un texto hostil en la fuente no llega como marcado a la página pública', async () => {
    const { session } = await createProfile({ mark: { kind: 'color', value: '#336699' }, passphrase: pass, workFactor: 10 });
    const evil = RSS.replace('Segundo texto', '&lt;img src=x onerror=alert(1)&gt;Segundo').replace('Solo texto plano.', '&lt;script&gt;alert(2)&lt;/script&gt;hola');
    await addSource(session.store, 'https://ejemplo.test/rss', NOW);
    await refresh(session.store, new FakeTransport({ 'https://ejemplo.test/rss': { body: evil } }), NOW);
    const view = await buildEdition(session.store, 's', NOW);
    for (const item of view.items.values()) {
      const node = await retainItem(session.store, item, NOW);
      await setVisibility(session.store, node.id, 'public', NOW);
    }
    const plan = await planPublish(session.store, session.signer, NOW);
    const html = new TextDecoder().decode(plan.files['index.html']!);
    expect(html).not.toMatch(/<img|<script|onerror=/i);
    expect(new TextDecoder().decode(plan.files['feed.atom']!)).not.toMatch(/<img|<script/i);
  });

  it('un nodo público que apunta a uno privado bloquea la publicación', async () => {
    const { session } = await createProfile({ mark: { kind: 'color', value: '#336699' }, passphrase: pass, workFactor: 10 });
    const { codec: c, storedFrom: sf } = await import('../core/codec');
    const { newNodeId } = await import('../core/ids');
    const priv = { '@context': 'rz:v1', schema: 1, id: newNodeId(), type: 'Fragment', kind: 'text', created: NOW, updated: NOW, visibility: 'private', title: 'secreto' } as const;
    const link = { '@context': 'rz:v1', schema: 1, id: newNodeId(), type: 'Link', created: NOW, updated: NOW, visibility: 'public', from: { id: priv.id }, to: { id: 'https://x.test/' }, rel: 'free', status: 'accepted' } as const;
    for (const n of [priv, link]) await session.store.apply([{ op: 'put', path: sf(n as never).path, data: c.serialize(sf(n as never)) }]);
    const plan = await planPublish(session.store, session.signer, NOW);
    expect(plan.issues.some((i) => i.level === 'block' && i.code === 'private-reference')).toBe(true);
    await expect(publish(plan, new MemoryStore(), session.signer)).rejects.toThrow(/bloquean/);
  });
});

describe('direcciones de fuentes', () => {
  it('normaliza y rechaza lo que no es http(s)', () => {
    expect(normalizeFeedUrl('ejemplo.test/rss')).toBe('https://ejemplo.test/rss');
    expect(() => normalizeFeedUrl('javascript:alert(1)')).toThrow(InvalidUrlError);
    expect(() => normalizeFeedUrl('file:///etc/passwd')).toThrow(InvalidUrlError);
    expect(() => normalizeFeedUrl('no es una dirección')).toThrow(InvalidUrlError);
  });
});
