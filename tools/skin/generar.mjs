// `node tools/skin/generar.mjs`: dibuja los adornos de la piel Micelio (D120) en `src/app/skin/*.svg`.
//
// Son siluetas (solo importa dónde hay trazo, no de qué color): el CSS las usa como `mask-image` y les pone
// el color de la persona. Todo sale de una semilla, así que correrlo dos veces da los mismos archivos.
//
//   placa.svg    pistas de circuito con quiebres a 45°, vías y chips (se repite como baldosa)
//   tronco.svg   la vena de micelio que une las tarjetas (se repite hacia abajo)
//   rama.svg     el brote que sale del tronco y llega a la vía de cada tarjeta
//   esquina.svg  las pistas que asoman por la esquina de cada tarjeta (se desvanecen hacia el texto)
//   banda.svg    la franja de pistas bajo la cabecera (se repite hacia los lados)
//   disco.svg    el abanico de micelio de la cabecera de página
//   celulas.svg  un racimo de células (anillos) y celulas-nucleo.svg (sus núcleos, que van en rojo)
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../../src/app/skin/', import.meta.url));

/** Azar con semilla (mulberry32): el mismo número da siempre la misma secuencia. */
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n1 = (v) => Math.round(v * 10) / 10;
const n0 = (v) => Math.round(v);
const rad = (grados) => (grados * Math.PI) / 180;

function svg(ancho, alto, cuerpo, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}">${defs ? `<defs>${defs}</defs>` : ''}${cuerpo}</svg>\n`;
}
function guardar(nombre, contenido) {
  writeFileSync(OUT + nombre, contenido);
  console.log(`${nombre}  ${(contenido.length / 1024).toFixed(1)} KB`);
}

const poli = (pts, d = n1) => 'M' + pts.map(([x, y]) => `${d(x)} ${d(y)}`).join('L');
const circulo = (cx, cy, r) => `M${n1(cx - r)} ${n1(cy)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`;
const anillo = (cx, cy, r, grosor) => circulo(cx, cy, r) + circulo(cx, cy, r - grosor); // con fill-rule evenodd

/** Un trazo que va ensanchándose y afinándose: devuelve el polígono que lo cubre. */
function trazoAfilado(pts, ancho0, ancho1, d = n1) {
  const largos = [0];
  for (let i = 1; i < pts.length; i++) largos.push(largos[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = largos[largos.length - 1] || 1;
  const izq = [];
  const der = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const w = (ancho0 + (ancho1 - ancho0) * (largos[i] / total)) / 2;
    izq.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    der.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  return poli([...izq, ...der.reverse()], d) + 'z';
}

/* ------------------------------------------------------------------ placa */

/** Líneas paralelas a `paso` unas de otras, siguiendo una línea central con quiebres de 45° o 90°. */
function desplazar(pts, desfase) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const u1 = i === 0 ? null : unit(a, p);
    const u2 = i === pts.length - 1 ? null : unit(p, b);
    const n1v = u1 ? [-u1[1], u1[0]] : [-u2[1], u2[0]];
    const n2v = u2 ? [-u2[1], u2[0]] : n1v;
    const mx = n1v[0] + n2v[0];
    const my = n1v[1] + n2v[1];
    const k = 1 + n1v[0] * n2v[0] + n1v[1] * n2v[1];
    return [p[0] + (desfase * mx) / k, p[1] + (desfase * my) / k];
  });
}
function unit(a, b) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
const DIR8 = Array.from({ length: 8 }, (_, k) => [Math.cos(rad(k * 45)), Math.sin(rad(k * 45))]);

