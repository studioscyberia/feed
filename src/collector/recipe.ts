import { NodeType, parse, type HTMLElement, type Node, type TextNode } from 'node-html-parser';
import { SCHEMA_VERSION, type Connector, type SedimentItem } from '../contracts';
import { t } from '../app/i18n';
import { absolute, checkHttpStatus, FeedParseError, feedRequest, imageRef, itemKey, publicFeedUrl } from './feed-common';
import { checkRobots, ROBOTS_AGENT } from './robots';
import { clip, decodeEntities } from './text';
import { TransportFailure, type FetchRequestWithRedirect } from './transport';
import { normalizeFeedUrl } from './url-policy';

const MAX_JSON_BYTES = 4 * 1024;
const MAX_SELECTOR_LENGTH = 200;
const MAX_ITEMS = 50;
/** Más allá de esto un selector corriente («li + li») puede tardar minutos en el hilo de la interfaz. */
const MAX_ELEMENTS = 20_000;
const SKIPPED = /^(script|style|iframe|object|embed|template|noscript)$/i;
const BLOCK = /^(p|div|br|li|h[1-6]|tr|td|th|section|article|header|footer|blockquote|pre|dd|dt)$/i;
const RECIPE_KEYS = ['receta', 'pagina', 'titulo', 'entrada', 'campos'];
const FIELD_KEYS = ['titulo', 'enlace', 'imagen', 'fecha', 'resumen'];
const ATTRIBUTES = new Set(['href', 'src', 'datetime', 'title', 'alt', 'content', 'data-src']);
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface Recipe {
  receta: 1;
  pagina: string;
  titulo?: string;
  entrada: string;
  campos: {
    titulo: string;
    enlace: string;
    imagen?: string;
    fecha?: string;
    resumen?: string;
  };
}

export class RecipeError extends Error {}

function asObject(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new RecipeError(t('feed.recipe.error.object', { path }));
  }
  const fields = value as Record<string, unknown>;
  for (const key of Object.keys(fields)) {
    if (!keys.includes(key)) throw new RecipeError(t('feed.recipe.error.unknown', { path: path === 'campos' ? 'campos.' + key : key }));
  }
  return fields;
}

function requiredString(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new RecipeError(t('feed.recipe.error.text', { path }));
  return value.trim();
}

function attributeSeparator(field: string): number {
  // Una arroba dentro de comillas, de un selector de atributo o escapada pertenece al CSS.
  let quote = '';
  let brackets = 0;
  for (let i = 0; i < field.length; i += 1) {
    const char = field[i];
    if (char === '\\') i += 1;
    else if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '[') brackets += 1;
    else if (char === ']') brackets -= 1;
    else if (char === '@' && brackets === 0) return i;
  }
  return -1;
}

function fieldParts(field: string): { selector: string; attribute?: string } {
  const at = attributeSeparator(field);
  return at < 0 ? { selector: field } : { selector: field.slice(0, at).trim(), attribute: field.slice(at + 1).trim() };
}

function validateSelector(value: unknown, path: string, doc: HTMLElement, field: boolean): string {
  const text = requiredString(value, path);
  const { selector, attribute } = field ? fieldParts(text) : { selector: text, attribute: undefined };
  if (selector.length > MAX_SELECTOR_LENGTH) {
    throw new RecipeError(t('feed.recipe.error.selector-length', { path, max: MAX_SELECTOR_LENGTH }));
  }
  if (attribute !== undefined && !ATTRIBUTES.has(attribute)) {
    throw new RecipeError(t('feed.recipe.error.attribute', { path, attribute }));
  }
  if (selector) {
    try {
      doc.querySelectorAll(selector);
    } catch {
      throw new RecipeError(t('feed.recipe.error.selector', { path }));
    }
  }
  return text;
}

