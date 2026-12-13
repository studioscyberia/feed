import { describe, expect, it } from 'vitest';
import { parse } from 'node-html-parser';
import type { NodeId } from '../contracts';
import { extractRecipe } from './recipe-extract';
import { parseRecipe } from './recipe-parse';
import { inferRecipe, isStableClass, PICK_ATTRIBUTE, type InferOutput } from './recipe-infer';

const PAGE = 'https://blog.test/';
const NOW = '2026-12-08T10:00:00.000Z';

/** Marca el elemento que la persona señaló, como lo hace quien llama a `inferRecipe`. */
function pick(html: string, selector: string, n = 0): string {
  const doc = parse(html);
  const target = doc.querySelectorAll(selector)[n];
  if (!target) throw new Error(`sin elemento para ${selector}`);
  target.setAttribute(PICK_ATTRIBUTE, '1');
  return doc.toString();
}

const infer = (html: string, finalUrl = PAGE): InferOutput => inferRecipe({ html, finalUrl, maxTextChars: 800, now: NOW });

function done(output: InferOutput) {
  if (!output.ok) throw new Error(`falló: ${output.error} ${output.detail ?? ''}`);
  return output;
}

/** Lo que importa de una receta generada: que la app la acepte y que, ejecutada sobre otra copia de la página, dé lo mismo. */
function run(html: string, recipeText: string) {
  const recipe = parseRecipe(recipeText);
  return extractRecipe({ html, recipe, finalUrl: PAGE, maxTextChars: 800, source: 'x' as NodeId, now: NOW, transport: 'collector' });
}

const wpPost = (n: number) => `<article class="post type-post status-publish format-standard hentry" id="post-${n}">
  <header class="entry-header"><h2 class="entry-title"><a href="/2026/11/nota-${n}/" rel="bookmark">Nota número ${n} del blog</a></h2>
  <div class="entry-meta"><a class="author" href="/autor/ana/">Ana</a> <time class="entry-date published" datetime="2026-11-${String(10 + n).padStart(2, '0')}T08:00:00+00:00">${10 + n} nov 2026</time></div></header>
  <div class="entry-summary"><p>Un extracto de la nota ${n} con palabras de sobra para pasar el mínimo.</p></div>
  <img class="wp-post-image" src="/img/nota-${n}.jpg" alt=""></article>`;
const wpPage = `<!doctype html><html><head><title>Blog de prueba</title><meta property="og:site_name" content="El blog de Ana"></head><body>
  <header class="site-header"><nav><ul class="menu"><li><a href="/">Inicio</a></li><li><a href="/acerca">Acerca</a></li><li><a href="/contacto">Contacto</a></li></ul></nav></header>
  <main id="primary">${[1, 2, 3, 4, 5].map(wpPost).join('')}</main>
  <aside class="widget-area"><ul><li><a href="/2026/11/nota-1/">Nota número 1 del blog</a></li><li><a href="/2026/11/nota-2/">Nota número 2 del blog</a></li><li><a href="/2026/11/nota-3/">Nota número 3 del blog</a></li></ul></aside>
  </body></html>`;

