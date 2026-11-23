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
  for (const name of ['connect-src', 'script-src']) {
    const sources = directives.get(name);
    expect(sources).toBeDefined();
    expect(sources!.join(' ')).not.toMatch(/http:|\*/);
  }
});
