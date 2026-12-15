/**
 * Fuentes efímeras (D124, ADR 0033): el inicio de una plataforma (YouTube, Instagram…) cambia en
 * cada lectura. Lo que trae no es un archivo que crece, es la foto de un instante. Este módulo es
 * la parte pura (sin red, sin almacén, sin interfaz): reconocer la misma entrada entre dos lecturas,
 * dejar fuera lo que la persona filtró y decidir qué ya se olvidó.
 *
 * Conceptos nuevos, con su efecto práctico:
 * - **Identidad estable.** Dos lecturas del mismo inicio traen la misma entrada con direcciones
 *   distintas (`?pp=…`, `&si=…`). Se quita el ruido para que la app reconozca que ya la vio.
 *   *Efecto:* una entrada que sigue en el inicio no vuelve a aparecer como nueva.
 * - **Filtrar al entrar.** Lo que tus palabras dejan fuera no llega a guardarse. *Efecto:* no hay
 *   nada que ocultar después, y lo que se dejó fuera se cuenta y se explica (línea 4: revisable).
 * - **Olvido.** Lo que no retienes se va solo, pronto. *Efecto:* el inicio de una plataforma no se
 *   acumula como archivo; lo que te sirve lo retienes y pasa a tu territorio.
 */
import type { EphemeralPolicy, IsoDateTime, NodeId, SedimentItem } from '../contracts';
import { itemKey } from './feed-common';

// ───────────────────────── Los ajustes y sus límites ─────────────────────────

/** Con lo que nace una fuente cuando la persona la hace efímera. Un día, y media hora entre lecturas. */
export const DEFAULT_EPHEMERAL: EphemeralPolicy = { forgetAfterHours: 24, minGapMinutes: 30 };

/** Hasta dónde se puede estirar cada ajuste. Más allá, la fuente ya no es efímera: es un archivo. */
export const MAX_FORGET_HOURS = 24 * 30;
export const MAX_GAP_MINUTES = 24 * 60;
export const MAX_TERMS = 50;
export const MAX_TERM_CHARS = 60;

const clampNumber = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;

/** Palabras sueltas: sin espacios de más, sin repetidas (da igual la mayúscula) y con tope. */
export function cleanTerms(terms: readonly unknown[] | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const term of terms ?? []) {
    if (typeof term !== 'string') continue;
    const clean = term.replace(/\s+/g, ' ').trim().slice(0, MAX_TERM_CHARS);
    const id = fold(clean);
    if (!id || id === '*' || seen.has(id)) continue;
    seen.add(id);
    out.push(clean);
    if (out.length === MAX_TERMS) break;
  }
  return out;
}

/** Una palabra por línea, como las escribe la persona en el formulario. */
export const termsFromText = (text: string): string[] => cleanTerms(text.split(/\r?\n/));

/** Deja los ajustes dentro de sus límites. Lo que falta o no se entiende cae en el valor de fábrica. */
export function normalizePolicy(input: Partial<EphemeralPolicy> = {}): EphemeralPolicy {
  const exclude = cleanTerms(input.exclude);
  const include = cleanTerms(input.include);
  return {
    forgetAfterHours: clampNumber(input.forgetAfterHours, DEFAULT_EPHEMERAL.forgetAfterHours, 1, MAX_FORGET_HOURS),
    ...(input.replaceOnRead ? { replaceOnRead: true } : {}),
    minGapMinutes: clampNumber(input.minGapMinutes, DEFAULT_EPHEMERAL.minGapMinutes, 0, MAX_GAP_MINUTES),
    ...(exclude.length ? { exclude } : {}),
    ...(include.length ? { include } : {}),
  };
}

// ───────────────────────── Identidad estable ─────────────────────────

/** Parámetros que solo cuentan de dónde vino el enlace. Quitarlos no cambia a qué página lleva. */
const TRACKING = /^(utm_[a-z0-9_]*|fbclid|gclid|dclid|msclkid|igsh|igshid|si|pp|feature|ref|ref_src|ref_url|mc_cid|mc_eid|_hsenc|_hsmi|spm|sc_channel)$/i;

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com']);

