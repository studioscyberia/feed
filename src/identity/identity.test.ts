import { describe, expect, it } from 'vitest';
import { entropyToMnemonic } from '@scure/bip39';
import { wordlist as english } from '@scure/bip39/wordlists/english.js';
import { didFromPublicKey, facetDid, facetSecretKey, newSeed, publicKeyFromDid, seedToWords, signNode, verifier, wordsToSeed } from './keys';
import { createKeyring, open, passphraseStrength, seal, unlock, WrongPassphraseError } from './keyring';
import { ed25519 } from '@noble/curves/ed25519.js';
import type { NodeBase, Passphrase } from '../contracts';

const pass = 'una frase larga de prueba' as Passphrase;
const node: NodeBase = { '@context': 'rz:v1', schema: 1, id: 'urn:uuid:00000000-0000-7000-8000-000000000001', type: 'Fragment', created: 'a', updated: 'a', visibility: 'public' };

describe('semilla y palabras', () => {
  it('24 palabras que vuelven a dar la misma semilla', () => {
    const seed = newSeed();
    const words = seedToWords(seed);
    expect(words).toHaveLength(24);
    expect(wordsToSeed(words)).toEqual(seed);
  });
  it('una palabra cambiada falla sin adivinar', () => {
    const words = seedToWords(newSeed());
    words[3] = words[3] === 'abeja' ? 'abril' : 'abeja';
    expect(wordsToSeed(words)).toBeNull();
  });
  it('el vector BIP-39 de 24 palabras en inglés es el conocido', () => {
    // Vector oficial: 32 bytes en cero → "abandon ×23 art".
    const m = entropyToMnemonic(new Uint8Array(32), english);
    expect(m).toBe(`${'abandon '.repeat(23)}art`);
  });
});

describe('did:key (Ed25519)', () => {
  it('coincide con el vector conocido de la especificación did:key', () => {
    // Llave pública del ejemplo de la especificación (base58btc, multicodec 0xed01).
    const did = 'did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK';
    const pk = publicKeyFromDid(did);
    expect(pk).not.toBeNull();
    expect(didFromPublicKey(pk!)).toBe(did);
  });
  it('cada faceta deriva su propia llave y es estable', () => {
    const seed = newSeed();
    expect(facetDid(seed, 0)).toBe(facetDid(seed, 0));
    expect(facetDid(seed, 0)).not.toBe(facetDid(seed, 1));
    expect(publicKeyFromDid(facetDid(seed, 0))).toEqual(ed25519.getPublicKey(facetSecretKey(seed, 0)));
  });
});

describe('firmar y verificar', () => {
  const seed = newSeed();
  const did = facetDid(seed, 0);
  const proof = signNode(node, facetSecretKey(seed, 0), did, '2026-11-15T12:00:00Z');

  it('una firma válida verifica', async () => {
    const r = await verifier.verify({ ...node, proofs: [proof] });
    expect(r.valid).toHaveLength(1);
    expect(r.invalid).toHaveLength(0);
  });
  it('cambiar un byte del nodo la invalida', async () => {
    const r = await verifier.verify({ ...node, updated: 'b', proofs: [proof] });
    expect(r.valid).toHaveLength(0);
    expect(r.invalid).toHaveLength(1);
  });
  it('cambiar la firma la invalida', async () => {
    const bad = { ...proof, proofValue: proof.proofValue.slice(0, -2) + (proof.proofValue.endsWith('AA') ? 'BB' : 'AA') };
    expect((await verifier.verify({ ...node, proofs: [bad] })).invalid).toHaveLength(1);
  });
  it('una prueba de tipo desconocido se informa como desconocida, no como inválida', async () => {
    const r = await verifier.verify({ ...node, proofs: [{ ...proof, type: 'algo-del-futuro' }] });
    expect(r.unknown).toHaveLength(1);
    expect(r.invalid).toHaveLength(0);
  });
  it('firmar es determinista y no depende de las pruebas previas', () => {
    expect(signNode({ ...node, proofs: [proof] }, facetSecretKey(seed, 0), did, proof.created).proofValue).toBe(proof.proofValue);
  });
});

describe('llavero', () => {
  // Factor de trabajo bajo solo para que la prueba corra rápido; la app usa el de fábrica.
  const wf = 10;

  it('abre con la frase correcta y firma', async () => {
    const { keyring } = await createKeyring({ passphrase: pass, facetName: 'Yo', now: 'ahora', workFactor: wf });
    const signer = await unlock(keyring, pass, () => '2026-11-15T12:00:00Z');
    const did = keyring.facets[0]!.did;
    const p = await signer.sign(node, did);
    expect((await verifier.verify({ ...node, proofs: [p] })).valid).toHaveLength(1);
  });

  it('la frase equivocada falla con un mensaje que no da pistas', async () => {
    const { keyring } = await createKeyring({ passphrase: pass, facetName: 'Yo', now: 'ahora', workFactor: wf });
    await expect(unlock(keyring, 'otra frase distinta' as Passphrase, () => 'x')).rejects.toBeInstanceOf(WrongPassphraseError);
    await expect(unlock(keyring, 'otra frase distinta' as Passphrase, () => 'x')).rejects.toThrow('No se pudo abrir con esa frase.');
  });

  it('la caja es un archivo age estándar, con los parámetros dentro', async () => {
    const box = await seal(new TextEncoder().encode('hola'), pass, wf);
    expect(box.armored).toContain('-----BEGIN AGE ENCRYPTED FILE-----');
    expect(new TextDecoder().decode(await open(box, pass))).toBe('hola');
  });

  it('el secreto no aparece en ninguna parte del llavero ni de los mensajes de error', async () => {
    const { keyring, seed } = await createKeyring({ passphrase: pass, facetName: 'Yo', now: 'ahora', workFactor: wf });
    const dump = JSON.stringify(keyring);
    const hex = [...seed].map((b) => b.toString(16).padStart(2, '0')).join('');
    expect(dump).not.toContain(hex);
    expect(dump).not.toContain(pass);
    // La frase de recuperación completa y sus tres primeras palabras seguidas. Antes se buscaba cada palabra
    // suelta, y una palabra corriente («forma», «age») aparece por azar en «format» o «age» del propio llavero.
    const words = seedToWords(seed);
    expect(dump).not.toContain(words.join(' '));
    expect(dump).not.toContain(words.slice(0, 3).join(' '));
  });

  it('guarda secretos y facetas nuevas solo con la llave abierta', async () => {
    const { keyring } = await createKeyring({ passphrase: pass, facetName: 'Yo', now: 'ahora', workFactor: wf });
    const signer = await unlock(keyring, pass, () => 'ahora');
    await signer.setSecret('ai:x', 'token');
    expect(await signer.secret('ai:x')).toBe('token');
    const f = await signer.addFacet('Otra');
    expect(f.index).toBe(1);
    expect(signer.facets).toHaveLength(2);
  });

  it('avisa de frases débiles', () => {
    expect(passphraseStrength('corta')).toBe(0);
    expect(passphraseStrength('una frase larga de prueba')).toBeGreaterThanOrEqual(2);
  });
});
