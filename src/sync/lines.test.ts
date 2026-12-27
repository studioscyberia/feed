import { describe, expect, it } from 'vitest';
import { rng } from '../testkit';
import { isLinesFile, lineKey, mergeLines, pickLine } from './lines';

const enc = (s: string) => new TextEncoder().encode(s);
const dec = (b: Uint8Array) => new TextDecoder().decode(b);
const item = (key: string, retrieved: string, extra: Record<string, unknown> = {}) => JSON.stringify({ key, retrieved, ...extra });

describe('qué archivos se unen por líneas', () => {
  it('sedimento, actos y humus sí; nodos, fuentes y manifiestos no', () => {
    expect(isLinesFile('sediment/abc/2026-12-01.jsonl')).toBe(true);
    expect(isLinesFile('feed/acts/2026-12.jsonl')).toBe(true);
    expect(isLinesFile('humus/2026.jsonl')).toBe(true);
    expect(isLinesFile('feed/sources/abc.json')).toBe(false);
    expect(isLinesFile('territory/nodes/ab/abc.md')).toBe(false);
    expect(isLinesFile('profile.json')).toBe(false);
    expect(isLinesFile('conflicts/otro-1234abcd/sediment/x/2026-12-01.jsonl')).toBe(false);
  });
});

describe('unir líneas', () => {
  it('une las líneas de los dos lados sin repetir las que tienen la misma clave', () => {
    const a = enc(`${item('k1', '2026-12-01T10:00:00Z')}\n${item('k2', '2026-12-01T11:00:00Z')}\n`);
    const b = enc(`${item('k2', '2026-12-01T11:00:00Z')}\n${item('k3', '2026-12-01T12:00:00Z')}\n`);
    const keys = dec(mergeLines(a, b)).trim().split('\n').map(lineKey);
    expect(keys).toEqual(['key:k1', 'key:k2', 'key:k3']);
  });

  it('una línea sin clave (un acto, una línea dañada) nunca se descarta', () => {
    const a = enc('{"at":"2026-12-01T10:00:00Z","kind":"retain"}\nesto no es json\n');
    const b = enc('{"at":"2026-12-01T09:00:00Z","kind":"dismiss"}\n');
    const out = dec(mergeLines(a, b)).trim().split('\n');
    expect(out).toHaveLength(3);
    expect(out).toContain('esto no es json');
  });

  it('con la misma clave y distinto contenido elige una sola línea, la misma sin importar el orden', () => {
    const viejo = enc(`${item('k1', '2026-12-01T10:00:00Z')}\n`);
    const nuevo = enc(`${item('k1', '2026-12-02T10:00:00Z', { thumbnail: 'x' })}\n`);
    expect(dec(mergeLines(viejo, nuevo))).toBe(dec(mergeLines(nuevo, viejo)));
    expect(dec(mergeLines(viejo, nuevo))).toContain('thumbnail');
  });

  it('pickLine por defecto: la más reciente; si empatan, la más larga', () => {
    expect(pickLine(item('k', '2026-01-01'), item('k', '2026-01-02'))).toBe(item('k', '2026-01-02'));
    expect(pickLine(item('k', '2026-01-01'), item('k', '2026-01-01', { a: 1 }))).toBe(item('k', '2026-01-01', { a: 1 }));
  });

  it('tolera saltos de línea de Windows y líneas vacías', () => {
    const a = enc(`${item('k1', '2026-12-01T10:00:00Z')}\r\n\r\n`);
    expect(dec(mergeLines(a, enc('')))).toBe(`${item('k1', '2026-12-01T10:00:00Z')}\n`);
  });

  it('con azar: conmutativa, idempotente y asociativa', () => {
    const rand = rng(7);
    const make = () => {
      const lines: string[] = [];
      const n = Math.floor(rand() * 6);
      for (let i = 0; i < n; i += 1) {
        const key = `k${Math.floor(rand() * 5)}`;
        const t = `2026-12-0${1 + Math.floor(rand() * 3)}T10:00:00Z`;
        lines.push(rand() < 0.2 ? `{"at":"${t}","kind":"x${Math.floor(rand() * 3)}"}` : item(key, t, rand() < 0.4 ? { extra: Math.floor(rand() * 3) } : {}));
      }
      return enc(lines.length ? `${lines.join('\n')}\n` : '');
    };
    for (let i = 0; i < 300; i += 1) {
      const [a, b, c] = [make(), make(), make()] as const;
      expect(dec(mergeLines(a, b))).toBe(dec(mergeLines(b, a)));
      expect(dec(mergeLines(a, a))).toBe(dec(mergeLines(a, enc(''))));
      const m = mergeLines(a, b);
      expect(dec(mergeLines(m, b))).toBe(dec(m));
      expect(dec(mergeLines(mergeLines(a, b), c))).toBe(dec(mergeLines(a, mergeLines(b, c))));
    }
  });
});