/** Una ruta con tramos rectos, quiebres de 45° («jogs») y giros de 90°. */
function ruta(r, inicio, rumbo) {
  let p = inicio;
  let c = rumbo; // rumbo cardinal: 0, 2, 4, 6
  const pts = [p];
  const tramos = 3 + Math.floor(r() * 3);
  for (let i = 0; i < tramos; i++) {
    const largo = 26 + r() * 64;
    p = [p[0] + DIR8[c][0] * largo, p[1] + DIR8[c][1] * largo];
    pts.push(p);
    const lado = r() < 0.5 ? 1 : -1;
    const diag = (c + lado + 8) % 8;
    const l2 = 10 + r() * 20;
    p = [p[0] + DIR8[diag][0] * l2, p[1] + DIR8[diag][1] * l2];
    pts.push(p);
    c = r() < 0.62 ? c : (c + 2 * lado + 8) % 8; // sigue en su rumbo (un quiebre) o gira 90°
    if (c === (rumbo + 4) % 8) c = rumbo; // no se devuelve
  }
  return pts;
}

function placa() {
  const r = azar(20261213);
  const T = 640;
  const celda = 4;
  const N = T / celda;
  const ocupado = new Set();
  const k = (x, y) => `${(((Math.floor(x / celda) % N) + N) % N)},${(((Math.floor(y / celda) % N) + N) % N)}`;
  const marcar = (x, y, rad = 1) => {
    for (let i = -rad; i <= rad; i++) for (let j = -rad; j <= rad; j++) ocupado.add(k(x + i * celda, y + j * celda));
  };
  const libre = (x, y) => !ocupado.has(k(x, y));
  const muestras = (pts) => {
    const out = [];
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (let s = 0; s <= l; s += 2) out.push([pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * s) / l, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * s) / l]);
    }
    return out;
  };

  const lineas = []; // trazos abiertos
  const vias = [];
  const rects = [];
  const paso = 5.6;

  // Chips: cada uno con patillas de las que parten haces de pistas.
  const chips = [
    { x: 90, y: 110, w: 46, h: 34, lado: 'h' },
    { x: 380, y: 330, w: 36, h: 44, lado: 'v' },
    { x: 440, y: 90, w: 30, h: 26, lado: 'h' },
    { x: 170, y: 440, w: 40, h: 30, lado: 'h' },
    { x: 520, y: 520, w: 34, h: 40, lado: 'v' },
    { x: 260, y: 230, w: 28, h: 28, lado: 'v' },
  ];
  for (const c of chips) {
    const patillas = [];
    const n = c.lado === 'h' ? Math.floor((c.h - 6) / paso) : Math.floor((c.w - 6) / paso);
    rects.push({ x: c.x, y: c.y, w: c.w, h: c.h });
    for (let x = c.x - 6; x < c.x + c.w + 6; x += celda) for (let y = c.y - 6; y < c.y + c.h + 6; y += celda) marcar(x, y, 0);
    for (let i = 0; i < n; i++) {
      const off = 3 + i * paso + (c.lado === 'h' ? (c.h - 6 - (n - 1) * paso) / 2 : (c.w - 6 - (n - 1) * paso) / 2);
      if (c.lado === 'h') {
        lineas.push([[c.x - 5, c.y + off], [c.x, c.y + off]]);
        lineas.push([[c.x + c.w, c.y + off], [c.x + c.w + 5, c.y + off]]);
        patillas.push({ izq: [c.x - 5, c.y + off], der: [c.x + c.w + 5, c.y + off] });
      } else {
        lineas.push([[c.x + off, c.y - 5], [c.x + off, c.y]]);
        lineas.push([[c.x + off, c.y + c.h], [c.x + off, c.y + c.h + 5]]);
        patillas.push({ izq: [c.x + off, c.y - 5], der: [c.x + off, c.y + c.h + 5] });
      }
    }
    c.patillas = patillas;
  }

  // Haces de pistas que salen de las patillas.
  function haz(c, lado, desde, cuantas) {
    for (let intento = 0; intento < 40; intento++) {
      const grupo = c.patillas.slice(desde, desde + cuantas);
      if (grupo.length < 2) return;
      const centro = grupo.map((g) => g[lado]).reduce((a, b) => [a[0] + b[0] / grupo.length, a[1] + b[1] / grupo.length], [0, 0]);
      const rumbo = c.lado === 'h' ? (lado === 'izq' ? 4 : 0) : lado === 'izq' ? 6 : 2;
      const guia = ruta(r, centro, rumbo);
      const tienes = grupo.map((g, i) => desplazar(guia, (i - (grupo.length - 1) / 2) * paso));
      const ok = tienes.every((t) => muestras(t.slice(1)).every(([x, y]) => libre(x, y)));
      if (!ok) continue;
      tienes.forEach((t, i) => {
        const ini = grupo[i][lado];
        // La pista nace en la patilla y se alinea con la guía.
        const pts = [ini, [t[0][0] + (ini[0] - centro[0]) * 0, t[0][1] + (ini[1] - centro[1]) * 0], ...t.slice(1)];
        lineas.push(pts);
        muestras(pts).forEach(([x, y]) => marcar(x, y, 1));
        const fin = pts[pts.length - 1];
        vias.push({ x: fin[0], y: fin[1], r: 3.3 });
      });
      return;
    }
  }
  for (const c of chips) {
    haz(c, 'izq', 0, 3 + Math.floor(r() * 2));
    haz(c, 'der', 1, 3 + Math.floor(r() * 2));
  }

  // Haces sueltos que cruzan la baldosa de lado a lado.
  for (let i = 0; i < 18; i++) {
    for (let intento = 0; intento < 60; intento++) {
      const rumbo = [0, 2, 4, 6][Math.floor(r() * 4)];
      const inicio = [r() * T, r() * T];
      const guia = ruta(r, inicio, rumbo);
      const cuantas = 2 + Math.floor(r() * 3);
      const tienes = Array.from({ length: cuantas }, (_, j) => desplazar(guia, (j - (cuantas - 1) / 2) * paso));
      if (!tienes.every((t) => muestras(t).every(([x, y]) => libre(x, y)))) continue;
      tienes.forEach((t) => {
        lineas.push(t);
        muestras(t).forEach(([x, y]) => marcar(x, y, 1));
        for (const extremo of [t[0], t[t.length - 1]]) if (r() < 0.6) vias.push({ x: extremo[0], y: extremo[1], r: 3.3 });
      });
      break;
    }
  }

  // Vías sueltas y componentes pequeños (resistencias, condensadores).
  for (let i = 0; i < 80; i++) {
    const x = r() * T;
    const y = r() * T;
    if (![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => libre(x + a * 8, y + b * 8))) continue;
    marcar(x, y, 1);
    if (r() < 0.55) vias.push({ x, y, r: 2.8 });
    else {
      const h = r() < 0.5;
      rects.push({ x: x - (h ? 7 : 2), y: y - (h ? 2 : 7), w: h ? 14 : 4, h: h ? 4 : 14, relleno: true });
    }
  }

  let trazos = '';
  for (const l of lineas) trazos += poli(l);
  let aros = '';
  for (const v of vias) aros += anillo(v.x, v.y, v.r, 1.3);
  let cajas = '';
  let rellenos = '';
  for (const c of rects) {
    if (c.relleno) rellenos += `M${n1(c.x)} ${n1(c.y)}h${c.w}v${c.h}h${-c.w}z`;
    else cajas += `M${c.x} ${c.y}h${c.w}v${c.h}h${-c.w}z` + circulo(c.x + 5, c.y + 5, 1.4);
  }

  const motivo =
    `<path d="${trazos}" fill="none" stroke="#000" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${aros}" fill-rule="evenodd"/>` +
    `<path d="${cajas}" fill="none" stroke="#000" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="${rellenos}"/>`;
  let usos = '';
  for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) usos += `<use href="#m" x="${dx}" y="${dy}"/>`;
  guardar('placa.svg', svg(T, T, usos, `<g id="m">${motivo}</g>`));
}

