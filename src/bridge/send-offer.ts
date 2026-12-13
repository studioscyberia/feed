/**
 * La ventana de la extensión le ofrece el sitio a la pestaña de la app (ADR 0029).
 *
 * Solo se le habla a pestañas cuyo origen es exactamente el de la instancia que la persona
 * configuró (`isInstanceOrigin`): otro programa suyo en otro puerto de `localhost` no recibe nada.
 * Se busca una pestaña ya abierta en lugar de abrir otra porque la app guarda desde una sola
 * pestaña (D114): una segunda abriría sin guardado y lo agregado ahí se perdería.
 */
import {
  FROM_EXTENSION, LOCAL_PATTERNS, isInstanceOrigin, parseAnswer,
  type PopupToBridge,
} from './protocol';
import type { ExtensionOffer } from '../contracts';

export interface TabInfo {
  id?: number | undefined;
  url?: string | undefined;
}

/** Lo que se usa del navegador, pasado de fuera para probarlo sin navegador. */
export interface OfferApi {
  queryTabs(patterns: readonly string[]): Promise<TabInfo[]>;
  /** Le manda un mensaje al script puente de esa pestaña. Falla si la pestaña no tiene puente. */
  sendToTab(tabId: number, message: PopupToBridge): Promise<unknown>;
  /** Pone la pestaña al frente. */
  show(tab: TabInfo): Promise<void>;
}

/**
 * - `received`: la app lo mostró como propuesta.
 * - `no-app`: no hay una pestaña de la instancia con el puente (cerrada, o abierta antes de instalar la extensión).
 * - `silent`: hay pestaña pero la app no contestó (perfil bloqueado).
 * - `busy`: la app está ocupada; `invalid`: la app no aceptó la oferta.
 */
export type OfferOutcome = 'received' | 'no-app' | 'silent' | 'busy' | 'invalid';

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return 'null';
  }
}

export async function sendOffer(api: OfferApi, instance: string, offer: ExtensionOffer): Promise<OfferOutcome> {
  const tabs = (await api.queryTabs(LOCAL_PATTERNS)).filter((tab) => tab.id !== undefined && tab.url !== undefined && isInstanceOrigin(originOf(tab.url), instance));
  let outcome: OfferOutcome = 'no-app';
  for (const tab of tabs) {
    let answer;
    try {
      answer = parseAnswer(await api.sendToTab(tab.id!, { rz: FROM_EXTENSION, type: 'offer', offer }));
    } catch {
      continue; // la pestaña no tiene el puente
    }
    if (!answer) continue;
    if (answer.type === 'received') {
      await api.show(tab).catch(() => undefined);
      return 'received';
    }
    outcome = answer.type === 'silent' ? 'silent' : answer.reason;
  }
  return outcome;
}
