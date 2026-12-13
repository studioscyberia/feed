import { concatBytes } from '@noble/hashes/utils.js';
import type { NodeId, SedimentItem, Store, WriteOp } from '../contracts';
import { sha256Of } from '../core/canonical';
import { uuidOf } from '../core/ids';

const MAX_LINES = 5000;
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const encoder = new TextEncoder();

export function backfillFields(stored: SedimentItem, incoming: SedimentItem): Partial<SedimentItem> | null {
  /* TODO(human): Seguir cambios de título o resumen puede borrar lo que la persona vio.
   * Rellenar el texto completo puede hacer que las entradas salten en la edición.
   * Reemplazar una imagen cambiada puede introducir datos hostiles de la fuente. */
  const patch: Partial<SedimentItem> = {};
  if (stored.media === undefined && incoming.media?.length) patch.media = incoming.media;
  if (stored.published === undefined && incoming.published !== undefined) patch.published = incoming.published;
  const duration = incoming.extra?.durationSeconds;
  const extra = stored.extra;
  const writableExtra = extra === undefined || (extra !== null && typeof extra === 'object' && !Array.isArray(extra));
  if (writableExtra && extra?.durationSeconds === undefined && typeof duration === 'number') patch.extra = { ...extra, durationSeconds: duration };
  return Object.keys(patch).length ? patch : null;
}

function* lineRanges(bytes: Uint8Array): Iterable<[start: number, end: number]> {
  for (let start = 0; start < bytes.length;) {
    const newline = bytes.indexOf(10, start);
    const end = newline === -1 ? bytes.length : newline;
    yield [start, end];
    start = end + 1;
  }
}

function parseLine(bytes: Uint8Array): SedimentItem | null {
  try {
    return JSON.parse(decoder.decode(bytes)) as SedimentItem | null;
  } catch {
    return null;
  }
}

function rewriteFile(bytes: Uint8Array, source: NodeId, incoming: ReadonlyMap<string, SedimentItem>): Uint8Array | null {
  const parts: Uint8Array[] = [];
  let copiedTo = 0;
  for (let [start, end] of lineRanges(bytes)) {
    if (start === 0 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3;
    if (end > start && bytes[end - 1] === 13) end -= 1;
    const stored = parseLine(bytes.subarray(start, end));
    const item = stored?.source === source ? incoming.get(stored.key) : undefined;
    if (!stored || !item) continue;
    const patch = backfillFields(stored, item);
    if (!patch) continue;
    // Copia los tramos intactos directamente, incluso los bytes que no se puedan decodificar.
    parts.push(bytes.subarray(copiedTo, start), encoder.encode(JSON.stringify({ ...stored, ...patch })));
    copiedTo = end;
  }
  if (parts.length === 0) return null;
  return concatBytes(...parts, bytes.subarray(copiedTo));
}

/** Prepara escrituras para una fuente. null indica que supera el límite de líneas. */
export async function planBackfill(store: Store, source: NodeId, items: SedimentItem[]): Promise<WriteOp[] | null> {
  const prefix = `sediment/${uuidOf(source)}/`;
  const incoming = new Map(items.map((item) => [item.key, item]));
  const writes: WriteOp[] = [];
  let lineCount = 0;
  for await (const { path } of store.list(prefix)) {
    if (!path.endsWith('.jsonl') || path.indexOf('/', prefix.length) !== -1) continue;
    const bytes = await store.read(path);
    if (!bytes) continue;
    for (const _ of lineRanges(bytes)) {
      if (++lineCount > MAX_LINES) return null;
    }
    const data = rewriteFile(bytes, source, incoming);
    if (data) writes.push({ op: 'put', path, data, ifMatch: sha256Of(bytes) });
  }
  return writes;
}
