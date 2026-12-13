/** Capa 6 en el recolector (ADR 0031): fuentes que se leen con el navegador de la persona, por la extensión. */
import { describe, expect, it, vi } from 'vitest';
import type { PageRenderer } from '../contracts';
import { addRecipeSource, refresh, setSourceReading } from '../profile/operations';
import { MemoryStore } from '../stores/memory';
import { FakeTransport, NOW, type Canned } from '../testkit';
import { makeCollector, readSediment, readSources, readState, readsWithBrowser, transportsFor } from './collector';
import { parseRecipe, recipeText } from './recipe-parse';
import { renderedTransport } from './rendered-transport';
import { TransportFailure } from './transport';

const PAGE = 'https://spa.test/lecturas/';
const robots = 'https://spa.test/robots.txt';
const recipe = { receta: 1 as const, pagina: PAGE, titulo: 'Lecturas pintadas', lectura: 'navegador' as const, entrada: 'article.lectura', campos: { titulo: 'h2 a', enlace: 'h2 a@href' } };
const rendered = `<main>${[1, 2, 3].map((n) => `<article class="lectura"><h2><a href="/p/${n}">Entrada ${n} pintada por JavaScript</a></h2></article>`).join('')}</main>`;
const shell = '<!doctype html><title>Cargando</title><div id="app"></div>';
const opts = { now: NOW, budget: { maxRequests: 50, maxMs: 60_000, perHostConcurrency: 1 } };

