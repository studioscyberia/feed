/**
 * El recolector (D58, D60; ADR 0007): recorre las fuentes, deja sedimento y estado en el almacén.
 * Idempotente: correrlo dos veces no duplica. Nunca tiene la llave: no firma ni publica (D62).
 */
import { concatBytes } from '@noble/hashes/utils.js';
import type {
  CollectContext, Collector, CollectorBudget, Connector, IsoDateTime, NodeId, PageRenderer, RunReport, SedimentItem, SourceNode, SourceState, Store, Stored, Transport, WriteOp,
} from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { t } from '../app/i18n';
import { codec } from '../core/codec';
import { uuidOf } from '../core/ids';
import { listPaths, putFile, readText } from '../stores/memory';
import { planBackfill } from './backfill';
import { FeedParseError } from './feed-common';
import { type FeedCollectResult } from './feed-xml';
import { minutesToWait, screen, withStableIdentity } from './ephemeral';
import { feedOrPage, pageAuto } from './page-auto';
import { pageRecipe, parseRecipe } from './recipe';
import { renderedTransport } from './rendered-transport';
import { RequestBudgetFailure, TransportFailure } from './transport';
import { wpJson } from './wp-json';

export const SEEN_LIMIT = 2000;
const MAX_TEXT_CHARS = 8000;
const encoder = new TextEncoder();

type FeedSourceReport = RunReport['sources'][number] & { duplicateOf?: NodeId };

interface FeedRunReport extends RunReport {
  sources: FeedSourceReport[];
}

export const sedimentPath = (source: NodeId, day: string) => `sediment/${uuidOf(source)}/${day}.jsonl`;
export const statePath = (source: NodeId) => `feed/state/${uuidOf(source)}.json`;

export async function readStoredSources(store: Store): Promise<(Stored & { node: SourceNode })[]> {
  const out: (Stored & { node: SourceNode })[] = [];
  for (const path of await listPaths(store, 'feed/sources/')) {
    const bytes = await store.read(path);
    if (!bytes) continue;
    try {
      const stored = codec.parse(path, bytes);
      if (stored.node.type === 'Source') out.push({ ...stored, node: stored.node as SourceNode });
    } catch {
      /* un archivo dañado no detiene al resto; la revisión de entrada lo informa */
    }
  }
  return out;
}

export async function readSources(store: Store): Promise<SourceNode[]> {
  return (await readStoredSources(store)).map(({ node }) => node);
}

export async function readState(store: Store, source: NodeId): Promise<SourceState> {
  const raw = await readText(store, statePath(source));
  if (raw) {
    try {
      return JSON.parse(raw) as SourceState;
    } catch {
      /* estado dañado: se empieza de cero */
    }
  }
  return { source, seen: [] };
}

export async function readSediment(store: Store): Promise<SedimentItem[]> {
  const out: SedimentItem[] = [];
  for (const path of await listPaths(store, 'sediment/')) {
    const raw = await readText(store, path);
    if (!raw) continue;
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      try {
        const item = JSON.parse(line) as SedimentItem;
        if (item && typeof item.key === 'string') out.push(item);
      } catch {
        /* línea dañada: se salta */
      }
    }
  }
  return out;
}

function safeOrigin(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return 'null';
  }
}

export function newSource(id: NodeId, url: string, title: string | undefined, now: IsoDateTime): SourceNode {
  let host = url;
  try {
    host = new URL(url).host;
  } catch {
    /* se valida antes de llamar */
  }
  return {
    '@context': 'rz:v1',
    schema: SCHEMA_VERSION,
    id,
    type: 'Source',
    created: now,
    updated: now,
    visibility: 'private',
    kind: 'feed',
    title: title?.trim() || host,
    url,
    connector: 'feed-xml',
    transports: ['collector'],
    everyMinutes: 60,
    origin: 'person',
    ...(title?.trim() ? {} : { params: { autoTitle: true } }),
  };
}

/** ¿Esta fuente se lee con el navegador de la persona (capa 6, ADR 0031)? Lo dice su primer transporte. */
export const readsWithBrowser = (source: SourceNode): boolean => source.transports[0] === 'extension';

/** Los transportes de una fuente según cómo se lea: con el navegador, el recolector queda para robots.txt y lo demás. */
export const transportsFor = (browser: boolean): SourceNode['transports'] => (browser ? ['extension', 'collector'] : ['collector']);

