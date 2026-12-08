/**
 * Capa 4 de la lectura sin feed: generar una receta (D112) a partir de una entrada que la persona
 * señala en la página, en vez de escribirla a mano. La receta es el JSON de selectores CSS que la app
 * ya sabe ejecutar (recipe-extract.ts); aquí solo se escribe.
 *
 * La idea: señalar una entrada dice *cuál* estructura repetida de la página es la lista. De ahí se
 * deducen dos cosas:
 *   1. `entrada`: el selector que recoge todas las entradas parecidas (y no otras).
 *   2. cada campo (título, enlace, fecha, resumen, imagen): se elige en cada entrada el elemento que
 *      cumple ese papel (el enlace del encabezado, el `<time>`, el primer párrafo largo…) y se busca
 *      el selector más corto que, en la mayoría de las entradas, devuelve justo ese elemento.
 *
 * Lo señalado se marca con un atributo (`PICK_ATTRIBUTE`) en el HTML que entra, y se busca con el
 * mismo analizador que después ejecuta la receta: lo que se deduce aquí funciona allá. Es una
 * función pura (sin red ni interfaz) para poder correr en un hilo aparte con plazo.
 */
import { NodeType, parse, type HTMLElement, type Node } from 'node-html-parser';
import type { NodeId } from '../contracts';
import { entryUrl } from './page-common';
import { MIN_LISTING } from './page-listing';
import { boundedText, countElements, extractRecipe, MAX_ELEMENTS, publicationDate, type Recipe } from './recipe-extract';
import { parseRecipe, RecipeError } from './recipe-parse';

/** Atributo con el que quien señala marca el elemento elegido, en el HTML que le pasa a `inferRecipe`. */
export const PICK_ATTRIBUTE = 'data-rz-pick';

export interface InferInput {
  html: string;
  finalUrl: string;
  maxTextChars: number;
  now: string;
}

export interface PreviewItem {
  title: string;
  url: string;
  published?: string;
}

export type InferOutput =
  | { ok: true; recipe: Recipe; text: string; total: number; items: PreviewItem[]; missing: ('fecha' | 'resumen' | 'imagen')[] }
  | { ok: false; error: 'no-target' | 'no-group' | 'no-entries' | 'too-many-elements' | 'invalid'; detail?: string };

const MAX_PREVIEW = 5;
const MAX_CHAIN = 3;
const MIN_AGREEMENT = 0.9;
const FALLBACK_AGREEMENT = 0.5;
const SKIPPED = /^(?:script|style|noscript|template|svg|iframe)$/i;
const HEADING = /^h[1-6]$/i;
const TITLE_NAME = /title|titulo|headline|heading|name/i;
const SUMMARY_NAME = /excerpt|summary|resumen|extracto|teaser|desc|abstract|standfirst|dek/i;
const GENERIC_LEAF = /^(?:a|p|div|span|img|li)$/i;
const STATE_CLASS = /^(?:first|last|odd|even|active|current|selected|open|show|hidden|visible|clearfix|sticky|focus|hover|loaded|loading|lazy|lazyloaded|featured|(?:is|has|js|no)-.*)$/i;
const GENERATED_CLASS = /^(?:css|sc|jsx|svelte|ember|styled|emotion|chakra|mui)-/i;
const GENERIC_TITLE = /^(?:leer m[aá]s|read more|m[aá]s|ver m[aá]s|continuar leyendo|continue reading|more|ver|aqu[ií]|click here|link|comentarios?|comments?|\.{2,}|…)$/i;

/**
 * TODO(human): ¿qué nombres de clase son lo bastante estables para fundar un selector en ellos?
 * Una receta vive meses: si se apoya en una clase que el sitio cambia en cada despliegue, deja de
 * encontrar entradas. Rechazar de más (todo lo que lleve un número) deja selectores como `article`,
 * demasiado amplios; aceptar de más (`css-1x2y3z`, `is-active`) deja recetas que se rompen solas.
 * Esta versión acepta palabras de 2 a 40 letras, guiones y guiones bajos, sin ningún número, sin
 * nombres de estado (`active`, `first`, `is-…`, `has-…`) y sin los prefijos de clases generadas
 * (`css-…`, `sc-…`, `jsx-…`, `svelte-…`, `styled-…`, y `bloque__a1b2c3`).
 */
export function isStableClass(name: string): boolean {
  if (!/^[A-Za-z][\w-]{1,39}$/.test(name) || /\d/.test(name)) return false;
  if (STATE_CLASS.test(name) || GENERATED_CLASS.test(name)) return false;
  return true;
}

