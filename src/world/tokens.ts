/**
 * Del color al diseño (D44, D77): la marca es la materia, el diseño es lo que se deriva.
 * Pura y determinista. Garantiza contraste 4,5 a 1 entre tinta y fondo y entre el texto
 * atenuado y el fondo (WCAG 1.4.3), para cualquier color de entrada.
 */
import type { DesignTokens, Mark } from '../contracts';

type Rgb = [number, number, number];

export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

export function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h * 60, s, l];
}

export function hslToRgb(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: string, b: string): number {
  const ra = parseHex(a), rb = parseHex(b);
  if (!ra || !rb) return 1;
  const [hi, lo] = [luminance(ra), luminance(rb)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Oscurece (L baja) un tono hasta alcanzar el contraste pedido contra el fondo. */
function darkenUntil(h: number, s: number, l: number, ground: string, min: number): string {
  let light = l;
  let hex = toHex(hslToRgb(h, s, light));
  while (contrast(hex, ground) < min && light > 0) {
    light = Math.max(0, light - 0.01);
    hex = toHex(hslToRgb(h, s, light));
  }
  return hex;
}

export const DEFAULT_COLOR = '#3b6e5c';

export const deriveTokens = (mark: Mark): DesignTokens => {
  const rgb = (mark.kind === 'color' ? parseHex(mark.value) : null) ?? parseHex(DEFAULT_COLOR)!;
  const [h, s] = rgbToHsl(rgb);
  const sat = Math.min(s, 0.6);
  const ground = toHex(hslToRgb(h, Math.min(sat, 0.35), 0.97));
  const ink = darkenUntil(h, sat, 0.14, ground, 7);
  const muted = darkenUntil(h, Math.min(sat, 0.2), 0.42, ground, 4.5);
  // El acento es el color de la persona, ajustado solo si no se puede leer sobre el fondo.
  const accent = darkenUntil(h, Math.max(sat, 0.3), rgbToHsl(rgb)[2], ground, 4.5);
  return {
    colors: { ground, ink, accent, muted },
    font: { body: 'Georgia, "Times New Roman", serif', display: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
    space: 8,
  };
};
