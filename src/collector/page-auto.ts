/**
 * Lectura automática de una página sin feed (ADR 0028). Cuando se agrega una dirección y la capa 1
 * (feed-xml.ts) no encuentra ningún feed, la propia página se lee con las capas 2 y 3
 * (page-extract.ts): datos estructurados primero, lectura genérica después. La fuente pasa a usar el
 * conector `page-auto`, que en cada actualización vuelve a descargar la página y a leerla.
 *
 * Una receta (recipe.ts) sigue mandando donde la hay: es una fuente aparte que la persona escribió a
 * propósito. Esto solo ocurre con una dirección que nadie describió, y las dos comparten la descarga
 * respetuosa (page-fetch.ts: robots.txt, redirecciones, tamaño) y el hilo con plazo (recipe-runner.ts).
 */
import type { CollectContext, Connector, SourceNode } from '../contracts';
import { t } from '../app/i18n';
import { FeedParseError, publicFeedUrl } from './feed-common';
import { feedXml, NoFeedFoundError, type FeedCollectResult } from './feed-xml';
import { entryUrl } from './page-common';
import { MAX_ELEMENTS } from './recipe-extract';
import { fetchPage } from './page-fetch';
import { defaultPageRunner, type PageRunner } from './page-runner';
import { RecipeTimeoutError } from './recipe-runner';
import { fetchRobots, robotsPolicyAllows, ROBOTS_AGENT, type RobotsPolicy } from './robots';
import { TransportFailure } from './transport';

/** Redirecciones dentro del mismo sitio que se siguen al volver a leer la página (http→https, `/` → `/es/`). */
const MAX_PAGE_REDIRECTS = 3;

export interface PageAuto {
  /** El conector de una fuente que ya se sabe que se lee sin feed. */
  connector: Connector;
  /** Lee una página que `feed-xml` ya descargó y la convierte en el destino de la fuente. */
  adopt(source: SourceNode, ctx: CollectContext, html: string, finalUrl: string, robots?: RobotsPolicy): Promise<FeedCollectResult>;
}

export function makePageAuto(run: PageRunner = defaultPageRunner): PageAuto {
  async function read(source: SourceNode, ctx: CollectContext, html: string, finalUrl: string, firstTime: boolean): Promise<FeedCollectResult> {
    let result;
    try {
      result = await run({ html, finalUrl, maxTextChars: ctx.maxTextChars, source: source.id, now: ctx.now, transport: ctx.transport.kind });
    } catch (error) {
      if (error instanceof RecipeTimeoutError) throw new FeedParseError(t('feed.page.error.timeout', { seconds: Math.round(error.ms / 1000) }), 'timeout');
      throw new FeedParseError(t('feed.page.error.worker', { detail: error instanceof Error ? error.message : String(error) }), 'unavailable');
    }
    if (!result.ok && result.error === 'too-many-elements') {
      throw new FeedParseError(t('feed.page.error.too-many-elements', { max: MAX_ELEMENTS.toLocaleString('es') }));
    }
    if (!result.ok) throw new FeedParseError(t(firstTime ? 'feed.page.error.none-found' : 'feed.page.error.no-entries'));
    return { items: result.items, state: ctx.state, ...(result.title ? { title: result.title } : {}) };
  }

  const connector: Connector = {
    id: 'page-auto',
    kinds: ['page'],
    async collect(source, ctx) {
      const start = publicFeedUrl(source.url);
      if (!start) throw new FeedParseError(t('feed.recipe.error.public-address'));
      const { html, finalUrl } = await fetchPage(ctx, start, {
        maxRedirects: MAX_PAGE_REDIRECTS,
        robotsMessage: (host) => t('feed.page.error.robots-again', { host }),
        redirectMessage: (to) => t('feed.page.error.redirect', { host: to?.host ?? '?' }),
      });
      return read(source, ctx, html, finalUrl, false);
    },
  };

  return {
    connector,
    async adopt(source, ctx, html, finalUrl, robots) {
      const page = publicFeedUrl(finalUrl);
      if (!page) throw new FeedParseError(t('feed.page.error.none-found'));
      // La página ya está descargada, pero leerla por su contenido sí pide permiso a robots.txt.
      if (!robotsPolicyAllows(robots ?? await fetchRobots(ctx.transport, page, ROBOTS_AGENT), page, ROBOTS_AGENT)) {
        throw new TransportFailure({ code: 'blocked', url: page.href, message: t('feed.page.error.robots', { host: page.host }) });
      }
      const result = await read(source, ctx, html, page.href, true);
      // La dirección se guarda ya limpia y final: dos fuentes que acaban en la misma página se reconocen como una.
      return { ...result, discoveredUrl: entryUrl(page.href, page.href) ?? page.href, discoveredConnector: connector.id, discoveredKind: 'page' };
    },
  };
}

const auto = makePageAuto();
export const pageAuto = auto.connector;

/**
 * El conector de una dirección recién agregada: primero la capa 1 (`feed-xml`); si no hay ningún feed,
 * la lectura de la página. Conserva el id `feed-xml`, que es el que llevan las fuentes al nacer.
 */
export function withPageFallback(feed: Connector, page: Pick<PageAuto, 'adopt'>): Connector {
  return {
    ...feed,
    async collect(source, ctx) {
      try {
        return await feed.collect(source, ctx);
      } catch (error) {
        if (!(error instanceof NoFeedFoundError)) throw error;
        return page.adopt(source, ctx, error.html, error.finalUrl, error.robots);
      }
    },
  };
}

export const feedOrPage = withPageFallback(feedXml, auto);
