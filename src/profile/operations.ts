/**
 * Intenciones (D90, ADR 0025 en versión mínima): lo que la persona pide a su perfil, sin decir
 * cómo se muestra. La interfaz llama a estas funciones y no a los paquetes del núcleo; así otra
 * superficie (el teléfono, una orden de terminal) pediría exactamente lo mismo.
 */
import type { EditionNode, EphemeralPolicy, EphemeralReading, FragmentNode, IsoDateTime, LearningState, NodeBase, NodeId, PageRenderer, QuoteNode, RecipeNode, SedimentItem, SourceNode, Store, Transport, Visibility, WriteOp } from '../contracts';
import { sha256Of } from '../core/canonical';
import { codec, storedFrom } from '../core/codec';
import { newNodeId, uuidOf } from '../core/ids';
import { makeRetain, touch } from '../core/territory';
import { SEEN_LIMIT, expireSediment, makeCollector, newSource, readSediment, readSources, readState, readStoredSources, readsWithBrowser, statePath, transportsFor } from '../collector/collector';
import { DEFAULT_EPHEMERAL, isGone, normalizePolicy, previewGone, stableUrl, type ForgetContext } from '../collector/ephemeral';
import { itemKey } from '../collector/feed-common';
import { pageRecipe, parseRecipe } from '../collector/recipe';
import { normalizeFeedUrl, sameFeedAddress } from '../collector/url-policy';
import { defaultLenses, fold, refKey, territoryOf } from '../feed/fold';
import { buildList } from '../feed/list';
import { readNodes } from '../publisher/publish';
import { listPaths, putFile } from '../stores/memory';

export { InvalidUrlError, normalizeFeedUrl } from '../collector/url-policy';

export async function addSource(store: Store, url: string, now: IsoDateTime, title?: string): Promise<SourceNode> {
  const normalized = normalizeFeedUrl(url);
  // Una receta sobre la misma página es otra fuente: se busca solo entre las que no son recetas.
  const existing = (await readSources(store)).find((s) => s.connector !== pageRecipe.id && sameFeedAddress(s.url, normalized));
  if (existing) return existing;
  const source = newSource(newNodeId(), normalized, title, now);
  const stored = storedFrom(source);
  await putFile(store, stored.path, codec.serialize(stored));
  return source;
}

export async function addRecipeSource(store: Store, recipeText: string, now: IsoDateTime): Promise<SourceNode> {
  const recipe = parseRecipe(recipeText);
  const existing = (await readSources(store)).find((s) => s.connector === pageRecipe.id && sameFeedAddress(s.url, recipe.pagina));
  if (existing) return existing;
  const source: SourceNode = {
    ...newSource(newNodeId(), recipe.pagina, recipe.titulo, now),
    kind: 'page',
    connector: pageRecipe.id,
    // Una receta que dice `lectura: navegador` se lee con la extensión (ADR 0031).
    transports: transportsFor(recipe.lectura === 'navegador'),
    params: { recipe: JSON.stringify(recipe) },
  };
  const stored = storedFrom(source);
  await putFile(store, stored.path, codec.serialize(stored));
  return source;
}

/**
 * Cambia cómo se lee una fuente de página: con el navegador de la persona, por la extensión (capa 6,
 * ADR 0031), o descargándola como siempre. Solo cambia a qué transporte se le pide primero; la fuente,
 * sus entradas y su estado quedan como están. Devuelve la fuente ya cambiada.
 */
export async function setSourceReading(store: Store, id: NodeId, browser: boolean, now: IsoDateTime): Promise<SourceNode> {
  const stored = (await readStoredSources(store)).find((entry) => entry.node.id === id);
  if (!stored) throw new Error('No se encontró esa fuente.');
  if (stored.node.kind !== 'page') throw new Error('Solo las fuentes que se leen por su página pueden leerse con el navegador.');
  if (readsWithBrowser(stored.node) === browser) return stored.node;
  const node: SourceNode = { ...stored.node, transports: transportsFor(browser), updated: now };
  await putFile(store, stored.path, codec.serialize({ ...stored, node }));
  return node;
}

