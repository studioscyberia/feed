/** Límites y conversiones que comparten los lectores de feeds (D58; ADR 0007). */
import { sha256 } from '@noble/hashes/sha2.js';
import { base64url } from '@scure/base';
import type { FetchRequest, SedimentItem, SourceState } from '../contracts';
import { decodeEntities } from './text';
import { allowFeedUrl } from './url-policy';

/**
 * La fuente respondió, pero no se pudo leer. `code` es el que se guarda en `lastError`: `parse` por
 * defecto; las recetas usan `timeout` (se agotó el plazo de la extracción) y `unavailable` (el hilo
 * de la extracción no pudo hacer su trabajo), que no son culpa de la página (D113).
 */
export class FeedParseError extends Error {
  constructor(message: string, readonly code: 'parse' | 'timeout' | 'unavailable' = 'parse') {
    super(message);
  }
}

export function feedRequest(url: string, state?: SourceState): FetchRequest {
  const { etag, lastModified } = state ?? {};
  return {
    url, maxBytes: 2_000_000, timeoutMs: 15_000,
    ...(etag || lastModified ? { conditional: { ...(etag ? { etag } : {}), ...(lastModified ? { lastModified } : {}) } } : {}),
  };
}

export function checkHttpStatus(status: number): void {
  if (status >= 400) throw Object.assign(new Error(`La fuente respondió ${status}`), { code: 'http' as const });
}

export function itemKey(source: string, id: string): string {
  return base64url.encode(sha256(new TextEncoder().encode(`${source}\n${id}`))).slice(0, 22);
}

