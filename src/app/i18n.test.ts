/** Convención «Textos»: ningún texto visible fuera del catálogo y ninguna clave que falte (puerta de i18n). */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasKey, t } from './i18n';

const dir = fileURLToPath(new URL('.', import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.svelte') || f.endsWith('.svelte.ts'));
const source = files.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');

describe('catálogo de textos', () => {
  it('toda clave usada con t(...) existe en es.json', () => {
    const used = new Set([...source.matchAll(/\bt\('([a-z0-9.-]+)'/g)].map((m) => m[1]!));
    const missing = [...used].filter((k) => !hasKey(k));
    expect(missing).toEqual([]);
    expect(used.size).toBeGreaterThan(50);
  });

  it('las claves construidas dinámicamente tienen todas sus variantes', () => {
    for (const reason of ['newer', 'too-large', 'unreadable']) expect(hasKey(`app.autosave.blocked.${reason}`)).toBe(true);
    for (const code of ['corrupt', 'bad-path', 'too-large', 'too-many-files', 'unknown-schema']) expect(hasKey(`door.error.bundle.${code}`)).toBe(true);
    for (const code of ['no-profile', 'unknown-schema']) expect(hasKey(`door.error.open.${code}`)).toBe(true);
    for (const code of ['unsigned', 'private-reference', 'third-party-media', 'no-license', 'no-contact']) expect(hasKey(`publish.issue.${code}`)).toBe(true);
    for (const key of ['why.novelty.source', 'why.novelty.recent', 'why.novelty.recent.undated', 'why.interval.own-world']) expect(hasKey(key)).toBe(true);
  });

  it('sustituye argumentos', () => {
    expect(t('backup.saved', { filename: 'a.mundo' })).toContain('a.mundo');
    expect(t('app.autosave.blocked.unreadable', { detail: 'Acceso denegado' })).toContain('Acceso denegado');
  });

  it('expresa cuántas entradas se muestran y cuántas hay en total', () => {
    expect(t('feed.list.showing', { count: 30, total: 35 })).toBe('Mostrando 30 de 35');
    expect(t('feed.list.showing', { count: 0, total: 0 })).toBe('Mostrando 0 de 0');
  });

  it('los componentes no llevan texto visible escrito a mano', () => {
    // Heurística: texto español con tildes o signos entre etiquetas, fuera de {llaves}.
    const offenders: string[] = [];
    for (const f of files.filter((x) => x.endsWith('.svelte'))) {
      let markup = readFileSync(join(dir, f), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
      // Las expresiones {…} son código, no texto: se quitan de dentro hacia fuera.
      for (let i = 0; i < 6; i++) markup = markup.replace(/\{[^{}]*\}/g, ' ');
      for (const m of markup.matchAll(/>([^<>{}]*[a-záéíóúñ]{4,}[^<>{}]*)</gi)) {
        const text = m[1]!.trim();
        if (text && /\s/.test(text)) offenders.push(`${f}: ${text}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
