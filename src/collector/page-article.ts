/**
 * Capa 3 de la lectura sin feed, segunda mitad (ADR 0028): sacar el texto de una página que es un
 * solo artículo, al estilo de Readability (la herramienta de Firefox que limpia una página hasta dejar
 * el texto). No se usa esa biblioteca porque necesita un documento completo del navegador y aquí
 * corremos en un hilo aparte, sin él.
 *
 * La idea: el artículo es el contenedor con más párrafos de verdad. Cada párrafo largo suma puntos a
 * su contenedor (y la mitad al de arriba), se restan los que están llenos de enlaces y se descartan los
 * que viven dentro de menús, pies, barras laterales, comentarios o botones para compartir.
 * Función pura sobre un documento ya analizado.
 */
import { NodeType, type HTMLElement, type Node } from 'node-html-parser';
import { firstContentImage } from './feed-common';
import { readAuthor, visibleDate } from './page-common';
import { boundedText, publicationDate } from './recipe-extract';
import { clip } from './text';

export interface ArticleRead {
  text: string;
  title?: string;
  author?: string;
  published?: string;
  image?: string;
}

const MIN_TEXT = 200;
const MIN_PARAGRAPHS = 2;
const SKIPPED_TAGS = new Set(['script', 'style', 'noscript', 'template', 'svg', 'iframe', 'head', 'nav', 'footer', 'aside', 'form', 'button', 'select', 'figure']);
const SKIPPED_ROLES = new Set(['navigation', 'contentinfo', 'complementary', 'banner', 'search']);
const NOISE_NAME = /(?:^|[\s_-])(?:nav|navbar|menu|footer|sidebar|breadcrumbs?|pagination|pager|comments?|respond|cookies?|share|sharing|social|related|widget|adverts?|ads?|promo|newsletter|subscribe|toolbar|tags?|cloud|byline|meta)(?:$|[\s_-])/i;
const POSITIVE_NAME = /article|body|content|entry|hentry|main|page|post|text|blog|story/i;
const NEGATIVE_NAME = /hidden|banner|combx|contact|foot|masthead|media|outbrain|scroll|shoutbox|skyscraper|sponsor|shopping|tool/i;
const TEXT_UNITS = new Set(['p', 'pre', 'li', 'h2', 'h3', 'h4', 'h5', 'h6', 'dd', 'dt', 'figcaption']);

const tagOf = (element: HTMLElement) => element.rawTagName?.toLowerCase() ?? '';
const isElement = (node: Node): node is HTMLElement => node.nodeType === NodeType.ELEMENT_NODE;
const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

function nameOf(element: HTMLElement): string {
  return `${element.getAttribute('class') ?? ''} ${element.getAttribute('id') ?? ''}`.trim();
}

function skipped(element: HTMLElement): boolean {
  const role = element.getAttribute('role')?.toLowerCase();
  if (SKIPPED_TAGS.has(tagOf(element)) || (role !== undefined && SKIPPED_ROLES.has(role))) return true;
  if (element.getAttribute('aria-hidden') === 'true' || element.hasAttribute('hidden')) return true;
  const name = nameOf(element);
  return name !== '' && NOISE_NAME.test(name);
}

/** ¿Algún ancestro (hasta `limit`) hace que este contenido no cuente? */
function insideNoise(element: HTMLElement, limit?: HTMLElement): boolean {
  for (let node: HTMLElement | null = element; node && node !== limit; node = node.parentNode as HTMLElement | null) {
    if (node.rawTagName && skipped(node) && tagOf(node) !== 'figure') return true;
  }
  return false;
}

function linkDensity(element: HTMLElement): number {
  const total = squash(boundedText(element, 5_000)).length;
  if (total === 0) return 1;
  let linked = 0;
  for (const anchor of element.querySelectorAll('a').slice(0, 200)) linked += squash(boundedText(anchor, 500)).length;
  return Math.min(1, linked / total);
}

function weight(element: HTMLElement): number {
  const name = nameOf(element);
  let value = 0;
  if (POSITIVE_NAME.test(name)) value += 25;
  if (NEGATIVE_NAME.test(name)) value -= 25;
  return value;
}