/* ----------------------------------------------------------------- tronco */

const COL = 72; // ancho de la columna del tronco; la vía de cada tarjeta cae en x = COL

function tronco() {
  const r = azar(7771);
  const W = COL;
  const H = 1000;
  const cx = COL / 2;
  const f1 = r() * 6.28;
  const f2 = r() * 6.28;
  const f3 = r() * 6.28;
  const eje = (y) => cx + 3.4 * Math.sin(((2 * Math.PI) / H) * y * 3 + f1) + 1.3 * Math.sin(((2 * Math.PI) / H) * y * 7 + f2);
  const grueso = (y) => 5.4 + 1.3 * Math.sin(((2 * Math.PI) / H) * y * 4 + f3);

  // El tronco va por tramos de 3 px con su grosor propio (periódico: empalma con la baldosa de arriba).
  const izq = [];
  const der = [];
  for (let y = -8; y <= H + 8; y += 4) {
    const dy = 3;
    const dx = eje(y + 1.5) - eje(y - 1.5);
    const l = Math.hypot(dx, dy);
    const nx = -dy / l;
    const ny = dx / l;
    const w = grueso(y) / 2;
    izq.push([eje(y) + nx * w, y + ny * w]);
    der.push([eje(y) - nx * w, y - ny * w]);
  }
  let formas = poli([...izq, ...der.reverse()], n1) + 'z';

  // Una rama se curva poco a poco hacia abajo (hacia donde crece el micelio) y se afila.
  const trazoRama = (x0, y0, ang, largo, g0, g1, curva, limite = true) => {
    const pts = [];
    let x = x0;
    let y = y0;
    let a = ang;
    for (let s = 0; s <= largo; s += 3.2) {
      pts.push([x, y]);
      a += (Math.PI / 2 - a) * curva * 1.25;
      x += Math.cos(a) * 3.2;
      y += Math.sin(a) * 3.2;
      if (limite && (x < 2 || x > W - 2)) break;
    }
    return { pts, forma: pts.length > 2 ? trazoAfilado(pts, g0, g1) : '', ang: a };
  };
  const arbol = (x, y, ang, largo, g0, nivel) => {
    const { pts, forma } = trazoRama(x, y, ang, largo, g0, Math.max(0.35, g0 * 0.2), 0.05 + nivel * 0.015);
    let out = forma;
    if (pts.length < 4 || nivel >= 2) return out;
    for (const t of nivel === 0 ? [0.3, 0.52, 0.74] : [0.5, 0.8]) {
      if (r() < 0.12) continue;
      const p = pts[Math.min(pts.length - 1, Math.floor(pts.length * t))];
      const q = pts[Math.max(0, Math.floor(pts.length * t) - 1)];
      const rumbo = Math.atan2(p[1] - q[1], p[0] - q[0]);
      const lado = r() < 0.5 ? 1 : -1;
      out += arbol(p[0], p[1], rumbo + lado * (0.55 + r() * 0.5), largo * (0.38 + r() * 0.22), g0 * 0.55, nivel + 1);
    }
    const fin = pts[pts.length - 1];
    if (nivel === 0 && r() < 0.55) out += circulo(fin[0], fin[1], 1.4 + r() * 1.2);
    return out;
  };

  const brotes = 17;
  for (let i = 0; i < brotes; i++) {
    const y0 = ((i + 0.15 + r() * 0.7) * H) / brotes;
    const lado = i % 2 === 0 ? (r() < 0.65 ? -1 : 1) : r() < 0.65 ? 1 : -1;
    const sale = 0.5 + r() * 0.7;
    const ang = lado < 0 ? Math.PI - sale : sale;
    formas += arbol(eje(y0) + lado * 1.2, y0, ang, 30 + r() * 26, 3.3 + r() * 1.2, 0);
  }
  // Dibujada tres veces (arriba, en su sitio, abajo) para que el borde de la baldosa empalme.
  const motivo = `<path d="${formas}" fill-rule="nonzero"/>`;
  let usos = '';
  for (const dy of [-H, 0, H]) usos += `<use href="#m" y="${dy}"/>`;
  guardar('tronco.svg', svg(W, H, usos, `<g id="m">${motivo}</g>`));
}

