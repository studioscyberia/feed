/**
 * Llavero y secretos (D62, D65, D95; ADR 0005 y 0024).
 *
 * El llavero es `keyring.json`. La semilla y los secretos van cada uno en una caja en el formato
 * estándar age, cifrada con la frase: se abre con cualquier herramienta age aunque esta app no
 * exista. La frase no se guarda ni se registra. Una frase equivocada falla sin dar pistas.
 *
 * Sin llave se puede leer, no actuar: `unlock` devuelve el firmante solo si la frase abre la caja.
 */
import { armor, Decrypter, Encrypter } from 'age-encryption';
import type { Did, FacetEntry, IsoDateTime, Keyring, NodeBase, Passphrase, Proof, SealedBox, SecretName, Signer } from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { didFromPublicKey, facetSecretKey, newSeed, signNode } from './keys';
import { ed25519 } from '@noble/curves/ed25519.js';

/**
 * Costo de derivar la llave de la frase (log2). Lento a propósito, pero dentro del presupuesto de
 * ingeniería (0,5 a 2 s al abrir) también en un navegador, que es varias veces más lento que Node:
 * con 16, abrir tarda ~0,4 s en Node. Cada caja lleva su propio factor, así que subirlo después
 * no rompe llaveros ya creados.
 */
export const DEFAULT_WORK_FACTOR = 16;

export class WrongPassphraseError extends Error {
  constructor() {
    super('No se pudo abrir con esa frase.');
  }
}

export async function seal(plain: Uint8Array, passphrase: Passphrase, workFactor = DEFAULT_WORK_FACTOR): Promise<SealedBox> {
  const e = new Encrypter();
  e.setPassphrase(passphrase);
  e.setScryptWorkFactor(workFactor);
  return { format: 'age', armored: armor.encode(await e.encrypt(plain)) };
}

export async function open(box: SealedBox, passphrase: Passphrase): Promise<Uint8Array> {
  const d = new Decrypter();
  d.addPassphrase(passphrase);
  try {
    return await d.decrypt(armor.decode(box.armored));
  } catch {
    // Mismo mensaje para toda falla: no se dice si fue la frase o la caja.
    throw new WrongPassphraseError();
  }
}

export interface NewKeyring {
  keyring: Keyring;
  seed: Uint8Array;
}

export async function createKeyring(opts: { passphrase: Passphrase; facetName: string; now: IsoDateTime; workFactor?: number }): Promise<NewKeyring> {
  const seed = newSeed();
  const wf = opts.workFactor ?? DEFAULT_WORK_FACTOR;
  const did = didFromPublicKey(ed25519.getPublicKey(facetSecretKey(seed, 0)));
  const keyring: Keyring = {
    schema: SCHEMA_VERSION,
    sealedSeed: await seal(seed, opts.passphrase, wf),
    sealedSecrets: await seal(new TextEncoder().encode('{}'), opts.passphrase, wf),
    facets: [{ index: 0, did, name: opts.facetName, created: opts.now }],
  };
  return { keyring, seed };
}

/**
 * Un firmante en memoria. Lo crea `unlock` y vive solo mientras la persona está dentro.
 * Los secretos nunca se imprimen ni se incluyen en mensajes de error.
 */
export function makeSigner(keyring: Keyring, seed: Uint8Array, now: () => IsoDateTime, onChange?: (k: Keyring, secrets: Record<string, string>) => Promise<void>, secrets: Record<string, string> = {}): Signer {
  const facets = [...keyring.facets];
  return {
    get facets(): readonly FacetEntry[] {
      return facets;
    },
    async sign(node: NodeBase, as: Did): Promise<Proof> {
      const f = facets.find((x) => x.did === as && !x.retired);
      if (!f) throw new Error('Esa faceta no existe o está retirada.');
      return signNode(node, facetSecretKey(seed, f.index), as, now());
    },
    async secret(name: SecretName) {
      return secrets[name] ?? null;
    },
    async setSecret(name: SecretName, value: string | null) {
      if (value === null) delete secrets[name];
      else secrets[name] = value;
      await onChange?.({ ...keyring, facets }, secrets);
    },
    async addFacet(name: string): Promise<FacetEntry> {
      const index = Math.max(-1, ...facets.map((f) => f.index)) + 1;
      const entry: FacetEntry = { index, did: didFromPublicKey(ed25519.getPublicKey(facetSecretKey(seed, index))), name, created: now() };
      facets.push(entry);
      await onChange?.({ ...keyring, facets }, secrets);
      return entry;
    },
    async retireFacet(did: Did, successor?: Did): Promise<void> {
      const f = facets.find((x) => x.did === did);
      if (!f) return;
      f.retired = { at: now(), ...(successor ? { successor } : {}) };
      await onChange?.({ ...keyring, facets }, secrets);
    },
  };
}

export async function unlock(keyring: Keyring, passphrase: Passphrase, now: () => IsoDateTime, onChange?: Parameters<typeof makeSigner>[3]): Promise<Signer> {
  const seed = await open(keyring.sealedSeed, passphrase);
  const secretsBytes = await open(keyring.sealedSecrets, passphrase);
  let secrets: Record<string, string> = {};
  try {
    secrets = JSON.parse(new TextDecoder().decode(secretsBytes)) as Record<string, string>;
  } catch {
    secrets = {};
  }
  return makeSigner(keyring, seed, now, onChange, secrets);
}

/**
 * TODO(human): la estimación de fuerza de la frase y el umbral bajo el cual la app avisa.
 * Esta versión solo cuenta largo y variedad de caracteres; reescríbela con tu criterio
 * (¿palabras en vez de caracteres? ¿lista de frases comunes?). Devuelve 0 a 4.
 */
export function passphraseStrength(p: string): 0 | 1 | 2 | 3 | 4 {
  if (p.length < 8) return 0;
  const classes = [/[a-záéíóúñ]/, /[A-ZÁÉÍÓÚÑ]/, /\d/, /[^\w\s]/, /\s/].filter((r) => r.test(p)).length;
  const score = (p.length >= 12 ? 2 : 1) + (classes >= 3 ? 1 : 0) + (p.length >= 20 ? 1 : 0);
  return Math.min(4, score) as 1 | 2 | 3 | 4;
}

/** Umbral por debajo del cual la interfaz avisa (no bloquea: la persona decide). */
export const WEAK_PASSPHRASE_BELOW = 2;
