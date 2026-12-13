/**
 * Un transporte que, para una sola dirección, contesta con la página que la extensión ya leyó en la
 * pestaña de la persona, y para todo lo demás (robots.txt, feeds probables) usa el transporte de
 * siempre. Así la primera lectura de un sitio ofrecido pasa por el recolector sin cambiarlo:
 * descubre feeds con el HTML de la pestaña y, si no hay feed, lo lee con las capas 2 y 3 (ADR 0028).
 *
 * Sirve una sola vez: las actualizaciones siguientes descargan la página como cualquier otra fuente.
 * Conserva el `kind` del transporte de base: las fuentes declaran con qué transportes se leen
 * (`SourceNode.transports`) y esta lectura no cambia eso.
 */
import type { FetchRequest, FetchResponse, Transport } from '../contracts';
import { sameAddress } from './protocol';

export interface Seed {
  url: string;
  html: string;
}

export function seededTransport(base: Transport, seed: Seed): Transport {
  const body = new TextEncoder().encode(seed.html);
  let pending = true;
  return {
    kind: base.kind,
    available: () => base.available(),
    async fetch(req: FetchRequest): Promise<FetchResponse> {
      if (pending && sameAddress(req.url, seed.url)) {
        pending = false;
        return {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
          body,
          finalUrl: new URL(seed.url).href,
          notModified: false,
        };
      }
      return base.fetch(req);
    },
  };
}
