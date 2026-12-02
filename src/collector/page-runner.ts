/**
 * Ejecuta la lectura de una página sin feed en un Web Worker con el mismo plazo que las recetas
 * (D112: 5 s fijos). Comparte con ellas el mecanismo (`runInWorker`) para que un HTML hostil que
 * vuelva lenta la lectura no congele la ventana ni se escape del plazo.
 */
import { extractPage, type PageInput, type PageOutput } from './page-extract';
import { recipeTimeoutMs, runInWorker, type WorkerLike } from './recipe-runner';

export type PageRunner = (input: PageInput) => Promise<PageOutput>;

/**
 * En la app (navegador o Tauri) usa un Worker; en Node (pruebas, terminal) no hay Worker del
 * navegador y la lectura corre directa.
 */
export const defaultPageRunner: PageRunner = (input) => {
  if (typeof Worker === 'undefined') return Promise.resolve(extractPage(input));
  const create = () => new Worker(new URL('./page.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike<PageInput, PageOutput>;
  return runInWorker(create, input, recipeTimeoutMs(input.html.length));
};