/**
 * La dirección con la que se reconoce una entrada de una lectura a otra. Pura.
 *
 * En un sitio que conocemos se conserva solo lo que dice qué página es: de YouTube, el vídeo
 * (`v`) o la lista (`list`); de Instagram, la ruta. En cualquier otro, solo se quita el ruido de
 * seguimiento, el ancla y el orden de los parámetros: no se adivina qué parámetro importa.
 * Una dirección que no se puede leer vuelve igual.
 */
export function stableUrl(address: string): string {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return address;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return address;
  const host = url.hostname.toLowerCase();

  if (YOUTUBE_HOSTS.has(host)) {
    const short = host === 'youtu.be' ? url.pathname.split('/')[1] : undefined;
    const id = short || (url.pathname === '/watch' ? url.searchParams.get('v') : null);
    if (id) return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
    const list = url.pathname === '/playlist' ? url.searchParams.get('list') : null;
    if (list) return `https://www.youtube.com/playlist?list=${encodeURIComponent(list)}`;
    return `https://www.youtube.com${url.pathname}`;
  }

  if (INSTAGRAM_HOSTS.has(host)) {
    return `https://www.instagram.com${url.pathname.endsWith('/') ? url.pathname : url.pathname + '/'}`;
  }

  const kept = [...url.searchParams.entries()].filter(([name]) => !TRACKING.test(name));
  kept.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  url.hash = '';
  url.search = '';
  for (const [name, value] of kept) url.searchParams.append(name, value);
  return url.href;
}

/**
 * Pone a cada entrada su dirección estable y la clave que sale de ella. Dos entradas que resultan
 * ser la misma (el inicio las repite) quedan en una. La clave de una fuente que no es efímera
 * no se toca nunca: cambiarla duplicaría lo que ya está guardado.
 */
export function withStableIdentity(source: NodeId, items: readonly SedimentItem[]): SedimentItem[] {
  const out = new Map<string, SedimentItem>();
  for (const item of items) {
    if (!item.url) {
      if (!out.has(item.key)) out.set(item.key, item);
      continue;
    }
    const url = stableUrl(item.url);
    const key = itemKey(source, url);
    if (!out.has(key)) out.set(key, { ...item, url, key });
  }
  return [...out.values()];
}

// ───────────────────────── Filtros ─────────────────────────

