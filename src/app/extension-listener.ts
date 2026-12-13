/**
 * La app escucha lo que la extensión le ofrece (ADR 0029). El script puente de la extensión corre
 * dentro de esta misma pestaña y le habla a la página con `window.postMessage`. Solo se atiende lo
 * que cumple tres cosas: viene de esta misma ventana, tiene el origen de esta página y trae el sobre
 * de la extensión. Lo demás se ignora sin contestar.
 *
 * La app no actúa con lo que llega: lo entrega a `onOffer`, que lo muestra como propuesta.
 */
import type { ExtensionOffer, ExtensionOfferResult } from '../contracts';
import { FROM_APP, isOfferEnvelope, parseOffer, type BridgeWindow, type ResultEnvelope } from '../bridge/protocol';

export function listenForExtension(
  onOffer: (offer: ExtensionOffer) => ExtensionOfferResult,
  win: BridgeWindow = window,
): () => void {
  const listener = (event: MessageEvent) => {
    if (event.source !== (win as unknown) || event.origin !== win.location.origin) return;
    const envelope: unknown = event.data;
    if (!isOfferEnvelope(envelope)) return;
    const offer = parseOffer(envelope.offer);
    const result: ExtensionOfferResult = offer ? onOffer(offer) : { type: 'rejected', reason: 'invalid' };
    const reply: ResultEnvelope = { rz: FROM_APP, id: envelope.id, result };
    win.postMessage(reply, win.location.origin);
  };
  win.addEventListener('message', listener);
  return () => win.removeEventListener('message', listener);
}
