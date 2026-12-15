/// <reference lib="webworker" />
/** Hilo aparte: recibe un HTML con una entrada señalada y devuelve la receta que se deduce. No toca la red ni la interfaz. */
import { inferRecipe, type InferInput } from './recipe-infer';

self.onmessage = (event: MessageEvent<InferInput>) => {
  self.postMessage(inferRecipe(event.data));
};
