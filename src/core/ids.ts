/**
 * Identificadores de nodos propios: UUID versión 7 (ADR 0003). Empiezan con la fecha, así que se
 * ordenan solos, y el resto es azar. La hora y el azar llegan como argumentos: el núcleo no los
 * toma por su cuenta.
 */
import type { NodeId } from '../contracts';

export function uuidV7(nowMs: number, random: Uint8Array): NodeId {
  if (random.length < 10) throw new Error('uuidV7 necesita 10 bytes de azar');
  const bytes = new Uint8Array(16);
  const ts = BigInt(Math.floor(nowMs));
  for (let i = 0; i < 6; i++) bytes[i] = Number((ts >> BigInt(8 * (5 - i))) & 0xffn);
  bytes.set(random.subarray(0, 10), 6);
  bytes[6] = (bytes[6]! & 0x0f) | 0x70; // versión 7
  bytes[8] = (bytes[8]! & 0x3f) | 0x80; // variante RFC 4122
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `urn:uuid:${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Con el reloj y el azar del entorno. Solo para los bordes de la app, nunca para el núcleo puro. */
export function newNodeId(): NodeId {
  return uuidV7(Date.now(), crypto.getRandomValues(new Uint8Array(10)));
}

export function uuidOf(id: NodeId): string {
  return id.slice('urn:uuid:'.length);
}
