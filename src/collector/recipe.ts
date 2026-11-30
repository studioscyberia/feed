import { parse, type HTMLElement } from 'node-html-parser';
import type { Connector } from '../contracts';
import { t } from '../app/i18n';
import { checkHttpStatus, FeedParseError, feedRequest, publicFeedUrl } from './feed-common';
import { fieldParts, MAX_ELEMENTS, type Recipe } from './recipe-extract';
import { defaultRecipeRunner, RecipeTimeoutError, type RecipeRunner } from './recipe-runner';
import { checkRobots, ROBOTS_AGENT } from './robots';
import { TransportFailure, type FetchRequestWithRedirect } from './transport';
import { normalizeFeedUrl } from './url-policy';

const MAX_JSON_BYTES = 4 * 1024;
const MAX_SELECTOR_LENGTH = 200;
const RECIPE_KEYS = ['receta', 'pagina', 'titulo', 'entrada', 'campos'];
const FIELD_KEYS = ['titulo', 'enlace', 'imagen', 'fecha', 'resumen'];
const ATTRIBUTES = new Set(['href', 'src', 'datetime', 'title', 'alt', 'content', 'data-src']);
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type { Recipe };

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

export function makePageRecipe(run: RecipeRunner = defaultRecipeRunner): Connector {
  return {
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

      // El HTML ajeno se analiza fuera del hilo de la interfaz (recipe-runner.ts).
      let result;
      try {
        result = await run({
          html: decoder.decode(response.body), recipe: receta, finalUrl: response.finalUrl,
          maxTextChars: ctx.maxTextChars, source: source.id, now: ctx.now, transport: ctx.transport.kind,
        });
      } catch (error) {
        if (error instanceof RecipeTimeoutError) throw new FeedParseError(t('feed.recipe.error.timeout', { seconds: Math.round(error.ms / 1000) }), 'timeout');
        throw new FeedParseError(t('feed.recipe.error.worker', { detail: error instanceof Error ? error.message : String(error) }), 'unavailable');
      }
      if (!result.ok && result.error === 'too-many-elements') {
        throw new FeedParseError(t('feed.recipe.error.too-many-elements', { max: MAX_ELEMENTS.toLocaleString('es') }));
      }
      if (!result.ok) throw new FeedParseError(t('feed.recipe.error.no-entries'));
      return { items: result.items, state: ctx.state };
    },
  };
}

export const pageRecipe = makePageRecipe();
