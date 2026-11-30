import { describe, expect, it, vi } from 'vitest';
import { codec, storedFrom } from '../core/codec';
import { newNodeId } from '../core/ids';
import { MemoryStore, putFile } from '../stores/memory';
import { FakeTransport, NOW, type Canned } from '../testkit';
import { makeCollector, newSource, readSediment, readState } from './collector';
import { itemKey } from './feed-common';
import { makePageRecipe, parseRecipe, RecipeError } from './recipe';
import { RecipeTimeoutError } from './recipe-runner';
import { TauriTransport } from './tauri-transport';

const page = 'https://ejemplo.test/lecturas/';
const robots = 'https://ejemplo.test/robots.txt';
const recipe = {
  receta: 1,
  pagina: page,
  titulo: 'Lecturas de ejemplo',
  entrada: 'article.lectura',
  campos: { titulo: 'h2', enlace: 'h2 a@href', imagen: 'img@src', fecha: 'time@datetime', resumen: '.extracto' },
};
const html = `
  <article class="lectura"><h2><a href="uno">Primera &amp; única</a></h2>
    <img src="/portada.jpg"><time datetime="2026-11-14T08:00:00-05:00"></time>
    <p class="extracto">Un <em>resumen</em> breve.</p></article>
  <article class="lectura"><h2><a href="/dos">Segunda</a></h2><time datetime="2026-02-30"></time></article>
  <article class="lectura"><h2><a href="http://otro.test/tres">Tercera</a></h2></article>
`;
const opts = { now: NOW, budget: { maxRequests: 2, maxMs: 60_000, perHostConcurrency: 1 } };

async function setup(text: string | number = JSON.stringify(recipe)) {
  const store = new MemoryStore();
  const source = { ...newSource(newNodeId(), page, recipe.titulo, NOW), kind: 'page' as const, connector: 'page-recipe', params: { recipe: text } };
  const stored = storedFrom(source);
  await putFile(store, stored.path, codec.serialize(stored));
  return { store, source };
}

async function collect(body = html, policy: Canned = { body: '' }, text?: string | number, finalUrl?: string) {
  const { store, source } = await setup(text);
  const transport = new FakeTransport({ [robots]: policy, [page]: { body, finalUrl: finalUrl ?? page } });
  const report = await makeCollector({ transport }).run(store, opts);
  return { transport, source, items: await readSediment(store), state: await readState(store, source.id), result: report.sources[0] };
}

describe('validación de recetas', () => {
  it('normaliza la página y acepta campos opcionales', () => {
    expect(parseRecipe(JSON.stringify({ ...recipe, pagina: ' ejemplo.test/lecturas/ ', titulo: undefined }))).toEqual({
      ...recipe, titulo: undefined,
    });
  });

  it.each([
    ['versión', { ...recipe, receta: '1' }, /receta.*1/],
    ['campo entrada obligatorio', { ...recipe, entrada: undefined }, /entrada/],
    ['campo enlace obligatorio', { ...recipe, campos: { titulo: 'h2' } }, /campos\.enlace/],
    ['clave desconocida', { ...recipe, extra: true }, /desconocida.*extra/],
    ['clave desconocida de campos', { ...recipe, campos: { ...recipe.campos, autor: 'p' } }, /desconocida.*campos\.autor/],
    ['atributo no permitido', { ...recipe, campos: { ...recipe.campos, imagen: 'img@onerror' } }, /campos\.imagen.*onerror/],
    ['selector inválido', { ...recipe, entrada: 'article[' }, /selector.*entrada/],
    ['selector inválido de campo', { ...recipe, campos: { ...recipe.campos, enlace: 'a:desconocido@href' } }, /selector.*campos\.enlace/],
    ['selector demasiado largo', { ...recipe, entrada: 'a'.repeat(201) }, /entrada.*200/],
    ['JSON demasiado grande en bytes', { ...recipe, titulo: 'á'.repeat(2200) }, /JSON.*4 KB/],
    ['JSON demasiado grande al normalizar la URL', { ...recipe, pagina: page + 'á'.repeat(800) }, /JSON.*4 KB/],
    ['dirección de red local', { ...recipe, pagina: 'https://192.168.0.1/lecturas/' }, /pagina.*pública/],
  ] as const)('identifica %s', (_name, input, message) => {
    const validate = () => parseRecipe(JSON.stringify(input));
    expect(validate).toThrow(RecipeError);
    expect(validate).toThrow(message);
  });

  it('identifica JSON mal formado', () => {
    expect(() => parseRecipe('{')).toThrow(/JSON.*válido/);
  });
});

