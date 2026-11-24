/** Límites y conversiones que comparten los lectores de feeds (D58; ADR 0007). */
import { sha256 } from '@noble/hashes/sha2.js';
import { base64url } from '@scure/base';
import type { FetchRequest, SedimentItem, SourceState } from '../contracts';
import { allowFeedUrl } from './url-policy';

export class FeedParseError extends Error {}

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
