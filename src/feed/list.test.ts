import { describe, expect, it } from 'vitest';
import type { NodeId, SedimentItem } from '../contracts';
import { buildList, createListLoadState, nextEntryFocus, sortKey, truncateSourceTitle } from './list';

const now = new Date('2026-11-24T12:00:00Z');
const youtube = 'urn:uuid:00000000-0000-4000-8000-000000000001' as NodeId;
const freelibros = 'urn:uuid:00000000-0000-4000-8000-000000000002' as NodeId;
const retrieved = '2026-11-23T12:00:00Z';

function item(key: string, published?: string, source = youtube): SedimentItem {
  return { v: 1, key, source, retrieved, transport: 'direct', ...(published === undefined ? {} : { published }) };
}

describe('fecha que ordena la lista', () => {
  it.each([
    ['usa la publicación', '2026-11-22T12:00:00Z', '2026-11-22T12:00:00Z'],
    ['usa la recolección si falta la publicación', undefined, retrieved],
    ['usa la recolección si la publicación es inválida', 'sin fecha', retrieved],
    ['limita una publicación de 2099', '2099-01-01T00:00:00Z', now.toISOString()],
    ['respeta cuatro minutos de adelanto', '2026-11-24T12:04:00Z', '2026-11-24T12:04:00Z'],
    ['limita seis minutos de adelanto', '2026-11-24T12:06:00Z', now.toISOString()],
  ])('%s', (_caso, published, expected) => {
    expect(sortKey(item('a', published), now)).toBe(Date.parse(expected));
  });
});

describe('lista cronológica', () => {
  const opts = { now, offset: 0, limit: 30 };
  const november = item('b', '2026-11-20');
  const october = item('c', '2026-10-15', freelibros);
  const tie = item('a', november.published, freelibros);

  it('ordena de más reciente a más antigua y desempata por clave ascendente', () => {
    expect(buildList([october, november, tie], opts).entries).toEqual([tie, november, october]);
  });

  it('permite alcanzar las 35 entradas de YouTube y freelibros en dos tramos', () => {
    const videos = Array.from({ length: 15 }, (_, i) => item(`video-${i}`, `2026-11-${String(22 - i).padStart(2, '0')}`));
    const books = Array.from({ length: 20 }, (_, i) => item(`libro-${String(i).padStart(2, '0')}`, i < 10 ? '2026-10-15' : '2026-10-14', freelibros));
    const items = [...books, ...videos].reverse();
    expect(buildList(items, opts)).toEqual({ entries: [...videos, ...books.slice(0, 15)], total: 35, hasMore: true });
    expect(buildList(items, { ...opts, offset: 30 })).toEqual({ entries: books.slice(15), total: 35, hasMore: false });
  });

  it('filtra por fuente antes de contar y paginar', () => {
    expect(buildList([november, october, tie], { ...opts, sources: new Set([freelibros]), limit: 1 }))
      .toEqual({ entries: [tie], total: 2, hasMore: true });
    expect(buildList([november], { ...opts, sources: new Set() }))
      .toEqual({ entries: [], total: 0, hasMore: false });
  });

  it('devuelve una página vacía al llegar al final', () => {
    expect(buildList([november], { ...opts, offset: 1 })).toEqual({ entries: [], total: 1, hasMore: false });
  });

  it.each([0, -1])('no devuelve entradas con un límite de %s', (limit) => {
    expect(buildList([november], { ...opts, limit })).toMatchObject({ entries: [], total: 1 });
  });

  it('conserva los ítems y el orden del arreglo recibido', () => {
    const older = Object.freeze(item('a', '2026-10-15'));
    const newer = Object.freeze(item('b', '2026-11-20'));
    const original = Object.freeze([older, newer]);
    expect(buildList(original, opts).entries).toEqual([newer, older]);
    expect(original).toEqual([older, newer]);
  });

  it.each([-1, NaN, Infinity, 1e9, 1.9])('normaliza el desplazamiento %s', (offset) => {
    const entries = offset === 1e9 ? [] : offset === 1.9 ? [november] : [tie];
    expect(buildList([tie, november], { ...opts, offset, limit: 1 }))
      .toEqual({ entries, total: 2, hasMore: offset !== 1e9 && offset !== 1.9 });
  });

  it.each([0, -5, NaN, Infinity])('devuelve una página vacía con el límite %s', (limit) => {
    expect(buildList([tie, november], { ...opts, offset: 1, limit }))
      .toEqual({ entries: [], total: 2, hasMore: true });
  });

  it('acota un límite enorme a 500 y conserva el total', () => {
    const items = Array.from({ length: 501 }, (_, index) => item(String(index).padStart(3, '0')));
    expect(buildList(items, { ...opts, limit: 1e9 }))
      .toEqual({ entries: items.slice(0, 500), total: 501, hasMore: true });
  });
});

