/**
 * Semilla, facetas y firmas (D61, D65; ADR 0003 y 0005).
 *
 * La semilla son 32 bytes al azar y se escribe como 24 palabras (BIP-39, lista en español).
 * De ella se deriva una llave Ed25519 por faceta. Una faceta se nombra con su propia llave
 * pública (`did:key`): no hay registro central. No se escribe criptografía propia: firmar y
 * derivar vienen de las bibliotecas auditadas `noble` y `scure`.
 */
import { ed25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { base58, base64url } from '@scure/base';
import { entropyToMnemonic, mnemonicToEntropy, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/spanish.js';
import type { Did, IsoDateTime, NodeBase, Proof, Verifier } from '../contracts';
import { canonicalBytes, sha256Of } from '../core/canonical';

export const PROOF_TYPE = 'ed25519-jcs-2026';
const ED25519_MULTICODEC = new Uint8Array([0xed, 0x01]);
const encoder = new TextEncoder();

export function newSeed(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

export function seedToWords(seed: Uint8Array): string[] {
  return entropyToMnemonic(seed, wordlist).split(' ');
}

/** Devuelve la semilla, o `null` si las palabras no son válidas (palabra mal escrita o fuera de orden). */
export function wordsToSeed(words: string[]): Uint8Array | null {
  const phrase = words.map((w) => w.trim().toLowerCase()).filter(Boolean).join(' ');
  if (!validateMnemonic(phrase, wordlist)) return null;
  return mnemonicToEntropy(phrase, wordlist);
}

export function facetSecretKey(seed: Uint8Array, index: number): Uint8Array {
  return hkdf(sha256, seed, encoder.encode('rz:facet'), encoder.encode(`facet/${index}`), 32);
}

export function didFromPublicKey(publicKey: Uint8Array): Did {
  const bytes = new Uint8Array(ED25519_MULTICODEC.length + publicKey.length);
  bytes.set(ED25519_MULTICODEC);
  bytes.set(publicKey, ED25519_MULTICODEC.length);
  return `did:key:z${base58.encode(bytes)}`;
}

export function publicKeyFromDid(did: Did): Uint8Array | null {
  if (!did.startsWith('did:key:z')) return null;
  try {
    const bytes = base58.decode(did.slice('did:key:z'.length));
    if (bytes.length !== 34 || bytes[0] !== 0xed || bytes[1] !== 0x01) return null;
    return bytes.slice(2);
  } catch {
    return null;
  }
}

export function facetDid(seed: Uint8Array, index: number): Did {
  return didFromPublicKey(ed25519.getPublicKey(facetSecretKey(seed, index)));
}

/** Firma un valor en su forma canónica, sin `proofs`. La prueba declara qué cubre. */
export function signValue(value: object, secretKey: Uint8Array, as: Did, created: IsoDateTime): Proof {
  const { proofs: _proofs, ...unsigned } = value as { proofs?: unknown };
  const bytes = canonicalBytes(unsigned);
  return {
    type: PROOF_TYPE,
    verificationMethod: as,
    created,
    covers: sha256Of(bytes),
    proofValue: base64url.encode(ed25519.sign(bytes, secretKey)).replace(/=+$/, ''),
  };
}

/**
 * TODO(human): la clasificación de `verify`. Cada prueba es válida, inválida o desconocida.
 * Esta versión: tipo desconocido → desconocida (se conserva y se informa, no falla);
 * llave ilegible, `covers` que no coincide con el nodo o firma que no verifica → inválida.
 */
export function signNode(node: NodeBase, secretKey: Uint8Array, as: Did, created: IsoDateTime): Proof {
  return signValue(node, secretKey, as, created);
}

/** Verifica las pruebas de cualquier valor firmado (un nodo, o lo que cruza la membrana al publicar). */
export async function verifyValue(value: { proofs?: Proof[] } & object) {
  {
    const { proofs = [], ...unsigned } = value;
    const bytes = canonicalBytes(unsigned);
    const covers = sha256Of(bytes);
    const out = { valid: [] as Proof[], invalid: [] as Proof[], unknown: [] as Proof[] };
    for (const proof of proofs) {
      if (proof.type !== PROOF_TYPE) {
        out.unknown.push(proof);
        continue;
      }
      const key = publicKeyFromDid(proof.verificationMethod);
      let ok = false;
      if (key && proof.covers === covers) {
        try {
          ok = ed25519.verify(base64url.decode(padBase64url(proof.proofValue)), bytes, key);
        } catch {
          ok = false;
        }
      }
      (ok ? out.valid : out.invalid).push(proof);
    }
    return out;
  }
}

export const verifier: Verifier = {
  verify: (node: NodeBase) => verifyValue(node),
};

function padBase64url(s: string): string {
  return s + '='.repeat((4 - (s.length % 4)) % 4);
}
