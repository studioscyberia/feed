/**
 * Conector de feeds (D58, D75; ADR 0007): RSS 2.0, Atom y JSON Feed. No hace peticiones por su
 * cuenta: se las pide al transporte. Convierte cada entrada en un ítem de sedimento, en texto llano.
 */
import { XMLParser } from 'fast-xml-parser';
import { base64url } from '@scure/base';
import { sha256 } from '@noble/hashes/sha2.js';
import type { CollectContext, CollectResult, Connector, SedimentItem, SourceNode, SourceState } from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { t } from '../app/i18n';
import { clip, decodeEntities, htmlToText } from './text';
import { allowFeedUrl } from './url-policy';

export interface FeedCollectResult extends CollectResult {
  /** Título del feed, para nombrar la fuente si la persona no le puso nombre. */
  title?: string;
  discoveredUrl?: string;
}

const FETCH_LIMITS = { maxBytes: 2_000_000, timeoutMs: 15_000 };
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

function itemKey(source: string, id: string): string {
  return base64url.encode(sha256(new TextEncoder().encode(`${source}\n${id}`))).slice(0, 22);
}

function isoDate(v: unknown): string | undefined {
  const s = text(v);
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function absolute(href: string, base: string): string | undefined {
  try {
    const u = new URL(href, base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : undefined;
  } catch {
    return undefined;
  }
}

type EntryImage = NonNullable<SedimentItem['media']>[number];
const imageType = (value: unknown) => {
  const type = text(value).toLowerCase();
  return type.startsWith('image/') ? type : undefined;
};

function imageRef(href: unknown, base: string, mediaType = 'image/*'): EntryImage | undefined {
  if (typeof href !== 'string' || !href.trim()) return undefined;
  try {
    const url = new URL(href, base);
    if (url.protocol !== 'https:' || !allowFeedUrl(url)) return undefined;
    return { url: url.href, mediaType, alt: '' };
  } catch {
    return undefined;
  }
}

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

function* tagAttributes(html: string, wanted: 'base' | 'link'): Generator<Map<string, string>> {
  const tags = /<!--|<([a-z][a-z0-9:-]*)(?=[\t\n\f\r />])/gi;
  // La marca «y» exige continuar en el cursor. Un «<» fuera de comillas deja
  // atrás la etiqueta incompleta y permite buscar la siguiente sin retroceder.
  const tagParts = /[^<>"']+|"[^"]*(?:"|$)|'[^']*(?:'|$)|>/y;
  const attributes = /([^\t\n\f\r "'<>/=]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r "'`=<>]+)))?/g;
  let tag: RegExpExecArray | null;
  while ((tag = tags.exec(html))) {
    const name = tag[1]?.toLowerCase();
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

function checkHttpStatus(status: number): void {
  if (status >= 400) throw Object.assign(new Error(`La fuente respondió ${status}`), { code: 'http' as const });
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

export class FeedParseError extends Error {}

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

export const feedXml: Connector = {
  id: 'feed-xml',
  kinds: ['feed'],
  async collect(source: SourceNode, ctx: CollectContext): Promise<FeedCollectResult> {
    const state: SourceState = { ...ctx.state };
    let res = await ctx.transport.fetch({
      url: source.url,
      ...FETCH_LIMITS,
      ...(state.etag || state.lastModified ? { conditional: { ...(state.etag ? { etag: state.etag } : {}), ...(state.lastModified ? { lastModified: state.lastModified } : {}) } } : {}),
    });
    if (res.notModified) return { items: [], state };
    checkHttpStatus(res.status);
    let baseUrl = res.finalUrl || source.url;
    let body = decoder.decode(res.body);
    let discoveredUrl: string | undefined;
    if (isHtml(body)) {
      discoveredUrl = pickDiscoveredFeed(discoverFeedLinks(body, baseUrl));
      if (!discoveredUrl) throw new FeedParseError(t('feed.error.no-discovery'));
      res = await ctx.transport.fetch({ url: discoveredUrl, ...FETCH_LIMITS });
      checkHttpStatus(res.status);
      body = decoder.decode(res.body);
      if (isHtml(body)) throw new FeedParseError(t('feed.error.no-discovery'));
      baseUrl = res.finalUrl || discoveredUrl;
      delete state.etag;
      delete state.lastModified;
    }
    const parsed = parseFeedText(source, ctx, body, baseUrl);
    if (res.headers.etag) state.etag = res.headers.etag;
    if (res.headers['last-modified']) state.lastModified = res.headers['last-modified'];
    return { ...parsed, state, ...(discoveredUrl ? { discoveredUrl } : {}) };
  },
};