export async function removeSource(store: Store, id: NodeId): Promise<void> {
  // Se borran las rutas reales leídas, no la deducida: una ficha copiada o renombrada también cuenta.
  const files = (await readStoredSources(store)).filter((stored) => stored.node.id === id);
  if (files.length === 0) throw new Error('No se encontró esa fuente.');

  const state = statePath(id);
  // La ficha va primero: si un almacén sin lotes atómicos para a medias, queda a lo sumo un estado
  // huérfano (inofensivo), nunca una fuente viva sin su estado que volvería a traerlo todo.
  const ops: WriteOp[] = files.map((stored) => ({ op: 'delete', path: stored.path }));
  if ((await store.stat(state)) !== null) ops.push({ op: 'delete', path: state });
  const { failed } = await store.apply(ops);
  if (failed) throw new Error(failed.message);
}

export async function refresh(store: Store, transport: Transport, now: IsoDateTime, only?: NodeId[], render?: PageRenderer) {
  const days = await readDecayDays(store);
  const report = await makeCollector({ transport, ...(render ? { render } : {}) }).run(store, { now, budget: { maxRequests: 50, maxMs: 60_000, perHostConcurrency: 1 }, ...(only ? { only } : {}) });
  report.expired = days === null ? 0 : await expireSediment(store, now, days);
  try {
    report.forgotten = await forgetEphemeral(store, now);
  } catch (error) {
    // Lo olvidado ya no se muestra aunque el borrado falle (`livePool`); se reintenta en la próxima lectura.
    console.warn('No se pudo borrar lo olvidado de las fuentes efímeras:', error);
    report.forgotten = 0;
  }
  return report;
}

// ───────────────────────── Fuentes efímeras (D124, ADR 0033) ─────────────────────────

/**
 * Hace efímera una fuente, cambia sus ajustes o la devuelve a lo normal (`null`). Solo cambia la ficha de
 * la fuente: lo que ya trajo queda como está y se rige por los ajustes nuevos desde ahora.
 */
export async function setSourceEphemeral(store: Store, id: NodeId, policy: Partial<EphemeralPolicy> | null, now: IsoDateTime): Promise<SourceNode> {
  const stored = (await readStoredSources(store)).find((entry) => entry.node.id === id);
  if (!stored) throw new Error('No se encontró esa fuente.');
  const { ephemeral: _before, ...rest } = stored.node;
  const node: SourceNode = { ...rest, updated: now, ...(policy ? { ephemeral: normalizePolicy(policy) } : {}) };
  await putFile(store, stored.path, codec.serialize({ ...stored, node }));
  // Lo que la fuente ya trajo se leyó con claves de antes: se pasa a la identidad estable para que la próxima
  // lectura reconozca esas entradas en vez de traerlas otra vez como nuevas.
  if (policy && !stored.node.ephemeral) await adoptStableIdentity(store, node);
  return node;
}

/**
 * Pone lo que una fuente ya trajo con la identidad estable de las fuentes efímeras (dirección sin ruido y
 * clave que sale de ella). Si el inicio ya había traído la misma entrada dos veces con enlaces distintos,
 * se queda la más antigua. Las claves nuevas se anotan como vistas.
 */