function checkRecipeSize(text: string): void {
  if (text.length > MAX_JSON_BYTES || encoder.encode(text).byteLength > MAX_JSON_BYTES) {
    throw new RecipeError(t('feed.recipe.error.size'));
  }
}

export function parseRecipe(text: string): Recipe {
  checkRecipeSize(text);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new RecipeError(t('feed.recipe.error.json'));
  }
  const data = asObject(json, 'receta', RECIPE_KEYS);
  if (data.receta !== 1) throw new RecipeError(t('feed.recipe.error.version'));

  const address = requiredString(data.pagina, 'pagina');
  let pagina: string;
  try {
    pagina = normalizeFeedUrl(address);
  } catch {
    throw new RecipeError(t('feed.recipe.error.address'));
  }
  if (!publicFeedUrl(pagina)) throw new RecipeError(t('feed.recipe.error.public-address'));

  const titulo = data.titulo === undefined ? undefined : requiredString(data.titulo, 'titulo');
  const doc = parse('');
  const entrada = validateSelector(data.entrada, 'entrada', doc, false);
  const fields = asObject(data.campos, 'campos', FIELD_KEYS);
  const campos: Recipe['campos'] = {
    titulo: validateSelector(fields.titulo, 'campos.titulo', doc, true),
    enlace: validateSelector(fields.enlace, 'campos.enlace', doc, true),
  };
  for (const key of ['imagen', 'fecha', 'resumen'] as const) {
    if (fields[key] !== undefined) campos[key] = validateSelector(fields[key], 'campos.' + key, doc, true);
  }
  const recipe: Recipe = { receta: 1, pagina, ...(titulo === undefined ? {} : { titulo }), entrada, campos };
  // La URL normalizada puede crecer al codificar los caracteres Unicode de la ruta.
  checkRecipeSize(JSON.stringify(recipe));
  return recipe;
}

/**
 * Texto visible de un elemento, sin serializar su HTML: recorre los nodos y para al juntar `max`
 * caracteres. Con entradas anidadas, cada lectura cuesta lo que se usa y no el documento entero.
 */
function boundedText(root: HTMLElement, max: number): string {
  const parts: string[] = [];
  let length = 0;
  const stack: Node[] = [root];
  while (stack.length && length <= max) {
    const node = stack.pop()!;
    if (node.nodeType === NodeType.TEXT_NODE) {
      // Un nodo de texto enorme se recorta antes de decodificarlo; el margen cubre una entidad cortada.
      const text = decodeEntities((node as TextNode).rawText.slice(0, max - length + 16));
      parts.push(text);
      length += text.length;
    } else if (node.nodeType === NodeType.ELEMENT_NODE) {
      const element = node as HTMLElement;
      if (element !== root && SKIPPED.test(element.rawTagName ?? '')) continue;
      if (BLOCK.test(element.rawTagName ?? '')) stack.push({ nodeType: NodeType.TEXT_NODE, rawText: ' ' } as unknown as Node);
      for (let i = element.childNodes.length - 1; i >= 0; i -= 1) stack.push(element.childNodes[i]!);
    }
  }
  return parts.join('').replace(/\s+/g, ' ').trim().slice(0, max);
}

function countElements(root: HTMLElement, limit: number): number {
  let count = 0;
  const stack: Node[] = [root];
  while (stack.length && count <= limit) {
    const node = stack.pop()!;
    if (node.nodeType !== NodeType.ELEMENT_NODE) continue;
    count += 1;
    for (const child of node.childNodes) stack.push(child);
  }
  return count;
}

function fieldReader(field: string | undefined, maxChars: number): (entry: HTMLElement) => string {
  if (field === undefined) return () => '';
  const { selector, attribute } = fieldParts(field);
  return (entry) => {
    const node = selector ? entry.querySelector(selector) : entry;
    if (!node || SKIPPED.test(node.rawTagName ?? '')) return '';
    return attribute === undefined ? boundedText(node, maxChars) : node.getAttribute(attribute)?.trim() ?? '';
  };
}

