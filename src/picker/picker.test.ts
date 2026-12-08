/** La ventana de las recetas (ADR 0030): capturar la pestaña, comparar con lo que descarga la app, y el script puente. Sin navegador. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'node-html-parser';
import { MAX_OFFER_BYTES } from '../bridge/protocol';
import { fetchRawDocument, snapshotDocument, type RawFetch } from '../bridge/snapshot';
import { PICK_ATTRIBUTE, inferRecipe } from '../collector/recipe-infer';
import { defaultInferRunner } from '../collector/recipe-infer-runner';
import { RecipeTimeoutError, type RecipeRunner } from '../collector/recipe-runner';
import { capturePage, type InjectApi } from './capture';
import { judgeRecipe } from './verdict';

const PAGE = 'https://blog.test/';
const NOW = '2026-12-08T10:00:00.000Z';

const post = (n: number) => `<article class="post"><h2><a href="/p/${n}">Entrada de ejemplo número ${n}</a></h2>
  <time datetime="2026-11-${String(10 + n).padStart(2, '0')}T08:00:00Z">${10 + n} de noviembre de 2026</time><p class="excerpt">Un extracto de la entrada ${n} con palabras suficientes.</p></article>`;
const rendered = `<!doctype html><html><head><title>Blog</title></head><body><nav><a href="/">Inicio</a></nav><main>${[1, 2, 3, 4].map(post).join('')}</main></body></html>`;
const shell = '<!doctype html><html><head><title>Cargando</title></head><body><div id="app"></div></body></html>';

function marked(html: string): string {
  const doc = parse(html);
  doc.querySelector('h2 a')!.setAttribute(PICK_ATTRIBUTE, '');
  return doc.toString();
}

afterEach(() => vi.unstubAllGlobals());

describe('capturePage', () => {
  const okSnapshot = { ok: true, url: PAGE, title: 'Blog', html: rendered } as const;
  /** Una pestaña de mentira: contesta según la función que se le inyecta. */
  const tab = (snapshot: unknown, raw: unknown): InjectApi => (async (_tabId: number, func: unknown) => (func === snapshotDocument ? snapshot : func === fetchRawDocument ? raw : undefined)) as InjectApi;

  it('toma la página como la ve el navegador y, aparte, como la descargaría la app', async () => {
    const raw: RawFetch = { ok: true, html: shell };
    expect(await capturePage(tab(okSnapshot, raw), 7)).toEqual({ ok: true, url: PAGE, title: 'Blog', html: rendered, raw });
  });

  it('sin permiso para la pestaña (no se pulsó el icono) no hay nada que leer', async () => {
    expect(await capturePage(tab(undefined, undefined), 7)).toEqual({ ok: false, reason: 'unreadable' });
  });

  it('una página que pasa del tope no se lee, contada en bytes y no en caracteres', async () => {
    expect(await capturePage(tab({ ok: false, reason: 'too-large' }, undefined), 7)).toEqual({ ok: false, reason: 'too-large' });
    // Caben en caracteres pero no en bytes.
    const euros = { ok: true, url: PAGE, title: '', html: '€'.repeat(Math.ceil(MAX_OFFER_BYTES / 3) + 1) };
    expect(await capturePage(tab(euros, undefined), 7)).toEqual({ ok: false, reason: 'too-large' });
  });

  it('si no se pudo pedir la página al servidor, se sigue sin comparar', async () => {
    expect(await capturePage(tab(okSnapshot, undefined), 7)).toMatchObject({ ok: true, raw: { ok: false, reason: 'failed' } });
  });
});

