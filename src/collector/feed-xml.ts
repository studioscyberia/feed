/**
 * Conector de feeds (D58, D75; ADR 0007): RSS 2.0, Atom y JSON Feed. No hace peticiones por su
 * cuenta: se las pide al transporte. Convierte cada entrada en un ítem de sedimento, en texto llano.
 */
import { XMLParser } from 'fast-xml-parser';
import type { CollectContext, CollectResult, Connector, SedimentItem, SourceKind, SourceNode, SourceState } from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { t } from '../app/i18n';
import { absolute, checkHttpStatus, FeedParseError, feedRequest, firstContentImage, imageRef, itemKey, publicFeedUrl, tagAttributes, type EntryImage } from './feed-common';
import { probeCandidates } from './probe-candidates';
import { fetchRobots, robotsPolicyAllows, ROBOTS_AGENT, type RobotsPolicy } from './robots';
import { clip, decodeEntities, htmlToText, titleToText } from './text';
import { RequestBudgetFailure } from './transport';
import { wpJson, wpPostsUrl } from './wp-json';

export { FeedParseError } from './feed-common';

/**
 * La página no anuncia ningún feed y las rutas típicas tampoco lo tenían (capa 1 agotada). Trae el
 * HTML ya descargado para que la lectura automática (page-auto.ts, capas 2 y 3) no lo pida otra vez.
 */
export class NoFeedFoundError extends FeedParseError {
  constructor(message: string, readonly html: string, readonly finalUrl: string, readonly robots?: RobotsPolicy) {
    super(message);
  }
}

export interface FeedCollectResult extends CollectResult {
  /** Título del feed, para nombrar la fuente si la persona no le puso nombre. */
  title?: string;
  discoveredUrl?: string;
  discoveredConnector?: string;
  /** El tipo de fuente que resultó ser (una página leída sin feed deja de ser un `feed`). */
  discoveredKind?: SourceKind;
  /** Fecha para volver a pedir content a WordPress. null borra la fecha guardada. */
  wpContentRetryAfter?: string | null;
}

const MAX_PROBES = 8;
const MAX_ANNOUNCED_FEEDS = 2;
const decoder = new TextDecoder('utf-8');
const FEED_TYPES = new Set(['application/rss+xml', 'application/atom+xml', 'application/feed+json']);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  // Estos nombres se guardan como claves inocuas que el conector ignora.
  transformTagName: (name) => name === '__proto__' || name === 'constructor' ? `#${name}` : name,
  isArray: (name) => ['item', 'entry', 'link', 'category', 'author', 'media:group', 'media:thumbnail', 'media:content', 'enclosure'].includes(name),
});

type Node = Record<string, unknown>;

/** Un valor de XML puede ser texto, un objeto con texto (`#text`) o con CDATA. Se devuelve siempre texto. */
function text(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === 'object') return text((v as Node)['#text']);
  return '';
}

