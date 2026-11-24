import { parse, type HTMLElement } from 'node-html-parser';
import { SCHEMA_VERSION, type Connector, type SedimentItem } from '../contracts';
import { t } from '../app/i18n';
import { absolute, checkHttpStatus, FeedParseError, feedRequest, imageRef, itemKey, publicFeedUrl } from './feed-common';
import { checkRobots } from './robots';
import { clip, htmlToText } from './text';
import { TransportFailure, type FetchRequestWithRedirect } from './transport';
import { normalizeFeedUrl } from './url-policy';

const AGENT = 'feed-rizomatico';
const MAX_JSON_BYTES = 4 * 1024;
const MAX_SELECTOR_LENGTH = 200;
const MAX_ITEMS = 50;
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

function fieldReader(field?: string): (entry: HTMLElement) => string {
  if (field === undefined) return () => '';
  const { selector, attribute } = fieldParts(field);
  return (entry) => {
    const node = selector ? entry.querySelector(selector) : entry;
    if (!node || /^(script|style|iframe|object|embed|template)$/i.test(node.rawTagName)) return '';
    return attribute === undefined ? htmlToText(node.innerHTML) : node.getAttribute(attribute)?.trim() ?? '';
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
    if (!await checkRobots(ctx.transport, page, AGENT)) {
      throw new TransportFailure({ code: 'blocked', url: page.href, message: t('feed.recipe.error.robots', { host: page.host }) });
    }
    const request: FetchRequestWithRedirect = { ...feedRequest(page.href), headers: { 'User-Agent': AGENT }, redirect: 'manual' };
    const response = await ctx.transport.fetch(request);
    const blocked = (message: string) => new TransportFailure({ code: 'blocked', url: page.href, message });
    checkHttpStatus(response.status);
    if (response.status >= 300 && response.status < 400) throw blocked(t('feed.recipe.error.redirect'));
    if (!publicFeedUrl(response.finalUrl)) throw blocked(t('feed.recipe.error.public-address'));
    if (response.body.byteLength > request.maxBytes) {
      throw new TransportFailure({ code: 'too-large', url: page.href, message: t('feed.recipe.error.page-size') });
    }

    const readTitle = fieldReader(receta.campos.titulo);
    const readLink = fieldReader(receta.campos.enlace);
    const readImage = fieldReader(receta.campos.imagen);
    const readDate = fieldReader(receta.campos.fecha);
    const readSummary = fieldReader(receta.campos.resumen);
    const items = new Map<string, SedimentItem>();
    for (const entry of parse(decoder.decode(response.body)).querySelectorAll(receta.entrada)) {
      const href = readLink(entry);
      const url = href ? absolute(href, response.finalUrl) : undefined;
      if (!url || items.has(url)) continue;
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
