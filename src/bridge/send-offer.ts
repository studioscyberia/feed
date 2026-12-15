/**
 * La ventana de la extensión le ofrece el sitio a la app (ADR 0029): a la app de escritorio, por su
 * puerta local (D123, ADR 0032), o a la pestaña de la app web.
 *
 * Primero se prueba la app de escritorio; si no está abierta, se busca la pestaña. Solo se le habla a pestañas cuyo origen es exactamente el de la instancia que la persona
 * configuró (`isInstanceOrigin`): otro programa suyo en otro puerto de `localhost` no recibe nada.
 * Se busca una pestaña ya abierta en lugar de abrir otra porque la app guarda desde una sola
 * pestaña (D114): una segunda abriría sin guardado y lo agregado ahí se perdería.
 */
import {
  DESKTOP_PORTS, FROM_EXTENSION, LOCAL_PATTERNS, isInstanceOrigin, parseAnswer, parseHello,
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
  /**
   * Llama a la app de escritorio en ese puerto y devuelve el JSON que contestó (`askDesktop` de `desktop.ts`).
   * Falla si nadie contesta. Sin esto, solo se busca la pestaña de la app web.
   */
  askDesktop?(port: number, path: '/hola' | '/oferta', body: string): Promise<unknown>;
}

/**
 * - `received`: la app lo mostró como propuesta.
 * - `no-app`: ni la app de escritorio está abierta ni hay una pestaña de la instancia con el puente (cerrada, o abierta antes de instalar la extensión).
 * - `silent`: la app está abierta pero no contestó (perfil bloqueado).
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

/**
 * La app de escritorio, si está abierta. Se le pregunta «¿quién eres?» a todos los puertos a la vez (en este
 * equipo, un puerto sin nadie falla al instante) y la oferta solo va a quien contesta que es la app.
 * `undefined` es «no hay app de escritorio»; si la hay pero calla o falla a mitad, es `silent`.
 */
async function offerToDesktop(api: OfferApi, offer: ExtensionOffer): Promise<OfferOutcome | undefined> {
  const { askDesktop } = api;
  if (!askDesktop) return undefined;
  const hellos = await Promise.all(DESKTOP_PORTS.map((port) => askDesktop(port, '/hola', '').then((reply) => parseHello(reply), () => false)));
  const index = hellos.indexOf(true);
  if (index < 0) return undefined;
  try {
    const answer = parseAnswer(await askDesktop(DESKTOP_PORTS[index]!, '/oferta', JSON.stringify(offer)));
    if (!answer) return 'invalid';
    return answer.type === 'received' ? 'received' : answer.type === 'silent' ? 'silent' : answer.reason;
  } catch {
    return 'silent';
  }
}

/** La pestaña de la app web, si está abierta con el puente. */
async function offerToTabs(api: OfferApi, instance: string, offer: ExtensionOffer): Promise<OfferOutcome> {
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

export async function sendOffer(api: OfferApi, instance: string, offer: ExtensionOffer): Promise<OfferOutcome> {
  const desktop = await offerToDesktop(api, offer);
  if (desktop === 'received') return desktop; // la app de escritorio se pone sola al frente
  const tabs = await offerToTabs(api, instance, offer);
  // Si la de escritorio está abierta pero no aceptó, eso dice más que «no hay app» de las pestañas.
  return tabs === 'no-app' ? (desktop ?? tabs) : tabs;
}
