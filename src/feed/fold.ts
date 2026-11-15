/**
 * Plegar (D69, ADR 0009): ordenar lo que llegó en una edición. Pura: los mismos datos, la misma
 * receta y la misma semilla dan la misma edición. Cada entrada lleva su porqué con la ruta visible
 * (línea 4): el puntaje de una lente nunca sale a la interfaz.
 *
 * "Plegar" es el verbo del proyecto para esto; en la pantalla se dice "armar tu edición".
 */
import type {
  Block, Candidate, Entry, EditionNode, Fold, FoldInput, ItemRef, Lens, LensId, NodeId, RecipeNode, SedimentItem, Stored, TerritoryView,
} from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { uuidV7 } from '../core/ids';
import { novelties } from './lenses/novelties';

export const defaultLenses: ReadonlyMap<LensId, Lens> = new Map<LensId, Lens>([[novelties.id, novelties as Lens]]);

/** Azar con semilla (mulberry32 sobre un hash de la semilla en texto): la misma semilla, la misma secuencia. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = Math.imul(h ^ (h >>> 16), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const refKey = (r: ItemRef): string => (r.layer === 'sediment' ? `s:${r.source}:${r.key}` : `t:${r.id}`);

/** Una vista mínima del territorio sobre nodos ya leídos. Sin enlaces todavía: llegan en M1. */
export function territoryOf(nodes: readonly Stored[]): TerritoryView {
  const byId = new Map(nodes.map((n) => [n.node.id, n]));
  return {
    get: (id) => byId.get(id as NodeId) ?? null,
    byType: function* <T extends Stored['node']>(type: T['type']) {
      for (const n of nodes) if (n.node.type === type) yield n as unknown as Stored<T>;
    },
    links: () => [],
    degree: () => 0,
    search: () => [],
  };
}

export const fold: Fold = (input: FoldInput, lenses: ReadonlyMap<LensId, Lens>): EditionNode => {
  const random = seededRandom(input.seed);
  const used = new Set<string>();
  const blocks: Block[] = [];

  for (const spec of input.recipe.rhythm.blocks) {
    if (spec.kind === 'lens') {
      const lens = lenses.get(spec.lens);
      if (!lens) {
        // Una lente que falta no rompe la edición: el bloque sale vacío (prueba n−1).
        blocks.push({ kind: 'lens', lens: spec.lens, entries: [] });
        continue;
      }
      const configured = input.recipe.lenses.find((l) => l.lens === spec.lens)?.params ?? {};
      const candidates: Candidate[] = lens.fold({
        params: { ...lens.defaults, ...configured },
        sediment: input.sediment,
        territory: input.territory,
        learning: input.learning,
        seen: input.seen,
        random,
        now: input.now,
        ...(input.followed ? { followed: input.followed } : {}),
      });
      const entries: Entry[] = [];
      for (const c of candidates) {
        if (entries.length >= spec.take) break;
        const k = refKey(c.ref);
        if (used.has(k)) continue;
        used.add(k);
        entries.push({ ref: c.ref, why: c.why });
      }
      blocks.push({ kind: 'lens', lens: spec.lens, entries });
    } else {
      blocks.push(interval(spec.with, input.territory, random, used));
    }
  }

  return {
    '@context': 'rz:v1',
    schema: SCHEMA_VERSION,
    id: uuidV7(Date.parse(input.now), Uint8Array.from({ length: 10 }, () => Math.floor(random() * 256))),
    type: 'Edition',
    created: input.now,
    updated: input.now,
    visibility: 'private',
    recipe: input.recipe.id,
    seed: input.seed,
    blocks,
  };
};

/** El intervalo es una pausa: puede traer algo del propio mundo (D37b). Sin territorio, queda en pausa a secas. */
function interval(withWhat: 'own-world' | 'nothing' | undefined, territory: TerritoryView, random: () => number, used: Set<string>): Block {
  if (withWhat !== 'own-world') return { kind: 'interval' };
  const own = [...territory.byType<Stored['node']>('Fragment'), ...territory.byType<Stored['node']>('Quote')].map((s) => s.node.id as NodeId);
  own.sort();
  const pick = own[Math.floor(random() * own.length)];
  if (!pick || used.has(`t:${pick}`)) return { kind: 'interval' };
  used.add(`t:${pick}`);
  return { kind: 'interval', with: { ref: { layer: 'territory', id: pick }, why: { lens: 'reencounter', route: [{ key: 'why.interval.own-world', through: pick }] } } };
}

export function starterRecipe(id: NodeId, now: string): RecipeNode {
  return {
    '@context': 'rz:v1',
    schema: SCHEMA_VERSION,
    id,
    type: 'Recipe',
    created: now,
    updated: now,
    visibility: 'private',
    title: 'Novedades de mis fuentes',
    lenses: [{ lens: 'novelties', params: {} }],
    rhythm: {
      mode: 'bounded',
      pageSize: 10,
      blocks: [
        { kind: 'lens', lens: 'novelties', take: 10 },
        { kind: 'interval', with: 'own-world' },
      ],
    },
    filters: {},
  };
}

export type { SedimentItem };
