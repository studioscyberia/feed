/**
 * Qué se ve en la pestaña de la persona, con las mismas capas que usa la app (ADR 0028):
 * capa 1, el feed que la página anuncia; capas 2 y 3, lo que se lee en la propia página.
 * Es lo que muestra la ventana de la extensión antes de ofrecerle el sitio a la app, y por eso usa
 * el mismo código y la misma foto de la página: lo que se ve aquí es lo que la app leerá.
 *
 * Sin red: descubrir un feed es mirar los `<link rel="alternate">` de la página; descargarlo y
 * leerlo lo hace la app, con su transporte y su robots.txt.
 */
import type { NodeId } from '../contracts';
import { discoverFeedLinks, isCommentsFeed, pickDiscoveredFeed } from '../collector/feed-xml';
import type { PageVia } from '../collector/page-common';
import { defaultPageRunner, type PageRunner } from '../collector/page-runner';
import { RecipeTimeoutError } from '../collector/worker-run';
import { MAX_OFFER_BYTES } from './protocol';

export interface TabPage {
  url: string;
  html: string;
}

export interface PreviewEntry {
  title: string;
  url?: string;
  published?: string;
}

export type SiteReading =
  | { kind: 'feed'; feed: { url: string; title?: string } }
  | { kind: 'page'; via: PageVia; entries: PreviewEntry[]; total: number; title?: string }
  | { kind: 'nothing' }
  | { kind: 'too-large' }
  | { kind: 'failed'; reason: 'too-many-elements' | 'timeout' | 'worker'; detail?: string };

/** Cuántas entradas se enseñan de adelanto. */
export const PREVIEW_ENTRIES = 5;
// Mismo tope de texto que el recolector: la ventana no guarda nada, pero así se lee lo mismo que lee la app.
const MAX_TEXT_CHARS = 8000;

export async function readSite(page: TabPage, run: PageRunner = defaultPageRunner, now: Date = new Date()): Promise<SiteReading> {
  if (page.html.length > MAX_OFFER_BYTES || new TextEncoder().encode(page.html).byteLength > MAX_OFFER_BYTES) return { kind: 'too-large' };

  // Capa 1: como en la app, un feed anunciado manda sobre leer la página (y los de comentarios no cuentan).
  const announced = discoverFeedLinks(page.html, page.url).filter((feed) => !isCommentsFeed(feed));
  const chosen = pickDiscoveredFeed(announced);
  if (chosen) {
    const feed = announced.find((candidate) => candidate.url === chosen);
    return { kind: 'feed', feed: { url: chosen, ...(feed?.title ? { title: feed.title } : {}) } };
  }

  let result;
  try {
    result = await run({ html: page.html, finalUrl: page.url, maxTextChars: MAX_TEXT_CHARS, source: 'vista-previa' as NodeId, now: now.toISOString(), transport: 'extension' });
  } catch (error) {
    if (error instanceof RecipeTimeoutError) return { kind: 'failed', reason: 'timeout' };
    return { kind: 'failed', reason: 'worker', detail: error instanceof Error ? error.message : String(error) };
  }
  if (!result.ok) return result.error === 'too-many-elements' ? { kind: 'failed', reason: 'too-many-elements' } : { kind: 'nothing' };
  return {
    kind: 'page',
    via: result.via,
    total: result.items.length,
    ...(result.title ? { title: result.title } : {}),
    entries: result.items.slice(0, PREVIEW_ENTRIES).map((item) => ({
      title: item.title ?? item.url ?? '',
      ...(item.url ? { url: item.url } : {}),
      ...(item.published ? { published: item.published } : {}),
    })),
  };
}
