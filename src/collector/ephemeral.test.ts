/** Las reglas puras de las fuentes efímeras (D124): identidad, filtros, ritmo y olvido. */
import { describe, expect, it } from 'vitest';
import type { EphemeralPolicy, SedimentItem } from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { newNodeId } from '../core/ids';
import { itemKey } from './feed-common';
import {
  DEFAULT_EPHEMERAL, MAX_FORGET_HOURS, MAX_TERMS, cleanTerms, fold, isForgotten, isGone, judge, minutesToWait, normalizePolicy, previewGone, screen, stableUrl, termsFromText, withStableIdentity,
} from './ephemeral';

const NOW = '2026-12-15T12:00:00.000Z';
const hoursAgo = (hours: number) => new Date(Date.parse(NOW) - hours * 3_600_000).toISOString();
const source = newNodeId();

function item(over: Partial<SedimentItem> = {}): SedimentItem {
  const url = over.url ?? 'https://www.youtube.com/watch?v=abc';
  return { v: SCHEMA_VERSION, key: itemKey(source, url), source, url, title: 'Un vídeo', retrieved: NOW, transport: 'extension', ...over };
}

describe('stableUrl: la misma entrada, la misma dirección', () => {
  it('YouTube: solo cuenta el vídeo; el ruido y la lista de reproducción se van', () => {
    const base = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    for (const noisy of [
      `${base}&pp=ygUFcmFkaW8%3D`,
      `${base}&t=42s&list=RDdQw4w9WgXcQ&index=3`,
      `${base}&si=zzz&feature=shared`,
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ&ab_channel=Alguien',
      'https://youtube.com/watch?v=dQw4w9WgXcQ#comentarios',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
    ]) expect(stableUrl(noisy)).toBe(base);
  });

  it('YouTube: un vídeo distinto es otra entrada, y los cortos y las listas conservan lo suyo', () => {
    expect(stableUrl('https://www.youtube.com/watch?v=otro')).not.toBe(stableUrl('https://www.youtube.com/watch?v=abc'));
    expect(stableUrl('https://www.youtube.com/shorts/xyz?feature=share')).toBe('https://www.youtube.com/shorts/xyz');
    expect(stableUrl('https://www.youtube.com/playlist?list=PL1&si=a')).toBe('https://www.youtube.com/playlist?list=PL1');
    expect(stableUrl('https://www.youtube.com/@canal?si=a')).toBe('https://www.youtube.com/@canal');
  });

  it('Instagram: la ruta es la entrada; la consulta y la barra final no cambian la identidad', () => {
    const post = 'https://www.instagram.com/p/C1abc/';
    expect(stableUrl('https://www.instagram.com/p/C1abc/?igsh=MXg')).toBe(post);
    expect(stableUrl('https://instagram.com/p/C1abc?utm_source=ig_web_copy_link')).toBe(post);
    expect(stableUrl('https://www.instagram.com/reel/R2/?igshid=1')).toBe('https://www.instagram.com/reel/R2/');
  });

  it('en cualquier otro sitio solo se quita el ruido de seguimiento: no se adivina qué parámetro importa', () => {
    expect(stableUrl('https://blog.test/entrada?id=7&utm_source=rss&fbclid=x#parte')).toBe('https://blog.test/entrada?id=7');
    expect(stableUrl('https://blog.test/entrada?b=2&a=1')).toBe(stableUrl('https://blog.test/entrada?a=1&b=2'));
    expect(stableUrl('https://blog.test/entrada?id=7')).not.toBe(stableUrl('https://blog.test/entrada?id=8'));
  });

  it('una dirección que no se entiende vuelve igual', () => {
    expect(stableUrl('no es una dirección')).toBe('no es una dirección');
    expect(stableUrl('mailto:a@b.test')).toBe('mailto:a@b.test');
  });
});

describe('withStableIdentity', () => {
  it('la misma entrada con direcciones distintas queda en una, con su clave nueva', () => {
    const a = item({ url: 'https://www.youtube.com/watch?v=abc&pp=1' });
    const b = item({ url: 'https://www.youtube.com/watch?v=abc&pp=2', key: 'otra' });
    const out = withStableIdentity(source, [a, b]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ url: 'https://www.youtube.com/watch?v=abc', key: itemKey(source, 'https://www.youtube.com/watch?v=abc') });
  });

  it('la clave no depende del ruido: dos lecturas dan la misma', () => {
    const first = withStableIdentity(source, [item({ url: 'https://www.youtube.com/watch?v=abc&pp=lectura1' })]);
    const second = withStableIdentity(source, [item({ url: 'https://www.youtube.com/watch?v=abc&pp=lectura2' })]);
    expect(first[0]!.key).toBe(second[0]!.key);
  });

  it('una entrada sin dirección conserva su clave', () => {
    const { url: _url, ...bare } = item({ key: 'sin-url' });
    expect(withStableIdentity(source, [bare])[0]!.key).toBe('sin-url');
  });
});

