/** ¿Puede este firmante firmar con esa faceta? Evita descubrir el fallo a mitad de publicar. */
import type { Did, Signer } from '../contracts';

export function signerSecretFor(signer: Signer, did: Did): boolean {
  return signer.facets.some((f) => f.did === did && !f.retired);
}