const tagOf = (element: HTMLElement) => element.rawTagName?.toLowerCase() ?? '';
const isElement = (node: Node): node is HTMLElement => node.nodeType === NodeType.ELEMENT_NODE;
const squash = (text: string) => text.replace(/\s+/g, ' ').trim();
const parentOf = (element: HTMLElement): HTMLElement | null => {
  const parent = element.parentNode as HTMLElement | null;
  return parent && tagOf(parent) ? parent : null;
};

function classes(element: HTMLElement): string[] {
  return (element.getAttribute('class') ?? '').split(/\s+/).filter((name) => name && isStableClass(name));
}

/** Etiqueta con sus clases estables: `article.post`. Con `plain`, solo la etiqueta. */
function signature(element: HTMLElement, plain = false): string {
  return tagOf(element) + (plain ? '' : classes(element).slice(0, 3).map((name) => `.${name}`).join(''));
}

/** ¿`inner` está dentro de `outer`? */
function within(inner: HTMLElement, outer: HTMLElement): boolean {
  for (let el: HTMLElement | null = inner; el; el = parentOf(el)) if (el === outer) return true;
  return false;
}

/**
 * De lo más sencillo a lo más completo: `article`, `article.post`, `article.post.card`. Una clase con
 * nombre de contenido dice más y resiste mejor los cambios del sitio que la etiqueta sola, así que si
 * el elemento tiene clases estables no se ofrece la etiqueta sola.
 */
function ladder(element: HTMLElement): string[] {
  const names = classes(element).slice(0, 3);
  if (names.length === 0) return [tagOf(element)];
  return names.map((_, i) => tagOf(element) + names.slice(0, i + 1).map((name) => `.${name}`).join(''));
}

const hasAnchor = (element: HTMLElement) => tagOf(element) === 'a' || element.querySelector('a[href]') !== null;

/** Sube desde lo señalado hasta la primera estructura que se repite como entrada. */
function findGroup(target: HTMLElement): { member: HTMLElement; group: HTMLElement[] } | undefined {
  for (let el: HTMLElement | null = target; el && !/^(?:html|body)$/.test(tagOf(el)); el = parentOf(el)) {
    const parent = parentOf(el);
    if (!parent) break;
    const own = classes(el);
    const group = parent.children.filter((child) => tagOf(child) === tagOf(el) && own.every((name) => classes(child).includes(name)));
    if (group.length >= MIN_LISTING && group.filter(hasAnchor).length >= MIN_LISTING) return { member: el, group };
  }
  // Si se señaló la lista entera, las entradas son sus hijos.
  const kinds = new Map<string, HTMLElement[]>();
  for (const child of target.children) {
    if (SKIPPED.test(tagOf(child))) continue;
    const key = signature(child);
    kinds.set(key, [...(kinds.get(key) ?? []), child]);
  }
  const best = [...kinds.values()].filter((list) => list.length >= MIN_LISTING && list.filter(hasAnchor).length >= MIN_LISTING).sort((a, b) => b.length - a.length)[0];
  return best ? { member: best[0]!, group: best } : undefined;
}

/** El selector más corto que recoge exactamente las entradas del grupo, con sus ancestros si hace falta. */
function entrySelector(doc: HTMLElement, member: HTMLElement, group: HTMLElement[]): string {
  const inGroup = new Set(group);
  const chain: HTMLElement[] = [];
  for (let el: HTMLElement | null = parentOf(member); el && chain.length < MAX_CHAIN && !/^(?:html)$/.test(tagOf(el)); el = parentOf(el)) chain.push(el);
  const candidates: string[] = [];
  for (let depth = 0; depth <= chain.length; depth += 1) {
    const ancestors = chain.slice(0, depth).reverse();
    for (const own of ladder(member)) {
      candidates.push([...ancestors.map((a) => signature(a)), own].join(' > '));
      if (depth > 0) candidates.push([...ancestors.map((a) => signature(a, true)), own].join(' > '));
    }
  }
  let best = { selector: candidates[0]!, precision: -1 };
  for (const selector of candidates) {
    if (selector.length > 200) continue;
    const found = doc.querySelectorAll(selector);
    if (found.length === 0) continue;
    const precision = found.filter((el) => inGroup.has(el)).length / found.length;
    const covers = group.every((el) => found.includes(el));
    if (covers && precision === 1) return selector;
    if (covers && precision > best.precision) best = { selector, precision };
  }
  return best.selector;
}

