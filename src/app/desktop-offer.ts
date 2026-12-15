/**
 * La app de escritorio escucha lo que la extensión le ofrece (D123, ADR 0032). En una pestaña la oferta llega
 * por `window.postMessage` (`extension-listener.ts`); aquí llega por un evento de Tauri que dispara el
 * servidor local de la app (`src-tauri/src/extension_bridge.rs`). Lo que sigue es igual: la oferta se valida
 * con `parseOffer` y se entrega a `onOffer`, que la muestra como propuesta. Nada se agrega sin que la persona lo pulse.
 *
 * El servidor espera la respuesta de la ventana (2 s): `received`, `busy` o `invalid`. Si nadie escucha
 * (no hay un perfil abierto), no contesta y la extensión lo dice.
 */
import type { ExtensionOffer, ExtensionOfferResult } from '../contracts';
import { parseOffer } from '../bridge/protocol';

/** Lo que se usa de Tauri, pasado de fuera para probarlo sin Tauri. */
export interface DesktopBridge {
  /** Se suscribe a las ofertas (número y texto tal como llegó). Devuelve cómo darse de baja. */
  listen(onOffer: (id: number, body: string) => void): Promise<() => void>;
  /** Le dice al servidor qué contestó la ventana a esa oferta. */
  answer(id: number, result: 'received' | 'busy' | 'invalid'): Promise<void>;
}

/** El puente real. Tauri se carga solo cuando hace falta: la versión web no lo trae. */
export function tauriBridge(): DesktopBridge {
  return {
    async listen(onOffer) {
      const { listen } = await import('@tauri-apps/api/event');
      return listen<unknown>('oferta-extension', (event) => {
        const [id, body] = Array.isArray(event.payload) ? (event.payload as unknown[]) : [];
        if (typeof id === 'number' && typeof body === 'string') onOffer(id, body);
      });
    },
    async answer(id, result) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('responder_oferta', { id, resultado: result });
    },
  };
}

export function listenForDesktopOffers(onOffer: (offer: ExtensionOffer) => ExtensionOfferResult, bridge: DesktopBridge = tauriBridge()): () => void {
  let stopped = false;
  let unlisten: (() => void) | undefined;
  bridge
    .listen((id, body) => {
      // Lo que llega es entrada externa, igual que una página descargada: se lee con el mismo cuidado.
      let offer: ExtensionOffer | undefined;
      try {
        offer = parseOffer(JSON.parse(body));
      } catch {
        offer = undefined;
      }
      const result: ExtensionOfferResult = offer ? onOffer(offer) : { type: 'rejected', reason: 'invalid' };
      void bridge.answer(id, result.type === 'received' ? 'received' : result.reason).catch(() => undefined);
    })
    .then(
      (stop) => {
        // La pantalla pudo cerrarse mientras Tauri contestaba: entonces se da de baja de una vez.
        if (stopped) stop();
        else unlisten = stop;
      },
      () => undefined,
    );
  return () => {
    stopped = true;
    unlisten?.();
  };
}
