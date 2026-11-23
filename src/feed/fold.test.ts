import { describe, expect, it } from 'vitest';
import { defaultLenses, fold, seededRandom, starterRecipe, territoryOf } from './fold';
import { newNodeId } from '../core/ids';
import { NOW } from '../testkit';
import type { FoldInput, Lens, SedimentItem } from '../contracts';

const src = newNodeId();
const item = (n: number, published?: string): SedimentItem => ({ v: 1, key: `k${n}`, source: src, title: `t${n}`, ...(published ? { published } : {}), retrieved: NOW, transport: 'collector' });
const recipe = starterRecipe(newNodeId(), NOW);
const input = (sediment: SedimentItem[], seed = 's'): FoldInput => ({
  sediment, territory: territoryOf([]), recipe, learning: { computedAt: NOW, aspects: {} }, seen: new Set(), seed, now: NOW,
});

describe('plegar', () => {
  const items = [item(1, '2026-11-01T00:00:00Z'), item(2, '2026-11-03T00:00:00Z'), item(3, '2026-11-02T00:00:00Z'), item(4, '2026-11-03T00:00:00Z')];

  it('la misma entrada y semilla dan la misma edición', () => {
    const a = fold(input(items), defaultLenses);
    const b = fold(input([...items].reverse()), defaultLenses);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b)); // no depende del orden de llegada
  });

  it('ordena por fecha y desempata por clave', () => {
    const e = fold(input(items), defaultLenses);
    const lens = e.blocks[0]!;
    expect(lens.kind === 'lens' && lens.entries.map((x) => (x.ref.layer === 'sediment' ? x.ref.key : ''))).toEqual(['k2', 'k4', 'k3', 'k1']);
  });

  it('cada entrada trae su porqué con la ruta, y ningún puntaje sale', () => {
    const e = fold(input(items), defaultLenses);
    const lens = e.blocks[0]!;
    if (lens.kind !== 'lens') throw new Error();
    for (const entry of lens.entries) {
      expect(entry.why.lens).toBe('novelties');
      expect(entry.why.route.length).toBeGreaterThan(0);
      expect(JSON.stringify(entry)).not.toMatch(/score/);
    }
  });

  it('la fecha de recolección solo ordena las entradas sin fecha de publicación', () => {
    const lens = fold(input([items[0]!, item(5)]), defaultLenses).blocks[0]!;
    if (lens.kind !== 'lens') throw new Error();
    expect(lens.entries[0]!.ref).toMatchObject({ key: 'k5' });
    expect(lens.entries[0]!.why.route).toContainEqual({ key: 'why.novelty.recent.undated' });
    expect(JSON.stringify(lens.entries[0]!.why.route)).not.toContain(NOW.slice(0, 10));
  });

  it('sin sedimento no falla: la edición trae un intervalo y un bloque vacío', () => {
    const e = fold(input([]), defaultLenses);
    expect(e.blocks.map((b) => b.kind)).toEqual(['lens', 'interval']);
    expect(e.blocks[0]!.kind === 'lens' && e.blocks[0]!.entries).toEqual([]);
  });

  it('respeta lo ya visto y el tope de cada bloque', () => {
    const many = Array.from({ length: 30 }, (_, i) => item(i, `2026-11-${String((i % 28) + 1).padStart(2, '0')}T00:00:00Z`));
    const e = fold({ ...input(many), seen: new Set(['k0']) }, defaultLenses);
    const lens = e.blocks[0]!;
    if (lens.kind !== 'lens') throw new Error();
    expect(lens.entries).toHaveLength(10);
    expect(lens.entries.some((x) => x.ref.layer === 'sediment' && x.ref.key === 'k0')).toBe(false);
  });

  it('una lente que falta no rompe la edición (n−1)', () => {
    const e = fold(input(items), new Map<string, Lens>());
    expect(e.blocks[0]!.kind === 'lens' && e.blocks[0]!.entries).toEqual([]);
  });

  it('el azar con semilla repite su secuencia', () => {
    const a = seededRandom('x'), b = seededRandom('x'), c = seededRandom('y');
    const sa = [a(), a(), a()];
    expect(sa).toEqual([b(), b(), b()]);
    expect(sa).not.toEqual([c(), c(), c()]);
  });
});