/** El enlace que es el título de la entrada: el del encabezado; si no, el de nombre «título»; si no, el de más texto. */
function pickAnchor(member: HTMLElement, base: string): HTMLElement | undefined {
  const usable = (element: HTMLElement) => {
    if (entryUrl(element.getAttribute('href'), base) === undefined || /\b(?:nofollow|sponsored|ugc)\b/i.test(element.getAttribute('rel') ?? '')) return false;
    const text = squash(boundedText(element, 300));
    return text.length >= 3 && !GENERIC_TITLE.test(text);
  };
  const anchors = [...(tagOf(member) === 'a' ? [member] : []), ...member.querySelectorAll('a[href]').slice(0, 40)].filter(usable);
  const heading = anchors.find((anchor) => anchor !== member && anchor.closest('h1, h2, h3, h4, h5, h6') !== null && within(anchor, member));
  if (heading) return heading;
  const named = anchors.find((anchor) => TITLE_NAME.test(`${anchor.getAttribute('class') ?? ''} ${parentOf(anchor)?.getAttribute('class') ?? ''}`));
  if (named) return named;
  return [...anchors].sort((a, b) => squash(boundedText(b, 300)).length - squash(boundedText(a, 300)).length)[0];
}

function pickDate(member: HTMLElement): { element: HTMLElement; attribute?: 'datetime' | 'content' } | undefined {
  for (const element of member.querySelectorAll('time[datetime], [datetime], [itemprop="datePublished"], meta[property="article:published_time"]').slice(0, 10)) {
    const datetime = element.getAttribute('datetime');
    if (datetime && publicationDate(datetime.trim())) return { element, attribute: 'datetime' };
    const content = element.getAttribute('content');
    if (content && publicationDate(content.trim())) return { element, attribute: 'content' };
    if (!datetime && !content && publicationDate(squash(boundedText(element, 40)))) return { element };
  }
  return undefined;
}

function pickSummary(member: HTMLElement, anchor: HTMLElement | undefined): HTMLElement | undefined {
  const holdsAnchor = (element: HTMLElement) => anchor !== undefined && within(anchor, element);
  const named = member.querySelectorAll('p, div, span').filter((element) => SUMMARY_NAME.test(element.getAttribute('class') ?? '') && !holdsAnchor(element));
  return [...named, ...member.querySelectorAll('p')].find((element) => squash(boundedText(element, 200)).length >= 40 && !holdsAnchor(element));
}

function pickImage(member: HTMLElement): { element: HTMLElement; attribute: 'src' | 'data-src' } | undefined {
  for (const element of member.querySelectorAll('img').slice(0, 6)) {
    // Una imagen que carga después (lazy-loading) trae la dirección real en `data-src` y un marcador en `src`.
    if ((element.getAttribute('data-src') ?? '').trim()) return { element, attribute: 'data-src' };
    const src = (element.getAttribute('src') ?? '').trim();
    if (src && !src.startsWith('data:')) return { element, attribute: 'src' };
  }
  return undefined;
}

/**
 * Busca el selector relativo a la entrada que, en la mayoría de ellas, devuelve el mismo elemento
 * que el papel (`pick`) elige. Va de lo más corto a lo más específico. `''` es la propia entrada.
 * Se parte de la entrada señalada si tiene ese elemento, y si no, de la primera que lo tenga.
 */
function relativeSelector(members: HTMLElement[], pick: (member: HTMLElement) => HTMLElement | undefined, preferred: HTMLElement): string | undefined {
  const picked = members.map((member) => ({ member, wanted: pick(member) })).filter((entry): entry is { member: HTMLElement; wanted: HTMLElement } => entry.wanted !== undefined);
  const reference = picked.find((entry) => entry.member === preferred) ?? picked[0];
  if (!reference) return undefined;
  const { member: root, wanted: sample } = reference;
  const chain: HTMLElement[] = [];
  for (let el: HTMLElement | null = sample; el && el !== root && chain.length <= MAX_CHAIN; el = parentOf(el)) chain.push(el);
  const candidates: string[] = [];
  if (sample === root) candidates.push('');
  else {
    for (let depth = 0; depth < chain.length; depth += 1) {
      const path = chain.slice(0, depth + 1).reverse();
      const ancestors = path.slice(0, -1);
      for (const leaf of ladder(sample)) {
        // Un enlace o un párrafo sueltos, sin clase, valen para cualquier cosa: solo se aceptan con un ancestro que los ubique.
        if (depth === 0 && leaf === tagOf(sample) && GENERIC_LEAF.test(leaf) && chain.length > 1) continue;
        candidates.push([...ancestors.map((el) => signature(el, true)), leaf].join(' '));
        if (ancestors.length) candidates.push([...ancestors.map((el) => signature(el)), leaf].join(' '));
      }
    }
  }
  let best: { selector: string; agreement: number } | undefined;
  for (const selector of new Set(candidates)) {
    if (selector.length > 160) continue;
    let agree = 0;
    for (const { member, wanted } of picked) if ((selector === '' ? member : member.querySelector(selector)) === wanted) agree += 1;
    const agreement = agree / picked.length;
    if (agreement >= MIN_AGREEMENT) return selector;
    if (!best || agreement > best.agreement) best = { selector, agreement };
  }
  return best && best.agreement >= FALLBACK_AGREEMENT ? best.selector : undefined;
}