describe('recolección con una receta', () => {
  it('extrae tres entradas y resuelve direcciones respecto a la página final', async () => {
    const { items, source, transport, result } = await collect(html, { body: '' }, undefined, 'https://ejemplo.test/archivo/');
    expect(result).toMatchObject({ newItems: 3 });
    expect(transport.requests.map(({ url }) => url)).toEqual([robots, page]);
    expect(transport.requests[1]).toMatchObject({ maxBytes: 2_000_000, headers: { 'User-Agent': 'feed-rizomatico' } });
    expect(items).toMatchObject([
      {
        key: itemKey(source.id, 'https://ejemplo.test/archivo/uno'),
        title: 'Primera & única', url: 'https://ejemplo.test/archivo/uno',
        summary: 'Un resumen breve.', published: '2026-11-14T13:00:00.000Z',
        media: [{ url: 'https://ejemplo.test/portada.jpg' }],
      },
      { title: 'Segunda', url: 'https://ejemplo.test/dos' },
      { title: 'Tercera', url: 'http://otro.test/tres' },
    ]);
    expect(items[1]).not.toHaveProperty('published');
    expect(items[2]).not.toHaveProperty('media');
  });

  it('aplica @atributo a la entrada y acepta @ dentro de un selector CSS', async () => {
    const text = JSON.stringify({ ...recipe, entrada: 'a.lectura', campos: { titulo: '[data-nombre="a@b"]', enlace: '@href' } });
    const { items } = await collect('<a class="lectura" href="/uno"><span data-nombre="a@b">Primera</span></a>', { body: '' }, text);
    expect(items).toMatchObject([{ url: 'https://ejemplo.test/uno', title: 'Primera' }]);
  });

  it.each([
    { body: 'User-agent: feed-rizomatico\nDisallow: /lecturas/' },
    { body: '', status: 503 },
  ])('deniega la página con esta respuesta de robots.txt %j', async (policy) => {
    const { transport, result, state } = await collect(html, policy);
    expect(transport.requests.map(({ url }) => url)).toEqual([robots]);
    const error = { code: 'blocked', detail: 'robots.txt de ejemplo.test no permite leer esta página' };
    expect(result).toMatchObject({ error });
    expect(state).toMatchObject({ lastError: error });
  });

  it('un 404 de robots.txt permite pedir la página', async () => {
    const { transport, result } = await collect(html, { body: '', status: 404 });
    expect(transport.requests.map(({ url }) => url)).toEqual([robots, page]);
    expect(result).toMatchObject({ newItems: 3 });
  });

  it('una redirección en Tauri termina sin pedir el destino', async () => {
    const { store } = await setup();
    const fetch = vi.fn<typeof globalThis.fetch>(async (input) => String(input) === robots
      ? new Response('')
      : new Response(null, { status: 302, headers: { location: '/privado' } }));
    const { sources } = await makeCollector({ transport: new TauriTransport(fetch) }).run(store, opts);
    expect(fetch.mock.calls.map(([input]) => String(input))).toEqual([robots, page]);
    expect(sources[0]).toMatchObject({ error: { code: 'blocked', detail: expect.stringMatching(/redirec/) } });
  });

  it('hace visible un fallo de extracción si no hay entradas', async () => {
    const { result, state, items } = await collect('<main>Otra página</main>');
    const error = { code: 'parse', detail: 'La receta no encontró ninguna entrada en la página: puede que la página haya cambiado.' };
    expect(result).toMatchObject({ error });
    expect(state).toMatchObject({ lastError: error });
    expect(items).toEqual([]);
  });

  it('borra el error previo si la extracción vuelve a funcionar con las mismas entradas', async () => {
    const { store, source } = await setup();
    const response = { body: html };
    const transport = new FakeTransport({ [robots]: { body: '' }, [page]: response });
    const collector = makeCollector({ transport });
    await collector.run(store, opts);
    response.body = '<main>Otra página</main>';
    await collector.run(store, opts);
    expect((await readState(store, source.id)).lastError?.code).toBe('parse');
    response.body = html;
    const { sources } = await collector.run(store, opts);
    expect(sources[0]).toMatchObject({ newItems: 0 });
    expect((await readState(store, source.id)).lastError).toBeUndefined();
  });

  it('extrae texto y omite scripts, enlaces inválidos, títulos vacíos e imágenes privadas', async () => {
    const { items } = await collect(`
      <article class="lectura"><h2><a href="javascript:alert(1)">Enlace hostil</a></h2></article>
      <article class="lectura"><h2><a href=" ">Enlace vacío</a></h2></article>
      <article class="lectura"><h2><a href="/sin-titulo"><script>alert(2)</script></a></h2></article>
      <article class="lectura"><h2><a href="/uno">Primera <script>alert(3)</script></a></h2>
        <div class="extracto"><script>alert(4)</script><em>Resumen</em></div>
        <img src="http://192.168.0.1/x.png" onerror="alert(6)">
      </article>
      <article class="lectura"><h2><a href="/dos">Segunda</a></h2>
        <img src="/otra.jpg" onerror="alert(5)">
      </article>`);
    expect(items).toMatchObject([
      { title: 'Primera', url: 'https://ejemplo.test/uno', summary: 'Resumen' },
      { title: 'Segunda', url: 'https://ejemplo.test/dos', media: [{ url: 'https://ejemplo.test/otra.jpg' }] },
    ]);
    expect(items[0]).not.toHaveProperty('media');
    expect(JSON.stringify(items)).not.toMatch(/script|alert|onerror|192\.168/);
  });

  it('acota la extracción a 50 entradas válidas', async () => {
    const rows = Array.from({ length: 60 }, (_, i) => `<article class="lectura"><h2><a href="/${i}">Entrada ${i}</a></h2></article>`);
    const { items } = await collect(rows.join(''));
    expect(items).toHaveLength(50);
    expect(items[49]?.url).toBe('https://ejemplo.test/49');
  });

  it('rechaza una página que supera 2 MB', async () => {
    const { result, items } = await collect(html.padEnd(2_000_001));
    expect(result).toMatchObject({ error: { code: 'too-large' } });
    expect(items).toEqual([]);
  });

  it('vuelve a validar la receta guardada antes de pedir robots.txt', async () => {
    const { transport, result } = await collect(html, { body: '' }, 1);
    expect(transport.requests).toEqual([]);
    expect(result).toMatchObject({ error: { code: 'parse', detail: expect.stringMatching(/recipe|receta/) } });
  });
});

