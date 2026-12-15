/** La extensión le ofrece el sitio a la app de escritorio por su puerta local (D123, ADR 0032). Todo sin navegador ni Tauri. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { askDesktop, HELLO_TIMEOUT_MS, OFFER_TIMEOUT_MS } from './desktop';
import { DEFAULT_INSTANCE, DESKTOP_APP_ID, DESKTOP_PORTS, MAX_OFFER_BYTES, parseHello, type PopupToBridge } from './protocol';
import { sendOffer, type OfferApi, type TabInfo } from './send-offer';

const ORIGIN = 'http://localhost:4173';
const offer = { type: 'site', url: 'https://blog.test/', html: '<html><body>hola</body></html>' } as const;
const hello = { app: DESKTOP_APP_ID, puente: 1 };

describe('los puertos son los de la app', () => {
  const rust = readFileSync(new URL('../../src-tauri/src/extension_server.rs', import.meta.url), 'utf8');

  it('la lista de puertos de la extensión es la del servidor de la app, en el mismo orden', () => {
    const ports = /pub const PORTS: \[u16; \d+\] = \[([\d,\s]+)\];/.exec(rust)?.[1];
    expect(ports).toBeDefined();
    expect(ports!.split(',').map((p) => Number(p.trim()))).toEqual([...DESKTOP_PORTS]);
  });

  it('el nombre con el que la app se presenta es el que la extensión espera', () => {
    expect(new RegExp(`pub const APP_ID: &str = "${DESKTOP_APP_ID}";`).test(rust)).toBe(true);
  });

  it('el tope de lo que acepta la app cabe una oferta del tamaño máximo', () => {
    const body = /const MAX_BODY: usize = ([\d_]+);/.exec(rust)?.[1];
    // El HTML puede crecer en JSON (comillas, saltos de línea): hace falta al menos el doble de holgura que el tope de la página.
    expect(Number(body!.replaceAll('_', ''))).toBeGreaterThanOrEqual(MAX_OFFER_BYTES * 2);
  });
});

describe('parseHello', () => {
  it('solo cree a quien dice ser la app, con la versión del puente que se habla', () => {
    expect(parseHello(hello)).toBe(true);
    for (const other of [null, 'hola', {}, { app: 'otro', puente: 1 }, { app: DESKTOP_APP_ID }, { app: DESKTOP_APP_ID, puente: 2 }, { app: DESKTOP_APP_ID, puente: '1' }]) {
      expect(parseHello(other)).toBe(false);
    }
  });
});

describe('askDesktop', () => {
  function fakeFetch(reply: { ok?: boolean; status?: number; json?: unknown }) {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return { ok: reply.ok ?? true, status: reply.status ?? 200, json: async () => reply.json };
    }) as unknown as typeof fetch;
    return { fetcher, calls };
  }

  it('llama a 127.0.0.1 con un POST simple, sin credenciales ni caché', async () => {
    const { fetcher, calls } = fakeFetch({ json: hello });
    expect(await askDesktop(fetcher, 47319, '/hola', '')).toEqual(hello);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('http://127.0.0.1:47319/hola');
    expect(calls[0]!.init).toMatchObject({ method: 'POST', body: '', credentials: 'omit', cache: 'no-store' });
    // `text/plain` evita la consulta previa del navegador (preflight), que la app no atiende.
    expect(calls[0]!.init.headers).toEqual({ 'content-type': 'text/plain;charset=UTF-8' });
  });

  it('manda la oferta tal cual y se queda con lo que contesta', async () => {
    const { fetcher, calls } = fakeFetch({ json: { type: 'received' } });
    expect(await askDesktop(fetcher, 47320, '/oferta', JSON.stringify(offer))).toEqual({ type: 'received' });
    expect(calls[0]!.url).toBe('http://127.0.0.1:47320/oferta');
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual(offer);
  });

  it('falla si la app contesta con un error (otro origen, otra dirección…)', async () => {
    await expect(askDesktop(fakeFetch({ ok: false, status: 403 }).fetcher, 47319, '/oferta', '{}')).rejects.toThrow('403');
  });

  it('pone plazo: poco para «¿quién eres?» y holgado para la oferta, que la app espera a su ventana', () => {
    expect(HELLO_TIMEOUT_MS).toBeLessThan(OFFER_TIMEOUT_MS);
    // La app espera 2 s a su ventana (`ANSWER_TIMEOUT`): la extensión no debe darse por vencida antes.
    expect(OFFER_TIMEOUT_MS).toBeGreaterThan(2000);
  });
});

describe('sendOffer con la app de escritorio', () => {
  /** `desktop`: lo que contesta cada puerto (o un error si no hay nadie). `tabs`: lo que contesta cada pestaña. */
  function api(desktop: Record<number, { hello?: unknown; offer?: unknown }>, tabs: { tab: TabInfo; answer: unknown }[] = []) {
    const asked: { port: number; path: string; body: string }[] = [];
    const sent: number[] = [];
    const shown: TabInfo[] = [];
    const impl: OfferApi = {
      queryTabs: async () => tabs.map((t) => t.tab),
      sendToTab: async (tabId: number, _message: PopupToBridge) => {
        sent.push(tabId);
        return tabs.find((t) => t.tab.id === tabId)?.answer;
      },
      show: async (tab) => void shown.push(tab),
      askDesktop: async (port, path, body) => {
        asked.push({ port, path, body });
        const entry = desktop[port];
        if (!entry) throw new Error('connection refused');
        const reply = path === '/hola' ? entry.hello : entry.offer;
        if (reply instanceof Error) throw reply;
        return reply;
      },
    };
    return { impl, asked, sent, shown };
  }

  const open = (offerAnswer: unknown, port: number = DESKTOP_PORTS[0]) => ({ [port]: { hello, offer: offerAnswer } });
  const tab: { tab: TabInfo; answer: unknown }[] = [{ tab: { id: 7, url: `${ORIGIN}/` }, answer: { type: 'received' } }];

  it('si la app de escritorio está abierta, le manda la oferta y no busca pestañas', async () => {
    const { impl, asked, sent, shown } = api(open({ type: 'received' }), tab);
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('received');
    expect(asked.at(-1)).toEqual({ port: DESKTOP_PORTS[0], path: '/oferta', body: JSON.stringify(offer) });
    expect(sent).toEqual([]);
    // La app de escritorio se pone sola al frente; la extensión no tiene ventana a la que llevar.
    expect(shown).toEqual([]);
  });

  it('pregunta «¿quién eres?» en todos los puertos y solo manda la oferta a quien se presenta como la app', async () => {
    const { impl, asked } = api({
      [DESKTOP_PORTS[0]]: { hello: { app: 'otro-programa', puente: 1 } },
      [DESKTOP_PORTS[2]]: { hello: 'basura' },
      [DESKTOP_PORTS[3]]: { hello, offer: { type: 'received' } },
    });
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('received');
    expect(asked.filter((a) => a.path === '/hola').map((a) => a.port).sort()).toEqual([...DESKTOP_PORTS].sort());
    expect(asked.filter((a) => a.path === '/oferta').map((a) => a.port)).toEqual([DESKTOP_PORTS[3]]);
    // Nadie más recibe la página.
    expect(asked.filter((a) => a.path === '/oferta')).toHaveLength(1);
  });

  it('si hay dos copias de la app, gana la que tomó primero el puerto', async () => {
    const { impl, asked } = api({
      [DESKTOP_PORTS[1]]: { hello, offer: { type: 'received' } },
      [DESKTOP_PORTS[4]]: { hello, offer: { type: 'received' } },
    });
    await sendOffer(impl, DEFAULT_INSTANCE, offer);
    expect(asked.filter((a) => a.path === '/oferta').map((a) => a.port)).toEqual([DESKTOP_PORTS[1]]);
  });

  it('sin app de escritorio, cae a la pestaña de la app web como siempre', async () => {
    const { impl, sent, shown } = api({}, tab);
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('received');
    expect(sent).toEqual([7]);
    expect(shown).toEqual([{ id: 7, url: `${ORIGIN}/` }]);
  });

  it('sin ninguna de las dos, dice que no hay app', async () => {
    expect(await sendOffer(api({}).impl, DEFAULT_INSTANCE, offer)).toBe('no-app');
  });

  it('distingue la app de escritorio que calla (perfil bloqueado), la ocupada y la que rechaza', async () => {
    expect(await sendOffer(api(open({ type: 'silent' })).impl, DEFAULT_INSTANCE, offer)).toBe('silent');
    expect(await sendOffer(api(open({ type: 'rejected', reason: 'busy' })).impl, DEFAULT_INSTANCE, offer)).toBe('busy');
    expect(await sendOffer(api(open({ type: 'rejected', reason: 'invalid' })).impl, DEFAULT_INSTANCE, offer)).toBe('invalid');
    expect(await sendOffer(api(open('basura')).impl, DEFAULT_INSTANCE, offer)).toBe('invalid');
  });

  it('si la app se presentó pero no contestó a la oferta, es que calla', async () => {
    expect(await sendOffer(api(open(new Error('timeout'))).impl, DEFAULT_INSTANCE, offer)).toBe('silent');
  });

  it('si la app de escritorio no la acepta pero una pestaña sí, gana la pestaña', async () => {
    const { impl, shown } = api(open({ type: 'silent' }), tab);
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('received');
    expect(shown).toHaveLength(1);
  });

  it('si la app de escritorio está abierta pero no acepta y no hay pestaña, dice lo que pasó con la de escritorio', async () => {
    expect(await sendOffer(api(open({ type: 'rejected', reason: 'busy' })).impl, DEFAULT_INSTANCE, offer)).toBe('busy');
  });

  it('una ventana sin esta capacidad (solo pestañas) sigue funcionando', async () => {
    const { impl } = api({}, tab);
    delete impl.askDesktop;
    expect(await sendOffer(impl, DEFAULT_INSTANCE, offer)).toBe('received');
  });
});
