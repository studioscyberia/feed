/**
 * Leer y escribir nodos (D20, D61; ADR 0003 y 0004).
 *
 * Regla única de formato: con `body` de texto, el archivo es Markdown con metadatos arriba; sin
 * él, JSON. Los metadatos van entre dos líneas `---` y están escritos en JSON (que es YAML
 * válido), así un editor cualquiera los abre sin que el proyecto dependa de un analizador YAML.
 * Los campos que esta versión no conoce se guardan aparte y se reescriben intactos (línea 1).
 */
import type { Codec, FileFormat, NodeBase, NodeId, NodeType, Sha256, Stored } from '../contracts';
import { canonicalBytes, sha256Of } from './canonical';
import { uuidOf } from './ids';

const BASE_KEYS = ['@context', 'schema', 'id', 'type', 'created', 'updated', 'author', 'visibility', 'tags', 'lang', 'license', 'provenance', 'decay', 'proofs'];

const KEYS_BY_TYPE: Record<NodeType, string[]> = {
  Fragment: ['kind', 'title', 'body', 'url', 'media', 'aspects'],
  Quote: ['target', 'excerpt', 'attribution', 'body'],
  Entity: ['kind', 'name', 'sameAs', 'body', 'creator', 'medium'],
  Facet: ['did', 'name', 'body'],
  Link: ['from', 'to', 'rel', 'label', 'context', 'status'],
  Map: ['kind', 'title', 'members', 'body'],
  Interest: ['aspect', 'weight'],
  Make: ['title', 'mode', 'body', 'sessions'],
  Source: ['kind', 'title', 'url', 'connector', 'transports', 'everyMinutes', 'params', 'origin', 'paused', 'ephemeral'],
  Recipe: ['title', 'lenses', 'rhythm', 'filters', 'forkedFrom'],
  Edition: ['recipe', 'seed', 'blocks', 'title', 'body'],
  DesignChange: ['before', 'after', 'note', 'by'],
  Suggestion: [],
  Offer: ['kind', 'title', 'body', 'media', 'price', 'contact'],
};

export class CodecError extends Error {}

const decoder = new TextDecoder();
const encoder = new TextEncoder();

function formatOf(node: NodeBase): FileFormat {
  const body = (node as { body?: unknown }).body;
  return typeof body === 'string' && body.length > 0 ? 'markdown' : 'json';
}

/**
 * TODO(human): `pathOf` decide en qué carpeta y con qué nombre vive cada nodo. Esta es una versión
 * que funciona; reescríbela con tu criterio (¿repartir por los dos últimos caracteres del uuid?
 * ¿por año? ¿plano?). Cambiarla después de M0 exige una migración.
 */
function pathOf(node: NodeBase): string {
  const ext = formatOf(node) === 'markdown' ? 'md' : 'json';
  const uuid = uuidOf(node.id as NodeId);
  if (node.type === 'Source') return `feed/sources/${uuid}.json`;
  if (node.type === 'Recipe') return `feed/recipes/${uuid}.json`;
  // Dos caracteres del final del uuid reparten los archivos en carpetas pequeñas
  // (el principio de un uuid v7 es la fecha y casi no cambia).
  return `territory/nodes/${uuid.slice(-2)}/${uuid}.${ext}`;
}

function parseObject(path: string, text: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new CodecError(`${path}: los metadatos no son JSON válido`);
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new CodecError(`${path}: los metadatos deben ser un objeto`);
  return value as Record<string, unknown>;
}

function parse(path: string, bytes: Uint8Array): Stored {
  const text = decoder.decode(bytes).replace(/\r\n/g, '\n');
  let raw: Record<string, unknown>;
  if (path.endsWith('.md')) {
    if (!text.startsWith('---\n')) throw new CodecError(`${path}: falta el bloque de metadatos`);
    const end = text.indexOf('\n---\n', 3);
    if (end < 0) throw new CodecError(`${path}: el bloque de metadatos no se cierra`);
    raw = parseObject(path, text.slice(4, end));
    let body = text.slice(end + 5);
    if (body.startsWith('\n')) body = body.slice(1);
    if (body.endsWith('\n')) body = body.slice(0, -1);
    raw.body = body;
  } else {
    raw = parseObject(path, text);
  }
  if (typeof raw.id !== 'string' || typeof raw.type !== 'string' || typeof raw.schema !== 'number') {
    throw new CodecError(`${path}: no es un nodo (faltan id, type o schema)`);
  }
  const known = new Set([...BASE_KEYS, ...(KEYS_BY_TYPE[raw.type as NodeType] ?? [])]);
  const node: Record<string, unknown> = {};
  const unknown: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) (known.has(k) ? node : unknown)[k] = v;
  const n = node as unknown as NodeBase;
  return { node: n, unknown, path, hash: sha256Of(canonicalize(n)) };
}

function serialize(stored: Stored): Uint8Array {
  const { body, ...rest } = stored.node as unknown as Record<string, unknown>;
  const all = { ...rest, ...stored.unknown };
  if (stored.path.endsWith('.md')) {
    return encoder.encode(`---\n${JSON.stringify(all, null, 2)}\n---\n\n${String(body ?? '')}\n`);
  }
  return encoder.encode(`${JSON.stringify(body === undefined ? all : { ...all, body }, null, 2)}\n`);
}

function canonicalize(node: NodeBase): Uint8Array {
  const { proofs: _proofs, ...rest } = node;
  return canonicalBytes(rest);
}

export const codec: Codec = {
  formatOf,
  pathOf,
  parse,
  serialize,
  canonicalize,
  hash: async (node: NodeBase): Promise<Sha256> => sha256Of(canonicalize(node)),
};

/** Atajo: un nodo nuevo, con su ruta, listo para escribir. */
export function storedFrom(node: NodeBase): Stored {
  return { node, unknown: {}, path: pathOf(node), hash: sha256Of(canonicalize(node)) };
}
