/**
 * Ejecuta la deducción de una receta (recipe-infer.ts) en un Web Worker con el mismo plazo que las
 * recetas y la lectura de páginas (D112: 5 s fijos). Una página hostil que vuelva lenta la deducción
 * no congela la ventana de la extensión: el hilo se mata al vencer el plazo.
 */
import { inferRecipe, type InferInput, type InferOutput } from './recipe-infer';
import { recipeTimeoutMs, runInWorker, type WorkerLike } from './worker-run';

export type InferRunner = (input: InferInput) => Promise<InferOutput>;

/** En el navegador usa un Worker; en Node (pruebas) la deducción corre directa. */
export const defaultInferRunner: InferRunner = (input) => {
  if (typeof Worker === 'undefined') return Promise.resolve(inferRecipe(input));
  const create = () => new Worker(new URL('./recipe-infer.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike<InferInput, InferOutput>;
  return runInWorker(create, input, recipeTimeoutMs(input.html.length));
};
