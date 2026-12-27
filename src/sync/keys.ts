/**
 * Las llaves de la copia sellada (ADR 0028, D62, D95). Salen de la **semilla** de la persona
 * (las mismas 24 palabras que recuperan sus firmas), con una derivación aparte, así que:
 *
 * - quien escribe su frase en un aparato nuevo obtiene la semilla y, con ella, estas llaves;
 * - quien perdió la frase pero guarda las 24 palabras también puede abrir la copia;
 * - GitHub nunca ve la semilla: solo la caja cifrada con la frase, que ya viaja en el llavero.
 *
 * La identidad es una llave X25519 en el formato de age (`AGE-SECRET-KEY-1…`): cualquier
 * herramienta age abre los archivos de la copia con ella, aunque esta app no exista (éxodo).
 * El nombre de cada archivo en el espejo sale de `nameKey`, que no es una llave de cifrado: solo
 * sirve para que el nombre no diga nada.
 */
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bech32 } from '@scure/base';
import { identityToRecipient } from 'age-encryption';

const encoder = new TextEncoder();
const DOMAIN = encoder.encode('rz:sync');

export interface SyncKeys {
  /** `AGE-SECRET-KEY-1…`: descifra los archivos del espejo. Secreta. */
  identity: string;
  /** `age1…`: la llave pública con la que se cifra. **No se publica**: quien no la conoce no puede fabricar archivos que la app acepte. */
  recipient: string;
  /** Sale de la misma semilla; da los nombres opacos de los archivos. Secreta. */
  nameKey: Uint8Array;
}

export async function deriveSyncKeys(seed: Uint8Array): Promise<SyncKeys> {
  const scalar = hkdf(sha256, seed, DOMAIN, encoder.encode('identity/v1'), 32);
  const identity = bech32.encodeFromBytes('AGE-SECRET-KEY-', scalar).toUpperCase();
  return {
    identity,
    recipient: await identityToRecipient(identity),
    nameKey: hkdf(sha256, seed, DOMAIN, encoder.encode('names/v1'), 32),
  };
}
