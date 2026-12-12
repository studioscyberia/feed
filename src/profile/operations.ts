/**
 * Intenciones (D90, ADR 0025 en versión mínima): lo que la persona pide a su perfil, sin decir
 * cómo se muestra. La interfaz llama a estas funciones y no a los paquetes del núcleo; así otra
 * superficie (el teléfono, una orden de terminal) pediría exactamente lo mismo.
 */
import type { EditionNode, FragmentNode, IsoDateTime, LearningState, NodeBase, NodeId, PageRenderer, QuoteNode, RecipeNode, SedimentItem, SourceNode, Store, Transport, Visibility, WriteOp } from '../contracts';
import { codec, storedFrom } from '../core/codec';
import { newNodeId } from '../core/ids';
import { makeRetain, touch } from '../core/territory';
import { expireSediment, makeCollector, newSource, readSediment, readSources, readStoredSources, readsWithBrowser, statePath, transportsFor } from '../collector/collector';
import { pageRecipe, parseRecipe } from '../collector/recipe';
import { normalizeFeedUrl, sameFeedAddress } from '../collector/url-policy';
import { defaultLenses, fold, refKey, territoryOf } from '../feed/fold';
import { buildList } from '../feed/list';
import { readNodes } from '../publisher/publish';
import { putFile } from '../stores/memory';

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
  return report;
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
  const sediment = await readSediment(store);
  const sources = new Map((await readSources(store)).map((s) => [s.id, s]));
  const retainedKeys = new Set(nodes.map((n) => (n.node.provenance?.originalUrl ? n.node.provenance.originalUrl : '')));
  const pool = sediment.filter((i) => sources.has(i.source) && !(i.url && retainedKeys.has(i.url)));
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
  const [nodes, sediment, allSources] = await Promise.all([readNodes(store), readSediment(store), readSources(store)]);
  const sources = new Map(allSources.filter((source) => !source.paused).map((source) => [source.id, source]));
  const selected = new Set(opts.sourceIds?.filter((id) => sources.has(id)) ?? sources.keys());
  const retainedUrls = new Set(nodes.map(({ node }) => node.provenance?.originalUrl));
  const pool = sediment.filter((item) => !item.url || !retainedUrls.has(item.url));
  return {
    ...buildList(pool, {
      ...opts,
      sources: selected,
      distinctBy: (item) => refKey({ layer: 'sediment', source: item.source, key: item.key }),
    }),
    sources,
  };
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
  const out: { source: SourceNode; lastError?: string; lastOk?: IsoDateTime }[] = [];
  for (const s of await readSources(store)) {
    const raw = await store.read(`feed/state/${s.id.slice('urn:uuid:'.length)}.json`);
    let st: { lastError?: { detail: string }; lastOk?: IsoDateTime } = {};
    try {
      const parsed: unknown = raw ? JSON.parse(new TextDecoder().decode(raw)) : null;
      // `null`, un número o una lista también son JSON válido: solo un objeto es un estado.
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) st = parsed as typeof st;
    } catch {
      /* estado dañado: la fuente se muestra igual, sin fecha ni error */
    }
    const detail = typeof st.lastError?.detail === 'string' ? st.lastError.detail : undefined;
    const lastOk = typeof st.lastOk === 'string' ? st.lastOk : undefined;
    out.push({ source: s, ...(detail ? { lastError: detail } : {}), ...(lastOk ? { lastOk } : {}) });
  }
  return out;
}
