/**
 * El recolector local es lo único del proyecto que hace peticiones por la persona: se prueba contra
 * quien intente usarlo desde fuera (otra página, un nombre de servidor falso) y contra respuestas hostiles.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fetchHandler } from './proxy.mjs';

let proxy: Server;
let upstream: Server;
let proxyPort = 0;
let upPort = 0;

beforeAll(async () => {
  upstream = createServer((req, res) => {
    if (req.url === '/feed') {
      if (req.headers['if-none-match'] === '"v1"') {
        res.statusCode = 304;
        return res.end();
      }
      res.setHeader('etag', '"v1"');
      res.setHeader('content-type', 'application/rss+xml');
      return res.end('<rss/>');
    }
    if (req.url === '/big') return res.end('x'.repeat(3_000_000));
    res.statusCode = 404;
    res.end('no');
  });
  proxy = createServer((req, res) => void fetchHandler(req, res));
  await Promise.all([new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r)), new Promise<void>((r) => proxy.listen(0, '127.0.0.1', r))]);
  upPort = (upstream.address() as AddressInfo).port;
  proxyPort = (proxy.address() as AddressInfo).port;
});

afterAll(() => {
  proxy.close();
  upstream.close();
});

function call(path: string, headers: Record<string, string> = {}): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: proxyPort, path, headers: { host: `127.0.0.1:${proxyPort}`, ...headers } }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', reject);
    req.end();
  });
}

const q = (url: string, extra = '') => `/api/fetch?url=${encodeURIComponent(url)}${extra}`;

describe('recolector local', () => {
  it('trae una fuente y devuelve estado, huella y cuerpo', async () => {
    const r = await call(q(`http://127.0.0.1:${upPort}/feed`));
    expect(r.status).toBe(200);
    expect(r.headers['x-rz-status']).toBe('200');
    expect(decodeURIComponent(String(r.headers['x-rz-etag']))).toBe('"v1"');
    expect(r.body).toBe('<rss/>');
  });

  it('pasa la petición condicional y devuelve «sin cambios»', async () => {
    const r = await call(q(`http://127.0.0.1:${upPort}/feed`, `&etag=${encodeURIComponent('"v1"')}`));
    expect(r.headers['x-rz-status']).toBe('304');
  });

  it('rechaza a otra página (Sec-Fetch-Site: cross-site)', async () => {
    expect((await call(q(`http://127.0.0.1:${upPort}/feed`), { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await call(q(`http://127.0.0.1:${upPort}/feed`), { 'sec-fetch-site': 'same-site' })).status).toBe(403);
  });

  it('acepta a la propia app (same-origin)', async () => {
    expect((await call(q(`http://127.0.0.1:${upPort}/feed`), { 'sec-fetch-site': 'same-origin' })).status).toBe(200);
  });

  it('rechaza un nombre de servidor que no sea local (DNS rebinding)', async () => {
    expect((await call(q(`http://127.0.0.1:${upPort}/feed`), { host: 'evil.example.com' })).status).toBe(403);
  });

  it('solo acepta http y https', async () => {
    for (const bad of ['file:///etc/passwd', 'javascript:alert(1)', 'ftp://x.test/a', 'no es una url']) {
      expect((await call(q(bad))).status).toBe(400);
    }
  });

  it('corta respuestas demasiado grandes', async () => {
    const r = await call(q(`http://127.0.0.1:${upPort}/big`));
    expect(r.status).toBe(413);
    expect(JSON.parse(r.body).code).toBe('too-large');
  });

  it('un servidor que no responde se informa sin colgarse', async () => {
    const r = await call(q('http://127.0.0.1:1/'));
    expect(r.status).toBe(502);
  });
});
