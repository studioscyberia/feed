import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast, parseHex, toHex } from './tokens';
import { DEFAULT_SKIN, deriveSkin, type Skin } from './skin';
import { seededRandom } from '../feed/fold';

const appDir = fileURLToPath(new URL('../app/', import.meta.url));
const css = readFileSync(appDir + 'app.css', 'utf8');
const skinCss = readFileSync(appDir + 'skin.css', 'utf8');

/** Mezcla en sRGB, como `color-mix(in srgb, a p%, b)`: sirve para medir los fondos con tinte que usa el CSS. */
function mix(a: string, pct: number, b: string): string {
  const [ra, rb] = [parseHex(a)!, parseHex(b)!];
  return toHex(ra.map((v, i) => v * pct + rb[i]! * (1 - pct)) as [number, number, number]);
}

function checkReadable(c: string, skin: Skin) {
  const { ground, surf, ink, muted, accent, light, danger, edge, onAccent } = skin;
  for (const bg of [ground, surf]) {
    expect(contrast(ink, bg), `tinta con ${c}`).toBeGreaterThanOrEqual(7);
    expect(contrast(muted, bg), `atenuado con ${c}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(accent, bg), `acento con ${c}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(light, bg), `luz con ${c}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(danger, bg), `aviso con ${c}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(edge, bg), `borde con ${c}`).toBeGreaterThanOrEqual(3);
  }
  expect(contrast(onAccent, accent), `texto sobre el acento con ${c}`).toBeGreaterThanOrEqual(4.5);
  // Fondos con tinte que pinta el CSS: el aviso de error, el aviso de frase débil, la pausa del flujo, la tarjeta y el botón al pasar el ratón.
  expect(contrast(ink, mix(danger, 0.14, surf)), `tinta sobre el aviso con ${c}`).toBeGreaterThanOrEqual(4.5);
  expect(contrast(ink, mix(light, 0.08, surf)), `tinta sobre la pausa con ${c}`).toBeGreaterThanOrEqual(4.5);
  expect(contrast(muted, mix(light, 0.08, surf)), `atenuado sobre la pausa con ${c}`).toBeGreaterThanOrEqual(4.5);
  expect(contrast(ink, mix(accent, 0.09, surf)), `tinta sobre la tarjeta con ${c}`).toBeGreaterThanOrEqual(7);
  expect(contrast(muted, mix(accent, 0.09, surf)), `atenuado sobre la tarjeta con ${c}`).toBeGreaterThanOrEqual(4.5);
  expect(contrast(ink, mix(accent, 0.12, surf)), `tinta sobre el botón al pasar el ratón con ${c}`).toBeGreaterThanOrEqual(7);
  // El cristal de las tarjetas deja pasar, borroso, hasta un 12 % del color del acento.
  for (const [name, color] of [['atenuado', muted], ['luz', light]] as const) {
    expect(contrast(color, mix(accent, 0.12, surf)), `${name} sobre el cristal con ${c}`).toBeGreaterThanOrEqual(4.5);
  }
  // El peor fondo posible (D121): el resplandor más fuerte de la página (el acento al 40 % sobre el fondo) bajo el vidrio
  // más claro (56 % de superficie), con encima el tinte de color (18 %) o el brillo de gota blanco (15 %). Es el caso límite:
  // ahí la tinta baja del 7 a 1 de los demás fondos al 4,5 a 1 (WCAG 1.4.3), y el texto atenuado y la luz mantienen el 4,5 a 1.
  const peor = mix(surf, 0.56, mix(accent, 0.4, ground));
  for (const [fondo, bg] of [['el tinte', mix(accent, 0.18, peor)], ['el brillo', mix('#ffffff', 0.15, peor)]] as const) {
    expect(contrast(ink, bg), `tinta sobre ${fondo} del vidrio claro con ${c}`).toBeGreaterThanOrEqual(4.5);
    for (const [name, color] of [['atenuado', muted], ['luz', light]] as const) {
      expect(contrast(color, bg), `${name} sobre ${fondo} del vidrio claro con ${c}`).toBeGreaterThanOrEqual(4.5);
    }
  }
}