/** Lo que una página pintada con JavaScript debe mostrar antes de leerla: la entrada de su receta, si la tiene. */
function readyWhen(source: SourceNode): string | undefined {
  const text = source.params?.recipe;
  if (typeof text !== 'string') return undefined;
  try {
    return parseRecipe(text).entrada;
  } catch {
    return undefined;
  }
}

/** Sin puente a una extensión (la app de escritorio, por ejemplo) una fuente que pide el navegador falla diciendo por qué. */
const noRenderer: PageRenderer = {
  async render(url) {
    throw new TransportFailure({ code: 'unavailable', url, message: t('feed.render.error.no-bridge') });
  },
};

/**
 * `clock` devuelve milisegundos y solo sirve para el tope de tiempo de la corrida (`budget.maxMs`);
 * se inyecta para probarlo sin esperar de verdad. No tiene que ver con `now`, que es la fecha que
 * se escribe en los archivos.
 */
export function makeCollector(deps: { transport: Transport; render?: PageRenderer; connectors?: Connector[]; clock?: () => number }) {
  const connectors = new Map((deps.connectors ?? [feedOrPage, wpJson, pageRecipe, pageAuto]).map((c) => [c.id, c]));
  const clock = deps.clock ?? Date.now;
  return {
    async run(store: Store, opts: { now: IsoDateTime; budget: CollectorBudget; only?: NodeId[]; scheduled?: boolean }): Promise<FeedRunReport> {
      const report: FeedRunReport = { started: opts.now, finished: opts.now, sources: [], expired: 0 };
      const backfill: { entry: FeedSourceReport; items: SedimentItem[] }[] = [];
      let requests = 0;
      const startedAt = clock();
      // Cada petición cuenta contra el tope de la corrida, también la lectura con el navegador.
      const spend = (url: string) => {
        if (requests >= opts.budget.maxRequests) {
          throw new RequestBudgetFailure({ code: 'unavailable', url, message: t('feed.error.request-budget') });
        }
        requests += 1;
      };
      const transport: Transport = {
        kind: deps.transport.kind,
        available: () => deps.transport.available(),
        async fetch(req) {
          spend(req.url);
          return deps.transport.fetch(req);
        },
      };
      const queue = await oldestFirst(store, await readStoredSources(store));
      for (const stored of queue) {
        const source = stored.node;
        if (opts.only && !opts.only.includes(source.id)) continue;
        if (source.paused) {
          report.sources.push({ source: source.id, transport: null, newItems: 0, skipped: 'paused' });
          continue;
        }
        const connector = connectors.get(source.connector);
        if (!connector || !source.transports.includes(deps.transport.kind)) {
          report.sources.push({ source: source.id, transport: null, newItems: 0, skipped: 'no-transport' });
          continue;
        }
        // El tope de tiempo se mira antes de empezar cada fuente: no corta a la que ya está en marcha,
        // así que la corrida puede pasarse lo que tarde una sola fuente (D113).
        if (requests >= opts.budget.maxRequests || clock() - startedAt >= opts.budget.maxMs) {
          report.sources.push({ source: source.id, transport: null, newItems: 0, skipped: 'budget' });
          continue;
        }
        const prev = await readState(store, source.id);
        if (source.ephemeral) {
          // Una fuente efímera se lee cuando la persona lo pide, nunca por un programa (D124): jalar sin pausa
          // es el gesto de la máquina tragamonedas, y cada lectura es una visita a la cuenta de la persona.
          if (opts.scheduled) {
            report.sources.push({ source: source.id, transport: null, newItems: 0, skipped: 'manual-only' });
            continue;
          }
          const wait = minutesToWait(prev.lastOk, source.ephemeral, opts.now);
          if (wait > 0) {
            report.sources.push({ source: source.id, transport: null, newItems: 0, skipped: 'not-due', waitMinutes: wait });
            continue;
          }
        }
        const browser = readsWithBrowser(source);
        const waitFor = browser ? readyWhen(source) : undefined;
        const sourceTransport = browser
          ? renderedTransport(transport, deps.render ?? noRenderer, safeOrigin(source.url), { ...(waitFor ? { waitFor } : {}), onRender: spend })
          : transport;
        const ctx: CollectContext = { transport: sourceTransport, state: prev, now: opts.now, maxTextChars: MAX_TEXT_CHARS };
        try {
          const result = (await connector.collect(source, ctx)) as FeedCollectResult;
          const url = result.discoveredUrl ?? source.url;
          const nextConnector = result.discoveredConnector ?? source.connector;
          const nextKind = result.discoveredKind ?? source.kind;
          const destinationChanged = url !== source.url || nextConnector !== source.connector;
          const retryAfter = result.wpContentRetryAfter;
          const previousRetry = source.params?.wpContentRetryAfter;
          const retryChanged = retryAfter !== undefined && (retryAfter ?? undefined) !== previousRetry;
          if (result.discoveredUrl) {
            const duplicate = (await readSources(store)).find((other) => other.id !== source.id && other.url === url);
            if (duplicate) {
              if (!prev.lastOk && prev.seen.length === 0 && (await listPaths(store, `sediment/${uuidOf(source.id)}/`)).length === 0) {
                const removed = await store.apply([{ op: 'delete', path: stored.path }]);
                if (removed.failed) throw new Error(`${removed.failed.code}: ${removed.failed.message}`);
              }
              report.sources.push({ source: source.id, transport: sourceTransport.kind, newItems: 0, duplicateOf: duplicate.id });
              continue;
            }
          }
          const title = source.params?.autoTitle ? result.title : undefined;
          const seen = new Set(prev.seen);
          // En una fuente efímera, la identidad de cada entrada se limpia y lo que los filtros dejan fuera no entra:
          // ni se guarda ni se anota como visto (un filtro es provisional: si cambia, esas entradas pueden volver).
          const found = source.ephemeral ? withStableIdentity(source.id, result.items) : result.items;
          const screened = source.ephemeral ? screen(found, source.ephemeral) : undefined;
          const candidates = screened ? screened.kept : found;
          const fresh = candidates.filter((i) => !seen.has(i.key));
          const unchanged = !source.ephemeral && !prev.lastError && !destinationChanged && !retryChanged && fresh.length === 0 && result.state.etag === prev.etag && result.state.lastModified === prev.lastModified;
          const writes: Extract<WriteOp, { op: 'put' }>[] = [];
          if (!unchanged) {
            const sediment = await planSedimentAppend(store, source.id, fresh, opts.now);
            if (sediment) writes.push(sediment);
            const next: SourceState = { ...result.state, lastRun: opts.now, lastOk: opts.now, seen: [...prev.seen, ...fresh.map((i) => i.key)].slice(-SEEN_LIMIT) };
            delete next.lastError;
            delete next.lastRead;
            if (screened) {
              next.lastRead = {
                at: opts.now,
                found: found.length,
                known: candidates.length - fresh.length,
                filtered: screened.dropped,
                ...(Object.keys(screened.byRule).length ? { byRule: screened.byRule } : {}),
                ...(screened.outside ? { outsideInclude: screened.outside } : {}),
                fresh: fresh.length,
              };
            }
            writes.push({ op: 'put', path: statePath(source.id), data: encoder.encode(JSON.stringify(next, null, 2)) });
          }
          if (destinationChanged || title || retryChanged) {
            const params = { ...source.params };
            if (title) params.autoTitle = false;
            if (retryAfter === null) delete params.wpContentRetryAfter;
            else if (retryAfter !== undefined) params.wpContentRetryAfter = retryAfter;
            const updated = {
              ...source,
              url,
              connector: nextConnector,
              kind: nextKind,
              updated: opts.now,
              ...(title ? { title } : {}),
              ...(title || retryChanged ? { params } : {}),
            };
            writes.push({ op: 'put', path: stored.path, data: codec.serialize({ ...stored, node: updated }) });
          }
          if ((destinationChanged || retryChanged) && store.capabilities.atomicBatch) {
            // La consulta, el lector y sus validadores deben cambiar a la vez que el sedimento.
            const saved = await store.apply(writes);
            if (saved.failed) throw new Error(`${saved.failed.code}: ${saved.failed.message}`);
          } else {
            for (const { path, data } of writes) await putFile(store, path, data);
          }
          const entry: FeedSourceReport = {
            source: source.id,
            transport: sourceTransport.kind,
            newItems: fresh.length,
            ...(screened ? { filtered: screened.dropped, known: candidates.length - fresh.length } : {}),
          };
          report.sources.push(entry);
          const seenItems = candidates.filter((i) => seen.has(i.key));
          if (seenItems.length) backfill.push({ entry, items: seenItems });
        } catch (e) {
          const err = describeError(e, opts.now);
          if (!(e instanceof TransportFailure && e.preserveSourceState)) {
            await putFile(store, statePath(source.id), JSON.stringify({ ...prev, lastRun: opts.now, lastError: err }, null, 2));
          }
          report.sources.push({ source: source.id, transport: sourceTransport.kind, newItems: 0, error: err });
        }
      }
      await applyBackfill(store, backfill, opts.now);
      report.finished = opts.now;
      return report;
    },
  } satisfies Collector;
}