/* ------------------------------------------------------------------- rama */

function rama() {
  // El brote nace en el tronco (x = COL / 2) y llega a la vía que está en el borde de la tarjeta (x = COL).
  const ancho = COL + 8;
  const x0 = COL / 2 - 6;
  const via0 = COL;
  const pts = [];
  for (let x = x0; x <= via0 - 6; x += 2) {
    const t = (x - x0) / (via0 - 6 - x0);
    pts.push([x, 18 - Math.sin(t * Math.PI * 1.15) * 2.6]);
  }
  const brote = trazoAfilado(pts, 0.6, 3.4) + trazoAfilado(pts.slice(Math.floor(pts.length * 0.35)), 3.4, 1.4);
  const via = anillo(via0, 18, 5.2, 1.7) + circulo(via0, 18, 1.8);
  const pelo1 = trazoAfilado([[x0 + 10, 17], [x0 + 17, 10], [x0 + 22, 5]], 1.4, 0.4);
  const pelo2 = trazoAfilado([[x0 + 15, 18], [x0 + 22, 25], [x0 + 27, 31]], 1.4, 0.4);
  guardar('rama.svg', svg(ancho, 36, `<path d="${brote}${pelo1}${pelo2}"/><path d="${via}" fill-rule="evenodd"/>`));
}

