/**
 * Lente de novedades (D31, D69): lo más reciente de tus fuentes, sin adivinar tus gustos.
 * No interpreta a nadie (línea 4): el único criterio es la fecha, y se dice así en el porqué.
 */
import type { Candidate, Lens, LensInput, SedimentItem } from '../../contracts';

export type NoveltiesParams = Record<string, never>;

function whenOf(i: SedimentItem): number {
  return Date.parse(i.published ?? i.retrieved) || 0;
}

/**
 * TODO(human): el orden de la lente de novedades y su desempate. Ahora: primero lo más reciente
 * por fecha de publicación (o de recolección si la fuente no la trae); a igualdad, por clave, para
 * que el resultado sea el mismo siempre. Piensa qué pasa si una fuente publica veinte cosas de
 * golpe: ¿conviene limitar cuántas entran por fuente?
 */
export function order(a: SedimentItem, b: SedimentItem): number {
  return whenOf(b) - whenOf(a) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
}

export const novelties: Lens<NoveltiesParams> = {
  id: 'novelties',
  defaults: {},
  fold(input: LensInput<NoveltiesParams>): Candidate[] {
    return input.sediment
      .filter((i) => !input.seen.has(i.key))
      .slice()
      .sort(order)
      .map((i) => ({
        ref: { layer: 'sediment' as const, key: i.key, source: i.source },
        score: whenOf(i),
        why: {
          lens: 'novelties' as const,
          route: [
            { key: 'why.novelty.source', through: i.source },
            i.published
              ? { key: 'why.novelty.recent', args: { when: i.published.slice(0, 10) } }
              : { key: 'why.novelty.recent.undated' },
          ],
        },
      }));
  },
};