export async function adoptStableIdentity(store: Store, source: SourceNode): Promise<void> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const state = await readState(store, source.id);
  const seen = new Set(state.seen);
  const claimed = new Set<string>();
  const ops: WriteOp[] = [];
  for (const path of (await listPaths(store, `sediment/${uuidOf(source.id)}/`)).filter((p) => p.endsWith('.jsonl')).sort()) {
    const bytes = await store.read(path);
    if (!bytes) continue;
    const lines: string[] = [];
    let changed = false;
    for (const line of decoder.decode(bytes).split('\n')) {
      if (!line.trim()) continue;
      let item: SedimentItem | null = null;
      try {
        item = JSON.parse(line) as SedimentItem;
      } catch {
        /* una línea dañada se deja donde está */
      }
      if (!item || typeof item.key !== 'string' || !item.url) {
        if (item && typeof item.key === 'string') claimed.add(item.key);
        lines.push(line);
        continue;
      }
      const url = stableUrl(item.url);
      const key = itemKey(source.id, url);
      if (claimed.has(key)) {
        changed = true;
        continue;
      }
      claimed.add(key);
      seen.add(key);
      if (url === item.url && key === item.key) lines.push(line);
      else {
        lines.push(JSON.stringify({ ...item, url, key }));
        changed = true;
      }
    }
    if (changed) ops.push(lines.length ? { op: 'put', path, data: encoder.encode(`${lines.join('\n')}\n`), ifMatch: sha256Of(bytes) } : { op: 'delete', path });
  }
  if (ops.length) {
    const result = await store.apply(ops);
    if (result.failed) throw new Error(`${result.failed.code}: ${result.failed.message}`);
  }
  if (seen.size !== state.seen.length) {
    await putFile(store, statePath(source.id), JSON.stringify({ ...state, seen: [...seen].slice(-SEEN_LIMIT) }, null, 2));
  }
}

async function forgetContext(store: Store, source: SourceNode, now: IsoDateTime, policy: EphemeralPolicy | undefined = source.ephemeral): Promise<ForgetContext | undefined> {
  if (!policy) return undefined;
  const { lastOk } = await readState(store, source.id);
  return { now, policy, ...(lastOk ? { lastRead: lastOk } : {}) };
}

/**
 * Las entradas que siguen a la vista: se quitan las de fuentes efímeras que ya se olvidaron o que los filtros
 * de hoy dejarían fuera. Se hace al leer, no solo al borrar, para que nada olvidado se vea mientras llega
 * el borrado.
 */
async function livePool(store: Store, sources: readonly SourceNode[], items: readonly SedimentItem[], now: IsoDateTime): Promise<SedimentItem[]> {
  const contexts = new Map<NodeId, ForgetContext>();
  for (const source of sources) {
    const ctx = await forgetContext(store, source, now);
    if (ctx) contexts.set(source.id, ctx);
  }
  if (contexts.size === 0) return [...items];
  return items.filter((item) => {
    const ctx = contexts.get(item.source);
    return !ctx || !isGone(item, ctx);
  });
}

/**
 * Borra de verdad lo olvidado de las fuentes efímeras: por plazo, por una lectura nueva (si la fuente lo
 * pide) o por un filtro que hoy lo dejaría fuera. Devuelve cuántas entradas se fueron. Lo que se retuvo
 * ya es un nodo del territorio y no se toca: aquí solo se borra la copia del sedimento.
 */
export async function forgetEphemeral(store: Store, now: IsoDateTime): Promise<number> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const ops: WriteOp[] = [];
  let forgotten = 0;
  for (const { node: source } of await readStoredSources(store)) {
    const ctx = await forgetContext(store, source, now);
    if (!ctx) continue;
    for (const path of await listPaths(store, `sediment/${uuidOf(source.id)}/`)) {
      if (!path.endsWith('.jsonl')) continue;
      const bytes = await store.read(path);
      if (!bytes) continue;
      const keep: string[] = [];
      let removed = 0;
      for (const line of decoder.decode(bytes).split('\n')) {
        if (!line.trim()) continue;
        let item: SedimentItem | null = null;
        try {
          item = JSON.parse(line) as SedimentItem;
        } catch {
          /* una línea dañada no se puede juzgar: se conserva, como en el resto del sedimento */
        }
        if (item && typeof item.key === 'string' && isGone(item, ctx)) removed += 1;
        else keep.push(line);
      }
      if (removed === 0) continue;
      forgotten += removed;
      ops.push(keep.length ? { op: 'put', path, data: encoder.encode(`${keep.join('\n')}\n`), ifMatch: sha256Of(bytes) } : { op: 'delete', path });
    }
  }
  if (ops.length) {
    const result = await store.apply(ops);
    if (result.failed) throw new Error(`${result.failed.code}: ${result.failed.message}`);
  }
  return forgotten;
}

