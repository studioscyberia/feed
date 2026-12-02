/**
 * Capa 3 de la lectura sin feed, primera mitad (ADR 0028): encontrar el listado de entradas de una
 * portada sin que nadie diga dónde está.
 *
 * La idea: una lista de entradas es una estructura que se repite. Se agrupan los elementos que
 * ocupan el mismo lugar del árbol («main > div > article», varias veces) y se puntúa cada grupo
 * con lo que tendría una lista de verdad: enlaces distintos con títulos de largo razonable,
 * encabezados, fechas, imágenes y extractos. Un menú también se repite, pero sus títulos son cortos
 * y vive dentro de `nav`; un pie de página, igual. Gana el grupo con más puntos si pasa el mínimo.
 *
 * Es una heurística: puede equivocarse. Por eso cada ítem queda marcado como `listing` en `extra.via`.
 * Función pura sobre un documento ya analizado; corre en un hilo aparte (page-runner.ts).
 */
import { NodeType, type HTMLElement, type Node } from 'node-html-parser';
import { firstContentImage } from './feed-common';
import { entryUrl, readAuthor, sameEntryKey, visibleDate, type PageEntry } from './page-common';
import { boundedText, MAX_ITEMS, publicationDate } from './recipe-extract';
import { clip } from './text';

/** Menos de tres entradas parecidas no se distinguen de una casualidad. */
export const MIN_LISTING = 3;
const MIN_SCORE = 3;
const MAX_GROUP_MEMBERS = 200;
const MAX_GROUPS_READ = 300;
const FINALISTS = 5;
const MEMBER_TAGS = new Set(['article', 'li', 'div', 'section', 'tr', 'a', 'figure', 'h2', 'h3', 'h4']);
const SKIPPED_TAGS = new Set(['script', 'style', 'noscript', 'template', 'svg', 'iframe', 'head', 'nav', 'footer', 'aside', 'button', 'select']);
const SKIPPED_ROLES = new Set(['navigation', 'contentinfo', 'complementary', 'banner', 'search']);
const NOISE_NAME = /(?:^|[\s_-])(?:nav|navbar|menu|footer|sidebar|breadcrumbs?|pagination|pager|comments?|cookies?|share|sharing|social|related|widget|adverts?|ads?|promo|newsletter|subscribe|toolbar|tags?|cloud)(?:$|[\s_-])/i;
const VARIABLE_CLASS = /\d|^(?:first|last|odd|even|active|current|selected|open|show|hidden|clearfix|sticky|featured|focus|hover)$|^(?:has|is|js|category|tag|format|type|status)-/i;
const GENERIC_TITLE = /^(?:leer m[aá]s|read more|m[aá]s|ver m[aá]s|continuar leyendo|continue reading|more|ver|aqu[ií]|click here|link|comentarios?|comments?|\.{2,}|…)$/i;
const NOT_AN_ENTRY_PATH = /(?:^|\/)(?:tags?|category|categories|categoria|categorias|etiquetas?|author|autor|page|pagina)\/[^/]*\/?$/i;
const NOT_AN_ENTRY_QUERY = /(?:^|[?&])(?:page|paged|pagina|p)=\d+(?:&|$)/i;

interface Frame {
  node: HTMLElement;
  key: string;
  noisy: boolean;
  inMain: boolean;
}

interface Candidate {
  element: HTMLElement;
  noisy: boolean;
  inMain: boolean;
}

interface Valid {
  entry: PageEntry;
  heading: boolean;
  element: HTMLElement;
}

const tagOf = (element: HTMLElement) => element.rawTagName?.toLowerCase() ?? '';
const isElement = (node: Node): node is HTMLElement => node.nodeType === NodeType.ELEMENT_NODE;
const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

function classTokens(element: HTMLElement): string[] {
  return (element.getAttribute('class') ?? '').split(/\s+/).filter((token) => token && !VARIABLE_CLASS.test(token));
}