const withAttribute = (selector: string, attribute?: string) => (attribute ? `${selector}@${attribute}` : selector);

function siteName(doc: HTMLElement): string | undefined {
  const name = squash(doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content') ?? '') || squash(doc.querySelector('title')?.text ?? '');
  return name ? name.slice(0, 80) : undefined;
}

export function inferRecipe(input: InferInput): InferOutput {
  const doc = parse(input.html);
  if (countElements(doc, MAX_ELEMENTS) > MAX_ELEMENTS) return { ok: false, error: 'too-many-elements' };
  const target = doc.querySelector(`[${PICK_ATTRIBUTE}]`);
  if (!target) return { ok: false, error: 'no-target' };
  target.removeAttribute(PICK_ATTRIBUTE);

  let page: URL;
  try {
    page = new URL(input.finalUrl);
  } catch {
    return { ok: false, error: 'invalid', detail: 'pagina' };
  }
  page.hash = '';

  const found = findGroup(target);
  if (!found) return { ok: false, error: 'no-group' };
  const { member, group } = found;
  const entrada = entrySelector(doc, member, group);
  const members = group.filter(hasAnchor);
  const anchorOf = (entry: HTMLElement) => pickAnchor(entry, page.href);

  // El título es el texto del propio enlace; si la entrada entera es el enlace (una tarjeta), el de su encabezado.
  const link = relativeSelector(members, anchorOf, member);
  const titleOf = (entry: HTMLElement) => {
    const anchor = anchorOf(entry);
    return anchor && anchor !== entry ? anchor : entry.querySelector('h1, h2, h3, h4, h5, h6') ?? entry;
  };
  const title = relativeSelector(members, titleOf, member);
  if (link === undefined || title === undefined) return { ok: false, error: 'no-entries' };
  const campos: Recipe['campos'] = { titulo: title, enlace: withAttribute(link, 'href') };
  const missing: ('fecha' | 'resumen' | 'imagen')[] = [];

  const dateSelector = relativeSelector(members, (entry) => pickDate(entry)?.element, member);
  if (dateSelector === undefined) missing.push('fecha');
  else campos.fecha = withAttribute(dateSelector, members.map(pickDate).find((date) => date !== undefined)?.attribute);

  const summarySelector = relativeSelector(members, (entry) => pickSummary(entry, anchorOf(entry)), member);
  // Si el «resumen» fuera la entrada entera, repetiría el título: no sirve.
  if (summarySelector === undefined || summarySelector === '') missing.push('resumen');
  else campos.resumen = summarySelector;

  const imageSelector = relativeSelector(members, (entry) => pickImage(entry)?.element, member);
  if (imageSelector === undefined) missing.push('imagen');
  else campos.imagen = withAttribute(imageSelector, members.map(pickImage).find((image) => image !== undefined)?.attribute ?? 'src');

  const name = siteName(doc);
  const recipe: Recipe = { receta: 1, pagina: page.href, ...(name ? { titulo: name } : {}), entrada, campos };
  const text = JSON.stringify(recipe, null, 2);
  try {
    parseRecipe(text);
  } catch (error) {
    return { ok: false, error: 'invalid', ...(error instanceof RecipeError ? { detail: error.message } : {}) };
  }

  // La prueba de que sirve: se ejecuta como la ejecutará la app y se miran las entradas que da.
  const result = extractRecipe({ html: input.html, recipe, finalUrl: input.finalUrl, maxTextChars: input.maxTextChars, source: 'receta-propuesta' as NodeId, now: input.now, transport: 'extension' });
  if (!result.ok) return { ok: false, error: result.error === 'too-many-elements' ? 'too-many-elements' : 'no-entries' };
  if (result.items.length < 2) return { ok: false, error: 'no-entries' };
  return {
    ok: true,
    recipe,
    text,
    total: result.items.length,
    missing,
    items: result.items.slice(0, MAX_PREVIEW).map((item) => ({ title: item.title ?? item.url ?? '', url: item.url ?? '', ...(item.published ? { published: item.published } : {}) })),
  };
}