/* ---------------------------------------------------------------- esquina */

function esquina() {
  // 150 × 70. Pistas que entran por la derecha, quiebran a 45° y acaban en vías; se desvanecen hacia la izquierda.
  const lineas = [
    [[150, 10], [112, 10], [100, 22], [70, 22]],
    [[150, 17], [118, 17], [106, 29], [86, 29]],
    [[150, 24], [124, 24], [112, 36], [102, 36]],
    [[150, 46], [128, 46], [120, 54], [90, 54]],
  ];
  const fines = [[70, 22], [86, 29], [102, 36], [90, 54]];
  const trazos = lineas.map((l) => poli(l)).join('');
  const aros = fines.map(([x, y]) => anillo(x, y, 3.2, 1.2)).join('');
  const chip = `M128 56h14v8h-14z`;
  const gradiente = `<linearGradient id="f" x1="0" x2="1"><stop offset="0" stop-opacity="0"/><stop offset="0.55" stop-opacity="0.9"/><stop offset="1" stop-opacity="1"/></linearGradient>`;
  guardar(
    'esquina.svg',
    svg(
      150,
      70,
      `<g stroke="url(#f)" fill="none" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="${trazos}"/><path d="${chip}"/></g><path d="${aros}" fill="url(#f)" fill-rule="evenodd"/>`,
      gradiente,
    ),
  );
}

/* ------------------------------------------------------------------ banda */

function banda() {
  // 160 × 14: tres pistas que quiebran y una vía; se repite hacia los lados.
  const a = 'M0 3H160';
  const b = 'M0 7H62L66 11H160';
  const c = 'M0 11H34L38 7';
  const via = anillo(110, 3, 2.6, 1.1);
  guardar(
    'banda.svg',
    svg(160, 14, `<path d="${a}${b}${c}" fill="none" stroke="#000" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="${via}" fill-rule="evenodd"/>`),
  );
}

/* ------------------------------------------------------------------ disco */

