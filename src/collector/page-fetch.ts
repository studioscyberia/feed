/**
 * Descarga de una página HTML para leerla sin feed: la comparten las recetas (recipe.ts) y la
 * lectura automática (page-auto.ts), para que las dos respeten lo mismo.
 *
 * - Antes de pedir la página se lee robots.txt; si la prohíbe, no se pide (ROBOTS_AGENT).
 * - Las redirecciones no las sigue el transporte: se miran aquí, una por una. Solo se acepta seguir
 *   una que se quede en el mismo sitio (el mismo origen), porque robots.txt solo se leyó de ese.
 * - Solo direcciones públicas, y un tope de tamaño.
 */
import type { CollectContext } from '../contracts';
import { checkHttpStatus, feedRequest, publicFeedUrl } from './feed-common';
import { fetchRobots, robotsPolicyAllows, ROBOTS_AGENT } from './robots';
import { TransportFailure, type FetchRequestWithRedirect } from './transport';
import { t } from '../app/i18n';

export interface PageFetchOptions {
  /** Cuántas redirecciones dentro del mismo sitio se siguen. Las recetas no siguen ninguna. */
  maxRedirects: number;
  robotsMessage: (host: string) => string;
  redirectMessage: (to: URL | undefined) => string;
}

const decoder = new TextDecoder();

export async function fetchPage(ctx: CollectContext, start: URL, options: PageFetchOptions): Promise<{ html: string; finalUrl: string }> {
  const policy = await fetchRobots(ctx.transport, start, ROBOTS_AGENT);
  let page = start;
  for (let redirects = 0; ; redirects += 1) {
    const blocked = (message: string) => new TransportFailure({ code: 'blocked', url: page.href, message });
    if (!robotsPolicyAllows(policy, page, ROBOTS_AGENT)) throw blocked(options.robotsMessage(page.host));
    const request: FetchRequestWithRedirect = { ...feedRequest(page.href), headers: { 'User-Agent': ROBOTS_AGENT }, redirect: 'manual' };
    const response = await ctx.transport.fetch(request);
    checkHttpStatus(response.status);
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.location?.trim();
      const next = location ? publicFeedUrl(location, page.href) : undefined;
      if (redirects >= options.maxRedirects || !next || next.origin !== page.origin) throw blocked(options.redirectMessage(next));
      page = next;
      continue;
    }
    if (!publicFeedUrl(response.finalUrl)) throw blocked(t('feed.recipe.error.public-address'));
    if (response.body.byteLength > request.maxBytes) {
      throw new TransportFailure({ code: 'too-large', url: page.href, message: t('feed.recipe.error.page-size') });
    }
    return { html: decoder.decode(response.body), finalUrl: response.finalUrl };
  }
}
