import type { NodeId, SedimentItem } from '../contracts';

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
  opts: { now: Date; sources?: ReadonlySet<NodeId>; exclude?: ReadonlySet<string>; offset: number; limit: number },
): { entries: SedimentItem[]; total: number; hasMore: boolean } {
  const { now, sources, exclude, offset, limit } = opts;
  const sorted = items
    .filter((item) => (!sources || sources.has(item.source)) && !exclude?.has(item.key))
    .map((item) => ({ item, date: sortKey(item, now) }))
    .sort((a, b) => b.date - a.date || (a.item.key < b.item.key ? -1 : a.item.key > b.item.key ? 1 : 0));
  const end = offset + Math.max(0, limit);
  return { entries: sorted.slice(offset, end).map(({ item }) => item), total: sorted.length, hasMore: end < sorted.length };
}
