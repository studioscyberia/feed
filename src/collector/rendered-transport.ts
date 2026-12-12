/**
 * Un transporte que lee con el navegador de la persona las páginas del sitio de una fuente (capa 6,
 * ADR 0031) y deja pasar todo lo demás al transporte de siempre. Como `seededTransport`, es un
 * envoltorio: el recolector y los conectores no cambian.
 *
 * - Se lee con el navegador solo una página del mismo origen que la fuente. robots.txt y cualquier otra
 *   cosa van por el transporte de base: la cortesía con el sitio se decide igual que sin navegador.
 * - Si el navegador acabó en **otro sitio** (una redirección que sale del origen), se contesta con una
 *   redirección, y quien pidió decide si la sigue, con las mismas reglas que sin navegador
 *   (`fetchPage`). Dentro del mismo sitio no se distingue una redirección del servidor de un cambio de
 *   ruta que hizo el JavaScript de la página, y se lee lo que el navegador muestra.
 * - Su `kind` es `extension`: lo que llega por aquí lo dejó el navegador de la persona, y así queda
 *   escrito en cada entrada.
 */
import type { FetchRequest, FetchResponse, PageRenderer, Transport } from '../contracts';

export interface RenderedTransportOptions {
  /** Selector que debe encontrarse en la página antes de leerla (la entrada de la receta), si se conoce. */
  waitFor?: string;
  /** Se llama antes de cada lectura, para contarla en el tope de peticiones de la corrida. */
  onRender?: (url: string) => void;
}

const encoder = new TextEncoder();

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return 'null';
  }
}

export function renderedTransport(base: Transport, renderer: PageRenderer, origin: string, options: RenderedTransportOptions = {}): Transport {
  return {
    kind: 'extension',
    available: () => base.available(),
    async fetch(req: FetchRequest): Promise<FetchResponse> {
      let page: URL;
      try {
        page = new URL(req.url);
      } catch {
        return base.fetch(req);
      }
      if ((req.method ?? 'GET') !== 'GET' || page.origin !== origin || page.pathname === '/robots.txt') return base.fetch(req);

      options.onRender?.(req.url);
      const { finalUrl, html } = await renderer.render(req.url, options.waitFor ? { waitFor: options.waitFor } : {});
      if (originOf(finalUrl) !== origin) {
        return { status: 302, headers: { location: finalUrl }, body: new Uint8Array(), finalUrl: req.url, notModified: false };
      }
      return { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body: encoder.encode(html), finalUrl, notModified: false };
    },
  };
}
