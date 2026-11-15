/**
 * Conector de feeds (D58, D75; ADR 0007): RSS 2.0, Atom y JSON Feed. No hace peticiones por su
 * cuenta: se las pide al transporte. Convierte cada entrada en un ítem de sedimento, en texto llano.
 */
import { XMLParser } from 'fast-xml-parser';
import { base64url } from '@scure/base';
import { sha256 } from '@noble/hashes/sha2.js';
import type { CollectContext, CollectResult, Connector, SedimentItem, SourceNode, SourceState } from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { clip, decodeEntities, htmlToText } from './text';

export interface FeedCollectResult extends CollectResult {
  /** Título del feed, para nombrar la fuente si la persona no le puso nombre. */
  title?: string;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  isArray: (name) => ['item', 'entry', 'link', 'category', 'author'].includes(name),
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

function build(source: SourceNode, ctx: CollectContext, raw: { id: string; title: string; url?: string | undefined; html: string; summaryHtml: string; author?: string | undefined; published?: string | undefined; lang?: string | undefined }): SedimentItem {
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
      published: isoDate(it.published) ?? isoDate(it.updated),
      lang: text(feed['@_xml:lang']).slice(0, 2).toLowerCase() || undefined,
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
    });
  });
  return { items, state: ctx.state, title: text(feed.title) };
}

export class FeedParseError extends Error {}

export function parseFeed(source: SourceNode, ctx: CollectContext, body: Uint8Array, baseUrl: string): FeedCollectResult {
  const raw = new TextDecoder('utf-8').decode(body).replace(/^﻿/, '');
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
    const res = await ctx.transport.fetch({
      url: source.url,
      maxBytes: 2_000_000,
      timeoutMs: 15_000,
      ...(state.etag || state.lastModified ? { conditional: { ...(state.etag ? { etag: state.etag } : {}), ...(state.lastModified ? { lastModified: state.lastModified } : {}) } } : {}),
    });
    if (res.notModified) return { items: [], state };
    if (res.status >= 400) throw Object.assign(new Error(`La fuente respondió ${res.status}`), { code: 'http' as const });
    const parsed = parseFeed(source, ctx, res.body, res.finalUrl || source.url);
    if (res.headers.etag) state.etag = res.headers.etag;
    if (res.headers['last-modified']) state.lastModified = res.headers['last-modified'];
    return { ...parsed, state };
  },
};
