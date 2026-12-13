/**
 * La piel «Micelio» de la app (D120): una paleta oscura y viva que se deriva del color de la persona.
 * Como `deriveTokens` (que viste la página publicada, clara), es pura y determinista, y
 * garantiza contraste de lectura para cualquier color de entrada:
 *   - tinta sobre fondo y sobre superficie: 7 a 1 (WCAG 1.4.6);
 *   - texto atenuado, acento, luz y aviso de error: 4,5 a 1 (WCAG 1.4.3);
 *   - borde de botones y campos: 3 a 1 (WCAG 1.4.11).
 * El brillo (la «luz») es decoración que se apaga con el modo sobrio; el texto nunca depende de él.
 */
import type { Mark } from '../contracts';
import { contrast, hslToRgb, parseHex, rgbToHsl, toHex } from './tokens';

/** El violeta de fábrica de la piel (el de la placa de circuito de la referencia). No es el de la página publicada. */
export const SKIN_COLOR = '#7b3fe4';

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
  /** La segunda luz: rótulos y marcas de estado, y el azul de las placas. Ver `lightHue`. */
  light: string;
  /** El rojo de las células: núcleos y vías. Solo adorno; nunca lleva texto. */
  cell: string;
  /** Texto sobre el acento (botón principal). */
  onAccent: string;
  /** Avisos de error. */
  danger: string;
}

/**
 * TODO(human): el tono de la «segunda luz» a partir del tono de tu color (0 a 360 grados en la rueda de color).
 * La luz pinta los rótulos «Aparece porque», el aviso de guardado, los azules de las placas y el degradado de los hilos.
 * Esta versión la corre 60 grados hacia atrás: del violeta de fábrica sale un azul; de un verde, un verde amarillento.
 * Tú decides la relación: ¿análoga (poco giro, calma), complementaria (180, contraste fuerte), o el mismo tono (una sola luz)?
 * Devuelve un número; `deriveSkin` se ocupa de que se pueda leer.
 */
export function lightHue(hue: number): number {
  return (hue + 300) % 360;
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

/** Mezcla en sRGB, como `color-mix(in srgb, a p%, b)` en CSS. */
function mix(a: string, p: number, b: string): string {
  const [ra, rb] = [parseHex(a)!, parseHex(b)!];
  return toHex(ra.map((v, i) => v * p + rb[i]! * (1 - p)) as [number, number, number]);
}

export const deriveSkin = (mark: Mark): Skin => {
  const rgb = (mark.kind === 'color' ? parseHex(mark.value) : null) ?? parseHex(SKIN_COLOR)!;
  const [h, s0] = rgbToHsl(rgb);
  // Vivo: la saturación nunca baja de .55, aunque el color de la persona sea apagado.
  const s = clamp(s0, 0.55, 0.95);
  const k = Math.min(s, 0.6);
  const hex = (hue: number, sat: number, light: number) => toHex(hslToRgb(((hue % 360) + 360) % 360, sat, light));

  const ground = hex(h, k * 0.75, 0.05);
  const surf = hex(h, k * 0.62, 0.09);
  const grounds = [ground, surf];
  const accent = fit(h, Math.max(s, 0.85), 0.68, grounds, 4.5, 1);
  // El vidrio de las tarjetas deja ver, muy borrosos, los resplandores de color que hay detrás, y encima lleva tintes y
  // brillos (D121). El texto atenuado y la luz se miden también contra el peor fondo posible: el resplandor más fuerte
  // (el acento al 40 % sobre el fondo) bajo el vidrio más claro (56 % de superficie), con el tinte del color
  // (18 % de acento) o con el brillo de gota blanco (15 %) encima.
  const cristal = mix(accent, 0.12, surf);
  const peor = mix(surf, 0.56, mix(accent, 0.4, ground));
  const leibles = [ground, surf, cristal, mix(accent, 0.18, peor), mix('#ffffff', 0.15, peor)];
  return {
    ground,
    surf,
    line: hex(h, s * 0.5, 0.2),
    edge: fit(h, s * 0.45, 0.5, grounds, 3, 1),
    ink: hex(h, 0.3, 0.94),
    muted: fit(h, 0.22, 0.66, leibles, 4.5, 1),
    accent,
    light: fit(lightHue(h), 0.85, 0.66, leibles, 4.5, 1),
    cell: hex(352, 0.82, 0.5),
    onAccent: contrast(ground, accent) >= 4.5 ? ground : '#000000',
    danger: fit(8, 0.82, 0.7, grounds, 4.5, 1),
  };
};

/** El lienzo de fábrica: lo que se ve antes de que la persona elija su color. */
export const DEFAULT_SKIN: Skin = deriveSkin({ kind: 'color', value: SKIN_COLOR });
