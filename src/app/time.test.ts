import { describe, expect, it } from 'vitest';
import { formatDuration, timeAgo } from './time';

const now = new Date('2026-11-23T12:00:00Z');
const day = 86_400;
const before = (seconds: number) => new Date(now.getTime() - seconds * 1000).toISOString();

describe('tiempo desde la publicación', () => {
  it.each([
    [0, 'ahora mismo'],
    [59, 'ahora mismo'],
    [60, 'hace 1 minuto'],
    [120, 'hace 2 minutos'],
    [3600, 'hace 1 hora'],
    [3 * 3600, 'hace 3 horas'],
    [day, 'ayer'],
    [6 * day, 'hace 6 días'],
    [7 * day, 'hace 1 semana'],
    [14 * day, 'hace 2 semanas'],
    [28 * day, 'hace 4 semanas'],
    [30 * day, 'hace 1 mes'],
    [150 * day, 'hace 5 meses'],
    [360 * day, 'hace 12 meses'],
    [365 * day, 'hace 1 año'],
    [730 * day, 'hace 2 años'],
    [-1, 'ahora mismo'],
    [-300, 'ahora mismo'],
    [-301, ''],
    [-day, ''],
  ])('para %s segundos muestra «%s»', (seconds, expected) => {
    expect(timeAgo(before(seconds), now)).toBe(expected);
  });

  it('omite una fecha inválida', () => {
    expect(timeAgo('ayer', now)).toBe('');
  });

  it('admite otro idioma', () => {
    expect(timeAgo(before(120), now, 'en')).toBe('2 minutes ago');
    expect(timeAgo(before(10), now, 'en')).toBe('now');
  });
});

describe('duración en minutos y horas', () => {
  it.each([[7, '0:07'], [507, '8:27'], [3723, '1:02:03']])('formatea %s segundos como %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});
