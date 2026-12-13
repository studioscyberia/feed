/// <reference lib="webworker" />
/** Hilo aparte: recibe un HTML y devuelve las entradas que se leen sin feed. No toca la red ni la interfaz. */
import { extractPage, type PageInput } from './page-extract';

self.onmessage = (event: MessageEvent<PageInput>) => {
  self.postMessage(extractPage(event.data));
};
