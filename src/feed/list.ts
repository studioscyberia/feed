import type { NodeId, SedimentItem } from '../contracts';

export const MAX_LIST_LIMIT = 500;

export function sortKey(item: SedimentItem, now: Date): number {
  // TODO(human): ordenar por recolección subiría una entrada vieja si la fuente la republica o edita.
  // Sin limitar el futuro, un feed con fechas inventadas puede dominar los primeros puestos.
  // Mandar al final lo que no trae fecha de publicación esconde esas entradas.
  const published = Date.parse(item.published ?? '');
  const date = Number.isNaN(published) ? Date.parse(item.retrieved) : published;
  if (Number.isNaN(date)) return Number.NEGATIVE_INFINITY;
  return date > now.getTime() + 5 * 60_000 ? now.getTime() : date;
}

export function buildList(
  items: readonly SedimentItem[],
  opts: { now: Date; sources?: ReadonlySet<NodeId>; distinctBy?: (item: SedimentItem) => string; offset: number; limit: number },
): { entries: SedimentItem[]; total: number; hasMore: boolean } {
  const { now, sources, distinctBy } = opts;
  const offset = nonNegativeInteger(opts.offset);
  const limit = Math.min(nonNegativeInteger(opts.limit), MAX_LIST_LIMIT);
  const sorted = items
    .filter((item) => !sources || sources.has(item.source))
    .map((item) => ({ item, date: sortKey(item, now) }))
    .sort((a, b) => b.date - a.date || (a.item.key < b.item.key ? -1 : a.item.key > b.item.key ? 1 : 0))
    .map(({ item }) => item);
  const seen = new Set<string>();
  const ordered = distinctBy ? sorted.filter((item) => {
    const key = distinctBy(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }) : sorted;
  const end = offset + limit;
  return { entries: ordered.slice(offset, end), total: ordered.length, hasMore: end < ordered.length };
}

function nonNegativeInteger(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

interface ListLoadRequest {
  id: number;
  limit: number;
}

export function createListLoadState(pageSize: number) {
  let limit = pageSize;
  let loadId = 0;
  let loading = false;

  return {
    get limit() { return limit; },
    start(visibleCount?: number): ListLoadRequest | undefined {
      if (visibleCount !== undefined && loading) return;
      loading = true;
      return { id: ++loadId, limit: visibleCount === undefined ? limit : visibleCount + pageSize };
    },
    isLatest(request: ListLoadRequest): boolean {
      return request.id === loadId;
    },
    finish(request: ListLoadRequest, success: boolean): boolean {
      if (request.id !== loadId || !loading) return false;
      loading = false;
      if (success) limit = request.limit;
      return true;
    },
    reset() {
      loadId++;
      loading = false;
      limit = pageSize;
    },
  };
}

export function nextEntryFocus(previous: readonly string[], current: readonly string[], removed?: string): string | undefined {
  if (removed === undefined) {
    const previousKeys = new Set(previous);
    return current.find((key) => !previousKeys.has(key)) ?? current.at(-1);
  }
  const currentKeys = new Set(current);
  const index = previous.indexOf(removed);
  return previous.slice(index + 1).find((key) => currentKeys.has(key))
    ?? previous.slice(0, index).findLast((key) => currentKeys.has(key))
    ?? current[0];
}

export function truncateSourceTitle(title: string): string {
  const characters = Array.from(title);
  return characters.length > 40 ? `${characters.slice(0, 39).join('')}…` : title;
}
