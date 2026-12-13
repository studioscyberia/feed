import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const tauri = JSON.parse(readFileSync(new URL('../../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));

it.each([
  ['index.html', html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i)?.[1]],
  ['tauri.conf.json', tauri.app.security?.csp],
])('%s permite imágenes HTTPS y limita conexiones y scripts', (_file, policy: string | undefined) => {
  expect(policy).toBeDefined();
  const directives = new Map(policy!.split(';').map((directive) => {
    const [name, ...sources] = directive.trim().split(/\s+/);
    return [name, sources];
  }));
  expect(directives.get('img-src')).toEqual(["'self'", 'data:', 'https:']);
  expect(directives.get('connect-src')).toEqual(["'self'", 'ipc:', 'https://ipc.localhost']);
  const scripts = directives.get('script-src');
  expect(scripts).toBeDefined();
  expect(scripts!.join(' ')).not.toMatch(/http:|\*/);
});

it('la miniatura se carga de forma diferida y sin enviar la referencia de origen', () => {
  const feed = readFileSync(new URL('./Feed.svelte', import.meta.url), 'utf8');
  const thumbnail = feed.match(/<img\b[^>]*\bclass="thumbnail"[^>]*>/)?.[0];
  expect(thumbnail).toMatch(/\sloading="lazy"/);
  expect(thumbnail).toMatch(/\sreferrerpolicy="no-referrer"/);
});
