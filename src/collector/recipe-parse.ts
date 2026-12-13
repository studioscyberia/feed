/**
 * Leer y validar una receta escrita como JSON (D112). Es la parte pura de recipe.ts: sirve a la app
 * al agregar una receta y a la extensión que genera recetas, que no necesita descargar páginas ni
 * arrastrar el hilo de las recetas.
 */
import { parse, type HTMLElement } from 'node-html-parser';
import { t } from '../app/i18n';
import { publicFeedUrl } from './feed-common';
import { fieldParts, type Recipe } from './recipe-extract';
import { normalizeFeedUrl } from './url-policy';

export type { Recipe };

export const MAX_RECIPE_BYTES = 4 * 1024;
/** Valor de `lectura` que pide leer la página con el navegador de la persona (capa 6, ADR 0031). */
export const BROWSER_READING = 'navegador' as const;
const MAX_SELECTOR_LENGTH = 200;
const RECIPE_KEYS = ['receta', 'pagina', 'titulo', 'lectura', 'entrada', 'campos'];
const FIELD_KEYS = ['titulo', 'enlace', 'imagen', 'fecha', 'resumen'];
const ATTRIBUTES = new Set(['href', 'src', 'datetime', 'title', 'alt', 'content', 'data-src']);
const encoder = new TextEncoder();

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
  if (text.length > MAX_RECIPE_BYTES || encoder.encode(text).byteLength > MAX_RECIPE_BYTES) {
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
  if (data.lectura !== undefined && data.lectura !== BROWSER_READING) throw new RecipeError(t('feed.recipe.error.reading'));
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
  const recipe: Recipe = { receta: 1, pagina, ...(titulo === undefined ? {} : { titulo }), ...(data.lectura === BROWSER_READING ? { lectura: BROWSER_READING } : {}), entrada, campos };
  // La URL normalizada puede crecer al codificar los caracteres Unicode de la ruta.
  checkRecipeSize(JSON.stringify(recipe));
  return recipe;
}

/**
 * La receta como texto, con las claves en el orden en que se leen mejor. Es lo que se le ofrece a la
 * app y lo que ve la persona en su formulario. `lectura` se pone o se quita aquí.
 */
export function recipeText(recipe: Recipe, reading?: typeof BROWSER_READING): string {
  const { receta, pagina, titulo, entrada, campos } = recipe;
  const lectura = reading ?? recipe.lectura;
  return JSON.stringify({ receta, pagina, ...(titulo === undefined ? {} : { titulo }), ...(lectura ? { lectura } : {}), entrada, campos }, null, 2);
}
