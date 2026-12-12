/** Convención «Textos» para las ventanas de las extensiones: ninguna clave que falte en es.json, ningún texto suelto. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hasKey } from '../app/i18n';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

/** Archivos que dicen cosas a la persona sin ser pantallas: los fallos de la lectura con el navegador (ADR 0031). */
const messages = {
  renderService: read('./render-service.ts'),
  bridgeScript: read('./bridge-script.ts'),
  renderer: read('./extension-renderer.ts'),
  background: read('../../extension-recetas/entrypoints/background.ts'),
};

const windows = {
  popup: read('../../extension/entrypoints/popup/Popup.svelte'),
  picker: read('../../extension-recetas/entrypoints/picker/Picker.svelte'),
  instance: read('./InstanceForm.svelte'),
};

describe('textos de las ventanas de las extensiones', () => {
  it.each(Object.entries(windows))('en %s, toda clave escrita con t(...) existe en es.json', (_name, source) => {
    const used = new Set([...source.matchAll(/\bt\('([a-z0-9.-]+)'/g)].map((m) => m[1]!));
    expect([...used].filter((key) => !hasKey(key))).toEqual([]);
    expect(used.size).toBeGreaterThan(4);
  });

  it.each(Object.entries(messages))('en %s, toda clave escrita con t(...) existe en es.json', (_name, source) => {
    const used = new Set([...source.matchAll(/\bt\('([a-z0-9.-]+)'/g)].map((m) => m[1]!));
    expect([...used].filter((key) => !hasKey(key))).toEqual([]);
    expect(used.size).toBeGreaterThan(0);
  });

  it('las claves construidas con una variable tienen todas sus variantes', () => {
    for (const via of ['json-ld', 'microdata', 'open-graph', 'listing', 'article']) expect(hasKey(`extension.via.${via}`), via).toBe(true);
    for (const reason of ['timeout', 'worker', 'too-many-elements']) expect(hasKey(`extension.failed.${reason}`), reason).toBe(true);
    for (const outcome of ['no-app', 'silent', 'busy', 'invalid', 'not-public']) expect(hasKey(`extension.${outcome}`), outcome).toBe(true);
    // La ventana de las recetas: cada resultado de la ventana, cada fallo de la deducción y cada campo que puede faltar.
    for (const outcome of ['no-app', 'silent', 'busy', 'invalid', 'not-public']) expect(hasKey(`picker.${outcome}`), outcome).toBe(true);
    for (const error of ['no-target', 'no-group', 'no-entries', 'too-many-elements', 'invalid', 'timeout', 'worker']) expect(hasKey(`picker.failed.${error}`), error).toBe(true);
    for (const field of ['fecha', 'resumen', 'imagen']) expect(hasKey(`picker.field.${field}`), field).toBe(true);
    for (const verdict of ['checking', 'works', 'partial', 'empty', 'unknown', 'browser']) expect(hasKey(`picker.verdict.${verdict}`), verdict).toBe(true);
  });

  it.each(Object.entries(windows))('en %s, el texto sin tildes ni signos no se cuela sin pasar por el catálogo', (_name, source) => {
    const start = source.search(/<main|<details/);
    const visible = source.slice(start).replace(/<[^>]*>/g, '\n').replace(/\{[^}]*\}/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
    expect(visible.filter((line) => /[a-záéíóúñ]{4,}/i.test(line) && !line.startsWith('{#') && !line.startsWith('{:'))).toEqual([]);
  });
});
