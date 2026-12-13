/**
 * Aplicar una receta a un HTML ya descargado. Es una función pura (datos que entran, entradas que
 * salen; sin red ni interfaz) para poder ejecutarla en un Web Worker: si el HTML hostil la vuelve
 * lenta, se mata el hilo y la ventana no se congela. Ver recipe-runner.ts.
 */
import { NodeType, parse, type HTMLElement, type Node, type TextNode } from 'node-html-parser';
import { SCHEMA_VERSION, type NodeId, type SedimentItem, type TransportKind } from '../contracts';
import { absolute, imageRef, itemKey, publicFeedUrl } from './feed-common';
import { clip, decodeEntities } from './text';

export const MAX_ITEMS = 50;
/** Más allá de esto un selector corriente («li + li») tarda segundos incluso en el hilo aparte. */
export const MAX_ELEMENTS = 20_000;
const SKIPPED = /^(script|style|iframe|object|embed|template|noscript)$/i;
const BLOCK = /^(p|div|br|li|h[1-6]|tr|td|th|section|article|header|footer|blockquote|pre|dd|dt)$/i;

export interface Recipe {
  receta: 1;
  pagina: string;
  titulo?: string;
  /** `navegador`: la página se pinta con JavaScript y se lee con el navegador de la persona, por la extensión (ADR 0031). */
  lectura?: 'navegador';
  entrada: string;
  campos: {
    titulo: string;
    enlace: string;
    imagen?: string;
    fecha?: string;
    resumen?: string;
  };
}

/** Todo lo que el hilo aparte necesita. Solo datos copiables: cruza la frontera con postMessage. */
export interface ExtractInput {
  html: string;
  recipe: Recipe;
  finalUrl: string;
  maxTextChars: number;
  source: NodeId;
  now: string;
  transport: TransportKind;
}

/** Errores como códigos, no como textos: el idioma lo pone el hilo de la interfaz. */
export type ExtractOutput = { ok: true; items: SedimentItem[] } | { ok: false; error: 'too-many-elements' | 'no-entries' };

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

export function fieldParts(field: string): { selector: string; attribute?: string } {
  const at = attributeSeparator(field);
  return at < 0 ? { selector: field } : { selector: field.slice(0, at).trim(), attribute: field.slice(at + 1).trim() };
}

/**
 * Texto visible de un elemento, sin serializar su HTML: recorre los nodos y para al juntar `max`
 * caracteres. Con entradas anidadas, cada lectura cuesta lo que se usa y no el documento entero.
 */
export function boundedText(root: HTMLElement, max: number): string {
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

export function countElements(root: HTMLElement, limit: number): number {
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

export function publicationDate(value: string): string | undefined {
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

export function extractRecipe(input: ExtractInput): ExtractOutput {
  const { recipe, finalUrl, maxTextChars: max } = input;
  const doc = parse(input.html);
  if (countElements(doc, MAX_ELEMENTS) > MAX_ELEMENTS) return { ok: false, error: 'too-many-elements' };

  const readTitle = fieldReader(recipe.campos.titulo, max);
  const readLink = fieldReader(recipe.campos.enlace, max);
  const readImage = fieldReader(recipe.campos.imagen, max);
  const readDate = fieldReader(recipe.campos.fecha, max);
  const readSummary = fieldReader(recipe.campos.resumen, max);
  const items = new Map<string, SedimentItem>();
  for (const entry of doc.querySelectorAll(recipe.entrada)) {
    const href = readLink(entry);
    // Solo enlaces públicos: el navegador del sistema abriría uno a la red local al pulsarlo.
    const url = href ? absolute(href, finalUrl) : undefined;
    if (!url || !publicFeedUrl(url) || items.has(url)) continue;
    const title = readTitle(entry);
    if (!title) continue;
    const summary = readSummary(entry);
    const published = publicationDate(readDate(entry));
    const image = imageRef(readImage(entry), finalUrl);
    items.set(url, {
      v: SCHEMA_VERSION,
      key: itemKey(input.source, url),
      source: input.source,
      url,
      title: clip(title, max),
      ...(summary ? { summary: clip(summary, max) } : {}),
      ...(published ? { published } : {}),
      ...(image ? { media: [image] } : {}),
      retrieved: input.now,
      transport: input.transport,
    });
    if (items.size === MAX_ITEMS) break;
  }
  return items.size === 0 ? { ok: false, error: 'no-entries' } : { ok: true, items: [...items.values()] };
}
