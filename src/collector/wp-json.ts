/** Conector para la API pública de WordPress (D58; ADR 0007). */
import { SCHEMA_VERSION, type CollectContext, type Connector, type FetchResponse, type NodeId, type SedimentItem } from '../contracts';
import { absolute, checkHttpStatus, FeedParseError, feedRequest, firstContentImage, imageRef, itemKey, publicFeedUrl } from './feed-common';
import type { FeedCollectResult } from './feed-xml';
import { clip, htmlToText, titleToText } from './text';
import { RequestBudgetFailure, TransportFailure } from './transport';

const decoder = new TextDecoder('utf-8');
const LEGACY_POSTS_FIELDS = 'id,date_gmt,link,title,excerpt,_links,_embedded';
const LEGACY_POSTS_QUERY = 'per_page=20&_embed=wp:featuredmedia&_fields=' + LEGACY_POSTS_FIELDS;
const POSTS_QUERY = LEGACY_POSTS_QUERY.replace(',_links,', ',content,_links,');
const CONTENT_RETRY_MS = 7 * 24 * 60 * 60 * 1000;

export function wpPostsUrl(api: URL): string {
  const path = api.pathname.endsWith('/') ? api.pathname : `${api.pathname}/`;
  const endpoint = new URL(api);
  endpoint.pathname = `${path}wp/v2/posts`;
  endpoint.search = POSTS_QUERY;
  endpoint.hash = '';
  return endpoint.href;
}

function field(value: unknown, key: string): unknown {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function boundedString(value: unknown, max: number): string {
  return typeof value === 'string' && value.length <= max ? value.trim() : '';
}

function publishedUtc(value: unknown): string | undefined {
  const date = boundedString(value, 24);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z?$/.test(date)) return undefined;
  const utc = date.replace(/Z$/, '');
  const parsed = new Date(`${utc}Z`);
  if (Number.isNaN(parsed.getTime())) return undefined;
  // Date puede normalizar un día inexistente al mes siguiente.
  const iso = parsed.toISOString();
  return iso.slice(0, 19) === utc ? iso : undefined;
}

function postItem(source: NodeId, ctx: CollectContext, post: unknown, includeContent: boolean): SedimentItem | undefined {
  const id = field(post, 'id');
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) return undefined;
  const url = absolute(boundedString(field(post, 'link'), 4096));
  const renderedTitle = field(field(post, 'title'), 'rendered');
  const title = typeof renderedTitle === 'string' && renderedTitle.length <= 16_000 ? titleToText(renderedTitle) : '';
  if (!url || !title) return undefined;

  // Acota el marcado antes de convertirlo. Un campo opcional excesivo se omite.
  const excerpt = boundedString(field(field(post, 'excerpt'), 'rendered'), 16_000);
  const summary = clip(htmlToText(excerpt), 500);
  const published = publishedUtc(field(post, 'date_gmt'));
  const media = field(field(post, '_embedded'), 'wp:featuredmedia');
  const featured = Array.isArray(media) ? imageRef(boundedString(field(media[0], 'source_url'), 4096)) : undefined;
  const image = featured ?? (includeContent
    ? firstContentImage(boundedString(field(field(post, 'content'), 'rendered'), 2_000_000), url)
    : undefined);
  return {
    v: SCHEMA_VERSION,
    key: itemKey(source, `wp:${id}`),
    source,
    url,
    title: clip(title, 300),
    ...(summary ? { summary } : {}),
    ...(published ? { published } : {}),
    ...(image ? { media: [image] } : {}),
    retrieved: ctx.now,
    transport: ctx.transport.kind,
  };
}

function parsePosts(body: Uint8Array): unknown[] {
  let posts: unknown;
  try {
    posts = JSON.parse(decoder.decode(body));
  } catch {
    throw new FeedParseError('El JSON de WordPress no es válido.');
  }
  if (!Array.isArray(posts)) throw new FeedParseError('La API de WordPress no devolvió una lista de entradas.');
  return posts;
}

function requirePublicUrl(url: string): URL {
  const parsed = publicFeedUrl(url);
  if (!parsed) {
    throw new TransportFailure({ code: 'blocked', url, message: 'La app bloqueó esta dirección por seguridad.' });
  }
  return parsed;
}

