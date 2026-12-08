/**
 * ¿Servirá la receta cuando la app la ejecute? La receta se dedujo de la página tal como la ve el
 * navegador (con lo que pintó su JavaScript), pero la app descarga la página sin JavaScript. Aquí se
 * ejecuta la receta sobre esa descarga y se cuentan las entradas, para avisar antes de mandarla si en
 * la app saldría vacía. Es lo que hace útil esta extensión frente a escribir la receta a ojo.
 */
import type { NodeId } from '../contracts';
import type { Recipe } from '../collector/recipe-extract';
import { defaultRecipeRunner, RecipeTimeoutError, type RecipeRunner } from '../collector/recipe-runner';
import type { RawFetch } from '../bridge/snapshot';

export type Verdict =
  /** La app encontraría lo mismo (o casi). */
  | { kind: 'works'; total: number }
  /** La app encontraría bastantes menos entradas que el navegador. */
  | { kind: 'partial'; total: number; browser: number }
  /** La app no encontraría ninguna: la página se pinta con JavaScript, o el servidor entrega otra cosa. */
  | { kind: 'empty'; browser: number }
  /** No se pudo comparar. */
  | { kind: 'unknown'; reason: 'too-large' | 'status' | 'not-html' | 'failed' | 'timeout' | 'too-many-elements' };

const MAX_TEXT_CHARS = 8000;

export async function judgeRecipe(recipe: Recipe, browserTotal: number, raw: RawFetch, finalUrl: string, now: string, run: RecipeRunner = defaultRecipeRunner): Promise<Verdict> {
  if (!raw.ok) return { kind: 'unknown', reason: raw.reason };
  let result;
  try {
    result = await run({ html: raw.html, recipe, finalUrl, maxTextChars: MAX_TEXT_CHARS, source: 'comparacion' as NodeId, now, transport: 'collector' });
  } catch (error) {
    return { kind: 'unknown', reason: error instanceof RecipeTimeoutError ? 'timeout' : 'failed' };
  }
  if (!result.ok) return result.error === 'too-many-elements' ? { kind: 'unknown', reason: 'too-many-elements' } : { kind: 'empty', browser: browserTotal };
  const total = result.items.length;
  // Menos de dos no es una lista (mismo piso que la deducción); menos de la mitad es otra página.
  if (total < 2) return { kind: 'empty', browser: browserTotal };
  return total * 2 < browserTotal ? { kind: 'partial', total, browser: browserTotal } : { kind: 'works', total };
}
