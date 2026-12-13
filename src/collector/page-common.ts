/**
 * Piezas que comparten las capas de lectura de una página sin feed (ADR 0028): qué es una entrada,
 * cómo se limpia su dirección y cómo se lee una fecha escrita para personas.
 * Todo es puro (sin red ni interfaz) porque corre en un hilo aparte (page-runner.ts).
 */
import type { HTMLElement } from 'node-html-parser';
import { publicFeedUrl } from './feed-common';
import { boundedText } from './recipe-extract';

/** De qué capa salió una entrada. Se guarda en `extra.via` del sedimento para que se pueda explicar. */
export type PageVia = 'json-ld' | 'microdata' | 'open-graph' | 'listing' | 'article';

/** Una entrada ya leída, antes de volverse ítem de sedimento. */
export interface PageEntry {
  url: string;
  title: string;
  summary?: string;
  text?: string;
  author?: string;
  /** Fecha ISO, ya validada. */
  published?: string;
  /** Dirección absoluta de la imagen. Se valida al volverse ítem (solo https y pública). */
  image?: string;
  via: PageVia;
}

const TRACKING_PARAMS = /^(?:utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_hsenc|_hsmi)$/i;
const NOT_A_PAGE = /^(?:javascript|mailto|tel|sms|data|blob):/i;

/**
 * Dirección pública de una entrada, sin fragmento ni marcas de rastreo. Las marcas (`utm_*`, `fbclid`…)
 * cambian en cada carga y harían que la misma entrada pareciera nueva cada vez.
 */
export function entryUrl(href: unknown, base: string): string | undefined {
  if (typeof href !== 'string') return undefined;
  const text = href.trim();
  if (!text || text.length > 2048 || text.startsWith('#') || NOT_A_PAGE.test(text)) return undefined;
  const url = publicFeedUrl(text, base);
  if (!url) return undefined;
  url.hash = '';
  for (const name of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(name)) url.searchParams.delete(name);
  }
  return url.href;
}

/** Clave para saber si dos direcciones son la misma entrada: ignora el esquema y la barra final. */
export function sameEntryKey(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname.replace(/\/+$/, '')}${parsed.search}`;
  } catch {
    return url;
  }
}

const MONTHS: Record<string, number> = {
  enero: 1, ene: 1, january: 1, jan: 1,
  febrero: 2, feb: 2, february: 2,
  marzo: 3, mar: 3, march: 3,
  abril: 4, abr: 4, april: 4, apr: 4,
  mayo: 5, may: 5,
  junio: 6, jun: 6, june: 6,
  julio: 7, jul: 7, july: 7,
  agosto: 8, ago: 8, august: 8, aug: 8,
  septiembre: 9, setiembre: 9, sep: 9, sept: 9, set: 9, september: 9,
  octubre: 10, oct: 10, october: 10,
  noviembre: 11, nov: 11, november: 11,
  diciembre: 12, dic: 12, december: 12, dec: 12,
};
const MONTH_NAMES = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
// Cada patrón está anclado a un dígito o a un mes, para que un texto largo se recorra una sola vez.
const ISO_DAY = /(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])/;
const DAY_FIRST = new RegExp(`(?<!\\d)(\\d{1,2})\\s+(?:de\\s+)?(${MONTH_NAMES})\\.?,?\\s+(?:de(?:l)?\\s+)?(\\d{4})(?!\\d)`);
const MONTH_FIRST = new RegExp(`(?<![a-z])(${MONTH_NAMES})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})(?!\\d)`);
const NUMERIC_DAY = /(?<![\d/.])(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?![\d/.])/;

function calendarDay(year: number, month: number, day: number): string | undefined {
  if (year < 1990 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date corrige un día inexistente (30 de febrero) llevándolo al mes siguiente: se descarta.
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.toISOString() : undefined;
}

/**
 * Fecha escrita para personas dentro de un texto corto («14 de noviembre de 2026», «Nov 14, 2026»,
 * «2026-11-14»). Devuelve la medianoche UTC de ese día. Una fecha numérica como 03/04/2026 es
 * ambigua (¿3 de abril o 4 de marzo?): solo se lee cuando un número mayor que 12 lo aclara.
 */
export function visibleDate(text: string): string | undefined {
  const plain = text.slice(0, 400).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const iso = ISO_DAY.exec(plain);
  if (iso) return calendarDay(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const dayFirst = DAY_FIRST.exec(plain);
  if (dayFirst) return calendarDay(Number(dayFirst[3]), MONTHS[dayFirst[2]!]!, Number(dayFirst[1]));
  const monthFirst = MONTH_FIRST.exec(plain);
  if (monthFirst) return calendarDay(Number(monthFirst[3]), MONTHS[monthFirst[1]!]!, Number(monthFirst[2]));
  const numeric = NUMERIC_DAY.exec(plain);
  if (numeric) {
    const [first, second] = [Number(numeric[1]), Number(numeric[2])];
    if (first > 12 && second <= 12) return calendarDay(Number(numeric[3]), second, first);
    if (second > 12 && first <= 12) return calendarDay(Number(numeric[3]), first, second);
  }
  return undefined;
}

/**
 * Quién firma, según el marcado de la página. Va de lo más claro (`rel="author"`, `itemprop`) a lo más
 * dudoso (una clase que se llama «byline», que a veces envuelve también la fecha: ahí no se adivina).
 */
export function readAuthor(root: HTMLElement): string | undefined {
  const tiers = [
    '[rel~="author"], [itemprop="author"]',
    'a[href*="/author/"], a[href*="/autor/"], a[href*="/autora/"]',
    '[class*="author" i], [class*="byline" i]',
  ];
  for (const [tier, selector] of tiers.entries()) {
    for (const element of root.querySelectorAll(selector).slice(0, 6)) {
      const name = boundedText(element, 160).replace(/\s+/g, ' ').trim().replace(/^(?:por|by|de|escrito por)\s+/i, '');
      if (name.length < 2 || name.length > 80 || /^\d+$/.test(name)) continue;
      if (tier === 2 && (visibleDate(name) !== undefined || element.querySelector('time'))) continue;
      return name;
    }
  }
  return undefined;
}
