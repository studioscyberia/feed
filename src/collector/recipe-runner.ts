/**
 * Ejecuta la extracción de una receta en un Web Worker con tiempo límite (decisión del usuario,
 * 2026-11-26). El mecanismo del hilo y del plazo está en worker-run.ts.
 */
import { extractRecipe, type ExtractInput, type ExtractOutput } from './recipe-extract';
import { recipeTimeoutMs, runInWorker, type WorkerLike } from './worker-run';

export { RecipeTimeoutError, recipeTimeoutMs, runInWorker, type WorkerLike } from './worker-run';

export type RecipeRunner = (input: ExtractInput) => Promise<ExtractOutput>;

/**
 * En la app (navegador o Tauri) usa un Worker; en Node (pruebas, terminal) no hay Worker del
 * navegador y la extracción corre directa.
 */
export const defaultRecipeRunner: RecipeRunner = (input) => {
  if (typeof Worker === 'undefined') return Promise.resolve(extractRecipe(input));
  const create = () => new Worker(new URL('./recipe.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;
  return runInWorker(create, input, recipeTimeoutMs(input.html.length));
};