describe('fetchRawDocument (se inyecta en la pestaña)', () => {
  function stub(response: Partial<{ ok: boolean; type: string; body: string }> | Error) {
    const fetchMock = vi.fn(async () => {
      if (response instanceof Error) throw response;
      return { ok: response.ok ?? true, headers: { get: () => response.type ?? 'text/html; charset=utf-8' }, text: async () => response.body ?? shell };
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('location', { href: 'https://blog.test/#seccion' });
    return fetchMock;
  }

  it('pide la misma dirección sin cookies y devuelve el HTML tal como lo entrega el servidor', async () => {
    const fetchMock = stub({});
    expect(await fetchRawDocument(1000)).toEqual({ ok: true, html: shell });
    expect(fetchMock).toHaveBeenCalledWith('https://blog.test/#seccion', expect.objectContaining({ credentials: 'omit', cache: 'no-store' }));
  });

  it.each([
    ['una respuesta con error', { ok: false }, 'status'],
    ['algo que no es una página', { type: 'application/json' }, 'not-html'],
    ['una página que pasa del tope', { body: 'x'.repeat(1001) }, 'too-large'],
    ['una petición que falla', new Error('red'), 'failed'],
  ] as const)('%s', async (_name, response, reason) => {
    stub(response);
    expect(await fetchRawDocument(1000)).toEqual({ ok: false, reason });
  });
});

describe('judgeRecipe: ¿la encontrará la app, que descarga sin JavaScript?', () => {
  const found = () => {
    const out = inferRecipe({ html: marked(rendered), finalUrl: PAGE, maxTextChars: 800, now: NOW });
    if (!out.ok) throw new Error(out.error);
    return out;
  };

  it('una página que el servidor entrega completa: la app encuentra lo mismo', async () => {
    const { recipe, total } = found();
    expect(await judgeRecipe(recipe, total, { ok: true, html: rendered }, PAGE, NOW)).toEqual({ kind: 'works', total: 4 });
  });

  it('una página pintada con JavaScript: el servidor entrega una cáscara y la app no encuentra nada', async () => {
    const { recipe, total } = found();
    expect(await judgeRecipe(recipe, total, { ok: true, html: shell }, PAGE, NOW)).toEqual({ kind: 'empty', browser: 4 });
  });

  it('el servidor entrega solo una parte: se avisa con las dos cuentas', async () => {
    const { recipe } = found();
    const some = `<main>${[1, 2].map(post).join('')}</main>`;
    expect(await judgeRecipe(recipe, 8, { ok: true, html: some }, PAGE, NOW)).toEqual({ kind: 'partial', total: 2, browser: 8 });
  });

  it('una sola entrada no es una lista: cuenta como vacío', async () => {
    const { recipe } = found();
    expect(await judgeRecipe(recipe, 4, { ok: true, html: `<main>${post(1)}</main>` }, PAGE, NOW)).toEqual({ kind: 'empty', browser: 4 });
  });

  it('si no se pudo descargar o la extracción falla, no se afirma nada', async () => {
    const { recipe, total } = found();
    expect(await judgeRecipe(recipe, total, { ok: false, reason: 'status' }, PAGE, NOW)).toEqual({ kind: 'unknown', reason: 'status' });
    const slow: RecipeRunner = async () => {
      throw new RecipeTimeoutError(5000);
    };
    expect(await judgeRecipe(recipe, total, { ok: true, html: rendered }, PAGE, NOW, slow)).toEqual({ kind: 'unknown', reason: 'timeout' });
    const broken: RecipeRunner = async () => {
      throw new Error('hilo');
    };
    expect(await judgeRecipe(recipe, total, { ok: true, html: rendered }, PAGE, NOW, broken)).toEqual({ kind: 'unknown', reason: 'failed' });
    const heavy: RecipeRunner = async () => ({ ok: false, error: 'too-many-elements' });
    expect(await judgeRecipe(recipe, total, { ok: true, html: rendered }, PAGE, NOW, heavy)).toEqual({ kind: 'unknown', reason: 'too-many-elements' });
  });
});

describe('defaultInferRunner', () => {
  it('sin Worker (Node) deduce la receta directamente, igual que lo haría el hilo', async () => {
    const input = { html: marked(rendered), finalUrl: PAGE, maxTextChars: 800, now: NOW };
    expect(await defaultInferRunner(input)).toEqual(inferRecipe(input));
  });
});