/** Un lector de mentira: contesta lo que se le diga y recuerda lo que se le pidió. */
function renderer(answer: { finalUrl: string; html: string } | Error = { finalUrl: PAGE, html: rendered }) {
  const asked: { url: string; waitFor?: string }[] = [];
  const impl: PageRenderer = {
    async render(url, options) {
      asked.push({ url, ...(options?.waitFor ? { waitFor: options.waitFor } : {}) });
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  return { impl, asked };
}

const site = (extra: Record<string, Canned> = {}) => new FakeTransport({ [robots]: { body: '' }, [PAGE]: { body: shell }, ...extra });

describe('el formato de la receta: lectura', () => {
  it('acepta «navegador» y la conserva; el orden del texto es el de lectura', () => {
    expect(parseRecipe(JSON.stringify(recipe)).lectura).toBe('navegador');
    expect(Object.keys(JSON.parse(recipeText(parseRecipe(JSON.stringify(recipe)))))).toEqual(['receta', 'pagina', 'titulo', 'lectura', 'entrada', 'campos']);
  });

  it('cualquier otro valor se rechaza, y sin «lectura» no hay nada que conservar', () => {
    expect(() => parseRecipe(JSON.stringify({ ...recipe, lectura: 'rapida' }))).toThrow(/lectura/);
    const { lectura: _lectura, ...plain } = recipe;
    expect(parseRecipe(JSON.stringify(plain))).not.toHaveProperty('lectura');
  });

  it('recipeText pone o quita «lectura» sin tocar lo demás', () => {
    const { lectura: _lectura, ...plain } = recipe;
    expect(JSON.parse(recipeText(plain, 'navegador')).lectura).toBe('navegador');
    expect(JSON.parse(recipeText(recipe)).lectura).toBe('navegador');
    expect(JSON.parse(recipeText(plain))).not.toHaveProperty('lectura');
  });
});

describe('addRecipeSource y setSourceReading', () => {
  it('una receta con lectura «navegador» nace leyéndose con la extensión; el recolector queda para robots.txt', async () => {
    const store = new MemoryStore();
    const source = await addRecipeSource(store, JSON.stringify(recipe), NOW);
    expect(source.transports).toEqual(['extension', 'collector']);
    expect(readsWithBrowser(source)).toBe(true);
    const plain = await addRecipeSource(new MemoryStore(), JSON.stringify({ ...recipe, lectura: undefined, pagina: 'https://otro.test/' }), NOW);
    expect(plain.transports).toEqual(['collector']);
  });

  it('se cambia la forma de leer una fuente de página y vuelve a como estaba', async () => {
    const store = new MemoryStore();
    const source = await addRecipeSource(store, JSON.stringify({ ...recipe, lectura: undefined }), NOW);
    const on = await setSourceReading(store, source.id, true, NOW);
    expect(on.transports).toEqual(transportsFor(true));
    expect((await readSources(store))[0]!.transports).toEqual(['extension', 'collector']);
    expect((await setSourceReading(store, source.id, false, NOW)).transports).toEqual(['collector']);
  });

  it('una fuente que no es de página, o que no existe, no se puede leer con el navegador', async () => {
    const store = new MemoryStore();
    const { addSource } = await import('../profile/operations');
    const feed = await addSource(store, 'https://blog.test/feed.xml', NOW);
    await expect(setSourceReading(store, feed.id, true, NOW)).rejects.toThrow(/página/);
    await expect(setSourceReading(store, 'urn:uuid:00000000-0000-4000-8000-000000000000' as typeof feed.id, true, NOW)).rejects.toThrow(/No se encontró/);
  });
});

describe('el recolector con una fuente que se lee con el navegador', () => {
  async function run(answer?: Parameters<typeof renderer>[0], base = site()) {
    const store = new MemoryStore();
    const source = await addRecipeSource(store, JSON.stringify(recipe), NOW);
    const lector = renderer(answer);
    const report = await makeCollector({ transport: base, render: lector.impl }).run(store, opts);
    return { store, source, base, lector, entry: report.sources[0]! };
  }

  it('la página se lee con el navegador (la descarga entrega una cáscara vacía) y robots.txt sigue yendo por el recolector', async () => {
    const { store, base, lector, entry } = await run();
    expect(entry).toMatchObject({ transport: 'extension', newItems: 3 });
    expect(lector.asked).toEqual([{ url: PAGE, waitFor: 'article.lectura' }]);
    // La página nunca se descargó: solo se pidió robots.txt.
    expect(base.requests.map((r) => r.url)).toEqual([robots]);
    const items = await readSediment(store);
    expect(items.map((i) => i.title)).toEqual(['Entrada 1 pintada por JavaScript', 'Entrada 2 pintada por JavaScript', 'Entrada 3 pintada por JavaScript']);
    expect(new Set(items.map((i) => i.transport))).toEqual(new Set(['extension']));
  });

  it('robots.txt sigue mandando: si prohíbe la página, el navegador no la abre', async () => {
    const { lector, entry } = await run(undefined, site({ [robots]: { body: 'User-agent: *\nDisallow: /' } }));
    expect(entry.error).toMatchObject({ code: 'blocked' });
    expect(lector.asked).toEqual([]);
  });

  it('si la extensión no puede, la fuente falla diciendo por qué y conserva lo que ya tenía', async () => {
    const failure = new TransportFailure({ code: 'blocked', url: PAGE, message: 'La extensión no tiene permiso para abrir spa.test.' });
    const { store, source, entry } = await run(failure);
    expect(entry).toMatchObject({ transport: 'extension', newItems: 0, error: { code: 'blocked', detail: 'La extensión no tiene permiso para abrir spa.test.' } });
    expect((await readState(store, source.id)).lastError?.detail).toContain('permiso');
    expect(await readSediment(store)).toEqual([]);
  });

  it('sin puente a una extensión (la app de escritorio), dice que no se puede y no descarga la página por su cuenta', async () => {
    const store = new MemoryStore();
    await addRecipeSource(store, JSON.stringify(recipe), NOW);
    const base = site();
    const report = await makeCollector({ transport: base }).run(store, opts);
    expect(report.sources[0]!.error?.detail).toMatch(/no puede pedirle a una extensión/);
    expect(base.requests.map((r) => r.url)).toEqual([robots]);
  });

  it('una redirección a otro sitio llega como redirección y la regla de siempre la rechaza', async () => {
    const { entry } = await run({ finalUrl: 'https://login.otro.test/entrar', html: '<p>entra</p>' });
    expect(entry.error).toMatchObject({ code: 'blocked' });
  });

  it('cada lectura cuenta contra el tope de peticiones de la corrida', async () => {
    const store = new MemoryStore();
    await addRecipeSource(store, JSON.stringify(recipe), NOW);
    const lector = renderer();
    // Una petición alcanza para robots.txt y ya no queda para la página.
    const report = await makeCollector({ transport: site(), render: lector.impl }).run(store, { ...opts, budget: { ...opts.budget, maxRequests: 1 } });
    expect(report.sources[0]!.error?.detail).toMatch(/límite de peticiones/);
    expect(lector.asked).toEqual([]);
  });

  it('una fuente que no pide el navegador sigue descargándose y no toca la extensión', async () => {
    const store = new MemoryStore();
    await addRecipeSource(store, JSON.stringify({ ...recipe, lectura: undefined }), NOW);
    const lector = renderer();
    const base = site({ [PAGE]: { body: rendered } });
    const report = await makeCollector({ transport: base, render: lector.impl }).run(store, opts);
    expect(report.sources[0]).toMatchObject({ transport: 'collector', newItems: 3 });
    expect(lector.asked).toEqual([]);
  });

  it('refresh pasa el lector al recolector', async () => {
    const store = new MemoryStore();
    await addRecipeSource(store, JSON.stringify(recipe), NOW);
    const report = await refresh(store, site(), NOW, undefined, renderer().impl);
    expect(report.sources[0]).toMatchObject({ transport: 'extension', newItems: 3 });
  });
});

describe('renderedTransport', () => {
  const origin = 'https://spa.test';

  it('lee con el navegador las páginas del sitio y deja pasar robots.txt, otros sitios y lo que no es GET', async () => {
    const base = site({ 'https://otro.test/': { body: 'otro' }, 'https://spa.test/feed.xml': { body: '<rss/>' } });
    const lector = renderer();
    const transport = renderedTransport(base, lector.impl, origin);
    expect(transport.kind).toBe('extension');
    await transport.fetch({ url: PAGE, maxBytes: 100, timeoutMs: 100 });
    expect(lector.asked).toHaveLength(1);
    for (const url of ['https://otro.test/', robots]) await transport.fetch({ url, maxBytes: 100, timeoutMs: 100 });
    await transport.fetch({ url: 'https://spa.test/feed.xml', method: 'HEAD', maxBytes: 100, timeoutMs: 100 });
    expect(lector.asked).toHaveLength(1);
    expect(base.requests.map((r) => r.url)).toEqual(['https://otro.test/', robots, 'https://spa.test/feed.xml']);
  });

  it('entrega el documento como una respuesta de página y avisa a quien cuenta las lecturas', async () => {
    const onRender = vi.fn();
    const transport = renderedTransport(site(), renderer({ finalUrl: PAGE, html: '<p>ñandú</p>' }).impl, origin, { onRender });
    const response = await transport.fetch({ url: PAGE, maxBytes: 100, timeoutMs: 100 });
    expect(new TextDecoder().decode(response.body)).toBe('<p>ñandú</p>');
    expect(response).toMatchObject({ status: 200, finalUrl: PAGE, notModified: false });
    expect(response.headers['content-type']).toContain('text/html');
    expect(onRender).toHaveBeenCalledWith(PAGE);
  });

  it('dentro del mismo sitio acepta la dirección donde acabó el navegador; fuera de él, contesta con una redirección', async () => {
    const inside = renderedTransport(site(), renderer({ finalUrl: 'https://spa.test/es/', html: 'x' }).impl, origin);
    expect(await inside.fetch({ url: PAGE, maxBytes: 100, timeoutMs: 100 })).toMatchObject({ status: 200, finalUrl: 'https://spa.test/es/' });
    const outside = renderedTransport(site(), renderer({ finalUrl: 'https://login.test/', html: 'x' }).impl, origin);
    expect(await outside.fetch({ url: PAGE, maxBytes: 100, timeoutMs: 100 })).toMatchObject({ status: 302, headers: { location: 'https://login.test/' }, finalUrl: PAGE });
  });
});