function publicationDate(value: string): string | undefined {
  // Comprueba el día antes de convertir la hora, porque Date acepta días inexistentes.
  const calendar = /^(\d{4}-\d{2}-\d{2})(?:$|[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$)/i.exec(value)?.[1];
  if (!calendar) return undefined;
  const day = new Date(calendar);
  if (Number.isNaN(day.getTime()) || !day.toISOString().startsWith(calendar)) return undefined;
  // Si el sitio omite la zona horaria, interpreta la hora como UTC.
  const dateTime = value.replace(' ', 'T');
  const date = new Date(dateTime.length > 10 && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(dateTime) ? dateTime + 'Z' : dateTime);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export const pageRecipe: Connector = {
  id: 'page-recipe',
  kinds: ['page'],
  async collect(source, ctx) {
    const text = source.params?.recipe;
    if (typeof text !== 'string') throw new FeedParseError(t('feed.recipe.error.stored'));
    const receta = parseRecipe(text);
    const page = new URL(receta.pagina);
    if (!await checkRobots(ctx.transport, page, ROBOTS_AGENT)) {
      throw new TransportFailure({ code: 'blocked', url: page.href, message: t('feed.recipe.error.robots', { host: page.host }) });
    }
    const request: FetchRequestWithRedirect = { ...feedRequest(page.href), headers: { 'User-Agent': ROBOTS_AGENT }, redirect: 'manual' };
    const response = await ctx.transport.fetch(request);
    const blocked = (message: string) => new TransportFailure({ code: 'blocked', url: page.href, message });
    checkHttpStatus(response.status);
    if (response.status >= 300 && response.status < 400) throw blocked(t('feed.recipe.error.redirect'));
    if (!publicFeedUrl(response.finalUrl)) throw blocked(t('feed.recipe.error.public-address'));
    if (response.body.byteLength > request.maxBytes) {
      throw new TransportFailure({ code: 'too-large', url: page.href, message: t('feed.recipe.error.page-size') });
    }

    const max = ctx.maxTextChars;
    const readTitle = fieldReader(receta.campos.titulo, max);
    const readLink = fieldReader(receta.campos.enlace, max);
    const readImage = fieldReader(receta.campos.imagen, max);
    const readDate = fieldReader(receta.campos.fecha, max);
    const readSummary = fieldReader(receta.campos.resumen, max);
    const doc = parse(decoder.decode(response.body));
    if (countElements(doc, MAX_ELEMENTS) > MAX_ELEMENTS) {
      throw new FeedParseError(t('feed.recipe.error.too-many-elements', { max: MAX_ELEMENTS.toLocaleString('es') }));
    }
    const items = new Map<string, SedimentItem>();
    for (const entry of doc.querySelectorAll(receta.entrada)) {
      const href = readLink(entry);
      // Solo enlaces públicos: el navegador del sistema abriría uno a la red local al pulsarlo.
      const url = href ? absolute(href, response.finalUrl) : undefined;
      if (!url || !publicFeedUrl(url) || items.has(url)) continue;
      const title = readTitle(entry);
      if (!title) continue;
      const summary = readSummary(entry);
      const published = publicationDate(readDate(entry));
      const image = imageRef(readImage(entry), response.finalUrl);
      items.set(url, {
        v: SCHEMA_VERSION,
        key: itemKey(source.id, url),
        source: source.id,
        url,
        title: clip(title, ctx.maxTextChars),
        ...(summary ? { summary: clip(summary, ctx.maxTextChars) } : {}),
        ...(published ? { published } : {}),
        ...(image ? { media: [image] } : {}),
        retrieved: ctx.now,
        transport: ctx.transport.kind,
      });
      if (items.size === MAX_ITEMS) break;
    }
    if (items.size === 0) throw new FeedParseError(t('feed.recipe.error.no-entries'));
    return { items: [...items.values()], state: ctx.state };
  },
};
