/**
 * Capa 6 (ADR 0031), lado de la app: leer una página con el navegador de la persona. Le pide a la
 * extensión, por el puente, que abra la página, espere a que su JavaScript la pinte y devuelva el
 * documento. Si no se puede, falla con un `TransportFailure` cuyo mensaje dice qué hacer.
 *
 * Antes de pedir la lectura se pregunta «¿estás ahí?»: sin extensión nadie contesta y esperar los 45 s
 * de una lectura sería una mala forma de enterarse.
 */
import type { ExtensionResponse, PageRenderer } from '../contracts';
import { t } from '../app/i18n';
import { TransportFailure } from '../collector/transport';
import { PING_TIMEOUT_MS, RENDER_TIMEOUT_MS, type BridgeWindow } from './protocol';
import { askExtension, type AskOptions } from './ask-extension';

export interface ExtensionRenderer extends PageRenderer {
  /** ¿Contesta la extensión? */
  available(): Promise<boolean>;
}

export interface RendererOptions {
  pingTimeoutMs?: number;
  renderTimeoutMs?: number;
  newId?: AskOptions['newId'];
}

export function makeExtensionRenderer(win: BridgeWindow, options: RendererOptions = {}): ExtensionRenderer {
  const { pingTimeoutMs = PING_TIMEOUT_MS, renderTimeoutMs = RENDER_TIMEOUT_MS, newId } = options;
  const ask = (request: Parameters<typeof askExtension>[0], timeoutMs: number) => askExtension(request, win, { timeoutMs, ...(newId ? { newId } : {}) });
  const isPong = (answer: ExtensionResponse | { type: 'silent' }) => answer.type === 'pong';
  // Una vez que contestó, se confía durante la vida de esta pestaña; si calla, se vuelve a preguntar la próxima vez.
  let alive = false;

  return {
    async available() {
      if (alive) return true;
      alive = isPong(await ask({ type: 'ping' }, pingTimeoutMs));
      return alive;
    },
    async render(url, renderOptions = {}) {
      if (!(await this.available())) throw new TransportFailure({ code: 'unavailable', url, message: t('feed.render.error.silent') });
      const answer = await ask({ type: 'render', url, ...(renderOptions.waitFor ? { waitFor: renderOptions.waitFor } : {}) }, renderTimeoutMs);
      if (answer.type === 'rendered') return { finalUrl: answer.finalUrl, html: answer.html };
      if (answer.type === 'error') throw new TransportFailure({ ...answer.error, url });
      // Contestó al «¿estás ahí?» y calló con la lectura: se pierde la confianza y se dice que tardó demasiado.
      alive = false;
      throw new TransportFailure({ code: 'timeout', url, message: t('feed.render.error.timeout') });
    },
  };
}