/**
 * Antes de cambiar los ajustes de una fuente efímera, qué pasaría con lo que hay ahora (D110, D39): cuántas
 * de sus entradas se irían. No cambia nada.
 */
export async function previewEphemeral(store: Store, id: NodeId, draft: Partial<EphemeralPolicy>, now: IsoDateTime): Promise<{ total: number; gone: number }> {
  const source = (await readSources(store)).find((entry) => entry.id === id);
  if (!source) throw new Error('No se encontró esa fuente.');
  const ctx = await forgetContext(store, source, now, normalizePolicy({ ...DEFAULT_EPHEMERAL, ...draft }));
  const items = (await readSediment(store)).filter((item) => item.source === id);
  return previewGone(items, ctx!);
}

const DEFAULT_SEDIMENT_DAYS = 30;

/**
 * Días antes de que lo que llegó caduque. `null`: la persona eligió que no caduque (D110).
 * Un valor ausente o que no se entiende cae en el valor de fábrica: ante la duda no se
 * conserva para siempre ni se borra antes de lo esperado.
 */
export async function readDecayDays(store: Store): Promise<number | null> {
  const raw = await store.read('profile.json');
  try {
    const days = (JSON.parse(new TextDecoder().decode(raw ?? new Uint8Array())) as { decay?: { sedimentDays?: unknown } }).decay?.sedimentDays;
    if (days === null) return null;
    return typeof days === 'number' && Number.isFinite(days) && days > 0 ? days : DEFAULT_SEDIMENT_DAYS;
  } catch {
    return DEFAULT_SEDIMENT_DAYS;
  }
}

const emptyLearning = (now: IsoDateTime): LearningState => ({ computedAt: now, aspects: {} });

export interface EditionView {
  edition: EditionNode;
  items: Map<string, SedimentItem>;
  sources: Map<NodeId, SourceNode>;
  territory: Map<NodeId, NodeBase>;
}

/** Arma una edición con la receta que haya (la primera, sin ninguna "por defecto"). */
export async function buildEdition(store: Store, seed: string, now: IsoDateTime, seenKeys: ReadonlySet<string> = new Set()): Promise<EditionView> {
  const nodes = await readNodes(store);
  const recipeFile = await firstRecipe(store);
  if (!recipeFile) throw new Error('El perfil no tiene ninguna receta.');
  const allSources = await readSources(store);
  const sediment = await livePool(store, allSources, await readSediment(store), now);
  const sources = new Map(allSources.map((s) => [s.id, s]));
  const isRetained = retainedMatcher(nodes.map((n) => n.node.provenance?.originalUrl), sources);
  const pool = sediment.filter((i) => sources.has(i.source) && !isRetained(i));
  const stored = nodes.map((n) => storedFrom(n.node));
  const edition = fold(
    { sediment: pool, territory: territoryOf(stored), recipe: recipeFile, learning: emptyLearning(now), seen: seenKeys, seed, now },
    defaultLenses,
  );
  return { edition, items: new Map(pool.map((i) => [refKey({ layer: 'sediment', key: i.key, source: i.source }), i])), sources, territory: new Map(nodes.map((n) => [n.node.id as NodeId, n.node])) };
}

async function firstRecipe(store: Store): Promise<RecipeNode | null> {
  for await (const e of store.list('feed/recipes/')) {
    const bytes = await store.read(e.path);
    if (bytes) return codec.parse(e.path, bytes).node as RecipeNode;
  }
  return null;
}

export async function buildFeedList(store: Store, opts: { sourceIds?: NodeId[]; offset: number; limit: number; now: Date }) {
  const [nodes, stored, allSources] = await Promise.all([readNodes(store), readSediment(store), readSources(store)]);
  const sediment = await livePool(store, allSources, stored, opts.now.toISOString());
  const sources = new Map(allSources.filter((source) => !source.paused).map((source) => [source.id, source]));
  const selected = new Set(opts.sourceIds?.filter((id) => sources.has(id)) ?? sources.keys());
  const isRetained = retainedMatcher(nodes.map(({ node }) => node.provenance?.originalUrl), new Map(allSources.map((source) => [source.id, source])));
  const pool = sediment.filter((item) => !isRetained(item));
  return {
    ...buildList(pool, {
      ...opts,
      sources: selected,
      distinctBy: (item) => refKey({ layer: 'sediment', source: item.source, key: item.key }),
    }),
    sources,
  };
}