/** Minúsculas, sin tildes y con los espacios en uno: para comparar sin que la forma estorbe. */
export function fold(text: string): string {
  // La eñe es otra letra: no se vuelve «n» («año» no es «ano»).
  return text.toLowerCase().replace(/ñ/g, '\uE000').normalize('NFD').replace(/\p{M}+/gu, '').replace(/\s+/g, ' ').trim();
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Una palabra (o una frase) vale como palabra entera: «arte» no deja fuera «partes». Con `*` al
 * final vale como comienzo: «reaccion*» deja fuera «reacciones». Más vale dejar pasar de más que
 * esconder lo que nadie pidió esconder.
 */
function matcher(term: string): (haystack: string) => boolean {
  const prefix = term.trim().endsWith('*');
  const core = fold(prefix ? term.trim().slice(0, -1) : term);
  if (!core) return () => false;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(core)}${prefix ? '' : '(?![\\p{L}\\p{N}])'}`, 'u');
  return (haystack) => pattern.test(haystack);
}

const textOf = (item: SedimentItem): string => fold([item.title, item.summary, item.author].filter(Boolean).join(' \n '));

export type Verdict = { stays: true } | { stays: false; rule: string } | { stays: false; outside: true };

/** Qué pasa con una entrada según las palabras de la persona. Si no hay palabras, se queda. */
export function judge(item: SedimentItem, policy: Pick<EphemeralPolicy, 'exclude' | 'include'>): Verdict {
  const text = textOf(item);
  for (const term of policy.exclude ?? []) if (matcher(term)(text)) return { stays: false, rule: term };
  const include = policy.include ?? [];
  if (include.length && !include.some((term) => matcher(term)(text))) return { stays: false, outside: true };
  return { stays: true };
}

export interface Screened {
  kept: SedimentItem[];
  /** Cuántas dejó fuera cada palabra de «dejar fuera». */
  byRule: Record<string, number>;
  /** Cuántas dejó fuera la lista de «solo estas» por no mencionar ninguna. */
  outside: number;
  dropped: number;
}

export function screen(items: readonly SedimentItem[], policy: Pick<EphemeralPolicy, 'exclude' | 'include'>): Screened {
  const out: Screened = { kept: [], byRule: {}, outside: 0, dropped: 0 };
  for (const item of items) {
    const verdict = judge(item, policy);
    if (verdict.stays) out.kept.push(item);
    else {
      out.dropped += 1;
      if ('rule' in verdict) out.byRule[verdict.rule] = (out.byRule[verdict.rule] ?? 0) + 1;
      else out.outside += 1;
    }
  }
  return out;
}

// ───────────────────────── Ritmo y olvido ─────────────────────────

/**
 * Cuántos minutos faltan para poder leer la fuente otra vez; 0 si ya se puede. Se cuenta desde la
 * última lectura que salió bien: un intento fallido no bloquea el siguiente, pero cada lectura
 * buena sí deja pasar un rato. Es el freno contra jalar y jalar a ver qué sale.
 */
export function minutesToWait(lastOk: IsoDateTime | undefined, policy: Pick<EphemeralPolicy, 'minGapMinutes'>, now: IsoDateTime): number {
  if (!lastOk || policy.minGapMinutes <= 0) return 0;
  const elapsed = (Date.parse(now) - Date.parse(lastOk)) / 60_000;
  if (Number.isNaN(elapsed)) return 0;
  return Math.max(0, Math.ceil(policy.minGapMinutes - elapsed));
}

export interface ForgetContext {
  now: IsoDateTime;
  policy: EphemeralPolicy;
  /** Cuándo salió bien la última lectura de la fuente (`SourceState.lastOk`). */
  lastRead?: IsoDateTime;
}

/**
 * TODO(human): cuándo se olvida una entrada de una fuente efímera que no retuviste. Esta es la
 * versión que funciona; reescríbela con tu criterio. Ahora se olvida si (1) pasaron más de
 * `forgetAfterHours` desde que el Feed la leyó, o (2) la fuente tiene `replaceOnRead` y ya hubo una
 * lectura más nueva («siempre es el inicio»). Piensa: ¿el plazo cuenta desde que la leyó el Feed
 * o desde que la publicó la plataforma? ¿conviene un plazo mínimo aunque llegue una lectura nueva,
 * para que nada se pierda sin haberlo podido ver? ¿y si pasaste por la entrada y la abriste?
 * Sin fecha de lectura no se puede juzgar: se conserva (no se olvida lo que no se entiende).
 */
export function isForgotten(item: SedimentItem, ctx: ForgetContext): boolean {
  const retrieved = Date.parse(item.retrieved);
  if (Number.isNaN(retrieved)) return false;
  if (Date.parse(ctx.now) - retrieved >= ctx.policy.forgetAfterHours * 3_600_000) return true;
  return ctx.policy.replaceOnRead === true && ctx.lastRead !== undefined && retrieved < Date.parse(ctx.lastRead);
}

/**
 * ¿Ya no está? Por el olvido o porque las palabras de la persona la dejarían fuera hoy. Así cambiar
 * un filtro actúa también sobre lo que ya había entrado, y la vista previa lo cuenta antes.
 */
export const isGone = (item: SedimentItem, ctx: ForgetContext): boolean => isForgotten(item, ctx) || !judge(item, ctx.policy).stays;

/** Qué pasaría con lo que hay ahora si se aplicaran estos ajustes (D110: ver la consecuencia antes de cambiar). */
export function previewGone(items: readonly SedimentItem[], ctx: ForgetContext): { total: number; gone: number } {
  return { total: items.length, gone: items.filter((item) => isGone(item, ctx)).length };
}