describe('palabras y filtros', () => {
  it('fold: sin mayúsculas ni tildes, pero la eñe sigue siendo otra letra', () => {
    expect(fold('  ReacCIÓN   Al  Árbol ')).toBe('reaccion al arbol');
    expect(fold('año')).not.toBe(fold('ano'));
  });

  it('cleanTerms: recorta, quita repetidas (sin importar mayúsculas ni tildes), ignora vacías y respeta el tope', () => {
    expect(cleanTerms(['  Reacción ', 'reaccion', '', '   ', '*', 'Directo'])).toEqual(['Reacción', 'Directo']);
    expect(cleanTerms(Array.from({ length: MAX_TERMS + 10 }, (_, n) => `palabra${n}`))).toHaveLength(MAX_TERMS);
    expect(termsFromText('shorts\r\n\r\n  directo  \nShorts')).toEqual(['shorts', 'directo']);
  });

  it('una palabra vale entera: «arte» no deja fuera «partes»', () => {
    expect(judge(item({ title: 'Las partes de un todo' }), { exclude: ['arte'] }).stays).toBe(true);
    expect(judge(item({ title: 'El arte de pensar' }), { exclude: ['arte'] })).toEqual({ stays: false, rule: 'arte' });
  });

  it('con * al final vale como comienzo; sin tildes ni mayúsculas', () => {
    expect(judge(item({ title: 'REACCIONES a todo' }), { exclude: ['reaccion*'] }).stays).toBe(false);
    expect(judge(item({ title: 'Reacción' }), { exclude: ['reaccion'] }).stays).toBe(false);
    expect(judge(item({ title: 'Reaccionario' }), { exclude: ['reaccion'] }).stays).toBe(true);
  });

  it('una frase vale como frase, y se mira el título, el resumen y el autor', () => {
    expect(judge(item({ title: 'Mejores momentos del año' }), { exclude: ['mejores momentos'] }).stays).toBe(false);
    expect(judge(item({ title: 'Mejores y peores momentos' }), { exclude: ['mejores momentos'] }).stays).toBe(true);
    expect(judge(item({ summary: 'Canal Ruido' }), { exclude: ['ruido'] }).stays).toBe(false);
    expect(judge(item({ author: 'Canal Ruido' }), { exclude: ['ruido'] }).stays).toBe(false);
  });

  it('«solo estas» deja pasar lo que menciona alguna palabra y deja fuera el resto', () => {
    const policy = { include: ['mapas', 'cartografía'] };
    expect(judge(item({ title: 'Mapas del metro' }), policy).stays).toBe(true);
    expect(judge(item({ title: 'Cartografia de ciudades' }), policy).stays).toBe(true);
    expect(judge(item({ title: 'Recetas de pan' }), policy)).toEqual({ stays: false, outside: true });
  });

  it('«dejar fuera» manda sobre «solo estas»', () => {
    expect(judge(item({ title: 'Mapas en directo' }), { include: ['mapas'], exclude: ['directo'] })).toEqual({ stays: false, rule: 'directo' });
  });

  it('screen cuenta cuántas dejó fuera cada palabra y cuántas la lista de «solo estas»', () => {
    const items = [
      item({ url: 'https://x.test/1', title: 'Reacción 1' }),
      item({ url: 'https://x.test/2', title: 'Reacción 2' }),
      item({ url: 'https://x.test/3', title: 'Directo' }),
      item({ url: 'https://x.test/4', title: 'Mapas' }),
    ];
    const out = screen(items, { exclude: ['reaccion', 'directo'] });
    expect(out.kept.map((i) => i.title)).toEqual(['Mapas']);
    expect(out.byRule).toEqual({ reaccion: 2, directo: 1 });
    expect(out.dropped).toBe(3);
    expect(screen(items, { include: ['mapas'] })).toMatchObject({ outside: 3, dropped: 3 });
  });

  it('sin palabras no se deja fuera nada', () => {
    const items = [item({ title: 'Cualquier cosa' })];
    expect(screen(items, {}).kept).toEqual(items);
  });
});

describe('normalizePolicy: los ajustes caen dentro de sus límites', () => {
  it('lo que falta cae en el valor de fábrica', () => {
    expect(normalizePolicy()).toEqual(DEFAULT_EPHEMERAL);
    expect(normalizePolicy({ forgetAfterHours: Number.NaN, minGapMinutes: undefined as unknown as number })).toEqual(DEFAULT_EPHEMERAL);
  });

  it('acota el plazo, redondea y deja el tiempo entre lecturas en cero si la persona lo quiere', () => {
    expect(normalizePolicy({ forgetAfterHours: 0 }).forgetAfterHours).toBe(1);
    expect(normalizePolicy({ forgetAfterHours: 1e9 }).forgetAfterHours).toBe(MAX_FORGET_HOURS);
    expect(normalizePolicy({ forgetAfterHours: 12.6 }).forgetAfterHours).toBe(13);
    expect(normalizePolicy({ minGapMinutes: 0 }).minGapMinutes).toBe(0);
    expect(normalizePolicy({ minGapMinutes: -5 }).minGapMinutes).toBe(0);
  });

  it('guarda solo lo que se pidió: sin palabras ni «reemplazar» no hay campos vacíos', () => {
    expect(Object.keys(normalizePolicy({ exclude: [], include: [], replaceOnRead: false }))).toEqual(['forgetAfterHours', 'minGapMinutes']);
    expect(normalizePolicy({ exclude: [' a ', 'A'], replaceOnRead: true })).toMatchObject({ exclude: ['a'], replaceOnRead: true });
  });
});

