import { describe, expect, it } from 'vitest';
import type { FetchRequest, FetchResponse } from '../contracts';
import { addSource, refresh } from '../profile/operations';
import { MemoryStore } from '../stores/memory';
import { FakeTransport, NOW, RSS, type Canned } from '../testkit';
import { readSediment, readSources } from '../collector/collector';
import { feedRequest } from '../collector/feed-common';
import { MAX_RECIPE_BYTES } from '../collector/recipe-parse';
import { DEFAULT_INSTANCE, FROM_APP, FROM_EXTENSION, MAX_OFFER_BYTES, isInstanceOrigin, isOfferEnvelope, isResultEnvelope, parseOffer, sameAddress } from './protocol';
import { seededTransport } from './seeded-transport';

describe('protocolo del puente', () => {
  it('el tope de la oferta es el de una descarga de página', () => {
    expect(MAX_OFFER_BYTES).toBe(feedRequest('https://a.test/').maxBytes);
  });

  describe('parseOffer', () => {
    const ok = { type: 'site', url: 'https://blog.test/', html: '<html></html>' };

    it('acepta un sitio público con su HTML y normaliza la dirección', () => {
      expect(parseOffer({ ...ok, url: 'https://BLOG.test' })).toEqual({ type: 'site', url: 'https://blog.test/', html: '<html></html>' });
    });

    it.each([
      ['no es un objeto', 'texto'],
      ['otro tipo de mensaje', { ...ok, type: 'fetch' }],
      ['sin dirección', { type: 'site', html: '<p>x</p>' }],
      ['dirección que no es texto', { ...ok, url: 42 }],
      ['HTML vacío', { ...ok, html: '' }],
      ['HTML que no es texto', { ...ok, html: ['<p>x</p>'] }],
      ['esquema que no es una página', { ...ok, url: 'javascript:alert(1)' }],
      ['archivo local', { ...ok, url: 'file:///etc/passwd' }],
      ['dirección de la red local', { ...ok, url: 'http://192.168.1.10/' }],
      ['servidor local', { ...ok, url: 'http://localhost:4173/' }],
    ])('rechaza %s', (_name, data) => {
      expect(parseOffer(data)).toBeUndefined();
    });

    it('rechaza lo que pasa del tope, contado en bytes y no en caracteres', () => {
      expect(parseOffer({ ...ok, html: 'a'.repeat(MAX_OFFER_BYTES) })).toBeDefined();
      expect(parseOffer({ ...ok, html: 'a'.repeat(MAX_OFFER_BYTES + 1) })).toBeUndefined();
      // Mil caracteres de tres bytes caben en caracteres pero no en bytes.
      expect(parseOffer({ ...ok, html: '€'.repeat(Math.ceil(MAX_OFFER_BYTES / 3) + 1) })).toBeUndefined();
    });
  });

  describe('parseOffer con una receta', () => {
    const recipe = JSON.stringify({ receta: 1, pagina: 'https://blog.test/', entrada: 'article', campos: { titulo: 'h2 a', enlace: 'h2 a@href' } }, null, 2);

    it('acepta una receta de una página pública, tal cual venía', () => {
      expect(parseOffer({ type: 'recipe', recipe })).toEqual({ type: 'recipe', recipe });
    });

    it.each([
      ['no es texto', { type: 'recipe', recipe: { receta: 1 } }],
      ['no es JSON', { type: 'recipe', recipe: '{ no es json' }],
      ['no es un objeto', { type: 'recipe', recipe: '[1,2]' }],
      ['otra versión', { type: 'recipe', recipe: JSON.stringify({ receta: 2, pagina: 'https://blog.test/' }) }],
      ['sin página', { type: 'recipe', recipe: JSON.stringify({ receta: 1 }) }],
      ['página de la red local', { type: 'recipe', recipe: JSON.stringify({ receta: 1, pagina: 'http://192.168.0.2/' }) }],
      ['página que no es web', { type: 'recipe', recipe: JSON.stringify({ receta: 1, pagina: 'file:///etc/passwd' }) }],
    ])('rechaza una receta que %s', (_name, data) => {
      expect(parseOffer(data)).toBeUndefined();
    });

    it('rechaza lo que pasa del tope de las recetas, contado en bytes', () => {
      const long = (n: number) => JSON.stringify({ receta: 1, pagina: 'https://blog.test/', relleno: 'a'.repeat(n) });
      expect(parseOffer({ type: 'recipe', recipe: long(MAX_RECIPE_BYTES) })).toBeUndefined();
      expect(parseOffer({ type: 'recipe', recipe: JSON.stringify({ receta: 1, pagina: 'https://blog.test/', relleno: '€'.repeat(2000) }) })).toBeUndefined();
    });
  });

  it('reconoce los sobres por su marca, y ningún otro mensaje', () => {
    expect(isOfferEnvelope({ rz: FROM_EXTENSION, id: 'a', offer: {} })).toBe(true);
    expect(isOfferEnvelope({ rz: FROM_APP, id: 'a', offer: {} })).toBe(false);
    expect(isOfferEnvelope({ rz: FROM_EXTENSION, offer: {} })).toBe(false);
    expect(isOfferEnvelope(null)).toBe(false);
    expect(isResultEnvelope({ rz: FROM_APP, id: 'a', result: { type: 'received' } })).toBe(true);
    expect(isResultEnvelope({ rz: FROM_EXTENSION, id: 'a', result: {} })).toBe(false);
  });

  it('compara direcciones ya normalizadas', () => {
    expect(sameAddress('https://a.test', 'https://a.test/')).toBe(true);
    expect(sameAddress('https://a.test/x', 'https://a.test/y')).toBe(false);
    expect(sameAddress('no es una dirección', 'https://a.test/')).toBe(false);
  });

  describe('isInstanceOrigin (versión estricta)', () => {
    it('acepta solo el origen exacto de la instancia', () => {
      expect(isInstanceOrigin('http://localhost:4173', DEFAULT_INSTANCE)).toBe(true);
      expect(isInstanceOrigin('http://localhost:4173', 'http://localhost:4173/algo?x=1')).toBe(true);
    });

    it('rechaza otro puerto, otro servidor, otro esquema y lo ilegible', () => {
      expect(isInstanceOrigin('http://localhost:3000', DEFAULT_INSTANCE)).toBe(false);
      expect(isInstanceOrigin('http://127.0.0.1:4173', DEFAULT_INSTANCE)).toBe(false);
      expect(isInstanceOrigin('https://localhost:4173', DEFAULT_INSTANCE)).toBe(false);
      expect(isInstanceOrigin('null', DEFAULT_INSTANCE)).toBe(false);
      expect(isInstanceOrigin('http://localhost:4173', 'no es una dirección')).toBe(false);
    });
  });
});