/**
 * Las fuentes que llevan más tiempo sin correr van primero (las que nunca corrieron, antes que
 * todas). Si el tope de la corrida deja fuentes sin tocar, la próxima vez empiezan por ellas en vez
 * de repetir siempre las primeras. A igual fecha se conserva el orden del almacén.
 */
async function oldestFirst<T extends Stored & { node: SourceNode }>(store: Store, sources: T[]): Promise<T[]> {
  const lastRun = new Map<NodeId, string>();
  for (const { node } of sources) lastRun.set(node.id, (await readState(store, node.id)).lastRun ?? '');
  return [...sources].sort((a, b) => (lastRun.get(a.node.id)! < lastRun.get(b.node.id)! ? -1 : lastRun.get(a.node.id)! > lastRun.get(b.node.id)! ? 1 : 0));
}

async function applyBackfill(store: Store, candidates: { entry: FeedSourceReport; items: SedimentItem[] }[], now: IsoDateTime): Promise<void> {
  const writes: WriteOp[] = [];
  try {
    for (const { entry, items } of candidates) {
      const planned = await planBackfill(store, entry.source, items);
      if (planned === null) {
        console.warn(`Se omitió el relleno de la fuente ${entry.source} porque su sedimento supera 5.000 líneas.`);
      } else {
        writes.push(...planned);
      }
    }
    if (!writes.length) return;
    if (!store.capabilities.atomicBatch) throw new Error('El almacén no admite un lote atómico.');
    const result = await store.apply(writes);
    if (result.failed) throw new Error(`${result.failed.code}: ${result.failed.message}`);
  } catch (cause) {
    const detail = `Falló el relleno del sedimento: ${cause instanceof Error ? cause.message : String(cause)}`;
    for (const { entry } of candidates) entry.error = { at: now, code: 'parse', detail };
    console.warn(detail);
  }
}