function disco() {
  const r = azar(424242);
  const S = 400;
  const c = S / 2;
  const R = 176;
  const porGrosor = new Map();
  const grosores = [4.2, 2.8, 1.8, 1.1, 0.7];
  let total = 0;
  const presupuesto = 34;
  function rama(x, y, ang, largo, nivel) {
    if (nivel >= grosores.length || total > presupuesto) return;
    total += 1;
    const paso = nivel < 2 ? 7 : 6;
    const pts = [[x, y]];
    let a = ang;
    let l = 0;
    const raiz = Math.atan2(y - c, x - c);
    while (l < largo) {
      a += (r() - 0.5) * 0.4;
      // la rama tiende a seguir hacia afuera: vuelve poco a poco al rumbo radial
      const radial = Math.atan2(y - c, x - c);
      let dif = radial - a;
      dif = Math.atan2(Math.sin(dif), Math.cos(dif));
      a += dif * 0.05;
      x += Math.cos(a) * paso;
      y += Math.sin(a) * paso;
      l += paso;
      if (Math.hypot(x - c, y - c) > R - 6) break;
      pts.push([x, y]);
    }
    if (pts.length < 2) return;
    const d = 'M' + n0(pts[0][0]) + ' ' + n0(pts[0][1]) + pts.slice(1).map((p, i) => `L${n0(p[0])} ${n0(p[1])}`).join('');
    porGrosor.set(nivel, (porGrosor.get(nivel) ?? '') + d);
    // hijas
    const cuantas = nivel === 0 ? 4 : nivel < 3 ? 3 : 2;
    for (let i = 0; i < cuantas; i++) {
      const t = 0.22 + (i / cuantas) * 0.7 + r() * 0.08;
      const p = pts[Math.min(pts.length - 1, Math.floor(pts.length * t))];
      const lado = i % 2 === 0 ? 1 : -1;
      const desv = 0.4 + r() * 0.55;
      const restante = R - Math.hypot(p[0] - c, p[1] - c);
      if (restante < 14) continue;
      rama(p[0], p[1], Math.atan2(p[1] - c, p[0] - c) + lado * desv, restante * (0.5 + r() * 0.5), nivel + 1);
    }
  }
  const primarias = 13;
  for (let i = 0; i < primarias; i++) {
    total = 0;
    const ang = ((i + (r() - 0.5) * 0.5) / primarias) * Math.PI * 2;
    rama(c + Math.cos(ang) * 10, c + Math.sin(ang) * 10, ang, R * (0.82 + r() * 0.16), 0);
  }
  let trazos = '';
  for (const [nivel, d] of [...porGrosor.entries()].sort((a, b) => a[0] - b[0])) {
    trazos += `<path d="${d}" fill="none" stroke="#000" stroke-width="${grosores[nivel]}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const borde = `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="#000" stroke-width="2.2"/><circle cx="${c}" cy="${c}" r="${R + 9}" fill="none" stroke="#000" stroke-width="0.8" stroke-dasharray="2 5"/>`;
  const nucleo = `<circle cx="${c}" cy="${c}" r="12"/>`;
  guardar('disco.svg', svg(S, S, trazos + borde + nucleo));
}

/* --------------------------------------------------------------- celulas */

function celulas() {
  const r = azar(99);
  const W = 260;
  const H = 110;
  const cs = [];
  // Racimo a lo largo de una curva suave, con células grandes y pequeñas.
  for (let intento = 0; intento < 900 && cs.length < 22; intento++) {
    const t = r();
    const x = 14 + t * (W - 28);
    const y = H / 2 + Math.sin(t * 5) * 20 + (r() - 0.5) * 42;
    const rad = 4 + Math.pow(r(), 1.7) * 16;
    if (y - rad < 2 || y + rad > H - 2) continue;
    if (cs.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + rad + 2.2)) continue;
    cs.push({ x, y, r: rad });
  }
  let anillos = '';
  let nucleos = '';
  let enlaces = '';
  for (const o of cs) {
    anillos += anillo(o.x, o.y, o.r, Math.max(1.3, o.r * 0.14));
    nucleos += circulo(o.x + o.r * 0.12, o.y - o.r * 0.1, Math.max(1.7, o.r * 0.3));
  }
  // Hilos finos entre células vecinas.
  for (let i = 0; i < cs.length; i++) {
    const cercanas = cs.map((o, j) => ({ o, j, d: Math.hypot(o.x - cs[i].x, o.y - cs[i].y) })).filter((v) => v.j > i && v.d < 46);
    for (const v of cercanas.slice(0, 2)) {
      const a = Math.atan2(v.o.y - cs[i].y, v.o.x - cs[i].x);
      enlaces += poli([[cs[i].x + Math.cos(a) * cs[i].r, cs[i].y + Math.sin(a) * cs[i].r], [v.o.x - Math.cos(a) * v.o.r, v.o.y - Math.sin(a) * v.o.r]]);
    }
  }
  guardar('celulas.svg', svg(W, H, `<path d="${anillos}" fill-rule="evenodd"/><path d="${enlaces}" fill="none" stroke="#000" stroke-width="1.1"/>`));
  guardar('celulas-nucleo.svg', svg(W, H, `<path d="${nucleos}"/>`));
}

mkdirSync(OUT, { recursive: true });
placa();
tronco();
rama();
esquina();
banda();
disco();
celulas();