describe('cargas de la lista', () => {
  it('mantiene el límite tras un fallo y permite pedir el mismo tramo', () => {
    expect(typeof createListLoadState).toBe('function');
    const state = createListLoadState(30);
    const first = state.start(30)!;
    expect(first.limit).toBe(60);
    expect(state.finish(first, false)).toBe(true);
    expect(state.limit).toBe(30);
    const retry = state.start(30)!;
    expect(retry.limit).toBe(60);
    expect(state.finish(retry, true)).toBe(true);
    expect(state.limit).toBe(60);
  });

  it('autoriza una sola petición aunque se pulse dos veces durante la carga', () => {
    expect(typeof createListLoadState).toBe('function');
    const state = createListLoadState(30);
    const requests = [state.start(30), state.start(30)].filter(Boolean);
    expect(requests).toHaveLength(1);
  });

  it('descarta incluso un fallo antiguo tras cambiar de filtro', () => {
    expect(typeof createListLoadState).toBe('function');
    const state = createListLoadState(30);
    const old = state.start(30)!;
    state.reset();
    const filtered = state.start()!;
    expect(filtered.limit).toBe(30);
    expect(state.finish(old, true)).toBe(false);
    expect(state.finish(old, false)).toBe(false);
    expect(state.finish(filtered, true)).toBe(true);
    expect(state.limit).toBe(30);
  });
});

describe('foco de la lista', () => {
  it('elige la primera entrada nueva aunque cambie el orden', () => {
    expect(typeof nextEntryFocus).toBe('function');
    expect(nextEntryFocus(['a', 'b'], ['b', 'c', 'a', 'd'])).toBe('c');
  });

  it('vuelve a la última entrada disponible si desaparece el botón y no hay nuevas', () => {
    expect(typeof nextEntryFocus).toBe('function');
    expect(nextEntryFocus(['a', 'b', 'c'], ['a', 'b'])).toBe('b');
  });

  it('al retirar una entrada prefiere la siguiente que siga visible', () => {
    expect(typeof nextEntryFocus).toBe('function');
    expect(nextEntryFocus(['a', 'b', 'c', 'd'], ['a', 'd', 'e'], 'b')).toBe('d');
  });

  it('elige la anterior o el encabezado cuando no hay siguiente', () => {
    expect(typeof nextEntryFocus).toBe('function');
    expect(nextEntryFocus(['a', 'b'], ['a'], 'b')).toBe('a');
    expect(nextEntryFocus(['b'], [], 'b')).toBeUndefined();
  });
});

it('trunca a 40 caracteres contando la elipsis y conserva entero un emoji', () => {
  expect(typeof truncateSourceTitle).toBe('function');
  const prefix = 'a'.repeat(38);
  expect(truncateSourceTitle(`${prefix}😀b`)).toBe(`${prefix}😀b`);
  expect(truncateSourceTitle(`${prefix}😀bc`)).toBe(`${prefix}😀…`);
});