/**
 * ¿Esta entrada ya se retuvo? Se reconoce por la dirección con la que se retuvo. En una fuente efímera
 * también por su forma estable: se pudo retener antes de que la fuente lo fuera, con el ruido de seguimiento.
 */
function retainedMatcher(originalUrls: readonly (string | undefined)[], sources: ReadonlyMap<NodeId, SourceNode>): (item: SedimentItem) => boolean {
  const exact = new Set(originalUrls.filter((url): url is string => !!url));
  const stable = new Set([...exact].map(stableUrl));
  return (item) => !!item.url && (exact.has(item.url) || (sources.get(item.source)?.ephemeral !== undefined && stable.has(item.url)));
}

/** Retener: pasa un ítem del sedimento al territorio. Es un gesto de la persona, nunca automático. */
export async function retainItem(store: Store, item: SedimentItem, now: IsoDateTime, as: 'Fragment' | 'Quote' = 'Fragment'): Promise<FragmentNode | QuoteNode> {
  const retain = makeRetain(newNodeId);
  const node = retain(item, as, now);
  const stored = storedFrom(node);
  await putFile(store, stored.path, codec.serialize(stored));
  return node;
}

export async function listRetained(store: Store): Promise<NodeBase[]> {
  return (await readNodes(store))
    .map((n) => n.node)
    .filter((n) => n.type === 'Fragment' || n.type === 'Quote')
    .sort((a, b) => (a.created < b.created ? 1 : -1));
}

/** Cambia la visibilidad de un nodo. Reescribe el archivo conservando los campos que no conoce. */
export async function setVisibility(store: Store, id: NodeId, visibility: Visibility, now: IsoDateTime): Promise<void> {
  for (const { path } of await readNodes(store)) {
    const bytes = await store.read(path);
    if (!bytes) continue;
    const stored = codec.parse(path, bytes);
    if (stored.node.id !== id) continue;
    const node = touch({ ...stored.node, visibility, updated: now }, now);
    await putFile(store, path, codec.serialize({ ...stored, node }));
    return;
  }
  throw new Error('No se encontró ese nodo.');
}

export async function sourceStates(store: Store) {
  const out: { source: SourceNode; lastError?: string; lastOk?: IsoDateTime; lastRead?: EphemeralReading }[] = [];
  for (const s of await readSources(store)) {
    const raw = await store.read(`feed/state/${s.id.slice('urn:uuid:'.length)}.json`);
    let st: { lastError?: { detail: string }; lastOk?: IsoDateTime; lastRead?: EphemeralReading } = {};
    try {
      const parsed: unknown = raw ? JSON.parse(new TextDecoder().decode(raw)) : null;
      // `null`, un número o una lista también son JSON válido: solo un objeto es un estado.
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) st = parsed as typeof st;
    } catch {
      /* estado dañado: la fuente se muestra igual, sin fecha ni error */
    }
    const detail = typeof st.lastError?.detail === 'string' ? st.lastError.detail : undefined;
    const lastOk = typeof st.lastOk === 'string' ? st.lastOk : undefined;
    // Las cuentas de la última lectura solo importan en una fuente efímera; si el estado viene dañado, no se muestran.
    const read = st.lastRead;
    const lastRead = s.ephemeral && read && typeof read === 'object' && typeof read.at === 'string' && [read.found, read.known, read.filtered, read.fresh].every(Number.isInteger) ? read : undefined;
    out.push({ source: s, ...(detail ? { lastError: detail } : {}), ...(lastOk ? { lastOk } : {}), ...(lastRead ? { lastRead } : {}) });
  }
  return out;
}
