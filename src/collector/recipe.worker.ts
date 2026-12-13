/// <reference lib="webworker" />
/** Hilo aparte: recibe un HTML y una receta, y devuelve las entradas. No toca la red ni la interfaz. */
import { extractRecipe, type ExtractInput } from './recipe-extract';

self.onmessage = (event: MessageEvent<ExtractInput>) => {
  self.postMessage(extractRecipe(event.data));
};
