/**
 * Ejecuta un trabajo en un Web Worker con tiempo límite (decisión del usuario, 2026-11-26). Un Web
 * Worker es un hilo aparte del navegador: si el HTML de la página hace lenta la extracción, la
 * ventana sigue respondiendo y el hilo se mata al vencer el plazo.
 *
 * Es la parte común de las recetas (recipe-runner.ts) y de la lectura de páginas sin feed
 * (page-runner.ts). Está aparte para que quien solo necesita el plazo (por ejemplo, la ventana de la
 * extensión) no arrastre el worker de las recetas.
 */
import type { ExtractInput, ExtractOutput } from './recipe-extract';

/**
 * Lo mínimo de un Worker que se usa. Permite probar el plazo con un worker falso.
 * Sirve a las recetas (por omisión) y a la lectura de páginas sin feed (page-runner.ts).
 */
export interface WorkerLike<Input = ExtractInput, Output = ExtractOutput> {
  onmessage: ((event: { data: Output }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
  /** El navegador no pudo leer la respuesta del hilo (por ejemplo, un dato que no se puede copiar). */
  onmessageerror: ((event: unknown) => void) | null;
  postMessage(message: Input): void;
  terminate(): void;
}

export class RecipeTimeoutError extends Error {
  constructor(readonly ms: number) {
    super(`La extracción tardó más de ${ms} ms.`);
    this.name = 'RecipeTimeoutError';
  }
}

/**
 * Plazo para extraer una página. Decisión (2026-11-26): fijo en 5 s. Es predecible (una fuente
 * hostil nunca hace esperar más) y sobra para lo legítimo: 100 KB se extraen en ~50 ms y el tope
 * de 20 000 elementos frena antes las páginas enormes. Se recibe el tamaño por si se revisa.
 */
export function recipeTimeoutMs(_htmlBytes: number): number {
  return 5000;
}

export function runInWorker<Input = ExtractInput, Output = ExtractOutput>(createWorker: () => WorkerLike<Input, Output>, input: Input, ms: number): Promise<Output> {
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
    // Sin esto, una respuesta ilegible dejaba esperando hasta que vencía el plazo y se contaba como tiempo agotado.
    worker.onmessageerror = () => finish(() => reject(new Error('El hilo de la receta devolvió una respuesta que no se pudo leer.')));
    worker.postMessage(input);
  });
}
