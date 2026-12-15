import { describe, expect, it } from 'vitest';
import { MemoryStore, listPaths } from '../stores/memory';
import { codec, storedFrom } from '../core/codec';
import { newNodeId } from '../core/ids';
import { expireSediment, makeCollector, newSource, readSediment, readSources, readState } from './collector';
import { parseFeed } from './feed-xml';
import { htmlToText } from './text';
import { ATOM, FakeTransport, JSON_FEED, NOW, RSS } from '../testkit';
import { TransportFailure } from './transport';
import type { CollectContext, CollectorBudget } from '../contracts';

const budget: CollectorBudget = { maxRequests: 50, maxMs: 60_000, perHostConcurrency: 1 };

async function withSource(url: string) {
  const store = new MemoryStore();
  const src = newSource(newNodeId(), url, undefined, NOW);
  const s = storedFrom(src);
  await store.apply([{ op: 'put', path: s.path, data: codec.serialize(s) }]);
  return { store, src };
}

describe('texto llano', () => {
  it('descarta marcado, scripts y decodifica entidades', () => {
    const t = htmlToText('<p>Hola <b>mundo</b></p><script>alert(1)</script>&amp; &nbsp;adiós &#233;');
    expect(t).toContain('Hola mundo');
    expect(t).toContain('& adiós é');
    expect(t).not.toMatch(/alert|[<>]/);
  });
  it('no deja pasar etiquetas aunque vengan mal formadas', () => {
    expect(htmlToText('a <img src=x onerror=alert(1)> b <svg/onload=alert(1)> c')).not.toMatch(/[<>]/);
  });
});

