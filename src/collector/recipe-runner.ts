/**
 * Ejecuta la extracción de una receta en un Web Worker con tiempo límite (decisión del usuario,
 * 2026-11-26). Un Web Worker es un hilo aparte del navegador: si el HTML de la página hace lenta
 * la extracción, la ventana sigue respondiendo y el hilo se mata al vencer el plazo.
 */
import { extractRecipe, type ExtractInput, type ExtractOutput } from './recipe-extract';

/** Lo mínimo de un Worker que se usa. Permite probar el plazo con un worker falso. */
export interface WorkerLike {
  onmessage: ((event: { data: ExtractOutput }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
  postMessage(message: ExtractInput): void;
  terminate(): void;
}

export type RecipeRunner = (input: ExtractInput) => Promise<ExtractOutput>;

export class RecipeTimeoutError extends Error {
  constructor(readonly ms: number) {
    super(`La extracción tardó más de ${ms} ms.`);
    this.name = 'RecipeTimeoutError';
  }
}

/**
 * Plazo para extraer una página de `htmlBytes` bytes (hasta 2 MB).
 */
export function recipeTimeoutMs(htmlBytes: number): number {
  // TODO(human): decide si el plazo es fijo o crece con el tamaño de la página.
  // Fijo (5 s) es predecible y corta igual a una página pequeña con un selector malo;
  // proporcional da más margen a páginas grandes legítimas, pero alarga el peor caso.
  void htmlBytes;
  return 5000;
}

export function runInWorker(createWorker: () => WorkerLike, input: ExtractInput, ms: number): Promise<ExtractOutput> {
  return new Promise((resolve, reject) => {
    const worker = createWorker();
    let settled = false;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      action();
    };
    const timer = setTimeout(() => finish(() => reject(new RecipeTimeoutError(ms))), ms);
    worker.onmessage = (event) => finish(() => resolve(event.data));
    worker.onerror = (event) => finish(() => reject(new Error(event.message || 'El hilo de la receta falló.')));
    worker.postMessage(input);
  });
}

/**
 * En la app (navegador o Tauri) usa un Worker; en Node (pruebas, terminal) no hay Worker del
 * navegador y la extracción corre directa.
 */
export const defaultRecipeRunner: RecipeRunner = (input) => {
  if (typeof Worker === 'undefined') return Promise.resolve(extractRecipe(input));
  const create = () => new Worker(new URL('./recipe.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;
  return runInWorker(create, input, recipeTimeoutMs(input.html.length));
};