/** Recorre el documento sin mirar lo que no es contenido y agrupa los elementos por su lugar en el árbol. */
function groupByPlace(doc: HTMLElement): Map<string, Candidate[]> {
  const groups = new Map<string, Candidate[]>();
  const stack: Frame[] = [{ node: doc, key: '', noisy: false, inMain: false }];
  while (stack.length) {
    const { node, key, noisy, inMain } = stack.pop()!;
    const next: Frame[] = [];
    for (const child of node.childNodes) {
      if (!isElement(child)) continue;
      const tag = tagOf(child);
      if (SKIPPED_TAGS.has(tag)) continue;
      const role = child.getAttribute('role')?.toLowerCase();
      if (role && SKIPPED_ROLES.has(role)) continue;
      if (child.getAttribute('aria-hidden') === 'true' || child.hasAttribute('hidden')) continue;
      const childKey = `${key}>${tag}`.slice(-160);
      const name = `${child.getAttribute('class') ?? ''} ${child.getAttribute('id') ?? ''}`;
      const childNoisy = noisy || (name.trim() !== '' && NOISE_NAME.test(name) && tag !== 'body' && tag !== 'html');
      const childMain = inMain || tag === 'main' || role === 'main';
      if (MEMBER_TAGS.has(tag)) {
        const list = groups.get(childKey) ?? [];
        list.push({ element: child, noisy: childNoisy, inMain: childMain });
        groups.set(childKey, list);
      }
      next.push({ node: child, key: childKey, noisy: childNoisy, inMain: childMain });
    }
    // La pila saca lo último que entró: se apilan al revés para recorrer el documento en su orden.
    for (let i = next.length - 1; i >= 0; i -= 1) stack.push(next[i]!);
  }
  return groups;
}

/** Quita del grupo a los que no comparten las clases de la mayoría: un anuncio entre las entradas. */
function sameKind(members: Candidate[]): Candidate[] {
  const tokens = members.map(({ element }) => classTokens(element));
  const counts = new Map<string, number>();
  for (const list of tokens) for (const token of new Set(list)) counts.set(token, (counts.get(token) ?? 0) + 1);
  const core = [...counts].filter(([, count]) => count / members.length >= 0.7).map(([token]) => token);
  return core.length ? members.filter((_, i) => core.every((token) => tokens[i]!.includes(token))) : members;
}

