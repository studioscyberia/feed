/**
 * El recolector local es lo único del proyecto que hace peticiones por la persona: se prueba contra
 * quien intente usarlo desde fuera (otra página, un nombre de servidor falso) y contra respuestas hostiles.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { allowFeedUrl } from '../src/collector/url-policy';
import { fetchHandler } from './proxy.mjs';

let proxy: Server;
let proxyPort = 0;
const upstream = 'https://fuente.test';
const doFetch = vi.fn<typeof fetch>();

beforeAll(async () => {
  proxy = createServer((req, res) => void fetchHandler(req, res));
  await new Promise<void>((r) => proxy.listen(0, '127.0.0.1', r));
  proxyPort = (proxy.address() as AddressInfo).port;
});

beforeEach(() => {
  // El servidor HTTP recibe peticiones reales de la prueba. La salida queda simulada.
  doFetch.mockReset().mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.origin === upstream && url.pathname === '/feed') {
      if (new Headers(init?.headers).get('if-none-match') === '"v1"') return new Response(null, { status: 304 });
      return new Response('<rss/>', { headers: { etag: '"v1"', 'content-type': 'application/rss+xml' } });
    }
    if (url.origin === upstream && url.pathname === '/big') return new Response('x'.repeat(3_000_000));
    throw new TypeError('sin conexión simulada');
  });
  vi.stubGlobal('fetch', doFetch);
});

afterEach(() => vi.unstubAllGlobals());

afterAll(() => {
  proxy.close();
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
    const r = await call(q(`${upstream}/feed`));
    expect(r.status).toBe(200);
    expect(r.headers['x-rz-status']).toBe('200');
    expect(decodeURIComponent(String(r.headers['x-rz-etag']))).toBe('"v1"');
    expect(r.body).toBe('<rss/>');
  });

  it('pasa la petición condicional y devuelve «sin cambios»', async () => {
    const r = await call(q(`${upstream}/feed`, `&etag=${encodeURIComponent('"v1"')}`));
    expect(r.headers['x-rz-status']).toBe('304');
  });

  it('rechaza a otra página (Sec-Fetch-Site: cross-site)', async () => {
    expect((await call(q(`${upstream}/feed`), { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await call(q(`${upstream}/feed`), { 'sec-fetch-site': 'same-site' })).status).toBe(403);
  });

  it('acepta a la propia app (same-origin)', async () => {
    expect((await call(q(`${upstream}/feed`), { 'sec-fetch-site': 'same-origin' })).status).toBe(200);
  });

  it('rechaza un nombre de servidor que no sea local (DNS rebinding)', async () => {
    expect((await call(q(`${upstream}/feed`), { host: 'evil.example.com' })).status).toBe(403);
  });

  it('solo acepta http y https', async () => {
    for (const bad of ['file:///etc/passwd', 'javascript:alert(1)', 'ftp://x.test/a', 'no es una url']) {
      expect((await call(q(bad))).status).toBe(400);
    }
  });

  it('corta respuestas demasiado grandes', async () => {
    const r = await call(q(`${upstream}/big`));
    expect(r.status).toBe(413);
    expect(JSON.parse(r.body).code).toBe('too-large');
  });

  it('un servidor que no responde se informa sin colgarse', async () => {
    const r = await call(q(`${upstream}/sin-conexión`));
    expect(r.status).toBe(502);
  });

  it.each([
    ['0.1.2.3', false], ['10.1.2.3', false], ['100.64.0.1', false], ['100.127.255.255', false],
    ['100.128.0.1', true], ['127.0.0.1', false], ['169.254.1.1', false],
    ['172.16.0.1', false], ['172.31.255.255', false], ['172.32.0.1', true],
    ['192.0.0.1', false], ['192.0.1.1', true], ['192.0.2.1', false], ['192.0.78.9', true],
    ['192.168.1.1', false], ['198.18.0.1', false], ['198.19.255.255', false],
    ['198.20.0.1', true], ['198.51.100.1', false], ['203.0.113.1', false],
    ['223.255.255.255', true], ['224.0.0.1', false], ['240.0.0.1', false],
    ['[::]', false], ['[::1]', false], ['[::ffff:192.168.1.1]', false],
    ['[2001:db8::1]', false], ['[2002::1]', false], ['[2606:4700::1111]', true],
    ['[fc00::1]', false], ['[fe80::1]', false], ['[ff00::1]', false],
  ] as const)('coincide con la política de la app para %s', async (host, allowed) => {
    const url = new URL(`https://${host}/feed`);
    doFetch.mockResolvedValueOnce(new Response('<rss/>'));

    const response = await call(q(url.href));

    expect({ app: allowFeedUrl(url), proxy: response.status, upstream: doFetch.mock.calls.length }).toEqual({
      app: allowed, proxy: allowed ? 200 : 403, upstream: allowed ? 1 : 0,
    });
  });

  it.each([
    'http://127.0.0.1/', 'http://192.168.1.1/', 'http://[::1]/', 'http://[::ffff:10.0.0.1]/',
    'http://localhost:3000/', 'http://algo.local/', 'http://a.localhost./', 'http://a.lan/',
    'http://a.home.arpa/', 'http://a.internal/', 'http://0.1.2.3/', 'http://10.1.2.3/',
    'http://100.127.1.1/', 'http://172.31.1.1/', 'http://192.0.0.1/', 'http://198.19.1.1/',
    'http://224.0.0.1/', 'http://240.0.0.1/', 'http://[fc00::1]/', 'http://[2001:db8::1]/',
    'http://[2002::1]/', 'https://usuario:clave@fuente.test/',
  ])('bloquea %s antes de pedirla', async (url) => {
    const r = await call(q(url));
    expect(r.status).toBe(403);
    expect(JSON.parse(r.body)).toMatchObject({ code: 'blocked', message: expect.stringMatching(/seguridad/) });
    expect(doFetch).not.toHaveBeenCalled();
  });

  it.each(['http://169.254.169.254/', 'file:///feed.xml'])('bloquea un salto a %s', async (location) => {
    doFetch.mockResolvedValueOnce(new Response(null, { status: 302, headers: { location } }));
    const r = await call(q(`${upstream}/entrada`));
    expect(r.status).toBe(403);
    expect(JSON.parse(r.body).code).toBe('blocked');
    expect(doFetch).toHaveBeenCalledTimes(1);
    expect(doFetch.mock.calls[0]?.[1]?.redirect).toBe('manual');
  });

  it('resuelve cinco redirecciones relativas y devuelve la URL final', async () => {
    for (let i = 1; i <= 5; i += 1) {
      doFetch.mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: `paso-${i}` } }));
    }
    doFetch.mockResolvedValueOnce(new Response('<rss/>'));

    const r = await call(q(`${upstream}/blog/entrada`));

    expect(r.status).toBe(200);
    expect(r.body).toBe('<rss/>');
    expect(decodeURIComponent(String(r.headers['x-rz-final-url']))).toBe(`${upstream}/blog/paso-5`);
    expect(doFetch.mock.calls.map(([url]) => String(url))).toEqual(
      ['entrada', 'paso-1', 'paso-2', 'paso-3', 'paso-4', 'paso-5'].map((path) => `${upstream}/blog/${path}`),
    );
  });

  it('con redirect=manual devuelve la redirección y su destino sin seguirla', async () => {
    doFetch.mockResolvedValueOnce(new Response(null, { status: 301, headers: { location: '/nueva/ruta?a=1' } }));

    const r = await call(q(`${upstream}/vieja`, '&redirect=manual'));

    expect(r.status).toBe(200);
    expect(r.headers['x-rz-status']).toBe('301');
    expect(decodeURIComponent(String(r.headers['x-rz-location']))).toBe('/nueva/ruta?a=1');
    expect(decodeURIComponent(String(r.headers['x-rz-final-url']))).toBe(`${upstream}/vieja`);
    expect(r.body).toBe('');
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it('con redirect=manual una respuesta normal llega entera y sin destino', async () => {
    const r = await call(q(`${upstream}/feed`, '&redirect=manual'));
    expect(r.status).toBe(200);
    expect(r.headers['x-rz-status']).toBe('200');
    expect(r.headers['x-rz-location']).toBeUndefined();
    expect(r.body).toBe('<rss/>');
  });

  it('con redirect=manual sigue bloqueando destinos prohibidos de la petición inicial', async () => {
    const r = await call(q('http://127.0.0.1:8080/', '&redirect=manual'));
    expect(r.status).toBe(403);
    expect(doFetch).not.toHaveBeenCalled();
  });

  it('bloquea la sexta redirección', async () => {
    doFetch.mockImplementation(async () => new Response(null, { status: 302, headers: { location: '/otra' } }));
    const r = await call(q(`${upstream}/entrada`));
    expect(r.status).toBe(403);
    expect(JSON.parse(r.body)).toMatchObject({ code: 'blocked', message: expect.stringMatching(/demasiadas/) });
    expect(doFetch).toHaveBeenCalledTimes(6);
  });
});
