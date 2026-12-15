/**
 * Una fuente efímera de punta a punta (D124): el inicio de una plataforma que cambia en cada lectura,
 * leído con el navegador de la persona (capa 6). La página es de mentira, con la forma que tiene el
 * inicio de YouTube; no se probó contra el sitio real (ver ADR 0033).
 */
import { describe, expect, it } from 'vitest';
import type { NodeId, PageRenderer, SedimentItem, SourceNode } from '../contracts';
import { codec, storedFrom } from '../core/codec';
import { newNodeId } from '../core/ids';
import { starterRecipe } from '../feed/fold';
import { addRecipeSource, buildEdition, buildFeedList, forgetEphemeral, listRetained, previewEphemeral, refresh, retainItem, setSourceEphemeral } from '../profile/operations';
import { MemoryStore } from '../stores/memory';
import { FakeTransport } from '../testkit';
import { makeCollector, newSource, readSediment, readSources, readState, transportsFor } from './collector';
import { normalizePolicy } from './ephemeral';
import { TransportFailure } from './transport';

const HOME = 'https://www.youtube.com/';
const robots = 'https://www.youtube.com/robots.txt';
const recipe = {
  receta: 1 as const,
  pagina: HOME,
  titulo: 'Inicio de YouTube',
  lectura: 'navegador' as const,
  entrada: 'ytd-rich-item-renderer',
  campos: { titulo: 'a#video-title-link@title', enlace: 'a#video-title-link@href', imagen: 'img@src', resumen: 'ytd-channel-name' },
};

const T0 = Date.parse('2026-12-15T08:00:00.000Z');
const at = (hours: number) => new Date(T0 + hours * 3_600_000).toISOString();
const budget = { maxRequests: 50, maxMs: 60_000, perHostConcurrency: 1 };

interface Video { id: string; title: string; channel?: string }

/** El inicio, con la forma del de YouTube: una cuadrícula de tarjetas y, en cada enlace, un `pp` que cambia en cada carga. */
function home(videos: Video[], load: number): string {
  return `<ytd-rich-grid-renderer>${videos.map((v, n) => `
    <ytd-rich-item-renderer>
      <img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg">
      <a id="video-title-link" href="/watch?v=${v.id}&pp=carga${load}pos${n}" title="${v.title}">${v.title}</a>
      <ytd-channel-name>${v.channel ?? 'Un canal'}</ytd-channel-name>
    </ytd-rich-item-renderer>`).join('')}</ytd-rich-grid-renderer>`;
}

/** Quien lee con el navegador: contesta con la página que toque en cada lectura y cuenta cuántas veces lo pidieron. */
function browser(pages: (string | Error)[]) {
  let asked = 0;
  const impl: PageRenderer = {
    async render() {
      const page = pages[Math.min(asked, pages.length - 1)]!;
      asked += 1;
      if (page instanceof Error) throw page;
      return { finalUrl: HOME, html: page };
    },
  };
  return { impl, get asked() { return asked; } };
}

const transport = () => new FakeTransport({ [robots]: { body: '' } });

/** Una fuente con la receta del inicio. Con `null` nace como cualquier otra y la persona la hace efímera después. */
async function setup(policy: Parameters<typeof setSourceEphemeral>[2] = {}) {
  const store = new MemoryStore();
  const source = await addRecipeSource(store, JSON.stringify(recipe), at(0));
  if (policy) await setSourceEphemeral(store, source.id, policy, at(0));
  return { store, id: source.id };
}

