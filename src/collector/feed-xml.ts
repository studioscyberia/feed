/**
 * Conector de feeds (D58, D75; ADR 0007): RSS 2.0, Atom y JSON Feed. No hace peticiones por su
 * cuenta: se las pide al transporte. Convierte cada entrada en un ítem de sedimento, en texto llano.
 */
import { XMLParser } from 'fast-xml-parser';
import type { CollectContext, CollectResult, Connector, SedimentItem, SourceNode, SourceState } from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { t } from '../app/i18n';
import { absolute, checkHttpStatus, FeedParseError, feedRequest, imageRef, itemKey, publicFeedUrl, type EntryImage } from './feed-common';
import { probeCandidates } from './probe-candidates';
import { clip, decodeEntities, htmlToText } from './text';
import { RequestBudgetFailure } from './transport';
import { wpJson, wpPostsUrl } from './wp-json';

export { FeedParseError } from './feed-common';

export interface FeedCollectResult extends CollectResult {
  /** Título del feed, para nombrar la fuente si la persona no le puso nombre. */
  title?: string;
  discoveredUrl?: string;
  discoveredConnector?: string;
}

const MAX_PROBES = 8;
const MAX_ANNOUNCED_FEEDS = 2;
const decoder = new TextDecoder('utf-8');
const FEED_TYPES = new Set(['application/rss+xml', 'application/atom+xml', 'application/feed+json']);
const HTML_RAW_TEXT = new Set(['script', 'style', 'title', 'textarea']);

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

function* tagAttributes(html: string, wanted: 'base' | 'link', headOnly = false): Generator<Map<string, string>> {
  const tags = /<!--|<([a-z][a-z0-9:-]*)(?=[\t\n\f\r />])|<(\/head)(?=[\t\n\f\r >])/gi;
  // La marca «y» exige continuar en el cursor. Un «<» fuera de comillas deja
  // atrás la etiqueta incompleta y permite buscar la siguiente sin retroceder.
  const tagParts = /[^<>"']+|"[^"]*(?:"|$)|'[^']*(?:'|$)|>/y;
  const attributes = /([^\t\n\f\r "'<>/=]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r "'`=<>]+)))?/g;
  let tag: RegExpExecArray | null;
  while ((tag = tags.exec(html))) {
    const name = tag[1]?.toLowerCase();
    if (headOnly && (tag[2] || name === 'body' || name === 'frameset')) return;
    if (tag[2]) continue;
    if (!name) {
      const end = html.indexOf('-->', tags.lastIndex);
      tags.lastIndex = end === -1 ? html.length : end + 3;
      continue;
    }
    const start = tags.lastIndex;
    tagParts.lastIndex = start;
    let part: RegExpExecArray | null;
    while ((part = tagParts.exec(html)) && part[0] !== '>') tags.lastIndex = tagParts.lastIndex;
    if (!part) continue;
    const endOfAttributes = tags.lastIndex;
    tags.lastIndex = tagParts.lastIndex;

    if (HTML_RAW_TEXT.has(name)) {
      const end = new RegExp(`</${name}[\\t\\n\\f\\r ]*>`, 'gi');
      end.lastIndex = tags.lastIndex;
      tags.lastIndex = end.exec(html) ? end.lastIndex : html.length;
      continue;
    }
    if (name !== wanted) continue;

    const attrs = new Map<string, string>();
    for (const [, attr, double, single, unquoted] of html.slice(start, endOfAttributes).matchAll(attributes)) {
      const key = attr!.toLowerCase();
      if (key !== 'rel' && key !== 'type' && key !== 'href' && key !== 'title') continue;
      if (!attrs.has(key)) attrs.set(key, decodeEntities(double ?? single ?? unquoted ?? ''));
    }
    yield attrs;
  }
}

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
  const title = feed.title?.normalize('NFD').replace(/\p{M}/gu, '') ?? '';
  // En inglés, «comment» y «comments» cuentan como palabras completas para admitir «Commentary».
  if (/\b(?:comments?\b|comentari)/i.test(title)) return true;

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
    title: clip(decodeEntities(htmlToText(raw.title)) || raw.url || 'Sin título', 300),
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
    const link = absolute(text(it.link), base);
    const guid = text(it.guid);
    return build(source, ctx, {
      id: guid || link || text(it.title),
      title: text(it.title),
      url: link ?? (guid.startsWith('http') ? absolute(guid, base) : undefined),
      html: text(it['content:encoded']),
      summaryHtml: text(it.description),
      author: text(it['dc:creator']) || text(it.author),
      published: isoDate(it.pubDate) ?? isoDate(it['dc:date']),
      lang: text(channel.language).slice(0, 2).toLowerCase() || undefined,
      ...xmlMedia(it, base),
    });
  });
  return { items, state: ctx.state, title: htmlToText(text(channel.title)) };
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
    return build(source, ctx, {
      id: text(it.id) || link || text(it.title),
      title: text(it.title),
      url: link,
      html: text(it.content),
      summaryHtml: text(it.summary),
      author: author ? text(author.name) : undefined,
      // Muchos Atom (xkcd, GitHub, Wikipedia) solo traen `updated`: una fecha aproximada es mejor que ninguna.
      published: isoDate(it.published) ?? isoDate(it.updated),
      lang: text(feed['@_xml:lang']).slice(0, 2).toLowerCase() || undefined,
      ...xmlMedia(it, base),
    });
  });
  return { items, state: ctx.state, title: htmlToText(text(feed.title)) };
}

function fromJsonFeed(source: SourceNode, ctx: CollectContext, feed: Node, base: string): FeedCollectResult {
  const list = Array.isArray(feed.items) ? (feed.items as Node[]) : [];
  const items = list.map((it) => {
    const url = absolute(text(it.url) || text(it.external_url), base);
    const author = (it.author as Node | undefined)?.name ?? ((it.authors as Node[] | undefined)?.[0] as Node | undefined)?.name;
    return build(source, ctx, {
      id: text(it.id) || url || text(it.title),
      title: text(it.title),
      url,
      html: text(it.content_html) || text(it.content_text),
      summaryHtml: text(it.summary),
      author: text(author) || undefined,
      published: isoDate(it.date_published),
      lang: text(it.language ?? feed.language).slice(0, 2).toLowerCase() || undefined,
      image: imageRef(it.image, base) ?? imageRef(it.banner_image, base),
    });
  });
  return { items, state: ctx.state, title: text(feed.title) };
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

  async function probe(url: URL, read: () => Promise<FeedCollectResult | undefined>): Promise<FeedCollectResult | undefined> {
    const key = probeKey(url);
    if (attempted.has(key)) return;
    if (attempts >= MAX_PROBES) throw new FeedParseError(t('feed.error.probe-budget'));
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
      if (parsed.items.length) return { ...parsed, discoveredUrl: endpoint, discoveredConnector: wpJson.id };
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

  // Las rutas conocidas de probeCandidates no incluyen feeds de comentarios.
  for (const candidate of probeCandidates(page)) {
    const url = publicFeedUrl(candidate);
    if (url?.origin !== page.origin) continue;
    const result = await probeFeed(url);
    if (result) return result;
  }

  if (!api) {
    const result = await probeWp(new URL('/wp-json/', page.origin));
    if (result) return result;
  }
  throw new FeedParseError(t('feed.error.no-discovery'));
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