function isoDate(v: unknown): string | undefined {
  const s = text(v);
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

const imageType = (value: unknown) => {
  const type = text(value).toLowerCase();
  return type.startsWith('image/') ? type : undefined;
};

function xmlNodes(value: unknown): Node[] {
  return Array.isArray(value) ? value.filter((node): node is Node => node !== null && typeof node === 'object') : [];
}

function parseDuration(value: string, allowClock = false): number | undefined {
  let seconds: number;
  if (/^\d+$/.test(value)) {
    seconds = Number(value);
  } else if (allowClock && /^\d+(?::[0-5]?\d){1,2}$/.test(value)) {
    seconds = value.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  } else {
    return undefined;
  }
  return seconds > 0 && seconds <= 48 * 3600 ? seconds : undefined;
}

function xmlMedia(entry: Node, base: string) {
  const containers = [entry, ...xmlNodes(entry['media:group'])];
  const contents = containers.flatMap((node) => xmlNodes(node['media:content']));
  const thumbnails = [...containers, ...contents].flatMap((node) => xmlNodes(node['media:thumbnail']));
  let image: EntryImage | undefined;
  let bestWidth = -1;
  for (const thumb of thumbnails) {
    const candidate = imageRef(thumb['@_url'], base);
    const width = Number(thumb['@_width']);
    const rank = Number.isFinite(width) && width > 0 ? width : 0;
    if (candidate && rank > bestWidth) {
      image = candidate;
      bestWidth = rank;
    }
  }

  for (const content of contents) {
    if (image) break;
    const type = imageType(content['@_type']);
    if (type || text(content['@_medium']).toLowerCase() === 'image') {
      image = imageRef(content['@_url'], base, type);
    }
  }
  const enclosures = [
    ...xmlNodes(entry.enclosure),
    ...xmlNodes(entry.link).filter((link) => link['@_rel'] === 'enclosure'),
  ];
  for (const enclosure of enclosures) {
    if (image) break;
    const type = imageType(enclosure['@_type']);
    if (type) image = imageRef(enclosure['@_url'] ?? enclosure['@_href'], base, type);
  }

  let durationSeconds = parseDuration(text(entry['itunes:duration']), true);
  for (const content of contents) {
    if (durationSeconds !== undefined) break;
    durationSeconds = parseDuration(text(content['@_duration']));
  }
  return { image, durationSeconds };
}

type DiscoveredFeed = { url: string; type: string; title?: string };

export function discoverFeedLinks(html: string, baseUrl: string): DiscoveredFeed[] {
  // La primera base con href rige también los enlaces que la preceden.
  for (const attrs of tagAttributes(html, 'base')) {
    const href = attrs.get('href');
    if (href === undefined) continue;
    baseUrl = absolute(href.trim(), baseUrl) ?? baseUrl;
    break;
  }

  const candidates: DiscoveredFeed[] = [];
  for (const attrs of tagAttributes(html, 'link')) {
    const type = attrs.get('type')?.trim().toLowerCase();
    const rel = attrs.get('rel')?.toLowerCase().split(/[\t\n\f\r ]+/);
    const href = attrs.get('href')?.trim();
    if (!href || !type || !FEED_TYPES.has(type) || !rel?.includes('alternate')) continue;
    const url = absolute(href, baseUrl);
    const title = attrs.get('title');
    if (url) candidates.push({ url, type, ...(title === undefined ? {} : { title }) });
    if (candidates.length === 5) break;
  }
  return candidates;
}

export function pickDiscoveredFeed(candidates: DiscoveredFeed[]): string | undefined {
  /* TODO(human): Preferir Atom a RSS puede relegar el feed principal si el sitio lo publica en RSS.
   * Evitar títulos con «comentarios» o «comments» puede descartar un feed legítimo con ese nombre.
   * Preferir el título de la página puede elegir mal si es genérico o distinto al título del feed. */
  return candidates[0]?.url;
}

export function isCommentsFeed(feed: { url: string; title?: string }): boolean {
  const title = feed.title?.normalize('NFD').replace(/\p{M}/gu, '').trim() ?? '';
  if (/^(?:comments?\s+on|comments\s+for|comentarios\s+(?:en|sobre|de))\s+\S/i.test(title)
    || /^.+»\s*(?:comments\s+feed|feed\s+de\s+comentarios)$/i.test(title)) return true;

  try {
    const { pathname } = new URL(feed.url);
    return /^\/(?:comments?\/(?:feed|rss|atom)|feed\/comments)\/?$/.test(pathname)
      || pathname.endsWith('/comments/feed/');
  } catch {
    return false;
  }
}

function isHtml(raw: string): boolean {
  const prelude = /\s+|<!--|<\?xml(?=\s|\?>)/iy;
  let start = 0;
  let prefix: RegExpExecArray | null;
  while ((prefix = prelude.exec(raw))) {
    start = prelude.lastIndex;
    if (!prefix[0].startsWith('<')) continue;
    const close = prefix[0] === '<!--' ? '-->' : '?>';
    const end = raw.indexOf(close, start);
    if (end === -1) return false;
    start = end + close.length;
    prelude.lastIndex = start;
  }
  const htmlStart = /<!doctype\s+html(?=\s|>|$)|<(?:html|head|meta|body)(?=\s|[/>]|$)/iy;
  htmlStart.lastIndex = start;
  return htmlStart.test(raw);
}

function build(source: SourceNode, ctx: CollectContext, raw: {
  id: string;
  title: string;
  url?: string | undefined;
  html: string;
  summaryHtml: string;
  author?: string | undefined;
  published?: string | undefined;
  lang?: string | undefined;
  image?: EntryImage | undefined;
  durationSeconds?: number | undefined;
}): SedimentItem {
  const full = clip(htmlToText(raw.html || raw.summaryHtml), ctx.maxTextChars);
  const summary = clip(htmlToText(raw.summaryHtml || raw.html), 500);
  return {
    v: SCHEMA_VERSION,
    key: itemKey(source.id, raw.id),
    source: source.id,
    ...(raw.url ? { url: raw.url } : {}),
    title: clip(decodeEntities(titleToText(raw.title)) || raw.url || 'Sin título', 300),
    ...(summary ? { summary } : {}),
    ...(full ? { text: full } : {}),
    ...(raw.author ? { author: clip(raw.author, 120) } : {}),
    ...(raw.published ? { published: raw.published } : {}),
    retrieved: ctx.now,
    ...(raw.lang ? { lang: raw.lang } : {}),
    ...(raw.image ? { media: [raw.image] } : {}),
    ...(raw.durationSeconds ? { extra: { durationSeconds: raw.durationSeconds } } : {}),
    transport: ctx.transport.kind,
  };
}

/**
 * TODO(human): el paso de un `<item>` de RSS a un ítem de sedimento: qué campo va dónde.
 * Esta versión: título, enlace (o guid si es una dirección), `content:encoded` como texto completo,
 * `description` como resumen, autor de `dc:creator` o `author`, y fecha de `pubDate`.
 */
function fromRss(source: SourceNode, ctx: CollectContext, channel: Node, base: string): FeedCollectResult {
  const items = ((channel.item as Node[] | undefined) ?? []).map((it) => {
    const href = text(it.link);
    const link = absolute(href, base);
    const guid = text(it.guid);
    const guidUrl = guid.startsWith('http') ? absolute(guid, base) : undefined;
    const imageBase = (href.trim() ? link : undefined) ?? guidUrl ?? base;
    const html = text(it['content:encoded']);
    const summaryHtml = text(it.description);
    const media = xmlMedia(it, base);
    return build(source, ctx, {
      id: guid || link || text(it.title),
      title: text(it.title),
      url: link ?? guidUrl,
      html,
      summaryHtml,
      author: text(it['dc:creator']) || text(it.author),
      published: isoDate(it.pubDate) ?? isoDate(it['dc:date']),
      lang: text(channel.language).slice(0, 2).toLowerCase() || undefined,
      ...media,
      image: media.image ?? firstContentImage(html, imageBase) ?? firstContentImage(summaryHtml, imageBase),
    });
  });
  return { items, state: ctx.state, title: titleToText(text(channel.title)) };
}

function fromAtom(source: SourceNode, ctx: CollectContext, feed: Node, base: string): FeedCollectResult {
  const pickLink = (links: unknown): string | undefined => {
    const list = (links as Node[] | undefined) ?? [];
    const alt = list.find((l) => !l['@_rel'] || l['@_rel'] === 'alternate') ?? list[0];
    return alt ? absolute(text(alt['@_href']), base) : undefined;
  };
  const items = ((feed.entry as Node[] | undefined) ?? []).map((it) => {
    const link = pickLink(it.link);
    const author = ((it.author as Node[] | undefined) ?? [])[0];
    const html = text(it.content);
    const summaryHtml = text(it.summary);
    const imageBase = link ?? base;
    const media = xmlMedia(it, base);
    return build(source, ctx, {
      id: text(it.id) || link || text(it.title),
      title: text(it.title),
      url: link,
      html,
      summaryHtml,
      author: author ? text(author.name) : undefined,
      // Muchos Atom (xkcd, GitHub, Wikipedia) solo traen `updated`: una fecha aproximada es mejor que ninguna.
      published: isoDate(it.published) ?? isoDate(it.updated),
      lang: text(feed['@_xml:lang']).slice(0, 2).toLowerCase() || undefined,
      ...media,
      image: media.image ?? firstContentImage(html, imageBase) ?? firstContentImage(summaryHtml, imageBase),
    });
  });
  return { items, state: ctx.state, title: titleToText(text(feed.title)) };
}

function fromJsonFeed(source: SourceNode, ctx: CollectContext, feed: Node, base: string): FeedCollectResult {
  const list = Array.isArray(feed.items) ? (feed.items as Node[]) : [];
  const items = list.map((it) => {
    const url = absolute(text(it.url) || text(it.external_url), base);
    const author = (it.author as Node | undefined)?.name ?? ((it.authors as Node[] | undefined)?.[0] as Node | undefined)?.name;
    const html = typeof it.content_html === 'string' ? it.content_html : '';
    return build(source, ctx, {
      id: text(it.id) || url || text(it.title),
      title: text(it.title),
      url,
      html: html || text(it.content_text),
      summaryHtml: text(it.summary),
      author: text(author) || undefined,
      published: isoDate(it.date_published),
      lang: text(it.language ?? feed.language).slice(0, 2).toLowerCase() || undefined,
      image: imageRef(it.image, base) ?? imageRef(it.banner_image, base) ?? firstContentImage(html, url ?? base),
    });
  });
  return { items, state: ctx.state, title: titleToText(text(feed.title)) };
}

export function parseFeed(source: SourceNode, ctx: CollectContext, body: Uint8Array, baseUrl: string): FeedCollectResult {
  return parseFeedText(source, ctx, decoder.decode(body), baseUrl);
}

function parseFeedText(source: SourceNode, ctx: CollectContext, decoded: string, baseUrl: string): FeedCollectResult {
  const raw = decoded.replace(/^\uFEFF/, '');
  const head = raw.trimStart();
  if (head.startsWith('{')) {
    let json: Node;
    try {
      json = JSON.parse(raw) as Node;
    } catch {
      throw new FeedParseError('El JSON de la fuente no es válido.');
    }
    if (typeof json.version !== 'string' || !json.version.includes('jsonfeed')) throw new FeedParseError('No es un JSON Feed.');
    return fromJsonFeed(source, ctx, json, baseUrl);
  }
  let doc: Node;
  try {
    doc = parser.parse(raw) as Node;
  } catch {
    throw new FeedParseError('El XML de la fuente no es válido.');
  }
  const rss = doc.rss as Node | undefined;
  if (rss?.channel) return fromRss(source, ctx, rss.channel as Node, baseUrl);
  const rdf = doc['rdf:RDF'] as Node | undefined;
  if (rdf?.channel) return fromRss(source, ctx, { ...(rdf.channel as Node), item: rdf.item }, baseUrl);
  const atom = doc.feed as Node | undefined;
  if (atom) return fromAtom(source, ctx, atom, baseUrl);
  throw new FeedParseError('No parece un RSS, Atom ni JSON Feed.');
}

function discoverWpApi(html: string, page: URL): URL | undefined {
  for (const attrs of tagAttributes(html, 'link', true)) {
    const rel = attrs.get('rel')?.toLowerCase().split(/[\t\n\f\r ]+/);
    const href = attrs.get('href')?.trim();
    if (!href || href.length > 4096 || !rel?.includes('https://api.w.org/')) continue;
    const api = publicFeedUrl(href, page.href);
    if (api?.origin === page.origin) return api;
  }
}

function probeKey(url: URL): string {
  // URL normaliza el esquema, el host y el puerto por defecto. La consulta distingue destinos.
  return `${url.origin}${url.pathname.replace(/\/$/, '')}${url.search}`;
}

async function discoverPageFeed(source: SourceNode, ctx: CollectContext, html: string, pageUrl: string): Promise<FeedCollectResult> {
  const page = publicFeedUrl(pageUrl);
  if (!page) throw new FeedParseError(t('feed.error.no-discovery'));
  const attempted = new Set([probeKey(page)]);
  const original = publicFeedUrl(source.url);
  if (original) attempted.add(probeKey(original));
  const state = { ...ctx.state };
  delete state.etag;
  delete state.lastModified;
  const probeContext: CollectContext = {
    ...ctx, state,
    transport: {
      kind: ctx.transport.kind,
      available: () => ctx.transport.available(),
      async fetch(request) {
        const response = await ctx.transport.fetch(request);
        const destination = publicFeedUrl(response.finalUrl);
        if (destination) attempted.add(probeKey(destination));
        return response;
      },
    },
  };
  let attempts = 0;
  // Se declara aquí porque el error de «sin feed» lo entrega a la lectura de la página, que no vuelve a pedirlo.
  let robots: Promise<RobotsPolicy> | undefined;

  async function probe(url: URL, read: () => Promise<FeedCollectResult | undefined>): Promise<FeedCollectResult | undefined> {
    const key = probeKey(url);
    if (attempted.has(key)) return;
    if (attempts >= MAX_PROBES) throw new NoFeedFoundError(t('feed.error.probe-budget'), html, page!.href, await robots?.catch(() => undefined));
    attempted.add(key);
    attempts += 1;
    try {
      return await read();
    } catch (error) {
      if (error instanceof RequestBudgetFailure) throw error;
      return undefined;
    }
  }

  function probeFeed(url: URL): Promise<FeedCollectResult | undefined> {
    return probe(url, async () => {
      const res = await probeContext.transport.fetch(feedRequest(url.href));
      if (res.notModified || res.status < 200 || res.status >= 300) return;
      const base = publicFeedUrl(res.finalUrl || url.href);
      if (!base) return;
      const body = decoder.decode(res.body);
      if (isHtml(body)) return;
      const parsed = parseFeedText(source, probeContext, body, base.href);
      if (!parsed.items.length) return;
      if (res.headers.etag) state.etag = res.headers.etag;
      if (res.headers['last-modified']) state.lastModified = res.headers['last-modified'];
      return { ...parsed, discoveredUrl: url.href, discoveredConnector: 'feed-xml' };
    });
  }

  function probeWp(api: URL): Promise<FeedCollectResult | undefined> {
    const endpoint = wpPostsUrl(api);
    return probe(new URL(endpoint), async () => {
      const parsed = await wpJson.collect({ ...source, url: endpoint, connector: wpJson.id }, probeContext);
      if (parsed.items.length) return { ...parsed, discoveredUrl: parsed.discoveredUrl ?? endpoint, discoveredConnector: wpJson.id };
    });
  }

  let announced = discoverFeedLinks(html, page.href).filter((feed) => !isCommentsFeed(feed));
  while (announced.length && attempts < MAX_ANNOUNCED_FEEDS) {
    const candidate = pickDiscoveredFeed(announced);
    if (!candidate) break;
    announced = announced.filter(({ url }) => url !== candidate);
    // El sitio puede anunciar un feed alojado en otro host público.
    const url = publicFeedUrl(candidate);
    if (!url) continue;
    const result = await probeFeed(url);
    if (result) return result;
  }

  const api = discoverWpApi(html, page);
  if (api) {
    const result = await probeWp(api);
    if (result) return result;
  }

  // Lo adivinado (no lo que el sitio anuncia) respeta robots.txt, que se descarga una sola vez.
  async function guessAllowed(url: URL): Promise<boolean> {
    if (attempted.has(probeKey(url))) return false;
    robots ??= fetchRobots(ctx.transport, page!.origin, ROBOTS_AGENT).catch((error: unknown) => {
      if (error instanceof RequestBudgetFailure) throw error;
      return { kind: 'deny' } as const;
    });
    return robotsPolicyAllows(await robots, url, ROBOTS_AGENT);
  }

  // Las rutas conocidas de probeCandidates no incluyen feeds de comentarios.
  for (const candidate of probeCandidates(page)) {
    const url = publicFeedUrl(candidate);
    if (url?.origin !== page.origin || !(await guessAllowed(url))) continue;
    const result = await probeFeed(url);
    if (result) return result;
  }

  if (!api) {
    const root = new URL('/wp-json/', page.origin);
    if (await guessAllowed(new URL(wpPostsUrl(root)))) {
      const result = await probeWp(root);
      if (result) return result;
    }
  }
  throw new NoFeedFoundError(t('feed.error.no-discovery'), html, page.href, await robots?.catch(() => undefined));
}

export const feedXml: Connector = {
  id: 'feed-xml',
  kinds: ['feed'],
  async collect(source: SourceNode, ctx: CollectContext): Promise<FeedCollectResult> {
    const state: SourceState = { ...ctx.state };
    const res = await ctx.transport.fetch(feedRequest(source.url, state));
    if (res.notModified) return { items: [], state };
    const body = decoder.decode(res.body);
    const html = isHtml(body);
    if (html && state.lastOk) throw new FeedParseError(t('feed.error.html-after-ok'));
    checkHttpStatus(res.status);
    const baseUrl = res.finalUrl || source.url;
    if (html) return discoverPageFeed(source, ctx, body, baseUrl);
    const parsed = parseFeedText(source, ctx, body, baseUrl);
    if (res.headers.etag) state.etag = res.headers.etag;
    if (res.headers['last-modified']) state.lastModified = res.headers['last-modified'];
    return { ...parsed, state };
  },
};