function reducedPostsUrl(endpoint: URL): string {
  const reduced = new URL(endpoint);
  if (reduced.search === '?' + POSTS_QUERY) {
    reduced.search = LEGACY_POSTS_QUERY;
  } else {
    const fields = reduced.searchParams.getAll('_fields');
    if (fields.length !== 1 || fields[0] !== LEGACY_POSTS_FIELDS) {
      reduced.searchParams.set('_fields', LEGACY_POSTS_FIELDS);
    }
  }
  return reduced.href;
}

function retryTimestamp(value: unknown): number {
  if (typeof value !== 'string') return NaN;
  const iso = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  return iso && publishedUtc(iso[1]) ? Date.parse(value) : NaN;
}

export const wpJson = {
  id: 'wp-json',
  kinds: ['feed'],
  async collect(source, ctx): Promise<FeedCollectResult> {
    const endpoint = requirePublicUrl(source.url);
    const legacy = endpoint.pathname.endsWith('/wp/v2/posts') && endpoint.search === `?${LEGACY_POSTS_QUERY}`;
    const standardQuery = legacy || endpoint.search === `?${POSTS_QUERY}`;
    const previousRetry = source.params?.wpContentRetryAfter;
    const retryAt = retryTimestamp(previousRetry);
    const now = Date.parse(ctx.now);
    let includeContent = !(now < retryAt);
    if (legacy) endpoint.search = POSTS_QUERY;
    const reduced = reducedPostsUrl(endpoint);
    let url = includeContent ? (legacy ? endpoint.href : source.url) : reduced;
    let nextRetry: string | null | undefined = includeContent && previousRetry !== undefined ? null : undefined;
    let res: FetchResponse;
    try {
      // Los validadores guardados corresponden a la variante anterior de la consulta.
      const validatorUrl = Number.isFinite(retryAt) ? reduced : source.url;
      res = await ctx.transport.fetch(feedRequest(url, url === validatorUrl ? ctx.state : undefined));
    } catch (error) {
      if (error instanceof RequestBudgetFailure) error.preserveSourceState = true;
      if (!(error instanceof TransportFailure) || error.error.code !== 'too-large') throw error;
      if (!includeContent) {
        error.preserveSourceState = true;
        throw error;
      }
      const fields = endpoint.searchParams.get('_fields')?.trim();
      if (fields && !fields.split(',').some((field) => /^content(?:\.|$)/.test(field.trim()))) throw error;
      if (reduced === url) throw error;
      url = reduced;
      includeContent = false;
      nextRetry = new Date(now + CONTENT_RETRY_MS).toISOString();
      try {
        res = await ctx.transport.fetch(feedRequest(url));
      } catch (retryError) {
        if (retryError instanceof TransportFailure && (retryError instanceof RequestBudgetFailure || retryError.error.code === 'too-large')) {
          retryError.preserveSourceState = true;
        }
        throw retryError;
      }
    }
    requirePublicUrl(res.finalUrl || url);
    if (res.notModified) return { items: [], state: ctx.state };
    checkHttpStatus(res.status);
    if (res.status < 200 || res.status >= 300) throw new FeedParseError('La API de WordPress no devolvió una respuesta completa.');
    const items = new Map<string, SedimentItem>();
    for (const post of parsePosts(res.body)) {
      const item = postItem(source.id, ctx, post, includeContent);
      if (item && !items.has(item.key)) items.set(item.key, item);
    }
    const state = { ...ctx.state };
    delete state.etag;
    delete state.lastModified;
    if (res.headers.etag) state.etag = res.headers.etag;
    if (res.headers['last-modified']) state.lastModified = res.headers['last-modified'];
    return {
      items: [...items.values()],
      state,
      // Para una consulta personalizada, la URL original permite recuperar sus campos al vencer el plazo.
      ...(standardQuery && url !== source.url ? { discoveredUrl: url } : {}),
      ...(nextRetry !== undefined ? { wpContentRetryAfter: nextRetry } : {}),
    };
  },
} satisfies Connector;
