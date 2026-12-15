/**
 * Capa 2 de la lectura sin feed (ADR 0028): los datos que la página ya trae escritos para las
 * máquinas. Tres formas, de la más a la menos fiable:
 *
 * - JSON-LD: un bloque `<script type="application/ld+json">` con un objeto de schema.org
 *   («esto es un artículo, con este título, esta fecha y este autor»).
 * - Microdatos: lo mismo, pero escrito como atributos (`itemscope`, `itemprop`) dentro del HTML visible.
 * - Open Graph: etiquetas `<meta property="og:…">` que las redes sociales leen para mostrar una
 *   vista previa. Describen la página misma, no una lista de entradas.
 *
 * Es una función pura sobre un documento ya analizado: no hace red y corre en un hilo aparte.
 */
import type { HTMLElement } from 'node-html-parser';
import { imageRef } from './feed-common';
import { entryUrl, sameEntryKey, type PageEntry, type PageVia } from './page-common';
import { boundedText, MAX_ITEMS, publicationDate } from './recipe-extract';
import { clip, htmlToText, titleToText } from './text';

export interface Structured {
  /** Entradas de una lista (varias, con su dirección). */
  entries: PageEntry[];
  /** La propia página, si dice ser un artículo. */
  page?: PageEntry;
  /** Nombre del sitio, para ponerle nombre a la fuente. */
  site?: string;
}

const ARTICLE_TYPES = new Set([
  'Article', 'NewsArticle', 'BlogPosting', 'TechArticle', 'ScholarlyArticle', 'Report', 'LiveBlogPosting',
  'OpinionNewsArticle', 'ReportageNewsArticle', 'AnalysisNewsArticle', 'ReviewNewsArticle', 'BackgroundNewsArticle',
  'SocialMediaPosting', 'DiscussionForumPosting', 'VideoObject', 'AudioObject', 'PodcastEpisode', 'Review',
]);
/** Listas y objetos que casi todos los sitios traen y que nunca son entradas: migas de pan, menús, el buscador. */
const NOT_CONTENT_TYPES = new Set(['BreadcrumbList', 'SiteNavigationElement', 'WPHeader', 'WPFooter', 'WPSideBar', 'SearchAction', 'Organization', 'Person']);
/** Dónde puede esconderse una lista de artículos dentro de un objeto de JSON-LD. */
const CONTAINER_KEYS = ['@graph', 'itemListElement', 'item', 'blogPost', 'blogPosts', 'hasPart', 'mainEntity', 'mainEntityOfPage', 'article'];
const MAX_JSON_NODES = 5_000;
const MAX_JSON_DEPTH = 10;
const MAX_JSON_BLOCKS = 20;
const MAX_JSON_BYTES = 1_000_000;
const MAX_SUMMARY = 500;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => value !== null && typeof value === 'object' && !Array.isArray(value);

