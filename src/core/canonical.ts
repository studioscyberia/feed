/**
 * Forma canónica y hash (D61, ADR 0003).
 *
 * Canonicalizar es dejar un objeto con una sola escritura posible: las claves ordenadas y sin
 * espacios. Así dos programas distintos obtienen los mismos bytes del mismo dato, y por tanto
 * el mismo hash y la misma firma. Es la parte de JCS (RFC 8785) que importa aquí: el orden de
 * claves; los números y las cadenas ya salen como pide la RFC porque JSON.stringify de
 * JavaScript sigue las mismas reglas de serialización.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { base64url } from '@scure/base';
import type { Sha256 } from '../contracts';

const encoder = new TextEncoder();

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as object).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) out[key] = sortKeys(v);
    }
    return out;
  }
  return value;
}

/** JSON canónico como texto. Descarta `undefined`, igual que JSON.stringify. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

export function canonicalBytes(value: unknown): Uint8Array {
  return encoder.encode(canonicalJson(value));
}

export function sha256Of(bytes: Uint8Array): Sha256 {
  return `sha256-${base64url.encode(sha256(bytes)).replace(/=+$/, '')}`;
}