describe('minutesToWait: el freno entre dos lecturas', () => {
  const policy = { minGapMinutes: 30 };
  it('sin lectura anterior o sin freno, se puede leer ya', () => {
    expect(minutesToWait(undefined, policy, NOW)).toBe(0);
    expect(minutesToWait(hoursAgo(0), { minGapMinutes: 0 }, NOW)).toBe(0);
  });
  it('cuenta los minutos que faltan, redondeando hacia arriba', () => {
    expect(minutesToWait(new Date(Date.parse(NOW) - 10 * 60_000).toISOString(), policy, NOW)).toBe(20);
    expect(minutesToWait(new Date(Date.parse(NOW) - 29.5 * 60_000).toISOString(), policy, NOW)).toBe(1);
    expect(minutesToWait(new Date(Date.parse(NOW) - 30 * 60_000).toISOString(), policy, NOW)).toBe(0);
    expect(minutesToWait(hoursAgo(5), policy, NOW)).toBe(0);
  });
  it('una fecha ilegible no bloquea', () => {
    expect(minutesToWait('ayer', policy, NOW)).toBe(0);
  });
});

describe('isForgotten: qué se olvida y cuándo', () => {
  const policy: EphemeralPolicy = { forgetAfterHours: 24, minGapMinutes: 30 };
  const ctx = (over: Partial<EphemeralPolicy> = {}, lastRead?: string) => ({ now: NOW, policy: { ...policy, ...over }, ...(lastRead ? { lastRead } : {}) });

  it('se queda dentro del plazo y se va al cumplirlo', () => {
    expect(isForgotten(item({ retrieved: hoursAgo(23.9) }), ctx())).toBe(false);
    expect(isForgotten(item({ retrieved: hoursAgo(24) }), ctx())).toBe(true);
    expect(isForgotten(item({ retrieved: hoursAgo(60) }), ctx())).toBe(true);
  });

  it('el plazo es de la fuente: con 2 horas, lo de hace 3 se fue', () => {
    expect(isForgotten(item({ retrieved: hoursAgo(3) }), ctx({ forgetAfterHours: 2 }))).toBe(true);
  });

  it('con «reemplazar», una lectura nueva olvida las anteriores aunque el plazo no haya vencido', () => {
    const old = item({ retrieved: hoursAgo(5) });
    expect(isForgotten(old, ctx({ replaceOnRead: true }, hoursAgo(1)))).toBe(true);
    expect(isForgotten(item({ retrieved: hoursAgo(1) }), ctx({ replaceOnRead: true }, hoursAgo(1)))).toBe(false);
    expect(isForgotten(old, ctx({}, hoursAgo(1)))).toBe(false);
    expect(isForgotten(old, ctx({ replaceOnRead: true }))).toBe(false);
  });

  it('una fecha de lectura ilegible no se olvida: no se borra lo que no se entiende', () => {
    expect(isForgotten(item({ retrieved: 'ayer' }), ctx())).toBe(false);
  });
});

describe('isGone y previewGone', () => {
  it('se va por olvido o porque un filtro de hoy lo dejaría fuera', () => {
    const policy = normalizePolicy({ exclude: ['directo'] });
    const ctx = { now: NOW, policy };
    expect(isGone(item({ title: 'Directo ahora' }), ctx)).toBe(true);
    expect(isGone(item({ title: 'Un mapa', retrieved: hoursAgo(30) }), ctx)).toBe(true);
    expect(isGone(item({ title: 'Un mapa' }), ctx)).toBe(false);
  });

  it('la vista previa cuenta cuántas se irían, sin tocar nada', () => {
    const items = [item({ url: 'https://x.test/1', retrieved: hoursAgo(30) }), item({ url: 'https://x.test/2', retrieved: hoursAgo(2) }), item({ url: 'https://x.test/3', retrieved: hoursAgo(1) })];
    expect(previewGone(items, { now: NOW, policy: normalizePolicy({ forgetAfterHours: 24 }) })).toEqual({ total: 3, gone: 1 });
    expect(previewGone(items, { now: NOW, policy: normalizePolicy({ forgetAfterHours: 1 }) })).toEqual({ total: 3, gone: 3 });
    expect(items).toHaveLength(3);
  });
});