function readEntry(member: HTMLElement, base: string): Valid | undefined {
  const own = tagOf(member) === 'a' ? [member] : [];
  const anchors = [...own, ...member.querySelectorAll('a[href]').slice(0, 40)]
    .map((element) => ({ element, url: entryUrl(element.getAttribute('href'), base) }))
    .filter((anchor): anchor is { element: HTMLElement; url: string } => anchor.url !== undefined && !/\b(?:nofollow|sponsored|ugc)\b/i.test(anchor.element.getAttribute('rel') ?? ''));
  if (!anchors.length) return undefined;

  const heading = /^h[1-6]$/.test(tagOf(member)) ? member : member.querySelector('h1, h2, h3, h4, h5, h6');
  let url: string | undefined;
  if (heading) {
    const inside = heading.querySelector('a[href]') ?? (heading.parentNode as HTMLElement | null)?.closest?.('a');
    url = inside ? anchors.find((anchor) => anchor.element === inside)?.url : undefined;
  }
  if (!url) {
    // Una tarjeta enlaza varias veces lo mismo (imagen, título, «leer más»): gana la dirección más repetida.
    const counts = new Map<string, number>();
    for (const anchor of anchors) counts.set(anchor.url, (counts.get(anchor.url) ?? 0) + 1);
    let best = 0;
    for (const [candidate, count] of counts) if (count > best) { best = count; url = candidate; }
  }
  if (!url || sameEntryKey(url) === sameEntryKey(base)) return undefined;
  const parsed = new URL(url);
  if (NOT_AN_ENTRY_PATH.test(parsed.pathname) || NOT_AN_ENTRY_QUERY.test(parsed.search)) return undefined;

  let title = heading ? squash(boundedText(heading, 300)) : '';
  if (!title || GENERIC_TITLE.test(title)) {
    const texts = anchors.filter((anchor) => anchor.url === url).map((anchor) => squash(boundedText(anchor.element, 300)));
    title = texts.filter((text) => !GENERIC_TITLE.test(text)).sort((a, b) => b.length - a.length)[0]
      ?? squash(member.querySelector('img[alt]')?.getAttribute('alt') ?? '');
  }
  if (title.length < 3 || GENERIC_TITLE.test(title)) return undefined;
  return { entry: { url, title: clip(title, 300), via: 'listing' }, heading: Boolean(heading), element: member };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function readDate(member: HTMLElement): string | undefined {
  for (const time of member.querySelectorAll('time').slice(0, 3)) {
    const stamp = time.getAttribute('datetime')?.trim();
    const parsed = stamp ? publicationDate(stamp) ?? visibleDate(stamp) : undefined;
    if (parsed) return parsed;
    const written = visibleDate(boundedText(time, 80));
    if (written) return written;
  }
  const declared = member.querySelector('[itemprop="datePublished"]');
  if (declared) {
    const value = declared.getAttribute('content') ?? declared.getAttribute('datetime') ?? boundedText(declared, 60);
    const parsed = publicationDate(value.trim()) ?? visibleDate(value);
    if (parsed) return parsed;
  }
  for (const element of member.querySelectorAll('[class*="date" i], [class*="fecha" i], [class*="posted" i], [class*="meta" i]').slice(0, 4)) {
    const written = visibleDate(boundedText(element, 120));
    if (written) return written;
  }
  return visibleDate(boundedText(member, 600));
}

function readSummary(member: HTMLElement, title: string): string | undefined {
  const marked = member.querySelector('[itemprop="description"], [class*="excerpt" i], [class*="summary" i], [class*="teaser" i], [class*="extract" i], [class*="desc" i]');
  const candidates = marked ? [marked] : member.querySelectorAll('p').slice(0, 4);
  for (const element of candidates) {
    const text = squash(boundedText(element, 600));
    if (text.length >= 30 && text !== title) return clip(text, 500);
  }
  return undefined;
}

/** Agrega a la entrada lo que se lee en su elemento: fecha, autor, extracto, imagen. */
function describe(valid: Valid, base: string): PageEntry {
  const { entry, element } = valid;
  const published = readDate(element);
  const author = readAuthor(element);
  const summary = readSummary(element, entry.title);
  const image = firstContentImage(element.toString(), base)?.url;
  return {
    ...entry,
    ...(summary ? { summary } : {}),
    ...(author ? { author } : {}),
    ...(published ? { published } : {}),
    ...(image ? { image } : {}),
  };
}

interface Scored {
  valid: Valid[];
  score: number;
}

function preliminary(members: Candidate[], base: string): (Scored & { noisy: boolean; inMain: boolean; total: number }) | undefined {
  const seen = new Set<string>();
  const valid: Valid[] = [];
  for (const { element } of members.slice(0, MAX_GROUP_MEMBERS)) {
    const read = readEntry(element, base);
    if (!read || seen.has(sameEntryKey(read.entry.url))) continue;
    seen.add(sameEntryKey(read.entry.url));
    valid.push(read);
  }
  if (valid.length < MIN_LISTING) return undefined;
  const total = Math.min(members.length, MAX_GROUP_MEMBERS);
  const noisy = members.filter((member) => member.noisy).length / members.length > 0.5;
  const inMain = members.every((member) => member.inMain);
  const lengths = Math.min(1, median(valid.map(({ entry }) => entry.title.length)) / 25);
  return { valid, score: valid.length * lengths * (valid.length / total) * (noisy ? 0.3 : 1) * (inMain ? 1.3 : 1), noisy, inMain, total };
}

/**
 * Las entradas del listado de la página, o una lista vacía si ningún grupo parece uno.
 * El orden es el de la página (casi siempre, la más nueva primero).
 */
export function findListing(doc: HTMLElement, base: string): PageEntry[] {
  const groups = [...groupByPlace(doc).values()]
    .filter((members) => members.length >= MIN_LISTING)
    .sort((a, b) => b.length - a.length)
    .slice(0, MAX_GROUPS_READ);

  const finalists = groups
    .map((members) => preliminary(sameKind(members), base))
    .filter((group): group is NonNullable<typeof group> => group !== undefined)
    .sort((a, b) => b.score - a.score)
    .slice(0, FINALISTS);

  let best: { described: PageEntry[]; score: number } | undefined;
  for (const group of finalists) {
    const described = group.valid.map((valid) => describe(valid, base));
    const share = (has: (entry: PageEntry) => boolean) => described.filter(has).length / described.length;
    const richness = 1 + 0.8 * share((e) => e.published !== undefined) + 0.3 * share((e) => e.image !== undefined)
      + 0.4 * share((e) => e.summary !== undefined) + 0.4 * (group.valid.filter((v) => v.heading).length / group.valid.length);
    const score = group.score * richness;
    // Una lista dentro de «relacionados», «comentarios» o una barra lateral exige el doble de pruebas.
    if (score >= (group.noisy ? 2 * MIN_SCORE : MIN_SCORE) && (!best || score > best.score)) best = { described, score };
  }
  return best ? best.described.slice(0, MAX_ITEMS) : [];
}