describe('recipe-infer: generar una receta al señalar una entrada', () => {
  it('WordPress: señalar el título da una receta que lee todas las entradas con fecha, extracto e imagen', () => {
    const out = done(infer(pick(wpPage, 'h2.entry-title a', 1)));

    expect(out.recipe.entrada).toMatch(/^article\./);
    expect(out.recipe.titulo).toBe('El blog de Ana');
    expect(out.recipe.pagina).toBe(PAGE);
    expect(out.total).toBe(5);
    expect(out.missing).toEqual([]);
    expect(out.items[0]).toMatchObject({ title: 'Nota número 1 del blog', url: 'https://blog.test/2026/11/nota-1/', published: '2026-11-11T08:00:00.000Z' });

    // La receta que se ofrece pasa la validación de la app y rinde igual sobre la página sin marcar.
    const again = run(wpPage, out.text);
    expect(again.ok && again.items.map((i) => i.title)).toEqual([1, 2, 3, 4, 5].map((n) => `Nota número ${n} del blog`));
    expect(again.ok && again.items.every((i) => i.summary && i.media && i.published)).toBe(true);
  });

  it('no recoge el menú ni la barra lateral aunque también sean listas de enlaces', () => {
    const out = done(infer(pick(wpPage, 'h2.entry-title a', 0)));
    expect(out.total).toBe(5);
    expect(out.items.map((i) => i.url).every((url) => /nota-\d\/$/.test(url))).toBe(true);
  });

  it('da lo mismo señale donde señale dentro de la entrada: el extracto, la fecha o la imagen', () => {
    const base = done(infer(pick(wpPage, 'h2.entry-title a', 2))).recipe;
    for (const where of ['.entry-summary p', 'time', 'img.wp-post-image', 'article', '.entry-meta']) {
      expect(done(infer(pick(wpPage, where, 2))).recipe, where).toEqual(base);
    }
  });

  it('señalar la lista entera también sirve: las entradas son sus hijos', () => {
    const list = `<!doctype html><html><head><title>Lista</title></head><body><main><ul class="posts">${[1, 2, 3, 4].map((n) => `<li><a href="/p/${n}">Entrada de la lista ${n}</a></li>`).join('')}</ul></main></body></html>`;
    const out = done(infer(pick(list, 'ul.posts')));
    expect(out.total).toBe(4);
    expect(out.recipe.entrada).toContain('li');
  });

  it('una lista de enlaces sin fecha ni extracto da una receta mínima y avisa de lo que falta', () => {
    const list = `<!doctype html><html><head><title>Notas</title></head><body><main><ul class="notes">${[1, 2, 3, 4].map((n) => `<li class="note"><a href="/n/${n}">Una nota sin fecha número ${n}</a><span class="when">hace ${n} días</span></li>`).join('')}</ul></main></body></html>`;
    const out = done(infer(pick(list, 'li.note a', 0)));
    expect(out.total).toBe(4);
    expect(out.missing).toEqual(['fecha', 'resumen', 'imagen']);
    expect(Object.keys(out.recipe.campos).sort()).toEqual(['enlace', 'titulo']);
  });

  it('tarjetas con imagen perezosa: toma la dirección de data-src y el enlace del encabezado, no el de la categoría', () => {
    const card = (n: number) => `<div class="card"><a class="tag" href="/tema/uno">Tema</a>
      <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" data-src="https://cdn.test/img-${n}.jpg" alt="">
      <h3 class="card-title"><a href="/p/${n}">Tarjeta con un título largo número ${n}</a></h3></div>`;
    const page = `<!doctype html><html><head><title>Tarjetas</title></head><body><main><div class="grid">${[1, 2, 3, 4].map(card).join('')}</div></main></body></html>`;
    const out = done(infer(pick(page, '.card img', 1)));
    expect(out.recipe.campos.imagen).toMatch(/@data-src$/);
    const result = run(page, out.text);
    expect(result.ok && result.items.map((i) => i.url)).toEqual([1, 2, 3, 4].map((n) => `https://blog.test/p/${n}`));
    expect(result.ok && result.items[0]!.media?.[0]?.url).toBe('https://cdn.test/img-1.jpg');
  });

  it('una tarjeta que es en sí un enlace: el título sale de su encabezado', () => {
    const page = `<!doctype html><html><head><title>Enlaces</title></head><body><main><div class="grid">${[1, 2, 3].map((n) => `<a class="item" href="/p/${n}"><h3>Título de la tarjeta ${n}</h3><p>Un texto largo de la tarjeta ${n} que no es el título.</p></a>`).join('')}</div></main></body></html>`;
    const out = done(infer(pick(page, 'a.item h3', 0)));
    expect(out.recipe.campos.enlace).toBe('@href');
    expect(out.recipe.campos.titulo).toBe('h3');
    const result = run(page, out.text);
    expect(result.ok && result.items.map((i) => i.title)).toEqual([1, 2, 3].map((n) => `Título de la tarjeta ${n}`));
  });

  it('tabla: señalar una celda lleva a la fila', () => {
    const row = (n: number) => `<tr class="athing"><td class="rank">${n}.</td><td class="title"><a href="/item/${n}">Un enlace de la tabla número ${n}</a></td><td class="age"><time datetime="2026-11-0${n}T10:00:00Z">hace ${n} d</time></td></tr>`;
    const page = `<!doctype html><html><head><title>Tabla</title></head><body><table><tbody>${[1, 2, 3, 4].map(row).join('')}</tbody></table></body></html>`;
    const out = done(infer(pick(page, 'td.age', 1)));
    expect(out.recipe.entrada).toMatch(/^tr\.athing/);
    expect(out.total).toBe(4);
    expect(out.missing).toContain('resumen');
  });

  it('con clases generadas (hashes) no se apoya en ellas: usa la estructura', () => {
    const page = `<!doctype html><html><head><title>React</title></head><body><div id="root"><nav class="css-9z8y7x"><ul class="css-1a2b3c"><li class="css-5d6e7f"><a href="/">Inicio</a></li><li class="css-5d6e7f"><a href="/a">Acerca</a></li><li class="css-5d6e7f"><a href="/c">Contacto</a></li></ul></nav>
      <main class="css-q1w2e3"><section class="css-r4t5y6">${[1, 2, 3, 4].map((n) => `<div class="css-u7i8o9"><h2 class="css-p0o9i8"><a href="/p/${n}">Entrada generada por React número ${n}</a></h2></div>`).join('')}</section></main></div></body></html>`;
    const out = done(infer(pick(page, 'main h2 a', 2)));
    expect(out.recipe.entrada).not.toMatch(/css-/);
    expect(out.recipe.campos.titulo).not.toMatch(/css-/);
    expect(out.total).toBe(4);
    expect(out.items.every((i) => /\/p\/\d$/.test(i.url))).toBe(true);
  });

  it('una entrada entre varias con un anuncio en medio: el anuncio no estorba', () => {
    const items = [1, 2, 3, 4].map((n) => `<li class="entry"><a href="/p/${n}">Entrada normal número ${n}</a></li>`);
    items.splice(2, 0, '<li class="ad"><a href="https://ads.test/x" rel="sponsored">Publicidad que no es una entrada</a></li>');
    const page = `<!doctype html><html><head><title>Con anuncio</title></head><body><ul>${items.join('')}</ul></body></html>`;
    const out = done(infer(pick(page, 'li.entry a', 0)));
    expect(out.total).toBe(4);
  });

  describe('errores', () => {
    it('sin elemento señalado', () => {
      expect(infer(wpPage)).toEqual({ ok: false, error: 'no-target' });
    });

    it('señalar algo que no se repite (el pie de página) no da una receta', () => {
      expect(infer(pick(wpPage, '.site-header', 0))).toMatchObject({ ok: false, error: 'no-group' });
    });

    it('menos de tres entradas parecidas no se distinguen de una casualidad', () => {
      const page = `<!doctype html><html><body><main><article><a href="/a">Una sola entrada larga</a></article><article><a href="/b">Otra entrada larga</a></article></main></body></html>`;
      expect(infer(pick(page, 'article', 0))).toMatchObject({ ok: false, error: 'no-group' });
    });

    it('entradas sin ningún enlace usable no dan receta', () => {
      const page = `<!doctype html><html><body><ul>${[1, 2, 3].map((n) => `<li><a href="mailto:a${n}@x.test">Correo número ${n}</a></li>`).join('')}</ul></body></html>`;
      expect(infer(pick(page, 'li', 0)).ok).toBe(false);
    });

    it('una página con demasiados elementos no se analiza', () => {
      const big = `<!doctype html><html><body><ul>${'<li><a href="/x">Entrada larga</a></li>'.repeat(21_000)}</ul></body></html>`;
      expect(infer(pick(big, 'li', 0))).toEqual({ ok: false, error: 'too-many-elements' });
    });

    it('una dirección de página que no se puede leer', () => {
      expect(infer(pick(wpPage, 'h2.entry-title a', 0), 'no es una dirección')).toMatchObject({ ok: false, error: 'invalid' });
    });
  });

  it('el fragmento de la dirección no entra en la receta', () => {
    const out = done(infer(pick(wpPage, 'h2.entry-title a', 0), 'https://blog.test/seccion/#comentarios'));
    expect(out.recipe.pagina).toBe('https://blog.test/seccion/');
  });
});

describe('isStableClass (versión de partida)', () => {
  it('acepta nombres de contenido', () => {
    for (const name of ['post', 'entry-title', 'card', 'type-post', 'article_item']) expect(isStableClass(name), name).toBe(true);
  });

  it('rechaza números, estados, prefijos de clases generadas y lo que no es un nombre de clase', () => {
    for (const name of ['css-1x2y3z', 'col-md-4', 'item-12', 'is-active', 'has-image', 'active', 'first', 'svelte-abcdef', 'sc-bdVaJa', 'a', 'md:flex', '']) {
      expect(isStableClass(name), name).toBe(false);
    }
  });
});
