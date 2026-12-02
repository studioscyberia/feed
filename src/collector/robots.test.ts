import { describe, expect, it, vi } from 'vitest';
import { FakeTransport } from '../testkit';
import { checkRobots, robotsAllows } from './robots';
import { TauriTransport } from './tauri-transport';
import { LocalCollectorTransport, TransportFailure } from './transport';

const agent = 'feed-rizomatico';
const page = 'https://ejemplo.test/lecturas/?archivo=1';
const robots = 'https://ejemplo.test/robots.txt';
const redirect = (location: string, status = 302) => ({ status, headers: { location }, body: '' });

describe('robots.txt', () => {
  it.each([
    ['archivo vacío', '', '/lecturas/', true],
    ['grupo general', 'User-agent: *\nDisallow: /lecturas', '/lecturas/', false],
    ['prefijo distingue mayúsculas', 'User-agent: *\nDisallow: /Lecturas', '/lecturas/', true],
    ['grupo específico sobre el general', 'User-agent: *\nDisallow: /\nUser-agent: feed-rizomatico\nAllow: /lecturas', '/lecturas/', true],
    ['grupo específico sin reglas', 'User-agent: *\nDisallow: /\nUser-agent: feed-rizomatico', '/lecturas/', true],
    ['grupo de otro agente', 'User-agent: otro\nDisallow: /', '/lecturas/', true],
    ['dos grupos específicos', 'User-agent: feed-rizomatico\nDisallow: /lecturas\nUser-agent: feed-rizomatico\nAllow: /lecturas/uno', '/lecturas/uno', true],
    ['varios agentes en un grupo', 'User-agent: otro\nUser-agent: feed-rizomatico\nDisallow: /', '/lecturas/', false],
    ['Allow más largo', 'User-agent: *\nAllow: /lecturas/uno\nDisallow: /lecturas', '/lecturas/uno', true],
    ['Allow gana el empate', 'User-agent: *\nAllow: /lecturas\nDisallow: /lecturas', '/lecturas/', true],
    ['ancla al final', 'User-agent: *\nDisallow: /lecturas$', '/lecturas', false],
    ['ancla y barra adicional', 'User-agent: *\nDisallow: /lecturas$', '/lecturas/', true],
    ['comodín y consulta', 'User-agent: *\nDisallow: /lecturas/*?archivo=1$', '/lecturas/a/b?archivo=1', false],
    ['comodín con varios tramos', 'User-agent: *\nDisallow: /*/lecturas/*fin$', '/a/lecturas/fin/otrofin', false],
    ['agente sin distinguir mayúsculas', 'USER-AGENT: FEED-RIZOMATICO\r\nDISALLOW: /', '/lecturas/', false],
    ['comentarios', '# inicio\nUser-agent: * # agente\nDisallow: /lecturas # ruta', '/lecturas/', false],
    ['regla vacía', 'User-agent: *\nDisallow: # sin ruta', '/lecturas/', true],
    ['regla para ruta Unicode', 'User-agent: *\nDisallow: /café/%66ichas', '/caf%C3%A9/fichas', false],
    ['barra escapada distinta de barra literal', 'User-agent: *\nDisallow: /a/b', '/a%2Fb', true],
  ] as const)('%s', (_name, body, path, allows) => {
    expect(robotsAllows(body, path, agent)).toBe(allows);
  });

  it('pide robots.txt del mismo origen y evalúa la consulta', async () => {
    const transport = new FakeTransport({ [robots]: { body: 'User-agent: *\nDisallow: /lecturas/?archivo=1$' } });
    await expect(checkRobots(transport, page, agent)).resolves.toBe(false);
    expect(transport.requests).toMatchObject([{ url: robots, maxBytes: 512 * 1024, headers: { 'User-Agent': agent } }]);
  });

  it.each(['offline', 'timeout'] as const)('deniega si el transporte falla con %s', async (code) => {
    const transport = new FakeTransport({ [robots]: new TransportFailure({ code, url: robots, message: code }) });
    await expect(checkRobots(transport, page, agent)).resolves.toBe(false);
  });

  it('deniega un archivo que supera el límite', async () => {
    const transport = new FakeTransport({ [robots]: { body: new Uint8Array(512 * 1024 + 1) } });
    await expect(checkRobots(transport, page, agent)).resolves.toBe(false);
  });

  it.each([true, false])('sigue de HTTP a HTTPS y aplica las reglas del destino (%s)', async (allowed) => {
    const http = 'http://ejemplo.test/robots.txt';
    const https = 'https://ejemplo.test/config/robots.txt';
    const transport = new FakeTransport({
      [http]: redirect(https, 301),
      [https]: redirect('reglas.txt'),
      'https://ejemplo.test/config/reglas.txt': { body: `User-agent: *\nDisallow: ${allowed ? '/otro' : '/lecturas'}` },
    });

    await expect(checkRobots(transport, 'http://ejemplo.test/lecturas/', agent)).resolves.toBe(allowed);
    expect(transport.requests.map(({ url }) => url)).toEqual([http, https, 'https://ejemplo.test/config/reglas.txt']);
    expect(transport.requests).toMatchObject(Array.from({ length: 3 }, () => ({ redirect: 'manual' })));
  });

  it.each([[5, true], [6, false]] as const)('limita la cadena de %s saltos', async (jumps, allowed) => {
    const urls = [robots, ...Array.from({ length: jumps }, (_, index) => `${robots}?paso=${index + 1}`)];
    const responses = Object.fromEntries(urls.slice(0, -1).map((url, index) => [
      url, redirect(`?paso=${index + 1}`),
    ]));
    const transport = new FakeTransport({ ...responses, [urls.at(-1)!]: { body: 'User-agent: *\nAllow: /' } });

    await expect(checkRobots(transport, page, agent)).resolves.toBe(allowed);
    expect(transport.requests.map(({ url }) => url)).toEqual(urls.slice(0, 6));
  });

  it.each(['http://127.0.0.1/robots.txt', 'file:///robots.txt', 'http://[', ''])('deniega el destino inválido %j sin pedirlo', async (location) => {
    const next = 'https://ejemplo.test/config/robots.txt';
    const transport = new FakeTransport({
      [robots]: redirect(next),
      [next]: redirect(location),
    });

    await expect(checkRobots(transport, page, agent)).resolves.toBe(false);
    expect(transport.requests.map(({ url }) => url)).toEqual([robots, next]);
  });

  it('lee el destino de robots.txt con el transporte de Tauri', async () => {
    const next = 'https://ejemplo.test/reglas.txt';
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: '/reglas.txt' } }))
      .mockResolvedValueOnce(new Response('User-agent: *\nAllow: /'));

    await expect(checkRobots(new TauriTransport(fetch), page, agent)).resolves.toBe(true);
    expect(fetch.mock.calls.map(([input]) => String(input))).toEqual([robots, next]);
    expect(fetch.mock.calls.every(([, init]) => init && 'maxRedirections' in init && init.maxRedirections === 0)).toBe(true);
  });

  it('el recolector web pide al proxy que no siga redirecciones y las sigue aquí, comprobando cada destino', async () => {
    const next = 'https://ejemplo.test/reglas.txt';
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(null, { headers: { 'x-rz-status': '302', 'x-rz-location': encodeURIComponent('/reglas.txt'), 'x-rz-final-url': encodeURIComponent(robots) } }))
      .mockResolvedValueOnce(new Response('User-agent: *\nDisallow: /lecturas', { headers: { 'x-rz-status': '200', 'x-rz-final-url': encodeURIComponent(next) } }));

    await expect(checkRobots(new LocalCollectorTransport('', fetch), page, agent)).resolves.toBe(false);
    const asked = fetch.mock.calls.map(([input]) => new URL(String(input), 'http://local'));
    expect(asked.map((url) => url.searchParams.get('url'))).toEqual([robots, next]);
    expect(asked.every((url) => url.searchParams.get('redirect') === 'manual')).toBe(true);
  });

  it('una petición normal al proxy web no pide el modo manual', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response('<rss/>', { headers: { 'x-rz-status': '200' } }));
    await new LocalCollectorTransport('', fetch).fetch({ url: 'https://ejemplo.test/feed', maxBytes: 1000, timeoutMs: 1000 });
    expect(new URL(String(fetch.mock.calls[0]![0]), 'http://local').searchParams.has('redirect')).toBe(false);
  });
});