const SITE = 'https://blog.test/';

const post = (n: number) => `<article class="post"><h2><a href="/p/${n}">Entrada de ejemplo número ${n}</a></h2>
  <time datetime="2026-11-${String(10 + n).padStart(2, '0')}T08:00:00Z">${10 + n} de noviembre de 2026</time><p class="excerpt">Un extracto de la entrada ${n} con palabras suficientes.</p></article>`;
const home = (ns: number[], head = '') => `<!doctype html><html lang="es"><head><title>Un blog pintado con JavaScript</title>${head}</head><body>
  <nav><a href="/">Inicio</a><a href="/acerca">Acerca</a></nav><main>${ns.map(post).join('')}</main></body></html>`;

/** robots.txt sin respuesta guardada responde 404 («todo permitido»); lo demás, lo que se guardó. */
class Site extends FakeTransport {
  constructor(private readonly canned: Record<string, Canned>) {
    super(canned);
  }
  override async fetch(req: FetchRequest): Promise<FetchResponse> {
    if (new URL(req.url).pathname === '/robots.txt' && !(req.url in this.canned)) {
      return { status: 404, headers: {}, body: new Uint8Array(), finalUrl: req.url, notModified: false };
    }
    return super.fetch(req);
  }
}

describe('seededTransport: la página que la extensión ya leyó', () => {
  it('contesta la dirección ofrecida una sola vez y deja pasar todo lo demás', async () => {
    const base = new Site({ [SITE]: { body: 'lo que dice el servidor' }, 'https://blog.test/otra': { body: 'otra' } });
    const seeded = seededTransport(base, { url: SITE, html: '<p>pestaña</p>' });

    const first = await seeded.fetch(feedRequest(SITE));
    expect(new TextDecoder().decode(first.body)).toBe('<p>pestaña</p>');
    expect(first).toMatchObject({ status: 200, finalUrl: SITE, notModified: false });
    expect(first.headers['content-type']).toContain('text/html');
    expect(base.requests).toEqual([]);

    expect(new TextDecoder().decode((await seeded.fetch(feedRequest('https://blog.test/otra'))).body)).toBe('otra');
    expect(new TextDecoder().decode((await seeded.fetch(feedRequest(SITE))).body)).toBe('lo que dice el servidor');
    expect(base.requests.map((r) => r.url)).toEqual(['https://blog.test/otra', SITE]);
  });

  it('conserva el tipo de transporte de base y su disponibilidad', async () => {
    const base = new Site({});
    const seeded = seededTransport(base, { url: SITE, html: 'x' });
    expect(seeded.kind).toBe(base.kind);
    expect(await seeded.available()).toBe(await base.available());
  });

  it('con el recolector: lee un sitio pintado con JavaScript que el servidor entrega vacío', async () => {
    const store = new MemoryStore();
    const source = await addSource(store, SITE, NOW);
    // El servidor entrega una cáscara sin entradas: lo que la persona ve en su pestaña no está ahí.
    const base = new Site({ [SITE]: { body: '<!doctype html><title>Cargando</title><div id="app"></div>' } });
    const report = await refresh(store, seededTransport(base, { url: SITE, html: home([1, 2, 3]) }), NOW);

    expect(report.sources[0]).toMatchObject({ newItems: 3 });
    expect(report.sources[0]!.error).toBeUndefined();
    expect((await readSediment(store)).map((i) => i.url).sort()).toEqual([1, 2, 3].map((n) => `https://blog.test/p/${n}`));
    expect((await readSources(store))[0]).toMatchObject({ id: source.id, connector: 'page-auto', kind: 'page', title: 'Un blog pintado con JavaScript' });
    // Se pidió robots.txt al transporte de siempre, y la página nunca se descargó.
    expect(base.requests.map((r) => new URL(r.url).pathname)).not.toContain('/');
  });

  it('con el recolector: el feed que anuncia la pestaña manda, y se descarga de verdad', async () => {
    const store = new MemoryStore();
    await addSource(store, SITE, NOW);
    const base = new Site({ 'https://blog.test/feed.xml': { body: RSS } });
    const link = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">';
    const report = await refresh(store, seededTransport(base, { url: SITE, html: home([1, 2, 3], link) }), NOW);

    expect(report.sources[0]).toMatchObject({ newItems: 3 });
    expect((await readSources(store))[0]).toMatchObject({ connector: 'feed-xml', url: 'https://blog.test/feed.xml' });
  });

  it('con el recolector: robots.txt sigue mandando aunque la página venga de la pestaña', async () => {
    const store = new MemoryStore();
    await addSource(store, SITE, NOW);
    const base = new Site({ 'https://blog.test/robots.txt': { body: 'User-agent: *\nDisallow: /' } });
    const report = await refresh(store, seededTransport(base, { url: SITE, html: home([1, 2, 3]) }), NOW);

    expect(report.sources[0]!.error).toBeDefined();
    expect(await readSediment(store)).toEqual([]);
  });
});
