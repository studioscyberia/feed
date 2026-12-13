/**
 * Lado de la app del camino contrario al de las ofertas (ADR 0031): la app le pide algo a la extensión.
 * Se escribe un sobre en la propia ventana; el script puente de la extensión, que corre en esta misma
 * pestaña, lo recoge y contesta con otro sobre. Solo cuenta lo que viene de esta ventana, con el
 * origen de esta página, con la marca de la extensión y con el número de esta pregunta.
 *
 * La espera tiene plazo: sin extensión instalada, o con la pestaña abierta antes de instalarla,
 * nadie contesta, y la app debe poder decírselo a la persona en vez de quedarse esperando.
 */
import type { ExtensionRequest } from '../contracts';
import { FROM_APP, isResponseEnvelope, parseResponse, type AppAnswer, type BridgeWindow, type RequestEnvelope } from './protocol';

export interface AskOptions {
  timeoutMs: number;
  newId?: () => string;
}

export function askExtension(request: ExtensionRequest, win: BridgeWindow, options: AskOptions): Promise<AppAnswer> {
  const { timeoutMs, newId = () => crypto.randomUUID() } = options;
  return new Promise((resolve) => {
    const id = newId();
    const finish = (answer: AppAnswer) => {
      clearTimeout(timer);
      win.removeEventListener('message', onMessage);
      resolve(answer);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== (win as unknown) || event.origin !== win.location.origin) return;
      const data: unknown = event.data;
      if (!isResponseEnvelope(data) || data.id !== id) return;
      // Una respuesta con forma rara no es una respuesta: se cuenta como silencio.
      finish(parseResponse(data.response) ?? { type: 'silent' });
    };
    const timer = setTimeout(() => finish({ type: 'silent' }), timeoutMs);
    win.addEventListener('message', onMessage);
    const envelope: RequestEnvelope = { rz: FROM_APP, id, request };
    win.postMessage(envelope, win.location.origin);
  });
}