describe('robots.txt hostil o con agentes con versión', () => {
  it('una línea de 400 000 espacios se analiza en tiempo lineal', () => {
    const short = 'User-agent: *\nDisallow: /x' + ' '.repeat(40_000) + 'y\n';
    const long = 'User-agent: *\nDisallow: /x' + ' '.repeat(400_000) + 'y\n';
    const time = (text: string) => {
      let best = Infinity;
      for (let i = 0; i < 3; i += 1) {
        const start = performance.now();
        robotsAllows(text, '/a', 'feed-rizomatico');
        best = Math.min(best, performance.now() - start);
      }
      return best;
    };
    const small = time(short);
    const large = time(long);
    expect(large).toBeLessThan(2000);
    expect(large / Math.max(small, 1)).toBeLessThan(25);
  });

  it('un User-agent con versión abre su propio grupo y no hereda sus reglas al anterior', () => {
    const text = 'User-agent: *\nDisallow: /a\n\nUser-agent: Googlebot/2.1\nDisallow: /\n';
    expect(robotsAllows(text, '/b', 'feed-rizomatico')).toBe(true);
    expect(robotsAllows(text, '/a', 'feed-rizomatico')).toBe(false);
  });

  it('reconoce nuestro agente aunque el sitio lo escriba con versión', () => {
    expect(robotsAllows('User-agent: feed-rizomatico/1.0\nDisallow: /\n\nUser-agent: *\nAllow: /\n', '/x', 'feed-rizomatico')).toBe(false);
  });
});