describe('recetas ante páginas hostiles', () => {
  it('una página con más de 20 000 elementos da un error visible sin aplicar la receta', async () => {
    const { result, items } = await collect('<body>' + '<i></i>'.repeat(20_001) + '<article class="lectura"><h2><a href="/x">X</a></h2></article></body>');
    expect(result?.error?.detail).toMatch(/demasiados elementos/);
    expect(items).toEqual([]);
  });

  it('entradas anidadas de 2 MB no generan cientos de MB de texto', async () => {
    const text = JSON.stringify({ ...recipe, entrada: 'div', campos: { titulo: '@title', enlace: 'a@href', resumen: '' } });
    const relleno = 'x'.repeat(1_900_000);
    const nested = '<div title="t"><a href="/a0">a</a>'.repeat(50) + relleno + '</div>'.repeat(50);
    const start = performance.now();
    const { items } = await collect(nested, { body: '' }, text.replace('"resumen":""', '"resumen":"p"'));
    expect(performance.now() - start).toBeLessThan(3000);
    expect(items.length).toBeGreaterThan(0);
  });

  it('un enlace a la red local no entra en el ítem', async () => {
    const { items } = await collect('<article class="lectura"><h2><a href="http://192.168.1.1/admin">Router</a></h2></article><article class="lectura"><h2><a href="/ok">Bien</a></h2></article>');
    expect(items.map((i) => i.url)).toEqual(['https://ejemplo.test/ok']);
  });
});

describe('receta con tiempo límite', () => {
  it('si la extracción agota el plazo, la fuente muestra un error y no guarda nada', async () => {
    const { store } = await setup();
    const transport = new FakeTransport({ [robots]: { body: '' }, [page]: { body: html } });
    const slow = makePageRecipe(() => Promise.reject(new RecipeTimeoutError(5000)));
    const report = await makeCollector({ transport, connectors: [slow] }).run(store, opts);
    expect(report.sources[0]?.error?.detail).toMatch(/tardó más de 5 s/);
    expect(await readSediment(store)).toEqual([]);
  });

  // El plazo agotado, «sin entradas» y el fallo del hilo son tres cosas distintas: cada una guarda su código (D103).
  it.each([
    ['el plazo agotado', () => Promise.reject(new RecipeTimeoutError(5000)), 'timeout'],
    ['el fallo del hilo', () => Promise.reject(new Error('se rompió')), 'unavailable'],
    ['una página sin entradas', () => Promise.resolve({ ok: false as const, error: 'no-entries' as const }), 'parse'],
  ])('%s se guarda con el código «%s»', async (_name, run, code) => {
    const { store, source } = await setup();
    const transport = new FakeTransport({ [robots]: { body: '' }, [page]: { body: html } });
    const report = await makeCollector({ transport, connectors: [makePageRecipe(run)] }).run(store, opts);
    expect(report.sources[0]?.error?.code).toBe(code);
    expect((await readState(store, source.id)).lastError?.code).toBe(code);
  });

  it('el conector le pasa al hilo aparte el HTML, la receta y la dirección final', async () => {
    const { store, source } = await setup();
    const transport = new FakeTransport({ [robots]: { body: '' }, [page]: { body: html, finalUrl: 'https://ejemplo.test/archivo/' } });
    const seen: unknown[] = [];
    const spy = makePageRecipe(async (input) => { seen.push(input); return { ok: true, items: [] }; });
    await makeCollector({ transport, connectors: [spy] }).run(store, opts);
    expect(seen).toMatchObject([{ html, finalUrl: 'https://ejemplo.test/archivo/', source: source.id, recipe: { entrada: 'article.lectura' } }]);
  });
});