describe('conector de feeds', () => {
  const src = newSource(newNodeId(), 'https://ejemplo.test/rss', undefined, NOW);
  const ctx = (): CollectContext => ({ transport: new FakeTransport({}), state: { source: src.id, seen: [] }, now: NOW, maxTextChars: 8000 });
  const bytes = (s: string) => new TextEncoder().encode(s);
  const parse = (body: string) => parseFeed(src, ctx(), bytes(body), src.url).items[0]!;
  const rss = (fields: string) => parse(`<rss><channel><item><title>Entrada</title>${fields}</item></channel></rss>`);
  const json = (fields: Record<string, string>) =>
    parse(JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', items: [{ id: '1', ...fields }] }));
  const htmlField = (tag: string, html: string) => `<${tag}><![CDATA[${html}]]></${tag}>`;
  const cover = '<p>Contenido</p><img src="portada.jpg">';

  it.each([
    ['RSS', '<rss><channel><title>Guía de &lt;style&gt; y CSS</title><item><title>Por qué &lt;script&gt; bloquea el render</title><description><![CDATA[Inicio <script>oculto]]></description></item></channel></rss>'],
    ['Atom', '<feed><title>Guía de &lt;style&gt; y CSS</title><entry><title>Por qué &lt;script&gt; bloquea el render</title><summary><![CDATA[Inicio <script>oculto]]></summary></entry></feed>'],
    ['JSON Feed', JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: 'Guía de <style> y CSS', items: [
      { id: '1', title: 'Por qué <script> bloquea el render', summary: 'Inicio <script>oculto' },
    ] })],
  ])('%s conserva el texto de los títulos y corta un bloque sin cierre en el resumen', (_, body) => {
    const result = parseFeed(src, ctx(), bytes(body), src.url);
    expect(result.title).toBe('Guía de y CSS');
    expect(result.items[0]).toMatchObject({ title: 'Por qué bloquea el render', summary: 'Inicio', text: 'Inicio' });
  });

  it.each([
    ['RSS con content:encoded', '<rss><channel><item><link>/entrada/uno</link>' + htmlField('content:encoded', cover) + htmlField('description', '<img src="/resumen.jpg">') + '</item></channel></rss>', 'https://ejemplo.test/entrada/portada.jpg'],
    ['RSS con description', '<rss><channel><item>' + htmlField('description', cover) + '</item></channel></rss>', 'https://ejemplo.test/portada.jpg'],
    ['Atom con content', '<feed><entry><link href="/entrada/uno"/><content type="html">&lt;p&gt;Contenido&lt;/p&gt;&lt;img src="portada.jpg"&gt;</content>' + htmlField('summary', '<img src="/resumen.jpg">') + '</entry></feed>', 'https://ejemplo.test/entrada/portada.jpg'],
    ['Atom con summary', '<feed><entry>' + htmlField('content', '<p>Contenido</p><img src="/pixel.gif">') + htmlField('summary', cover) + '</entry></feed>', 'https://ejemplo.test/portada.jpg'],
  ])('lee la portada del HTML crudo en %s', (_, body, url) => {
    expect(parse(body)).toMatchObject({ text: 'Contenido', media: [{ url, mediaType: 'image/*', alt: '' }] });
  });

  it.each([
    '<media:thumbnail url="/declarada.jpg"/>',
    '<media:content url="/declarada.jpg" type="image/jpeg"/>',
    '<enclosure url="/declarada.jpg" type="image/jpeg"/>',
  ])('prefiere la imagen declarada en %s a la de content:encoded', (declared) => {
    expect(rss(declared + htmlField('content:encoded', cover)).media?.[0]?.url)
      .toBe('https://ejemplo.test/declarada.jpg');
  });

  it('lee content_html en JSON Feed y mantiene la prioridad de image y banner_image', () => {
    const fields = { url: '/entrada/uno', content_html: cover };
    expect(json(fields)).toMatchObject({
      text: 'Contenido', media: [{ url: 'https://ejemplo.test/entrada/portada.jpg', mediaType: 'image/*', alt: '' }],
    });
    expect(json({ ...fields, image: '/declarada.jpg', banner_image: '/banner.jpg' }).media?.[0]?.url)
      .toBe('https://ejemplo.test/declarada.jpg');
    expect(json({ ...fields, image: 'https://localhost/x.jpg', banner_image: '/banner.jpg' }).media?.[0]?.url)
      .toBe('https://ejemplo.test/banner.jpg');
  });

  it('mantiene un feed sin imágenes y no busca marcado en content_text de JSON Feed', () => {
    const item = json({ content_text: 'Contenido' });
    expect(item.text).toBe('Contenido');
    expect(item.media).toBeUndefined();
    expect(json({ content_text: cover }).media).toBeUndefined();
  });

  it.each([
    'http://ejemplo.test/x.jpg', 'data:image/png;base64,AA', 'javascript:alert(1)',
    'https://localhost/x.jpg', 'https://192.168.1.1/x.jpg', 'https://[::1]/x.jpg',
    'https://10.0.0.5/x.jpg', 'file:///tmp/x.jpg', 'blob:https://ejemplo.test/id', 'https://equipo.local/x.jpg',
  ])('descarta %s en el HTML y conserva la entrada', (src) => {
    const item = rss(htmlField('description', `<p>Contenido</p><img src="${src}">`));
    expect(item).toMatchObject({ title: 'Entrada', summary: 'Contenido', text: 'Contenido' });
    expect(item.media).toBeUndefined();
  });

  it('aísla el contenido roto o no textual de cada entrada de JSON Feed', () => {
    const body = JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', items: [
      { id: 'roto', title: 'Roto', content_html: '<img src="/abierta.jpg' },
      { id: 'objeto', title: 'Objeto', content_html: { '#text': cover } },
      { id: 'bueno', title: 'Bueno', content_html: cover },
    ] });
    const items = parseFeed(src, ctx(), bytes(body), src.url).items;
    expect(items.map((item) => [item.title, item.media?.[0]?.url])).toEqual([
      ['Roto', undefined], ['Objeto', undefined], ['Bueno', 'https://ejemplo.test/portada.jpg'],
    ]);
  });

  it('lee la siguiente entrada RSS en menos de tres segundos ante marcado repetido sin cerrar', () => {
    const body = `<rss><channel>
      <item><title>Roto</title>${htmlField('description', '<img '.repeat(20_000))}</item>
      <item><title>Bueno</title>${htmlField('description', cover)}</item>
    </channel></rss>`;
    const input = bytes(body);
    const start = performance.now();
    const items = parseFeed(src, ctx(), input, src.url).items;
    expect(performance.now() - start).toBeLessThan(3000);
    expect(items.map((item) => item.title)).toEqual(['Roto', 'Bueno']);
    expect(items[0]?.media).toBeUndefined();
  });

  it('conserva Object.prototype al extraer una portada junto a __proto__', () => {
    const prototype = Object.getOwnPropertyDescriptors(Object.prototype);
    const html = '<__proto__><img __proto__="ajeno" src="/portada.jpg"></__proto__>';
    const item = rss('<__proto__><marcaDePrueba>valor</marcaDePrueba></__proto__>' + htmlField('description', html));
    expect(Object.getOwnPropertyDescriptors(Object.prototype)).toEqual(prototype);
    expect(item.media?.[0]?.url).toBe('https://ejemplo.test/portada.jpg');
  });

  it('lee la miniatura de 480 px de Atom de YouTube y omite métricas y duración', () => {
    const item = parse(`<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
      <entry><id>yt:video:ID</id><title>Video</title><published>2026-11-22T18:01:40+00:00</published>
        <media:group>
          <media:title>Video</media:title>
          <media:content url="https://www.youtube.com/v/ID?version=3" type="application/x-shockwave-flash" width="640" height="390"/>
          <media:thumbnail url="https://i2.ytimg.com/vi/ID/hqdefault.jpg" width="480" height="360"/>
          <media:community><media:starRating count="509" average="5.00"/><media:statistics views="11586"/></media:community>
        </media:group>
      </entry>
    </feed>`);
    expect(item.media).toEqual([{ url: 'https://i2.ytimg.com/vi/ID/hqdefault.jpg', mediaType: 'image/*', alt: '' }]);
    expect(item.published).toBe('2026-11-22T18:01:40.000Z');
    expect(item.extra).toBeUndefined();
    expect(JSON.stringify(item)).not.toMatch(/starRating|views|11586/);
  });

  it('Atom usa la fecha de actualización cuando no hay fecha de publicación', () => {
    expect(parse('<feed><entry><id>1</id><updated>2026-11-22T18:01:40Z</updated></entry></feed>').published).toBe('2026-11-22T18:01:40.000Z');
  });

  it('Atom prefiere la fecha de publicación a la de actualización', () => {
    const item = parse('<feed><entry><id>1</id><published>2026-11-20T10:00:00Z</published><updated>2026-11-23T06:41:39Z</updated></entry></feed>');
    expect(item.published).toBe('2026-11-20T10:00:00.000Z');
  });

  it('prioriza la miniatura válida más ancha de RSS dentro o fuera de un grupo', () => {
    const item = rss(`
      <media:thumbnail url="/menor.jpg" width="96"/>
      <media:thumbnail url="javascript:alert(1)" width="999"/>
      <media:group><media:thumbnail url="/mayor.jpg" width="480"/></media:group>
      <media:content url="/otra.png" type="image/png" width="1024"/>
    `);
    expect(item.media).toEqual([{ url: 'https://ejemplo.test/mayor.jpg', mediaType: 'image/*', alt: '' }]);
  });

  it('resuelve la miniatura relativa contra la URL del feed XML e ignora el elemento base de HTML', () => {
    const item = parseFeed(src, ctx(), bytes(`
      <rss><channel>
        <base href="https://otro.test/imagenes/"/>
        <item><title>Entrada</title><media:thumbnail url="foto.jpg"/></item>
      </channel></rss>
    `), 'https://ejemplo.test/feeds/rss.xml').items[0];
    expect(item?.media?.[0]?.url).toBe('https://ejemplo.test/feeds/foto.jpg');
  });

  it('omite una miniatura sin URL aunque tenga mayor ancho', () => {
    const item = rss('<media:thumbnail width="480"/><media:thumbnail url="/foto.jpg" width="96"/>');
    expect(item.media?.[0]?.url).toBe('https://ejemplo.test/foto.jpg');
  });

  it('trata un ancho no numérico como cero', () => {
    const first = '<media:thumbnail url="/foto.jpg" width="abc"/>';
    expect(rss(first + '<media:thumbnail url="/otra.jpg" width="0"/>').media?.[0]?.url)
      .toBe('https://ejemplo.test/foto.jpg');
    expect(rss(first + '<media:thumbnail url="/otra.jpg" width="1"/>').media?.[0]?.url)
      .toBe('https://ejemplo.test/otra.jpg');
  });

  it('elige la miniatura HTTPS aunque la miniatura HTTP sea más ancha', () => {
    const item = rss(`
      <media:thumbnail url="http://ejemplo.test/mayor.jpg" width="480"/>
      <media:thumbnail url="https://ejemplo.test/menor.jpg" width="96"/>
    `);
    expect(item.media?.[0]?.url).toBe('https://ejemplo.test/menor.jpg');
  });

  it.each(['192.168.1.1', 'localhost', '[::1]', '10.0.0.5'])(
    'omite la miniatura HTTPS dirigida a %s',
    (host) => {
      expect(rss(`<media:thumbnail url="https://${host}/x.jpg"/>`).media).toBeUndefined();
    },
  );

  it('lee la misma entrada con un elemento __proto__ y conserva Object.prototype', () => {
    const fields = '<guid>1</guid><description>Contenido</description><media:thumbnail url="/foto.jpg"/>';
    const expected = rss(fields);
    const prototype = Object.getOwnPropertyDescriptors(Object.prototype);
    const item = rss(`<__proto__><marcaDePrueba>valor</marcaDePrueba></__proto__>${fields}`);
    expect(Object.getOwnPropertyDescriptors(Object.prototype)).toEqual(prototype);
    expect(item).toEqual(expected);
  });

  it.each([
    ['<media:group><media:content url="/foto.png" medium="image"/></media:group>', 'image/*'],
    ['<media:content url="/foto.png" type="image/png"/><enclosure url="/otra.jpg" type="image/jpeg"/>', 'image/png'],
    ['<enclosure url="/audio.mp3" type="audio/mpeg"/><enclosure url="/foto.png" type="image/png"/>', 'image/png'],
  ])('encuentra una imagen de RSS en %s', (fields, mediaType) => {
    expect(rss(fields).media).toEqual([{ url: 'https://ejemplo.test/foto.png', mediaType, alt: '' }]);
  });

  it('lee enlaces enclosure de tipo imagen en Atom', () => {
    expect(parse('<feed><entry><id>1</id><link rel="enclosure" href="/foto.png" type="image/png"/></entry></feed>').media)
      .toEqual([{ url: 'https://ejemplo.test/foto.png', mediaType: 'image/png', alt: '' }]);
  });

  it('prefiere image a banner_image en JSON Feed y omite direcciones inválidas', () => {
    expect(json({ image: '/foto.png', banner_image: '/portada.png' }).media)
      .toEqual([{ url: 'https://ejemplo.test/foto.png', mediaType: 'image/*', alt: '' }]);
    expect(json({ image: 'data:image/png;base64,AA', banner_image: '/portada.png' }).media?.[0]?.url)
      .toBe('https://ejemplo.test/portada.png');
    expect(json({ image: 'javascript:alert(1)' }).media).toBeUndefined();
  });

  it('mantiene las entradas sin imagen y descarta esquemas ajenos a HTTPS', () => {
    expect(rss('').media).toBeUndefined();
    expect(rss('<media:thumbnail url=" "/><media:thumbnail url="javascript:alert(1)"/><enclosure url="data:image/png;base64,AA" type="image/png"/>').media).toBeUndefined();
    expect(rss('<media:thumbnail url="http://ejemplo.test/foto.png"/>').media).toBeUndefined();
  });

  it.each([
    ['3600', 3600], ['45:12', 2712], ['01:02:03', 3723], ['48:00:00', 172800],
  ])('lee la duración de iTunes %s en segundos', (value, durationSeconds) => {
    expect(rss(`<itunes:duration>${value}</itunes:duration><media:content duration="50"/>`).extra).toEqual({ durationSeconds });
  });

  it('usa los segundos del contenido del grupo si iTunes no da una duración válida', () => {
    expect(rss('<itunes:duration>inválida</itunes:duration><media:group><media:content duration="507"/></media:group>').extra)
      .toEqual({ durationSeconds: 507 });
  });

  it.each(['-1', '0', 'algo', '45:90', '1:70:00', '48:00:01', '172801', '0x10', '5.5'])('omite una duración absurda (%s)', (value) => {
    expect(rss(`<itunes:duration>${value}</itunes:duration><media:content duration="${value}"/>`).extra).toBeUndefined();
  });

  it('el atributo duration solo admite segundos', () => {
    expect(rss('<media:content duration="8:27"/>').extra).toBeUndefined();
  });

  it('lee RSS: título, enlace absoluto, autor, fecha y texto sin marcado', () => {
    const r = parseFeed(src, ctx(), bytes(RSS), 'https://ejemplo.test/rss');
    expect(r.title).toBe('Blog de ejemplo');
    expect(r.items).toHaveLength(3);
    const [a, b, c] = r.items;
    expect(a!.title).toBe('Primer texto & algo más');
    expect(a!.author).toBe('Ana');
    expect(a!.published).toBe('2026-11-12T10:00:00.000Z');
    expect(a!.summary).not.toMatch(/[<>]|alert/);
    expect(a!.summary).toContain('resumen');
    expect(b!.url).toBe('https://ejemplo.test/segundo');
    expect(c!.published).toBeUndefined();
    expect(a!.lang).toBe('es');
  });

  it('lee Atom y JSON Feed', () => {
    const at = parseFeed(src, ctx(), bytes(ATOM), 'https://atom.test/');
    expect(at.items[0]).toMatchObject({ title: 'Entrada Atom', url: 'https://atom.test/uno', author: 'Beto', published: '2026-11-14T08:00:00.000Z' });
    expect(at.items[0]!.text).toBe('Contenido atom');
    const js = parseFeed(src, ctx(), bytes(JSON_FEED), 'https://json.test/');
    expect(js.items[0]).toMatchObject({ title: 'Entrada JSON', text: 'Texto de la entrada' });
  });

  it('rechaza lo que no es un feed con un error claro', () => {
    expect(() => parseFeed(src, ctx(), bytes('<html><body>hola</body></html>'), 'https://x.test')).toThrow(/No parece/);
    expect(() => parseFeed(src, ctx(), bytes('{"a":1}'), 'https://x.test')).toThrow(/JSON Feed/);
  });

  it('las claves son estables y dependen de la fuente', () => {
    const a = parseFeed(src, ctx(), bytes(RSS), 'https://ejemplo.test/rss').items.map((i) => i.key);
    const b = parseFeed(src, ctx(), bytes(RSS), 'https://ejemplo.test/rss').items.map((i) => i.key);
    expect(a).toEqual(b);
    const other = newSource(newNodeId(), 'https://otra.test/rss', undefined, NOW);
    expect(parseFeed(other, { ...ctx(), state: { source: other.id, seen: [] } }, bytes(RSS), 'https://ejemplo.test/rss').items[0]!.key).not.toBe(a[0]);
  });
});

