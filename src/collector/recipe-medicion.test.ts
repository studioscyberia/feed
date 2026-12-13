/**
 * Medición del plazo de las recetas (D112, D113). No es una prueba: no comprueba nada, solo mide
 * cuánto tarda `extractRecipe` con páginas de ejemplo y lo imprime. Está apagada salvo que se pida:
 *
 *   MEDIR_RECETAS=1 pnpm exec vitest run src/collector/recipe-medicion.test.ts
 *
 * Sirve para comparar aparatos (un PC, un teléfono con Termux y Node: el motor es V8 en los dos) con
 * el plazo fijo de 5 s. Guía completa: docs/prototipos/medicion-plazo-recetas.md.
 */
import { describe, it } from 'vitest';
import { newNodeId } from '../core/ids';
import { NOW } from '../testkit';
import { extractRecipe, type ExtractInput, type Recipe } from './recipe-extract';
import { recipeTimeoutMs } from './recipe-runner';

const page = 'https://ejemplo.test/lecturas/';
const articleRecipe: Recipe = {
  receta: 1, pagina: page, entrada: 'article.lectura',
  campos: { titulo: 'h2', enlace: 'h2 a@href', imagen: 'img@src', fecha: 'time@datetime', resumen: '.extracto' },
};
// Sin elementos hijos: el tope de 20 000 elementos corta antes de aplicar el selector, y aquí se mide el selector.
const listRecipe: Recipe = { receta: 1, pagina: page, entrada: 'li + li', campos: { titulo: '@title', enlace: '@data-src' } };
const source = newNodeId();

const article = (n: number) =>
  `<article class="lectura"><h2><a href="/e/${n}">Entrada número ${n}</a></h2><img src="/i/${n}.jpg"><time datetime="2026-11-14T08:00:00Z"></time><p class="extracto">Un resumen de la entrada ${n}, con algo de texto para que pese.</p></article>`;
const articles = (kb: number) => {
  let html = '';
  for (let n = 0; html.length < kb * 1024; n += 1) html += article(n);
  return html;
};
const listItems = (count: number) => `<ul>${Array.from({ length: count }, (_, n) => `<li title="Elemento ${n}" data-src="/l/${n}"></li>`).join('')}</ul>`;

const cases: [string, Recipe, string][] = [
  ['100 KB de artículos (página normal)', articleRecipe, articles(100)],
  ['500 KB de artículos', articleRecipe, articles(500)],
  ['2 MB de artículos (tope de descarga)', articleRecipe, articles(2000)],
  ['10 000 «li» con «li + li»', listRecipe, listItems(10_000)],
  ['19 000 «li» con «li + li» (peor caso probado)', listRecipe, listItems(19_000)],
  ['25 000 «li» (el tope de elementos corta antes)', listRecipe, listItems(25_000)],
];

const input = (html: string, recipe: Recipe): ExtractInput =>
  ({ html, recipe, finalUrl: page, maxTextChars: 8000, source, now: NOW, transport: 'collector' });

describe.skipIf(!process.env.MEDIR_RECETAS)('medición del plazo de las recetas', () => {
  it('imprime cuánto tarda cada página de ejemplo', () => {
    const limit = recipeTimeoutMs(0);
    const rows = cases.map(([name, recipe, html]) => {
      const runs: number[] = [];
      for (let i = 0; i < 5; i += 1) {
        const start = performance.now();
        extractRecipe(input(html, recipe));
        runs.push(performance.now() - start);
      }
      runs.sort((a, b) => a - b);
      const worst = runs.at(-1)!;
      return {
        caso: name,
        'tamaño KB': Math.round(html.length / 1024),
        'mediana ms': Math.round(runs[2]!),
        'peor ms': Math.round(worst),
        [`holgura ante ${limit} ms`]: `${(limit / Math.max(worst, 1)).toFixed(1)}×`,
      };
    });
    const columns = Object.keys(rows[0]!);
    const line = (cells: unknown[]) => `| ${cells.map(String).join(' | ')} |\n`;
    process.stdout.write(`\n${line(columns)}${line(columns.map(() => '---'))}${rows.map((row) => line(Object.values(row))).join('')}\n`);
  }, 120_000);
});