async function planSedimentAppend(store: Store, source: NodeId, items: SedimentItem[], now: IsoDateTime): Promise<Extract<WriteOp, { op: 'put' }> | undefined> {
  if (items.length === 0) return;
  const day = now.slice(0, 10);
  const path = sedimentPath(source, day);
  const existing = (await store.read(path)) ?? new Uint8Array();
  const lines = items.map((i) => JSON.stringify(i)).join('\n');
  const separator = existing.length && existing.at(-1) !== 10 ? '\n' : '';
  const added = encoder.encode(`${separator}${lines}\n`);
  return { op: 'put', path, data: concatBytes(existing, added) };
}

function describeError(e: unknown, at: IsoDateTime): NonNullable<SourceState['lastError']> {
  if (e instanceof TransportFailure) return { at, code: e.error.code, detail: e.error.message };
  if (e instanceof FeedParseError) return { at, code: e.code, detail: e.message };
  const code = (e as { code?: string }).code;
  const message = e instanceof Error ? e.message : 'Error desconocido';
  return { at, code: code === 'http' ? 'http' : 'parse', detail: message };
}

/** Borra sedimento más viejo que `days`. Devuelve cuántos archivos caducaron (D60: el sedimento caduca). */
export async function expireSediment(store: Store, now: IsoDateTime, days: number): Promise<number> {
  const limit = new Date(now).getTime() - days * 86_400_000;
  let n = 0;
  for (const path of await listPaths(store, 'sediment/')) {
    const day = /(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(path)?.[1];
    if (day && new Date(`${day}T00:00:00Z`).getTime() < limit) {
      const r = await store.apply([{ op: 'delete', path }]);
      if (!r.failed) n += 1;
    }
  }
  return n;
}
