import { describe, expect, it } from 'vitest';
import type { NodeId, SedimentItem } from '../contracts';
import { buildList, sortKey } from './list';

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

  it('excluye por clave antes de contar y paginar', () => {
    expect(buildList([november, october, tie], { ...opts, exclude: new Set(['a']), offset: 1, limit: 1 }))
      .toEqual({ entries: [october], total: 2, hasMore: false });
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
});
