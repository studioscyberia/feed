/** Conector para la API pública de WordPress (D58; ADR 0007). */
import { SCHEMA_VERSION, type CollectContext, type Connector, type NodeId, type SedimentItem } from '../contracts';
import { absolute, checkHttpStatus, FeedParseError, feedRequest, imageRef, itemKey, publicFeedUrl } from './feed-common';
import { clip, decodeEntities, htmlToText } from './text';
import { TransportFailure } from './transport';

const decoder = new TextDecoder('utf-8');
const POSTS_QUERY = 'per_page=20&_embed=wp:featuredmedia&_fields=id,date_gmt,link,title,excerpt,_links,_embedded';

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

function postItem(source: NodeId, ctx: CollectContext, post: unknown): SedimentItem | undefined {
  const id = field(post, 'id');
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) return undefined;
  const url = absolute(boundedString(field(post, 'link'), 4096));
  const title = decodeEntities(htmlToText(boundedString(field(field(post, 'title'), 'rendered'), 16_000))).trim();
  if (!url || !title) return undefined;

  // Acota el marcado antes de convertirlo. Un campo opcional excesivo se omite.
  const excerpt = boundedString(field(field(post, 'excerpt'), 'rendered'), 16_000);
  const summary = clip(htmlToText(excerpt), 500);
  const published = publishedUtc(field(post, 'date_gmt'));
  const media = field(field(post, '_embedded'), 'wp:featuredmedia');
  const image = Array.isArray(media) ? imageRef(boundedString(field(media[0], 'source_url'), 4096)) : undefined;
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

function requirePublicUrl(url: string): void {
  if (!publicFeedUrl(url)) {
    throw new TransportFailure({ code: 'blocked', url, message: 'La app bloqueó esta dirección por seguridad.' });
  }
}

export const wpJson = {
  id: 'wp-json',
  kinds: ['feed'],
  async collect(source, ctx) {
    requirePublicUrl(source.url);
    const res = await ctx.transport.fetch(feedRequest(source.url, ctx.state));
    requirePublicUrl(res.finalUrl || source.url);
    if (res.notModified) return { items: [], state: ctx.state };
    checkHttpStatus(res.status);
    if (res.status < 200 || res.status >= 300) throw new FeedParseError('La API de WordPress no devolvió una respuesta completa.');
    const items = new Map<string, SedimentItem>();
    for (const post of parsePosts(res.body)) {
      const item = postItem(source.id, ctx, post);
      if (item && !items.has(item.key)) items.set(item.key, item);
    }
    const state = { ...ctx.state };
    delete state.etag;
    delete state.lastModified;
    if (res.headers.etag) state.etag = res.headers.etag;
    if (res.headers['last-modified']) state.lastModified = res.headers['last-modified'];
    return { items: [...items.values()], state };
  },
} satisfies Connector;