describe('la piel Micelio', () => {
  it('es determinista: el mismo color da la misma piel', () => {
    expect(deriveSkin({ kind: 'color', value: '#c2410c' })).toEqual(deriveSkin({ kind: 'color', value: '#c2410c' }));
  });

  it('garantiza contraste de lectura con cualquier color (500 colores al azar, con semilla)', () => {
    const rnd = seededRandom('piel');
    const hex = () => `#${Array.from({ length: 3 }, () => Math.floor(rnd() * 256).toString(16).padStart(2, '0')).join('')}`;
    for (let i = 0; i < 500; i++) {
      const c = hex();
      checkReadable(c, deriveSkin({ kind: 'color', value: c }));
    }
  });

  it('los extremos (blanco, negro, grises, saturados) también se leen', () => {
    for (const c of ['#ffffff', '#000000', '#808080', '#ffff00', '#00ffff', '#ff00ff', '#0000ff', '#ff0000']) checkReadable(c, deriveSkin({ kind: 'color', value: c }));
  });

  it('una marca que no es color, o un color inválido, cae al color de fábrica', () => {
    expect(deriveSkin({ kind: 'color', value: 'no-es-un-color' })).toEqual(DEFAULT_SKIN);
    expect(deriveSkin({ kind: 'phrase', value: 'hola' })).toEqual(DEFAULT_SKIN);
  });

  it('es una piel oscura: el fondo es mucho más oscuro que la tinta', () => {
    for (const c of ['#3b6e5c', '#b5533c', '#ffffff', '#000000']) {
      const s = deriveSkin({ kind: 'color', value: c });
      expect(contrast(s.ink, s.ground)).toBeGreaterThan(12);
    }
  });
});

describe('la hoja de estilos', () => {
  it('los valores de fábrica de app.css son los de deriveSkin del color de fábrica', () => {
    const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
    const read = (name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(root)?.[1]?.toLowerCase();
    expect(read('ground')).toBe(DEFAULT_SKIN.ground);
    expect(read('surf')).toBe(DEFAULT_SKIN.surf);
    expect(read('line')).toBe(DEFAULT_SKIN.line);
    expect(read('edge')).toBe(DEFAULT_SKIN.edge);
    expect(read('ink')).toBe(DEFAULT_SKIN.ink);
    expect(read('muted')).toBe(DEFAULT_SKIN.muted);
    expect(read('accent')).toBe(DEFAULT_SKIN.accent);
    expect(read('light')).toBe(DEFAULT_SKIN.light);
    expect(read('cell')).toBe(DEFAULT_SKIN.cell);
    expect(read('on-accent')).toBe(DEFAULT_SKIN.onAccent);
    expect(read('danger')).toBe(DEFAULT_SKIN.danger);
  });

  it('nada de terceros: las fuentes y los dibujos son archivos del repositorio y no hay direcciones externas', () => {
    for (const sheet of [css, skinCss]) expect(sheet).not.toMatch(/https?:\/\//);
    const files = [...css.matchAll(/url\('\.\/(fonts\/[^']+)'\)/g)].map((m) => m[1]!);
    expect(files.length).toBe(4);
    const drawings = [...skinCss.matchAll(/url\('\.\/(skin\/[^']+)'\)/g)].map((m) => m[1]!);
    expect(drawings.length).toBeGreaterThan(5);
    for (const f of [...files, ...drawings]) expect(existsSync(appDir + f), f).toBe(true);
  });

  it('los adornos se apagan con --orn y con el modo sobrio', () => {
    // Todo adorno multiplica su opacidad por --orn, o se oculta cuando data-skin es «sober».
    expect(css).toMatch(/:root\[data-skin='sober'\]\s*\{\s*--orn:\s*0/);
    expect(skinCss).toMatch(/data-skin='sober'\] body::before/);
    expect(skinCss).toMatch(/data-skin='sober'\] \.rz-board::after/);
    for (const rule of skinCss.match(/opacity:[^;]+;/g) ?? []) expect(rule, rule).toContain('--orn');
  });

  it('cada opción del panel «Piel» tiene su regla de CSS (D121)', () => {
    for (const estilo of ['soplado', 'bordado', 'facetado']) expect(skinCss, estilo).toContain(`:root[data-estilo='${estilo}']`);
    for (const vidrio of ['solido', 'claro']) expect(skinCss, vidrio).toContain(`:root[data-vidrio='${vidrio}']`);
    expect(skinCss).toContain(`:root[data-vista='carril']`);
    expect(css).toContain(`:root[data-textura='tenue']`);
    // El modo sobrio pone data-estilo='sobrio', que no coincide con ninguna regla de estilo: no se pinta ninguno.
    expect(skinCss).not.toContain(`data-estilo='sobrio'`);
    expect(skinCss).toMatch(/:root\[data-skin='sober'\]\s*\{\s*--r:/);
  });

  it('el vidrio vuelve a casi opaco sin desenfoque o con menos transparencia pedida', () => {
    expect(skinCss).toMatch(/@supports not \(\(backdrop-filter: blur\(1px\)\)[^{]*\{\s*:root, :root\[data-vidrio\] \{ --vidrio-a: 94%/);
    expect(skinCss).toMatch(/prefers-reduced-transparency: reduce\) \{\s*:root, :root\[data-vidrio\] \{ --vidrio-a: 100%/);
  });
});
