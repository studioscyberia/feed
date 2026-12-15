// `pnpm check:pending`: lista las piezas del usuario aún sin reescribir (marcadas TODO(human)).
// Con --strict falla si queda alguna (la puerta 18 de docs/ingenieria.md, al cerrar un hito).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const skip = new Set(['node_modules', 'dist', '.git', 'docs', 'target']);
const found = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (skip.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(ts|svelte|mjs|rs)$/.test(name) && !name.endsWith('.test.ts') && name !== 'check-pending.mjs') {
      readFileSync(full, 'utf8').split('\n').forEach((line, i) => {
        if (line.includes('TODO(human)')) {
          const where = relative(root, full).split(sep).join('/');
          found.push(`${where}:${i + 1}  ${line.replace(/.*TODO\(human\):?\s*/, '').trim()}`);
        }
      });
    }
  }
}
walk(root);

console.log(found.length ? `${found.length} pieza(s) tuyas por escribir:\n${found.map((f) => `  - ${f}`).join('\n')}` : 'No queda ninguna pieza pendiente.');
if (process.argv.includes('--strict') && found.length) process.exit(1);
