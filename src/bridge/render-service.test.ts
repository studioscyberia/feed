/** La lectura que hace la extensión cuando la app se la pide (ADR 0031). Todo con un navegador de mentira. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOAD_MS, MAX_QUEUE, QUIET_MS, QUIET_WITH_TARGET_MS, RENDER_BUDGET_MS, SETTLE_MS, createRenderService, renderGapMs, type RenderApi } from './render-service';
import { DEFAULT_INSTANCE, MAX_OFFER_BYTES } from './protocol';
import type { Snapshot } from './snapshot';

const APP = `${DEFAULT_INSTANCE}/`;
const PAGE = 'https://spa.test/lecturas/';
const ok = (html = '<main>pintada</main>', url = PAGE): Snapshot => ({ ok: true, url, title: 'x', html });

/** Un navegador de mentira que apunta cada cosa que se le pide. */
function browser(overrides: Partial<RenderApi> = {}, granted: string[] = ['https://spa.test']) {
  const calls: string[] = [];
  let clock = 1_000_000;
  let nextTab = 1;
  const api: RenderApi = {
    hasPermission: async (origin) => granted.includes(origin),
    openTab: async (url, near) => {
      calls.push(`open ${url}${near === undefined ? '' : ` cerca de ${near}`}`);
      return nextTab++;
    },
    waitForLoad: async (tabId, ms) => void calls.push(`carga ${tabId} ${ms}`),
    snapshot: async (tabId, args) => {
      calls.push(`foto ${tabId} ${args.waitFor ?? '-'} ${args.quietMs}/${args.maxMs}`);
      return ok();
    },
    closeTab: async (tabId) => void calls.push(`cierra ${tabId}`),
    busy: (on) => void calls.push(on ? 'señal+' : 'señal-'),
    sleep: async (ms) => {
      calls.push(`espera ${ms}`);
      clock += ms;
    },
    now: () => clock,
    ...overrides,
  };
  return { api, calls, tick: (ms: number) => void (clock += ms) };
}

const service = (api: RenderApi, instance = DEFAULT_INSTANCE) => createRenderService(api, { instance: async () => instance, version: '9.9.9' });
const render = (url = PAGE, waitFor?: string) => ({ type: 'render' as const, url, ...(waitFor ? { waitFor } : {}) });

afterEach(() => vi.useRealTimers());

describe('createRenderService: quién puede pedir y qué se lee', () => {
  it('contesta «aquí estoy» con su versión y la dirección de la instancia, solo a la pestaña de la instancia', async () => {
    const { api } = browser();
    expect(await service(api).handle({ type: 'ping' }, APP)).toEqual({ type: 'pong', version: '9.9.9', allowedOrigin: DEFAULT_INSTANCE });
  });

  it.each([
    ['una pestaña de este equipo en otro puerto', 'http://localhost:3000/'],
    ['una página de otro sitio', 'https://spa.test/'],
    ['sin dirección de quien pregunta', undefined],
    ['una dirección que no se entiende', 'no es una dirección'],
  ])('no le hace caso a %s', async (_name, sender) => {
    const { api, calls } = browser();
    const answer = await service(api).handle(render(), sender);
    expect(answer).toMatchObject({ type: 'error', error: { code: 'blocked' } });
    expect(calls).toEqual([]);
    expect(await service(api).handle({ type: 'ping' }, sender)).toMatchObject({ type: 'error' });
  });

  it('lo demás que prevé el contrato (fetch, capture) no lo hace esta extensión', async () => {
    const { api } = browser();
    const answer = await service(api).handle({ type: 'capture', mode: 'page' }, APP);
    expect(answer).toMatchObject({ type: 'error', error: { code: 'unavailable' } });
  });

  it('sin el permiso del sitio no abre nada, y lo dice con el nombre del sitio', async () => {
    const { api, calls } = browser({}, []);
    const answer = await service(api).handle(render(), APP);
    expect(answer).toMatchObject({ type: 'error', error: { code: 'blocked' } });
    expect(JSON.stringify(answer)).toContain('spa.test');
    expect(calls).not.toContain(expect.stringContaining('open'));
  });

  it.each([
    ['una dirección de la red local', 'http://192.168.1.10/'],
    ['un servidor de este equipo', 'http://localhost:4173/'],
    ['un archivo', 'file:///etc/passwd'],
  ])('no abre %s', async (_name, url) => {
    const { api, calls } = browser({}, ['http://192.168.1.10', 'http://localhost:4173', 'file://']);
    expect(await service(api).handle(render(url), APP)).toMatchObject({ type: 'error', error: { code: 'blocked' } });
    expect(calls).toEqual(['señal+', 'señal-']);
  });
});