function baseScore(element: HTMLElement): number {
  const tag = tagOf(element);
  const initial = tag === 'div' ? 5 : ['pre', 'td', 'blockquote'].includes(tag) ? 3 : ['ol', 'ul', 'dl', 'address', 'form'].includes(tag) ? -3 : /^h[1-6]$/.test(tag) || tag === 'th' ? -5 : 0;
  return initial + weight(element);
}

function pickContainer(doc: HTMLElement): HTMLElement | undefined {
  const declared = doc.querySelector('[itemprop="articleBody"]');
  if (declared && squash(boundedText(declared, 2_000)).length >= MIN_TEXT) return declared;

  const scores = new Map<HTMLElement, number>();
  const bump = (element: HTMLElement | null, amount: number) => {
    if (!element || !element.rawTagName) return;
    if (!scores.has(element)) scores.set(element, baseScore(element));
    scores.set(element, scores.get(element)! + amount);
  };
  for (const paragraph of doc.querySelectorAll('p, pre').slice(0, 2_000)) {
    if (insideNoise(paragraph)) continue;
    const text = squash(boundedText(paragraph, 1_500));
    if (text.length < 25) continue;
    const points = 1 + (text.match(/[,،，]/g)?.length ?? 0) + Math.min(Math.floor(text.length / 100), 3);
    const parent = paragraph.parentNode as HTMLElement | null;
    bump(parent, points);
    bump(parent?.parentNode as HTMLElement | null, points / 2);
  }
  let best: HTMLElement | undefined;
  let bestScore = 0;
  for (const [element, score] of scores) {
    const adjusted = score * (1 - linkDensity(element));
    if (adjusted > bestScore) { best = element; bestScore = adjusted; }
  }
  return best;
}

/** Los párrafos legibles de un contenedor, sin lo que no es texto del artículo. */
function paragraphsOf(root: HTMLElement, maxChars: number): { lines: string[]; paragraphs: number } {
  const lines: string[] = [];
  let paragraphs = 0;
  let length = 0;
  const stack: HTMLElement[] = [root];
  while (stack.length && length < maxChars) {
    const element = stack.pop()!;
    if (element !== root && skipped(element)) continue;
    const tag = tagOf(element);
    if (element !== root && TEXT_UNITS.has(tag)) {
      const text = squash(boundedText(element, maxChars));
      const unit = tag === 'p' || tag === 'pre';
      // Una línea corta casi toda enlazada («Lee también: …») es un anuncio de otro texto.
      if (!text || (unit && text.length < 20) || (text.length < 100 && linkDensity(element) > 0.5)) continue;
      lines.push(tag === 'li' ? `- ${text}` : text);
      length += text.length;
      if (unit) paragraphs += 1;
      continue;
    }
    const children = element.childNodes.filter(isElement);
    for (let i = children.length - 1; i >= 0; i -= 1) stack.push(children[i]!);
  }
  return { lines, paragraphs };
}

function readPublished(doc: HTMLElement): string | undefined {
  for (const time of doc.querySelectorAll('time').slice(0, 5)) {
    const stamp = time.getAttribute('datetime')?.trim();
    const parsed = stamp ? publicationDate(stamp) ?? visibleDate(stamp) : visibleDate(boundedText(time, 80));
    if (parsed) return parsed;
  }
  return undefined;
}

export function readArticle(doc: HTMLElement, base: string, maxChars: number): ArticleRead | undefined {
  const container = pickContainer(doc);
  if (!container) return undefined;
  const { lines, paragraphs } = paragraphsOf(container, maxChars);
  const text = clip(lines.join('\n\n'), maxChars);
  if (paragraphs < MIN_PARAGRAPHS || text.length < MIN_TEXT) return undefined;

  const heading = container.querySelector('h1') ?? doc.querySelector('h1');
  const title = heading && !insideNoise(heading) ? squash(boundedText(heading, 300)) : '';
  const author = readAuthor(doc);
  const published = readPublished(doc);
  const image = firstContentImage(container.toString(), base)?.url;
  return {
    text,
    ...(title ? { title } : {}),
    ...(author ? { author } : {}),
    ...(published ? { published } : {}),
    ...(image ? { image } : {}),
  };
}
