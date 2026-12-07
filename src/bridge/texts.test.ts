/** Convención «Textos» para la ventana de la extensión: ninguna clave que falte en es.json. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hasKey } from '../app/i18n';

const popup = readFileSync(fileURLToPath(new URL('../../extension/entrypoints/popup/Popup.svelte', import.meta.url)), 'utf8');

describe('textos de la ventana de la extensión', () => {
  it('toda clave escrita con t(...) existe en es.json', () => {
    const used = new Set([...popup.matchAll(/\bt\('([a-z0-9.-]+)'/g)].map((m) => m[1]!));
    expect([...used].filter((key) => !hasKey(key))).toEqual([]);
    expect(used.size).toBeGreaterThan(15);
  });

  it('las claves construidas con una variable tienen todas sus variantes', () => {
    for (const via of ['json-ld', 'microdata', 'open-graph', 'listing', 'article']) expect(hasKey(`extension.via.${via}`), via).toBe(true);
    for (const reason of ['timeout', 'worker', 'too-many-elements']) expect(hasKey(`extension.failed.${reason}`), reason).toBe(true);
    for (const outcome of ['no-app', 'silent', 'busy', 'invalid', 'not-public']) expect(hasKey(`extension.${outcome}`), outcome).toBe(true);
  });

  it('el texto sin tildes ni signos no se cuela en la ventana sin pasar por el catálogo', () => {
    const markup = popup.slice(popup.indexOf('<main'));
    const visible = markup.replace(/<[^>]*>/g, '\n').replace(/\{[^}]*\}/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
    expect(visible.filter((line) => /[a-záéíóúñ]{4,}/i.test(line) && !line.startsWith('{#') && !line.startsWith('{:'))).toEqual([]);
  });
});