function textOf(value: unknown, max = 2_000): string {
  if (typeof value === 'number') return String(value);
  if (isObject(value)) return textOf(value['@value'] ?? value.name, max);
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Una dirección puede venir como texto o como objeto con `url` o `@id`. */
function linkOf(value: unknown): string {
  const first = firstOf(value);
  if (isObject(first)) return textOf(first.url, 2_048) || textOf(first['@id'], 2_048);
  return textOf(first, 2_048);
}

function typesOf(node: Json): string[] {
  const raw = node['@type'];
  const list = Array.isArray(raw) ? raw : [raw];
  // «https://schema.org/Article» y «Article» son el mismo tipo.
  return list.filter((type): type is string => typeof type === 'string').map((type) => type.replace(/^.*[/#]/, ''));
}

function firstOf(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

function authorOf(value: unknown): string | undefined {
  const names = (Array.isArray(value) ? value : [value]).slice(0, 3).map((author) => textOf(author, 120)).filter(Boolean);
  return names.length ? names.join(', ') : undefined;
}

function imageOf(value: unknown): string | undefined {
  const image = firstOf(value);
  if (typeof image === 'string') return image;
  return isObject(image) ? textOf(image.url ?? image.contentUrl ?? image['@id'], 2_048) || undefined : undefined;
}

function dateOf(value: unknown): string | undefined {
  const text = textOf(value, 40);
  return text ? publicationDate(text) : undefined;
}

interface Draft {
  url?: string | undefined;
  title: string;
  summary?: string | undefined;
  text?: string | undefined;
  author?: string | undefined;
  published?: string | undefined;
  image?: string | undefined;
}

function entryOf(draft: Draft, base: string, via: PageVia, maxText: number): PageEntry | undefined {
  const title = clip(titleToText(draft.title), 300);
  const url = entryUrl(draft.url, base);
  if (!title || !url) return undefined;
  const summary = draft.summary ? clip(htmlToText(draft.summary), MAX_SUMMARY) : '';
  const text = draft.text ? clip(htmlToText(draft.text), maxText) : '';
  const image = imageRef(draft.image, base)?.url;
  return {
    url, title, via,
    ...(summary ? { summary } : {}),
    ...(text ? { text } : {}),
    ...(draft.author ? { author: clip(titleToText(draft.author), 120) } : {}),
    ...(draft.published ? { published: draft.published } : {}),
    ...(image ? { image } : {}),
  };
}

/** Un bloque de JSON-LD a veces viene envuelto en un comentario o en CDATA. */
function parseJsonLd(raw: string): unknown {
  const body = raw.trim().replace(/^(?:<!--|\/\/\s*<!\[CDATA\[|<!\[CDATA\[)\s*/, '').replace(/\s*(?:-->|\/\/\s*\]\]>|\]\]>)$/, '');
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

interface JsonRead {
  articles: { draft: Draft; ownPage: boolean; hadUrl: boolean }[];
  site?: string | undefined;
}

function readJsonLd(doc: HTMLElement, pageKeys: Set<string>, base: string): JsonRead {
  const articles: JsonRead['articles'] = [];
  let site: string | undefined;
  let budget = MAX_JSON_NODES;
  const blocks = doc.querySelectorAll('script[type="application/ld+json" i]').slice(0, MAX_JSON_BLOCKS);
  const stack: { value: unknown; depth: number }[] = [];
  for (const block of blocks) {
    const raw = block.rawText;
    if (raw.length > MAX_JSON_BYTES) continue;
    const json = parseJsonLd(raw);
    if (json !== undefined) stack.push({ value: json, depth: 0 });
  }
  // Se recorre en orden de aparición: la pila se llena al revés.
  stack.reverse();
  while (stack.length && budget > 0) {
    const { value, depth } = stack.pop()!;
    budget -= 1;
    if (Array.isArray(value)) {
      if (depth < MAX_JSON_DEPTH) for (let i = value.length - 1; i >= 0; i -= 1) stack.push({ value: value[i], depth: depth + 1 });
      continue;
    }
    if (!isObject(value)) continue;
    const types = typesOf(value);
    if (types.includes('WebSite') && !site) site = textOf(value.name, 120) || undefined;
    if (types.some((type) => NOT_CONTENT_TYPES.has(type))) continue;
    if (types.some((type) => ARTICLE_TYPES.has(type))) {
      const link = linkOf(value.url) || linkOf(value.mainEntityOfPage) || (typeof value['@id'] === 'string' && /^https?:/i.test(value['@id']) ? value['@id'] : '');
      const absoluteLink = entryUrl(link, base);
      const draft: Draft = {
        url: absoluteLink,
        title: textOf(value.headline) || textOf(value.name),
        summary: textOf(value.description, 4_000),
        text: textOf(value.articleBody, 200_000),
        author: authorOf(value.author ?? value.creator),
        published: dateOf(value.datePublished ?? value.dateCreated ?? value.uploadDate) ?? dateOf(value.dateModified),
        image: imageOf(value.image ?? value.thumbnailUrl),
      };
      // Sin dirección propia, el artículo habla de esta página (lo normal cuando solo hay uno).
      const ownPage = !absoluteLink || pageKeys.has(sameEntryKey(absoluteLink));
      articles.push({ draft: { ...draft, url: absoluteLink ?? base }, ownPage, hadUrl: absoluteLink !== undefined });
      continue;
    }
    if (depth >= MAX_JSON_DEPTH) continue;
    // Un elemento de lista que no es un artículo (un título y una dirección, sin más) también es una entrada.
    if (types.includes('ListItem')) {
      const inner = isObject(value.item) ? value.item : undefined;
      if (!inner || !typesOf(inner).some((type) => ARTICLE_TYPES.has(type))) {
        const name = textOf(inner?.name) || textOf(value.name);
        const listed = linkOf(inner?.url) || linkOf(inner?.['@id']) || linkOf(value.url) || (typeof value.item === 'string' ? value.item : '');
        if (name && listed) {
          articles.push({ draft: { url: listed, title: name, image: imageOf(inner?.image ?? value.image) }, ownPage: false, hadUrl: true });
          continue;
        }
      }
    }
    for (const key of [...CONTAINER_KEYS].reverse()) {
      const child = value[key];
      if (child !== undefined) stack.push({ value: child, depth: depth + 1 });
    }
  }
  return { articles, site };
}

function metaTags(doc: HTMLElement): Map<string, string> {
  const meta = new Map<string, string>();
  for (const tag of doc.querySelectorAll('meta').slice(0, 300)) {
    const key = (tag.getAttribute('property') ?? tag.getAttribute('name') ?? tag.getAttribute('itemprop'))?.trim().toLowerCase();
    const content = tag.getAttribute('content')?.trim();
    if (key && content && !meta.has(key)) meta.set(key, content);
  }
  return meta;
}

/** Quién posee una propiedad: el `itemscope` más cercano por encima de ella (sin contarse a sí misma). */
function scopeOwner(element: HTMLElement): HTMLElement | undefined {
  for (let parent = element.parentNode as HTMLElement | null; parent; parent = parent.parentNode as HTMLElement | null) {
    if (parent.hasAttribute?.('itemscope')) return parent;
  }
  return undefined;
}

function propValue(element: HTMLElement): string {
  const tag = element.rawTagName?.toLowerCase() ?? '';
  if (element.hasAttribute('itemscope')) {
    const name = element.querySelector('[itemprop~="name"]');
    return name ? boundedText(name, 200) : '';
  }
  if (tag === 'meta') return element.getAttribute('content')?.trim() ?? '';
  if (tag === 'a' || tag === 'link' || tag === 'area') return element.getAttribute('href')?.trim() ?? '';
  if (['img', 'audio', 'video', 'source', 'embed', 'iframe'].includes(tag)) return element.getAttribute('src')?.trim() ?? '';
  if (tag === 'time') return element.getAttribute('datetime')?.trim() || boundedText(element, 60);
  return boundedText(element, 2_000);
}

function readMicrodata(doc: HTMLElement, base: string, maxText: number): { entry: PageEntry; hadUrl: boolean }[] {
  const out: { entry: PageEntry; hadUrl: boolean }[] = [];
  for (const scope of doc.querySelectorAll('[itemscope][itemtype]').slice(0, 400)) {
    const type = (scope.getAttribute('itemtype') ?? '').split(/\s+/).map((t) => t.replace(/^.*[/#]/, '')).find((t) => ARTICLE_TYPES.has(t));
    if (!type) continue;
    const props = new Map<string, string>();
    for (const element of scope.querySelectorAll('[itemprop]')) {
      if (scopeOwner(element) !== scope) continue;
      for (const name of (element.getAttribute('itemprop') ?? '').split(/\s+/)) {
        if (name && !props.has(name)) {
          const value = propValue(element);
          if (value) props.set(name, value);
        }
      }
    }
    // Sin propiedad de dirección, el título suele ser un enlace: se usa el del primer encabezado.
    const heading = scope.querySelector('h1 a[href], h2 a[href], h3 a[href], h4 a[href]');
    const link = props.get('url') ?? heading?.getAttribute('href') ?? undefined;
    const absoluteLink = entryUrl(link, base);
    const entry = entryOf({
      url: absoluteLink ?? base,
      title: props.get('headline') ?? props.get('name') ?? '',
      summary: props.get('description') ?? props.get('abstract'),
      text: props.get('articleBody'),
      author: props.get('author'),
      published: dateOf(props.get('datePublished') ?? props.get('dateCreated') ?? props.get('uploadDate')) ?? dateOf(props.get('dateModified')),
      image: props.get('image') ?? props.get('thumbnailUrl'),
    }, base, 'microdata', maxText);
    if (entry) out.push({ entry, hadUrl: absoluteLink !== undefined });
  }
  return out;
}

function dedupe(entries: PageEntry[]): PageEntry[] {
  const seen = new Map<string, PageEntry>();
  for (const entry of entries) {
    const key = sameEntryKey(entry.url);
    const previous = seen.get(key);
    seen.set(key, previous ? fill(previous, entry) : entry);
  }
  return [...seen.values()].slice(0, MAX_ITEMS);
}

/** Completa lo que le falta a `base` con lo que trae `extra`, sin pisar nada. */
export function fill(base: PageEntry, extra: PageEntry): PageEntry {
  const merged: PageEntry = { ...base };
  for (const key of ['summary', 'text', 'author', 'published', 'image'] as const) {
    if (merged[key] === undefined && extra[key] !== undefined) merged[key] = extra[key];
  }
  return merged;
}

export function readStructured(doc: HTMLElement, finalUrl: string, maxText: number): Structured {
  const meta = metaTags(doc);
  const canonical = entryUrl(doc.querySelector('link[rel~="canonical" i]')?.getAttribute('href'), finalUrl);
  const declaredUrl = entryUrl(meta.get('og:url'), finalUrl);
  // Las direcciones con las que la página se nombra a sí misma: lo que las nombre habla de ella.
  const pageKeys = new Set([finalUrl, canonical, declaredUrl].filter((url): url is string => url !== undefined).map(sameEntryKey));

  const json = readJsonLd(doc, pageKeys, finalUrl);
  const fromJson = json.articles.flatMap(({ draft, ownPage, hadUrl }) => {
    const entry = entryOf(draft, finalUrl, 'json-ld', maxText);
    return entry ? [{ entry, ownPage, hadUrl }] : [];
  });
  const fromMicro = readMicrodata(doc, finalUrl, maxText).map(({ entry, hadUrl }) => ({ entry, ownPage: !hadUrl || pageKeys.has(sameEntryKey(entry.url)), hadUrl }));
  // Varios artículos sin dirección no pueden ser todos esta página: no se sabe cuál es cuál, y se descartan.
  const unaddressed = [...fromJson, ...fromMicro].filter(({ hadUrl }) => !hadUrl).length;
  const all = [...fromJson, ...fromMicro].filter(({ hadUrl }) => hadUrl || unaddressed === 1);

  // Open Graph describe la propia página. Solo cuenta si dice que es un artículo.
  const ogType = meta.get('og:type')?.toLowerCase() ?? '';
  const declaredArticle = ogType === 'article' || ogType === 'video.other' || meta.has('article:published_time');

  const own = all.filter(({ ownPage }) => ownPage).map(({ entry }) => entry);
  let others = all.filter(({ ownPage }) => !ownPage).map(({ entry }) => entry);
  // Un único artículo en una página que dice ser un artículo es esa página, aunque su dirección se escriba distinto (con www, por ejemplo).
  if (own.length === 0 && others.length === 1 && declaredArticle) own.push(...others.splice(0));
  let page: PageEntry | undefined = own[0];
  for (const extra of own.slice(1)) page = page && fill(page, extra);

  if (declaredArticle || page) {
    const ogUrl = canonical ?? declaredUrl ?? finalUrl;
    const author = meta.get('article:author');
    const og = entryOf({
      url: ogUrl,
      title: meta.get('og:title') ?? meta.get('twitter:title') ?? '',
      summary: meta.get('og:description') ?? meta.get('twitter:description') ?? meta.get('description'),
      // `article:author` suele ser la dirección de un perfil, no un nombre.
      author: (author && !/^https?:/i.test(author) ? author : undefined) ?? meta.get('author'),
      published: dateOf(meta.get('article:published_time')),
      image: meta.get('og:image') ?? meta.get('twitter:image'),
    }, finalUrl, 'open-graph', maxText);
    if (page && og) page = fill(page, og);
    else if (!page && declaredArticle && og) page = og;
  }

  const site = meta.get('og:site_name') ?? json.site ?? doc.querySelector('title')?.text.trim();
  const name = site ? clip(titleToText(site), 120) : undefined;
  return { entries: dedupe(others), ...(page ? { page } : {}), ...(name ? { site: name } : {}) };
}