describe('recolector', () => {
  it('deja sedimento, estado y nombra la fuente con el título del feed', async () => {
    const { store, src } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS, headers: { etag: '"v1"' } } });
    const report = await makeCollector({ transport: t }).run(store, { now: NOW, budget });
    expect(report.sources[0]).toMatchObject({ newItems: 3, transport: 'collector' });
    expect((await readSediment(store))).toHaveLength(3);
    expect((await readState(store, src.id)).etag).toBe('"v1"');
    expect((await readSources(store))[0]!.title).toBe('Blog de ejemplo');
    expect((await listPaths(store, 'sediment/'))[0]).toMatch(/^sediment\/[0-9a-f-]{36}\/2026-11-15\.jsonl$/);
  });

  it('correr dos veces no duplica', async () => {
    const { store } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS } });
    const c = makeCollector({ transport: t });
    await c.run(store, { now: NOW, budget });
    const second = await c.run(store, { now: '2026-11-15T13:00:00.000Z', budget });
    expect(second.sources[0]!.newItems).toBe(0);
    expect(await readSediment(store)).toHaveLength(3);
  });

  it('una respuesta «sin cambios» no escribe nada', async () => {
    const { store } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS, headers: { etag: '"v1"' } } });
    const c = makeCollector({ transport: t });
    await c.run(store, { now: NOW, budget });
    const before = [...(await listPaths(store, ''))].map(async (p) => [p, (await store.stat(p))!.etag]);
    const snapshot = await Promise.all(before);
    const second = await c.run(store, { now: '2026-11-15T14:00:00.000Z', budget });
    expect(t.requests[1]!.conditional?.etag).toBe('"v1"');
    expect(second.sources[0]!.newItems).toBe(0);
    const after = await Promise.all([...(await listPaths(store, ''))].map(async (p) => [p, (await store.stat(p))!.etag]));
    expect(after).toEqual(snapshot);
  });

  it('un fallo de red se anota en el estado y no rompe a las demás fuentes', async () => {
    const store = new MemoryStore();
    for (const url of ['https://mala.test/rss', 'https://buena.test/rss']) {
      const s = storedFrom(newSource(newNodeId(), url, undefined, NOW));
      await store.apply([{ op: 'put', path: s.path, data: codec.serialize(s) }]);
    }
    const t = new FakeTransport({
      'https://mala.test/rss': new TransportFailure({ code: 'timeout', url: '', message: 'tardó demasiado' }),
      'https://buena.test/rss': { body: RSS },
    });
    const report = await makeCollector({ transport: t }).run(store, { now: NOW, budget });
    const bad = report.sources.find((s) => s.error);
    expect(bad!.error).toMatchObject({ code: 'timeout' });
    expect(report.sources.reduce((n, s) => n + s.newItems, 0)).toBe(3);
  });

  it('una fuente que no es un feed deja el error en el estado', async () => {
    const { store, src } = await withSource('https://html.test/');
    const t = new FakeTransport({ 'https://html.test/': { body: '<html>no soy un feed</html>' }, 'https://html.test/robots.txt': { body: '', status: 404 } });
    await makeCollector({ transport: t }).run(store, { now: NOW, budget });
    expect((await readState(store, src.id)).lastError).toMatchObject({ code: 'parse' });
  });

  it('respeta fuentes en pausa y el presupuesto de peticiones', async () => {
    const { store } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS } });
    const r = await makeCollector({ transport: t }).run(store, { now: NOW, budget: { ...budget, maxRequests: 0 } });
    expect(r.sources[0]!.skipped).toBe('budget');
    expect(t.requests).toHaveLength(0);
  });

  describe('tope de tiempo de la corrida (D113)', () => {
    const urls = ['https://uno.test/rss', 'https://dos.test/rss', 'https://tres.test/rss'];

    /** Tres fuentes y un transporte lento: cada petición hace avanzar 40 s un reloj de mentira. */
    async function slowSetup() {
      const store = new MemoryStore();
      for (const url of urls) {
        const stored = storedFrom(newSource(newNodeId(), url, undefined, NOW));
        await store.apply([{ op: 'put', path: stored.path, data: codec.serialize(stored) }]);
      }
      const inner = new FakeTransport(Object.fromEntries(urls.map((url) => [url, { body: RSS }])));
      let time = 0;
      const transport = {
        kind: inner.kind,
        available: () => inner.available(),
        async fetch(req: Parameters<typeof inner.fetch>[0]) {
          time += 40_000;
          return inner.fetch(req);
        },
      };
      return { store, inner, collector: makeCollector({ transport, clock: () => time }) };
    }

    it('no empieza fuentes nuevas cuando se acaba el tiempo y las informa como «budget»', async () => {
      const { store, inner, collector } = await slowSetup();
      const r = await collector.run(store, { now: NOW, budget });
      expect(r.sources.filter((x) => x.skipped === 'budget')).toHaveLength(1);
      expect(r.sources.filter((x) => !x.skipped && !x.error)).toHaveLength(2);
      expect(inner.requests).toHaveLength(2);
    });

    it('la fuente que se quedó sin correr va primero la vez siguiente', async () => {
      const { store, inner, collector } = await slowSetup();
      const first = await collector.run(store, { now: NOW, budget });
      const skipped = urls.find((url) => !inner.requests.some((req) => req.url === url))!;
      expect(first.sources.find((x) => x.skipped === 'budget')).toBeDefined();
      inner.requests.length = 0;
      await collector.run(store, { now: '2026-11-15T13:00:00.000Z', budget });
      expect(inner.requests[0]!.url).toBe(skipped);
    });

    it('con un tope holgado, todas las fuentes corren', async () => {
      const { store, inner, collector } = await slowSetup();
      const r = await collector.run(store, { now: NOW, budget: { ...budget, maxMs: 10 * 60_000 } });
      expect(r.sources.some((x) => x.skipped)).toBe(false);
      expect(inner.requests).toHaveLength(3);
    });
  });

  it('el sedimento caduca; lo más nuevo se queda', async () => {
    const { store } = await withSource('https://ejemplo.test/rss');
    const t = new FakeTransport({ 'https://ejemplo.test/rss': { body: RSS } });
    await makeCollector({ transport: t }).run(store, { now: '2026-09-01T00:00:00.000Z', budget });
    expect(await expireSediment(store, NOW, 30)).toBe(1);
    expect(await readSediment(store)).toHaveLength(0);
  });
});