const urls = async (store: MemoryStore, id: NodeId) => (await readSediment(store)).filter((i) => i.source === id).map((i) => i.url).sort();
const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`;

describe('una fuente efímera leída varias veces', () => {
  it('reconoce lo ya visto aunque el enlace cambie, y solo trae lo nuevo', async () => {
    const { store, id } = await setup();
    const read = browser([
      home([{ id: 'A', title: 'Uno' }, { id: 'B', title: 'Dos' }, { id: 'C', title: 'Tres' }], 1),
      home([{ id: 'B', title: 'Dos' }, { id: 'A', title: 'Uno' }, { id: 'D', title: 'Cuatro' }], 2),
    ]);

    const first = await refresh(store, transport(), at(0), undefined, read.impl);
    expect(first.sources[0]).toMatchObject({ newItems: 3, known: 0, filtered: 0 });
    expect(await urls(store, id)).toEqual([yt('A'), yt('B'), yt('C')]);

    const second = await refresh(store, transport(), at(1), undefined, read.impl);
    expect(second.sources[0]).toMatchObject({ newItems: 1, known: 2 });
    expect(await urls(store, id)).toEqual([yt('A'), yt('B'), yt('C'), yt('D')]);
    expect((await readState(store, id)).lastRead).toEqual({ at: at(1), found: 3, known: 2, filtered: 0, fresh: 1 });
  });

  it('el inicio sin nada nuevo no agrega nada y lo dice: eso es todo', async () => {
    const { store, id } = await setup();
    const same = home([{ id: 'A', title: 'Uno' }], 1);
    const read = browser([same, same]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    const again = await refresh(store, transport(), at(2), undefined, read.impl);
    expect(again.sources[0]).toMatchObject({ newItems: 0, known: 1 });
    expect(await urls(store, id)).toEqual([yt('A')]);
    expect((await readState(store, id)).lastRead).toMatchObject({ found: 1, known: 1, fresh: 0 });
  });

  it('guarda la dirección estable: sin el ruido de seguimiento', async () => {
    const { store } = await setup();
    await refresh(store, transport(), at(0), undefined, browser([home([{ id: 'A', title: 'Uno' }], 1)]).impl);
    const [item] = await readSediment(store);
    expect(item!.url).toBe(yt('A'));
    expect(item!.url).not.toMatch(/pp=/);
    expect(item).toMatchObject({ transport: 'extension', summary: 'Un canal' });
  });

  it('un freno entre lecturas: pedirla de nuevo enseguida no abre ninguna página', async () => {
    const { store } = await setup({ minGapMinutes: 30 });
    const read = browser([home([{ id: 'A', title: 'Uno' }], 1), home([{ id: 'B', title: 'Dos' }], 2)]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    const early = await refresh(store, transport(), new Date(T0 + 10 * 60_000).toISOString(), undefined, read.impl);
    expect(early.sources[0]).toMatchObject({ newItems: 0, skipped: 'not-due', waitMinutes: 20 });
    expect(read.asked).toBe(1);
    const later = await refresh(store, transport(), new Date(T0 + 31 * 60_000).toISOString(), undefined, read.impl);
    expect(later.sources[0]).toMatchObject({ newItems: 1 });
    expect(read.asked).toBe(2);
  });

  it('con el freno en cero la persona puede leer cuando quiera: es su decisión', async () => {
    const { store } = await setup({ minGapMinutes: 0 });
    const read = browser([home([{ id: 'A', title: 'Uno' }], 1), home([{ id: 'B', title: 'Dos' }], 2)]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    const again = await refresh(store, transport(), at(0), undefined, read.impl);
    expect(again.sources[0]).toMatchObject({ newItems: 1 });
  });

  it('un programa no la lee: solo la lee la persona', async () => {
    const { store } = await setup();
    const read = browser([home([{ id: 'A', title: 'Uno' }], 1)]);
    const report = await makeCollector({ transport: transport(), render: read.impl }).run(store, { now: at(0), budget, scheduled: true });
    expect(report.sources[0]).toMatchObject({ skipped: 'manual-only', newItems: 0 });
    expect(read.asked).toBe(0);
    expect(await readSediment(store)).toEqual([]);
  });
});

describe('lo que la persona retiene se queda, lo demás se olvida', () => {
  it('retener una entrada la lleva al territorio; la misma entrada, con otro enlace, no vuelve a salir', async () => {
    const { store, id } = await setup();
    const read = browser([
      home([{ id: 'A', title: 'Uno' }, { id: 'B', title: 'Dos' }], 1),
      home([{ id: 'A', title: 'Uno' }, { id: 'B', title: 'Dos' }, { id: 'C', title: 'Tres' }], 2),
    ]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    const listed = await buildFeedList(store, { offset: 0, limit: 10, now: new Date(at(0)) });
    const keep = listed.entries.find((e) => e.url === yt('A'))!;
    await retainItem(store, keep, at(0));

    await refresh(store, transport(), at(1), undefined, read.impl);
    const after = await buildFeedList(store, { offset: 0, limit: 10, now: new Date(at(1)) });
    expect(after.entries.map((e) => e.url).sort()).toEqual([yt('B'), yt('C')]);
    expect((await listRetained(store)).map((n) => (n as { url?: string }).url)).toEqual([yt('A')]);
  });

  it('pasado el plazo, lo no retenido se borra de verdad y lo retenido no se toca', async () => {
    const { store, id } = await setup({ forgetAfterHours: 24 });
    const read = browser([
      home([{ id: 'A', title: 'Uno' }, { id: 'B', title: 'Dos' }], 1),
      home([{ id: 'C', title: 'Tres' }], 2),
    ]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    const [a] = (await readSediment(store)).filter((i) => i.url === yt('A'));
    await retainItem(store, a!, at(0));
    await refresh(store, transport(), at(2), undefined, read.impl);
    expect(await urls(store, id)).toEqual([yt('A'), yt('B'), yt('C')]);

    // A las 25 h: lo leído a las 0 h tiene 25 h y se va; lo leído a las 2 h tiene 23 h y sigue.
    const forgotten = await forgetEphemeral(store, at(25));
    expect(forgotten).toBe(2);
    expect(await urls(store, id)).toEqual([yt('C')]);
    expect((await listRetained(store)).map((n) => (n as { url?: string }).url)).toEqual([yt('A')]);
  });

  it('lo olvidado ya no se ve aunque el borrado todavía no haya corrido', async () => {
    const { store } = await setup({ forgetAfterHours: 24 });
    const starter = storedFrom(starterRecipe(newNodeId(), at(0)));
    await store.apply([{ op: 'put', path: starter.path, data: codec.serialize(starter) }]);
    await refresh(store, transport(), at(0), undefined, browser([home([{ id: 'A', title: 'Uno' }], 1)]).impl);
    const view = await buildEdition(store, 'semilla', at(30));
    expect([...view.items.values()]).toEqual([]);
    const list = await buildFeedList(store, { offset: 0, limit: 10, now: new Date(at(30)) });
    expect(list.entries).toEqual([]);
    expect(await readSediment(store)).toHaveLength(1); // sigue en el archivo hasta que se borre
  });

  it('refresh borra lo olvidado y lo informa', async () => {
    const { store, id } = await setup({ forgetAfterHours: 24, minGapMinutes: 0 });
    const read = browser([home([{ id: 'A', title: 'Uno' }], 1), home([{ id: 'B', title: 'Dos' }], 2)]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    const report = await refresh(store, transport(), at(26), undefined, read.impl);
    expect(report.forgotten).toBe(1);
    expect(await urls(store, id)).toEqual([yt('B')]);
  });

  it('con «reemplazar», una lectura nueva olvida lo no retenido de las anteriores («siempre es el inicio»)', async () => {
    const { store, id } = await setup({ replaceOnRead: true });
    const read = browser([
      home([{ id: 'A', title: 'Uno' }, { id: 'B', title: 'Dos' }], 1),
      home([{ id: 'B', title: 'Dos' }, { id: 'C', title: 'Tres' }], 2),
    ]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    await refresh(store, transport(), at(1), undefined, read.impl);
    expect(await urls(store, id)).toEqual([yt('C')]);
  });

  it('una lectura que falla no olvida nada: ni el plazo corre en falso ni «reemplazar» vacía la fuente', async () => {
    const { store, id } = await setup({ replaceOnRead: true });
    const read = browser([
      home([{ id: 'A', title: 'Uno' }], 1),
      new TransportFailure({ code: 'unavailable', url: HOME, message: 'la extensión no contesta' }),
      '<html><body><h1>Inicia sesión para continuar</h1></body></html>',
    ]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    const down = await refresh(store, transport(), at(1), undefined, read.impl);
    expect(down.sources[0]!.error).toBeDefined();
    const wall = await refresh(store, transport(), at(2), undefined, read.impl);
    expect(wall.sources[0]!.error).toBeDefined();
    expect(await urls(store, id)).toEqual([yt('A')]);
    expect((await readState(store, id)).lastOk).toBe(at(0));
  });

  it('la vista previa dice cuántas se irían antes de cambiar el plazo, sin cambiar nada', async () => {
    const { store, id } = await setup({ forgetAfterHours: 48, minGapMinutes: 0 });
    const read = browser([home([{ id: 'A', title: 'Uno' }], 1), home([{ id: 'B', title: 'Dos' }], 2)]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    await refresh(store, transport(), at(10), undefined, read.impl);
    expect(await previewEphemeral(store, id, { forgetAfterHours: 24 }, at(30))).toEqual({ total: 2, gone: 1 });
    expect(await previewEphemeral(store, id, { forgetAfterHours: 5 }, at(30))).toEqual({ total: 2, gone: 2 });
    expect(await previewEphemeral(store, id, { forgetAfterHours: 48 }, at(30))).toEqual({ total: 2, gone: 0 });
    expect(await urls(store, id)).toHaveLength(2);
  });
});

describe('el orden de la plataforma no se conserva', () => {
  it('el mismo inicio en otro orden da la misma lista: la entrada no guarda su puesto', async () => {
    const videos: Video[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((id) => ({ id, title: `Vídeo ${id}` }));
    const listed = async (order: Video[]) => {
      // Con la misma fuente (mismo id) las claves son las mismas; con otro id el orden de las claves cambia.
      const store = new MemoryStore();
      const source: SourceNode = {
        ...newSource('urn:uuid:00000000-0000-7000-8000-000000000001' as NodeId, HOME, 'Inicio de YouTube', at(0)),
        kind: 'page', connector: 'page-recipe', transports: transportsFor(true), params: { recipe: JSON.stringify(recipe) }, ephemeral: normalizePolicy({}),
      };
      const stored = storedFrom(source);
      await store.apply([{ op: 'put', path: stored.path, data: codec.serialize(stored) }]);
      await refresh(store, transport(), at(0), undefined, browser([home(order, 1)]).impl);
      return (await buildFeedList(store, { offset: 0, limit: 20, now: new Date(at(1)) })).entries.map((e) => e.title);
    };
    const same = await listed(videos);
    expect(await listed([...videos].reverse())).toEqual(same);
    expect(same).not.toEqual(videos.map((v) => v.title)); // y no es el de la plataforma
  });
});

describe('filtros al entrar', () => {
  const videos: Video[] = [
    { id: 'A', title: 'Cartografía de ciudades', channel: 'Mapas Vivos' },
    { id: 'B', title: 'REACCIONANDO a todo', channel: 'Ruido Total' },
    { id: 'C', title: 'Pan de masa madre', channel: 'Harina' },
    { id: 'D', title: 'Un directo largo', channel: 'Mapas Vivos' },
  ];

  it('lo que las palabras dejan fuera no se guarda, y se cuenta qué palabra lo dejó', async () => {
    const { store, id } = await setup({ exclude: ['reaccion*', 'ruido total', 'directo'] });
    const report = await refresh(store, transport(), at(0), undefined, browser([home(videos, 1)]).impl);
    expect(report.sources[0]).toMatchObject({ newItems: 2, filtered: 2 });
    expect(await urls(store, id)).toEqual([yt('A'), yt('C')]);
    expect((await readState(store, id)).lastRead).toMatchObject({ found: 4, filtered: 2, fresh: 2, byRule: { 'reaccion*': 1, directo: 1 } });
  });

  it('«solo estas» cuenta aparte lo que dejó fuera por no mencionar ninguna', async () => {
    const { store, id } = await setup({ include: ['mapas', 'pan'] });
    await refresh(store, transport(), at(0), undefined, browser([home(videos, 1)]).impl);
    // «Mapas Vivos» es el canal de A y D; «Pan» es el título de C; B no menciona ninguna.
    expect(await urls(store, id)).toEqual([yt('A'), yt('C'), yt('D')]);
    expect((await readState(store, id)).lastRead).toMatchObject({ filtered: 1, outsideInclude: 1 });
  });

  it('lo dejado fuera no se anota como visto: si la persona quita la palabra, vuelve en la lectura siguiente', async () => {
    const { store, id } = await setup({ exclude: ['directo'], minGapMinutes: 0 });
    const page = home(videos, 1);
    const read = browser([page, page]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    expect(await urls(store, id)).not.toContain(yt('D'));
    await setSourceEphemeral(store, id, { minGapMinutes: 0 }, at(1));
    await refresh(store, transport(), at(1), undefined, read.impl);
    expect(await urls(store, id)).toContain(yt('D'));
  });

  it('cambiar un filtro actúa también sobre lo que ya había entrado: se oculta y se borra', async () => {
    const { store, id } = await setup({ minGapMinutes: 0 });
    await refresh(store, transport(), at(0), undefined, browser([home(videos, 1)]).impl);
    expect(await urls(store, id)).toHaveLength(4);
    expect(await previewEphemeral(store, id, { exclude: ['directo', 'ruido total'] }, at(1))).toEqual({ total: 4, gone: 2 });
    await setSourceEphemeral(store, id, { exclude: ['directo', 'ruido total'] }, at(1));
    const list = await buildFeedList(store, { offset: 0, limit: 10, now: new Date(at(1)) });
    expect(list.entries.map((e) => e.url).sort()).toEqual([yt('A'), yt('C')]);
    expect(await forgetEphemeral(store, at(1))).toBe(2);
    expect(await urls(store, id)).toEqual([yt('A'), yt('C')]);
  });
});

describe('hacer efímera una fuente que ya trajo cosas (lo normal: se agrega y luego se ajusta)', () => {
  it('lo que ya trajo pasa a la identidad estable: la lectura siguiente lo reconoce y no lo duplica', async () => {
    const { store, id } = await setup(null);
    const read = browser([
      home([{ id: 'A', title: 'Uno' }, { id: 'B', title: 'Dos' }], 1),
      home([{ id: 'B', title: 'Dos' }, { id: 'A', title: 'Uno' }, { id: 'C', title: 'Tres' }], 2),
    ]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    expect((await urls(store, id))[0]).toMatch(/pp=carga1/);

    await setSourceEphemeral(store, id, { minGapMinutes: 0 }, at(1));
    expect(await urls(store, id)).toEqual([yt('A'), yt('B')]);

    const report = await refresh(store, transport(), at(1), undefined, read.impl);
    expect(report.sources[0]).toMatchObject({ newItems: 1, known: 2 });
    expect(await urls(store, id)).toEqual([yt('A'), yt('B'), yt('C')]);
  });

  it('lo que se retuvo antes, con el enlace de entonces, tampoco vuelve a salir', async () => {
    const { store, id } = await setup(null);
    const read = browser([home([{ id: 'A', title: 'Uno' }, { id: 'B', title: 'Dos' }], 1), home([{ id: 'A', title: 'Uno' }, { id: 'B', title: 'Dos' }], 2)]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    const [a] = (await readSediment(store)).filter((i) => i.title === 'Uno');
    await retainItem(store, a!, at(0)); // se retiene con `&pp=carga1pos0`
    await setSourceEphemeral(store, id, { minGapMinutes: 0 }, at(1));
    await refresh(store, transport(), at(1), undefined, read.impl);
    const list = await buildFeedList(store, { offset: 0, limit: 10, now: new Date(at(1)) });
    expect(list.entries.map((e) => e.title)).toEqual(['Dos']);
  });

  it('si la fuente ya había traído la misma entrada dos veces con enlaces distintos, se queda la más antigua', async () => {
    const { store, id } = await setup(null);
    const read = browser([home([{ id: 'A', title: 'Uno' }], 1), home([{ id: 'A', title: 'Uno' }], 2)]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    await refresh(store, transport(), at(5), undefined, read.impl);
    expect(await urls(store, id)).toHaveLength(2);
    await setSourceEphemeral(store, id, {}, at(6));
    const items = await readSediment(store);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ url: yt('A'), retrieved: at(0) });
  });

  it('volver a ajustar una fuente que ya es efímera no vuelve a tocar su sedimento', async () => {
    const { store, id } = await setup({});
    await refresh(store, transport(), at(0), undefined, browser([home([{ id: 'A', title: 'Uno' }], 1)]).impl);
    const before = await readSediment(store);
    await setSourceEphemeral(store, id, { forgetAfterHours: 48 }, at(1));
    expect(await readSediment(store)).toEqual(before);
  });
});

describe('una fuente que no es efímera no cambia', () => {
  it('conserva sus claves y direcciones tal como llegan, y no guarda cuentas de lectura', async () => {
    const store = new MemoryStore();
    const source = await addRecipeSource(store, JSON.stringify(recipe), at(0));
    const read = browser([home([{ id: 'A', title: 'Uno' }], 1), home([{ id: 'A', title: 'Uno' }], 2)]);
    await refresh(store, transport(), at(0), undefined, read.impl);
    await refresh(store, transport(), at(1), undefined, read.impl);
    // Sin ser efímera, el `pp` distinto hace que sea otra entrada: es lo que pasaba antes y no se toca.
    const items = (await readSediment(store)).filter((i: SedimentItem) => i.source === source.id);
    expect(items.map((i) => i.url)).toEqual([`${yt('A')}&pp=carga1pos0`, `${yt('A')}&pp=carga2pos0`]);
    expect((await readState(store, source.id)).lastRead).toBeUndefined();
    expect((await readSources(store))[0]!.ephemeral).toBeUndefined();
  });

  it('volver a lo normal quita los ajustes y las cuentas de la última lectura', async () => {
    const { store, id } = await setup({ exclude: ['x'] });
    await refresh(store, transport(), at(0), undefined, browser([home([{ id: 'A', title: 'Uno' }], 1), home([{ id: 'A', title: 'Uno' }], 2)]).impl);
    expect((await readState(store, id)).lastRead).toBeDefined();
    const back = await setSourceEphemeral(store, id, null, at(1));
    expect(back.ephemeral).toBeUndefined();
    expect((await readSources(store))[0]!.ephemeral).toBeUndefined();
    await refresh(store, transport(), at(2), undefined, browser([home([{ id: 'A', title: 'Uno' }], 2)]).impl);
    expect((await readState(store, id)).lastRead).toBeUndefined();
  });
});

describe('los ajustes se guardan en la ficha de la fuente', () => {
  it('se reescriben dentro de sus límites y sobreviven a volver a leer la ficha', async () => {
    const { store, id } = await setup();
    const node = await setSourceEphemeral(store, id, { forgetAfterHours: 99999, minGapMinutes: -3, exclude: [' Directo ', 'directo'] }, at(1));
    expect(node.ephemeral).toEqual({ forgetAfterHours: 720, minGapMinutes: 0, exclude: ['Directo'] });
    expect((await readSources(store))[0]!.ephemeral).toEqual(node.ephemeral);
  });

  it('una fuente que no existe se dice', async () => {
    await expect(setSourceEphemeral(new MemoryStore(), 'urn:uuid:no-existe' as NodeId, {}, at(0))).rejects.toThrow('No se encontró');
  });
});