describe('createRenderService: una lectura', () => {
  it('abre la página junto a la de la app, espera, toma el documento y cierra la pestaña', async () => {
    const { api, calls } = browser();
    const answer = await service(api).handle(render(PAGE, 'article.lectura'), APP, 7);
    expect(answer).toEqual({ type: 'rendered', finalUrl: PAGE, html: '<main>pintada</main>' });
    expect(calls).toEqual([
      'señal+', `open ${PAGE} cerca de 7`, `carga 1 ${LOAD_MS}`, `foto 1 article.lectura ${QUIET_WITH_TARGET_MS}/${SETTLE_MS}`, 'cierra 1', 'señal-',
    ]);
  });

  it('sin selector de espera, espera a que el documento deje de cambiar', async () => {
    const { api, calls } = browser();
    await service(api).handle(render(), APP);
    expect(calls).toContain(`foto 1 - ${QUIET_MS}/${SETTLE_MS}`);
  });

  it('devuelve la dirección donde acabó, sin el fragmento', async () => {
    const { api } = browser({ snapshot: async () => ok('x', 'https://spa.test/es/#seccion') });
    expect(await service(api).handle(render(), APP)).toMatchObject({ type: 'rendered', finalUrl: 'https://spa.test/es/' });
  });

  it('si acabó en un sitio al que no se puede entrar (sin permiso), no devuelve nada y cierra la pestaña', async () => {
    const { api, calls } = browser({ snapshot: async () => undefined });
    expect(await service(api).handle(render(), APP)).toMatchObject({ type: 'error', error: { code: 'blocked' } });
    expect(calls).toContain('cierra 1');
  });

  it('una página demasiado grande, contada en bytes, no se devuelve', async () => {
    const big = browser({ snapshot: async () => ({ ok: false, reason: 'too-large' }) });
    expect(await service(big.api).handle(render(), APP)).toMatchObject({ error: { code: 'too-large' } });
    const euros = browser({ snapshot: async () => ok('€'.repeat(Math.ceil(MAX_OFFER_BYTES / 3) + 1)) });
    expect(await service(euros.api).handle(render(), APP)).toMatchObject({ error: { code: 'too-large' } });
  });

  it('si no se puede abrir la pestaña o falla la carga, lo dice y no deja nada abierto', async () => {
    const noWindow = browser({ openTab: async () => { throw new Error('sin ventana'); } });
    expect(await service(noWindow.api).handle(render(), APP)).toMatchObject({ error: { code: 'unavailable' } });
    const broken = browser({ waitForLoad: async () => { throw new Error('pestaña cerrada'); } });
    expect(await service(broken.api).handle(render(), APP)).toMatchObject({ error: { code: 'unavailable' } });
    expect(broken.calls).toContain('cierra 1');
    expect(broken.calls.at(-1)).toBe('señal-');
  });

  it('si la lectura se alarga más del tope, corta, cierra la pestaña y sigue con la cola', async () => {
    vi.useFakeTimers();
    const { api, calls } = browser({ snapshot: () => new Promise(() => undefined) });
    const answer = service(api).handle(render(), APP);
    await vi.advanceTimersByTimeAsync(RENDER_BUDGET_MS);
    expect(await answer).toMatchObject({ error: { code: 'timeout' } });
    expect(calls).toContain('cierra 1');
    expect(calls.at(-1)).toBe('señal-');
  });
});

describe('createRenderService: de una en una y con respiro', () => {
  it('las lecturas esperan su turno y la señal del icono dura hasta la última', async () => {
    const order: string[] = [];
    let release!: () => void;
    const first = new Promise<void>((resolve) => (release = resolve));
    const { api, calls } = browser({
      snapshot: async (tabId) => {
        order.push(`foto ${tabId}`);
        if (tabId === 1) await first;
        return ok();
      },
    });
    const svc = service(api);
    const a = svc.handle(render('https://spa.test/a'), APP);
    const b = svc.handle(render('https://spa.test/b'), APP);
    await vi.waitFor(() => expect(order).toEqual(['foto 1']));
    expect(calls.filter((c) => c.startsWith('open'))).toHaveLength(1);
    release();
    expect((await a).type).toBe('rendered');
    expect((await b).type).toBe('rendered');
    expect(order).toEqual(['foto 1', 'foto 2']);
    expect(calls.filter((c) => c === 'señal-')).toHaveLength(1);
    expect(calls.at(-1)).toBe('señal-');
  });

  it('con demasiadas lecturas en cola, rechaza las que sobran', async () => {
    const { api } = browser({ snapshot: () => new Promise(() => undefined) });
    const svc = service(api);
    const all = Array.from({ length: MAX_QUEUE + 3 }, (_, i) => svc.handle(render(`https://spa.test/${i}`), APP));
    const rejected = (await Promise.all(all.slice(MAX_QUEUE + 1))).map((answer) => answer.type);
    expect(rejected).toEqual(['error', 'error']);
  });

  it('entre dos lecturas del mismo sitio deja pasar el respiro; con otro sitio no espera', async () => {
    const { api, calls } = browser({}, ['https://spa.test', 'https://otro.test']);
    const svc = service(api);
    await svc.handle(render('https://spa.test/a'), APP);
    expect(calls.filter((c) => c.startsWith('espera'))).toEqual([]);
    await svc.handle(render('https://otro.test/'), APP);
    expect(calls.filter((c) => c.startsWith('espera'))).toEqual([]);
    await svc.handle(render('https://spa.test/b'), APP);
    expect(calls.filter((c) => c.startsWith('espera'))).toEqual([`espera ${renderGapMs('spa.test', 1)}`]);
  });

  it('el respiro cuenta desde que terminó la lectura anterior, no desde que empezó', async () => {
    const { api, calls, tick } = browser({}, ['https://spa.test']);
    const svc = service(api);
    await svc.handle(render('https://spa.test/a'), APP);
    tick(renderGapMs('spa.test', 1) + 1);
    await svc.handle(render('https://spa.test/b'), APP);
    expect(calls.filter((c) => c.startsWith('espera'))).toEqual([]);
  });
});
