/**
 * La piel «Micelio» de la app (D112): una paleta oscura que se deriva del color de la persona.
 * Como `deriveTokens` (que viste la página publicada, clara), es pura y determinista, y
 * garantiza contraste de lectura para cualquier color de entrada:
 *   - tinta sobre fondo y sobre superficie: 7 a 1 (WCAG 1.4.6);
 *   - texto atenuado, acento, luz y aviso de error: 4,5 a 1 (WCAG 1.4.3);
 *   - borde de botones y campos: 3 a 1 (WCAG 1.4.11).
 * El brillo (la «luz») es decoración que se apaga con el modo sobrio; el texto nunca depende de él.
 */
import type { Mark } from '../contracts';
import { contrast, DEFAULT_COLOR, hslToRgb, parseHex, rgbToHsl, toHex } from './tokens';

export interface Skin {
  /** Fondo de la página. */
  ground: string;
  /** Superficie de tarjetas, paneles y campos. */
  surf: string;
  /** Filete decorativo (no es el único indicio de un límite). */
  line: string;
  /** Borde de botones y campos: se distingue del fondo con 3 a 1. */
  edge: string;
  ink: string;
  muted: string;
  /** El color de la persona, aclarado solo si hace falta para leerse sobre oscuro. */
  accent: string;
  /** La segunda luz: hilos, rótulos y marcas de estado. Ver `lightHue`. */
  light: string;
  /** Texto sobre el acento (botón principal). */
  onAccent: string;
  /** Avisos de error. */
  danger: string;
}

/**
 * TODO(human): el tono de la «segunda luz» a partir del tono de tu color (0 a 360 grados en la rueda de color).
 * La luz pinta los hilos, los rótulos «Aparece porque», el aviso de guardado y el color de lo que se está pensando.
 * Esta versión la corre 70 grados: para un verde da un azul violáceo. Tú decides la relación:
 * ¿análoga (poco giro, calma), complementaria (180, contraste fuerte), o el mismo tono (una sola luz)?
 * Devuelve un número; `deriveSkin` se ocupa de que se pueda leer.
 */
export function lightHue(hue: number): number {
  return (hue + 70) % 360;
}

/** Sube o baja la luminosidad de un tono hasta que se lea (`min` a 1) sobre todos los fondos dados. */
function fit(h: number, s: number, l: number, grounds: string[], min: number, dir: 1 | -1): string {
  let light = l;
  let hex = toHex(hslToRgb(h, s, light));
  while ((dir < 0 ? light > 0 : light < 1) && grounds.some((g) => contrast(hex, g) < min)) {
    light = Math.min(1, Math.max(0, light + dir * 0.01));
    hex = toHex(hslToRgb(h, s, light));
  }
  return hex;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const deriveSkin = (mark: Mark): Skin => {
  const rgb = (mark.kind === 'color' ? parseHex(mark.value) : null) ?? parseHex(DEFAULT_COLOR)!;
  const [h, s0] = rgbToHsl(rgb);
  const s = clamp(s0, 0.35, 0.7);
  const k = Math.min(s, 0.35);
  const hex = (hue: number, sat: number, light: number) => toHex(hslToRgb(((hue % 360) + 360) % 360, sat, light));

  const ground = hex(h, k * 0.8, 0.06);
  const surf = hex(h, k * 0.7, 0.105);
  const grounds = [ground, surf];
  const accent = fit(h, Math.max(s, 0.6), 0.66, grounds, 4.5, 1);
  return {
    ground,
    surf,
    line: hex(h, s * 0.35, 0.22),
    edge: hex(h, s * 0.3, 0.5),
    ink: hex(h, 0.25, 0.93),
    muted: fit(h, 0.16, 0.62, grounds, 4.5, 1),
    accent,
    light: fit(lightHue(h), 0.72, 0.68, grounds, 4.5, 1),
    onAccent: contrast(ground, accent) >= 4.5 ? ground : '#000000',
    danger: fit(8, 0.75, 0.7, grounds, 4.5, 1),
  };
};

/** El lienzo de fábrica: lo que se ve antes de que la persona elija su color. */
export const DEFAULT_SKIN: Skin = deriveSkin({ kind: 'color', value: DEFAULT_COLOR });