export function absolute(href: string, base?: string): string | undefined {
  try {
    const u = new URL(href, base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : undefined;
  } catch {
    return undefined;
  }
}

export function publicFeedUrl(href: string, base?: string): URL | undefined {
  try {
    const url = new URL(href, base);
    return allowFeedUrl(url) ? url : undefined;
  } catch {
    return undefined;
  }
}

export type EntryImage = NonNullable<SedimentItem['media']>[number];

export function imageRef(href: unknown, base?: string, mediaType = 'image/*'): EntryImage | undefined {
  if (typeof href !== 'string' || !href.trim()) return undefined;
  const url = publicFeedUrl(href, base);
  if (url?.protocol !== 'https:') return undefined;
  return { url: url.href, mediaType, alt: '' };
}

const HTML_RAW_TEXT = new Set(['script', 'style', 'title', 'textarea']);
const DISCOVERY_ATTRIBUTES = new Set(['rel', 'type', 'href', 'title']);
const IMAGE_ATTRIBUTES = new Set(['src', 'data-src', 'data-lazy-src', 'data-original', 'srcset', 'width', 'height', 'class', 'alt']);
// El prefijo consume el host y los directorios para buscar solo en el nombre final de la ruta.
const IMAGE_FILENAME_PREFIX = /^(?:(?:https?:)?\/\/[^/?#]+\/|(?!(?:https?:)?\/\/))(?:[^?#]*\/)?/;
const IMAGE_FILENAME_MARKERS = [
  /1x1(?:\.[^./?#]+)?/,
  // En los GIF también cuenta un token 1x1 dentro del nombre.
  /(?=[^/?#]*\.gif(?=[?#]|$))(?:[^/?#]*[._-])?1x1[._-][^/?#]*/,
  /avatar\.(?:png|jpe?g|gif|webp|avif|svg|bmp|ico|tiff?)/,
  /__utm\.gif/,
].map((pattern) => pattern.source).join('|');
const IMAGE_URL_MARKER = new RegExp([
  /\/emoji\/|\/ads\/|doubleclick/,
  new RegExp(`${IMAGE_FILENAME_PREFIX.source}(?:${IMAGE_FILENAME_MARKERS})(?=[?#]|$)`),
  /(?:^|\/)(?:pixel|spacer|blank)(?:\/|(?:\.[^./?#]+)?(?=[?#]|$))/,
  /(?:^|\/)avatars?\/|(?:^|\/)avatars?(?:\d+|-[a-z0-9_]+)(?:\.[^./?#]+)?(?=[?#]|$)/,
  /(?:^|\/)(?:track\/open|stats\.gif|b\.gif|_\/stat)(?=[/?#]|$)/,
  /^(?:https?:)?\/\/(?:[^/?#]+\.)?(?:gravatar\.com|pixel\.wp\.com|stats\.wordpress\.com)(?=[:/?#]|$)/,
  /^(?:https?:)?\/\/(?:[^.:/?#@]+\.)*google-analytics\.com\.?(?::\d+)?(?=[/?#]|$)/,
  /^(?:https?:)?\/\/(?:[^.:/?#@]+\.)*facebook\.com\.?(?::\d+)?\/tr\/?(?=[?#]|$)/,
  /^(?:https?:)?\/\/(?:[^.:/?#@]+\.)*list-manage\.com\.?(?::\d+)?\/track\//,
].map((pattern) => pattern.source).join('|'), 'i');

export function* tagAttributes(html: string, wanted: 'base' | 'link' | 'img', headOnly = false): Generator<Map<string, string>> {
  const wantedAttrs = wanted === 'img' ? IMAGE_ATTRIBUTES : DISCOVERY_ATTRIBUTES;
  const tags = /<!--|<([a-z][a-z0-9:-]*)(?=[\t\n\f\r />])|<(\/head)(?=[\t\n\f\r >])/gi;
  // La marca «y» exige continuar en el cursor. Un «<» fuera de comillas deja
  // atrás la etiqueta incompleta y permite buscar la siguiente sin retroceder.
  const tagParts = /[^<>"']+|"[^"]*(?:"|$)|'[^']*(?:'|$)|>/y;
  const attributes = /([^\t\n\f\r "'<>/=]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r "'`=<>]+)))?/g;
  let tag: RegExpExecArray | null;
  while ((tag = tags.exec(html))) {
    const name = tag[1]?.toLowerCase();
    if (headOnly && (tag[2] || name === 'body' || name === 'frameset')) return;
    if (tag[2]) continue;
    if (!name) {
      const end = html.indexOf('-->', tags.lastIndex);
      tags.lastIndex = end === -1 ? html.length : end + 3;
      continue;
    }
    const start = tags.lastIndex;
    tagParts.lastIndex = start;
    let part: RegExpExecArray | null;
    while ((part = tagParts.exec(html)) && part[0] !== '>') tags.lastIndex = tagParts.lastIndex;
    if (!part) continue;
    const endOfAttributes = tags.lastIndex;
    tags.lastIndex = tagParts.lastIndex;

    if (HTML_RAW_TEXT.has(name)) {
      const end = new RegExp(`</${name}[\\t\\n\\f\\r ]*>`, 'gi');
      end.lastIndex = tags.lastIndex;
      tags.lastIndex = end.exec(html) ? end.lastIndex : html.length;
      continue;
    }
    if (name !== wanted) continue;

    const attrs = new Map<string, string>();
    for (const [, attr, double, single, unquoted] of html.slice(start, endOfAttributes).matchAll(attributes)) {
      const key = attr!.toLowerCase();
      if (!wantedAttrs.has(key)) continue;
      if (!attrs.has(key)) attrs.set(key, decodeEntities(double ?? single ?? unquoted ?? ''));
    }
    yield attrs;
  }
}

function isUsableImage(img: { src: string; width?: number; height?: number; className?: string; alt?: string }): boolean {
  /* TODO(human): Subir el tamaño mínimo puede descartar portadas pequeñas legítimas.
   * Preferir imágenes con alt puede dar prioridad a texto alternativo de relleno.
   * Elegir el mayor ancho declarado en vez de la primera puede seleccionar un banner. */
  if ((img.width ?? Infinity) <= 16 || (img.height ?? Infinity) <= 16) return false;
  if (/emoji|wp-smiley|avatar/i.test(img.className ?? '')) return false;
  return !IMAGE_URL_MARKER.test(img.src);
}

function firstSrcsetUrl(value: string): string {
  const [url = ''] = value.trimStart().split(/[\t\n\f\r ]/, 1);
  // Las comas internas pueden pertenecer a la URL. Las del final separan candidatos.
  let end = url.length;
  while (url[end - 1] === ',') end -= 1;
  return url.slice(0, end);
}

function imageDimension(value: string | undefined): number | undefined {
  const numeric = /^(\d+(?:\.\d+)?)(?:\s*px)?$/i.exec(value?.trim() ?? '')?.[1];
  return numeric === undefined ? undefined : Number(numeric);
}

export function firstContentImage(html: string, baseUrl: string): { url: string; mediaType: 'image/*'; alt: '' } | undefined {
  let count = 0;
  for (const attrs of tagAttributes(html, 'img')) {
    const src = attrs.get('src')?.trim();
    const sources = !src || src.startsWith('#') || /^data:/i.test(src) || IMAGE_URL_MARKER.test(src)
      ? [attrs.get('data-src'), attrs.get('data-lazy-src'), attrs.get('data-original'), firstSrcsetUrl(attrs.get('srcset') ?? '')]
      : [src];
    const width = imageDimension(attrs.get('width'));
    const height = imageDimension(attrs.get('height'));
    const img = {
      ...(width === undefined ? {} : { width }),
      ...(height === undefined ? {} : { height }),
      className: attrs.get('class') ?? '',
      alt: attrs.get('alt') ?? '',
    };
    for (const source of sources) {
      const href = source?.trim();
      if (!href || href.startsWith('#')) continue;
      const image = imageRef(href, baseUrl);
      if (image && isUsableImage({ ...img, src: image.url })) {
        return { url: image.url, mediaType: 'image/*', alt: '' };
      }
    }
    if (++count === 40) break;
  }
  return undefined;
}
