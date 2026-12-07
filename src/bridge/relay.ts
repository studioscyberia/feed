/**
 * Lado del script puente que corre dentro de la pestaña de la app (ADR 0029): toma lo que la ventana
 * de la extensión ofrece, se lo pasa a la página con `window.postMessage` y espera su respuesta.
 * La espera tiene plazo: si la app está bloqueada (no hay perfil abierto) nadie contesta, y la
 * extensión debe poder decírselo a la persona en lugar de quedarse colgada.
 */
import type { ExtensionOffer } from '../contracts';
import { BRIDGE_TIMEOUT_MS, FROM_EXTENSION, isResultEnvelope, parseResult, type BridgeAnswer, type BridgeWindow, type OfferEnvelope } from './protocol';

export interface RelayOptions {
  timeoutMs?: number;
  newId?: () => string;
}

export function relayOffer(offer: ExtensionOffer, win: BridgeWindow, options: RelayOptions = {}): Promise<BridgeAnswer> {
  const { timeoutMs = BRIDGE_TIMEOUT_MS, newId = () => crypto.randomUUID() } = options;
  return new Promise((resolve) => {
    const id = newId();
    const finish = (answer: BridgeAnswer) => {
      clearTimeout(timer);
      win.removeEventListener('message', onMessage);
      resolve(answer);
    };
    const onMessage = (event: MessageEvent) => {
      // Solo cuenta lo que contesta la propia página, a esta oferta y con la forma esperada.
      if (event.source !== (win as unknown) || event.origin !== win.location.origin) return;
      const data: unknown = event.data;
      if (!isResultEnvelope(data) || data.id !== id) return;
      finish(parseResult(data.result) ?? { type: 'rejected', reason: 'invalid' });
    };
    const timer = setTimeout(() => finish({ type: 'silent' }), timeoutMs);
    win.addEventListener('message', onMessage);
    const envelope: OfferEnvelope = { rz: FROM_EXTENSION, id, offer };
    win.postMessage(envelope, win.location.origin);
  });
}
