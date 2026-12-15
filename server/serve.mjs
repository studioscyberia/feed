// Sirve la app construida (dist/) y el recolector local. Solo escucha en 127.0.0.1:
// la app no guarda nada de nadie (D63) y no se ofrece a la red.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchHandler, isLocalRequest } from './proxy.mjs';

const root = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const port = Number(process.env.PORT ?? 4173);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.xml': 'application/xml; charset=utf-8',
  '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

const server = createServer(async (req, res) => {
  if (!isLocalRequest(req)) { res.statusCode = 403; return res.end('403'); }
  const url = new URL(req.url ?? '/', 'http://local');
  if (url.pathname === '/api/fetch') return fetchHandler(req, res);
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = resolve(join(root, normalize(rel)));
  if (file !== root && !file.startsWith(root + sep)) { res.statusCode = 403; return res.end('403'); }
  try {
    if (!(await stat(file)).isFile()) throw new Error('no es archivo');
    res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch {
    res.statusCode = 404;
    res.end('404');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Feed rizomático abierto en http://localhost:${port}/`));
