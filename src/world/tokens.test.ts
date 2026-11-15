import { describe, expect, it } from 'vitest';
import { contrast, deriveTokens } from './tokens';
import { seededRandom } from '../feed/fold';

describe('del color al diseño', () => {
  it('es determinista: el mismo color da el mismo diseño', () => {
    expect(deriveTokens({ kind: 'color', value: '#c2410c' })).toEqual(deriveTokens({ kind: 'color', value: '#c2410c' }));
  });

  it('garantiza contraste de lectura con cualquier color (500 colores al azar, con semilla)', () => {
    const rnd = seededRandom('contraste');
    const hex = () => `#${Array.from({ length: 3 }, () => Math.floor(rnd() * 256).toString(16).padStart(2, '0')).join('')}`;
    for (let i = 0; i < 500; i++) {
      const c = hex();
      const { ground, ink, muted, accent } = deriveTokens({ kind: 'color', value: c }).colors;
      expect(contrast(ink, ground), `tinta con ${c}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(muted, ground), `atenuado con ${c}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(accent, ground), `acento con ${c}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('los extremos (blanco, negro, grises) también se leen', () => {
    for (const c of ['#ffffff', '#000000', '#808080', '#ffff00', '#00ffff']) {
      const { ground, ink, accent } = deriveTokens({ kind: 'color', value: c }).colors;
      expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(accent, ground)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('un color inválido cae al color de fábrica en vez de fallar', () => {
    expect(deriveTokens({ kind: 'color', value: 'no-es-un-color' }).colors.ground).toMatch(/^#[0-9a-f]{6}$/);
  });
});
