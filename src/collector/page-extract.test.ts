import { describe, expect, it } from 'vitest';
import type { NodeId } from '../contracts';
import { extractPage, MIN_STRUCTURED, pickLayer, type PageInput } from './page-extract';
import { visibleDate } from './page-common';
import type { PageEntry } from './page-common';

const SOURCE = 'urn:uuid:00000000-0000-7000-8000-000000000001' as NodeId;
const URL_ = 'https://ejemplo.test/';
const NOW = '2026-11-15T12:00:00.000Z';

function run(html: string, finalUrl = URL_, extra: Partial<PageInput> = {}) {
  return extractPage({ html, finalUrl, maxTextChars: 8000, source: SOURCE, now: NOW, transport: 'collector', ...extra });
}

function ok(html: string, finalUrl?: string) {
  const out = run(html, finalUrl);
  if (!out.ok) throw new Error(`sin entradas: ${out.error}`);
  return out;
}

const longText = (n: number) => `Este es el párrafo número ${n} de un texto largo, con comas, ideas y suficientes palabras para contar como contenido real del artículo. `.repeat(2);

// ───────────────────────────── Capa 2: datos estructurados ─────────────────────────────

const newsHome = `<!doctype html><html lang="es"><head>
<title>Diario de ejemplo | Portada</title>
<meta property="og:site_name" content="Diario de ejemplo">
<meta property="og:type" content="website">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Diario de ejemplo","url":"https://ejemplo.test/"}</script>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"ItemList","itemListElement":[
 {"@type":"ListItem","position":1,"item":{"@type":"NewsArticle","headline":"La ciudad aprueba el presupuesto","url":"/politica/presupuesto","datePublished":"2026-11-14T08:30:00-05:00","author":{"@type":"Person","name":"Ana Ruiz"},"image":["https://img.ejemplo.test/p1.jpg"],"description":"El concejo votó anoche."}},
 {"@type":"ListItem","position":2,"item":{"@type":"NewsArticle","headline":"Llega el tren de cercanías","url":"https://ejemplo.test/ciudad/tren?utm_source=portada#comentarios","datePublished":"2026-11-13","author":[{"@type":"Person","name":"Beto"},{"@type":"Person","name":"Cata"}]}},
 {"@type":"ListItem","position":3,"name":"Sin objeto, solo nombre","url":"https://ejemplo.test/cultura/solo-nombre"}
]}</script>
</head><body><p>Cuerpo</p></body></html>`;

describe('capa 2: JSON-LD', () => {
  it('lee una lista de artículos con título, dirección, fecha, autor, imagen y extracto', () => {
    const out = ok(newsHome);
    expect(out.via).toBe('json-ld');
    expect(out.title).toBe('Diario de ejemplo');
    expect(out.items.map((i) => i.url)).toEqual([
      'https://ejemplo.test/politica/presupuesto',
      'https://ejemplo.test/ciudad/tren',
      'https://ejemplo.test/cultura/solo-nombre',
    ]);
    expect(out.items[0]).toMatchObject({
      title: 'La ciudad aprueba el presupuesto',
      author: 'Ana Ruiz',
      published: '2026-11-14T13:30:00.000Z',
      summary: 'El concejo votó anoche.',
      media: [{ url: 'https://img.ejemplo.test/p1.jpg' }],
      source: SOURCE,
      transport: 'collector',
      retrieved: NOW,
      lang: 'es',
      extra: { via: 'json-ld' },
    });
    expect(out.items[1]).toMatchObject({ author: 'Beto, Cata', published: '2026-11-13T00:00:00.000Z' });
  });

  it('entiende @graph, tipos múltiples y blogPost dentro de un Blog', () => {
    const html = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[
      {"@type":["Blog","CollectionPage"],"name":"Mi blog","blogPost":[
        {"@type":"BlogPosting","headline":"Uno","url":"https://ejemplo.test/uno","datePublished":"2026-01-02"},
        {"@type":"BlogPosting","headline":"Dos","@id":"https://ejemplo.test/dos"}]},
      {"@type":"Organization","name":"X"}]}</script></head><body></body></html>`;
    const out = ok(html);
    expect(out.items.map((i) => [i.title, i.url])).toEqual([['Uno', 'https://ejemplo.test/uno'], ['Dos', 'https://ejemplo.test/dos']]);
  });

  it('ignora JSON roto, comentarios y envolturas CDATA sin romperse', () => {
    const html = `<html><head>
      <script type="application/ld+json">{ no es json</script>
      <script type="application/ld+json">/*<![CDATA[*/ </script>
      <script type="application/ld+json"><!-- {"@type":"Article","headline":"Uno","url":"https://ejemplo.test/a"} --></script>
      <script type="application/ld+json">{"@type":"Article","headline":"Dos","url":"https://ejemplo.test/b"}</script>
      </head><body></body></html>`;
    const out = ok(html);
    expect(out.items.map((i) => i.title)).toEqual(['Uno', 'Dos']);
  });

  it('descarta artículos con direcciones de red local o con esquemas peligrosos', () => {
    const html = `<html><head><script type="application/ld+json">[
      {"@type":"Article","headline":"Local","url":"http://192.168.0.5/x"},
      {"@type":"Article","headline":"Script","url":"javascript:alert(1)"},
      {"@type":"Article","headline":"Bien 1","url":"https://ejemplo.test/1"},
      {"@type":"Article","headline":"Bien 2","url":"https://ejemplo.test/2"}]</script></head><body></body></html>`;
    const out = ok(html);
    expect(out.items.map((i) => i.title)).toEqual(['Bien 1', 'Bien 2']);
  });

  it('las migas de pan, el menú y la organización del sitio no son entradas', () => {
    const html = `<html><head><script type="application/ld+json">[
      {"@type":"BreadcrumbList","itemListElement":[
        {"@type":"ListItem","position":1,"name":"Inicio","item":"https://ejemplo.test/"},
        {"@type":"ListItem","position":2,"name":"Blog","item":"https://ejemplo.test/blog"},
        {"@type":"ListItem","position":3,"name":"Sección de ejemplo","item":{"@id":"https://ejemplo.test/blog/seccion","name":"Sección de ejemplo"}}]},
      {"@type":"Organization","name":"Casa editorial","url":"https://ejemplo.test/","hasPart":[{"@type":"Article","headline":"No cuenta","url":"https://ejemplo.test/no"}]},
      {"@type":"Article","headline":"Uno","url":"https://ejemplo.test/1"},{"@type":"Article","headline":"Dos","url":"https://ejemplo.test/2"}]</script></head><body></body></html>`;
    expect(ok(html).items.map((i) => i.title)).toEqual(['Uno', 'Dos']);
  });

  it('un elemento de lista con objeto sin tipo de artículo vale por su nombre y su dirección', () => {
    const html = `<html><head><script type="application/ld+json">{"@type":"ItemList","itemListElement":[
      {"@type":"ListItem","position":1,"item":{"@id":"https://ejemplo.test/a","name":"Curso A"}},
      {"@type":"ListItem","position":2,"item":{"@type":"Course","url":"https://ejemplo.test/b","name":"Curso B"}}]}</script></head><body></body></html>`;
    expect(ok(html).items.map((i) => [i.title, i.url])).toEqual([['Curso A', 'https://ejemplo.test/a'], ['Curso B', 'https://ejemplo.test/b']]);
  });

  it('no acepta imágenes que no sean https', () => {
    const html = `<html><head><script type="application/ld+json">[
      {"@type":"Article","headline":"Uno","url":"https://ejemplo.test/1","image":"http://img.ejemplo.test/a.jpg"},
      {"@type":"Article","headline":"Dos","url":"https://ejemplo.test/2","image":{"@type":"ImageObject","url":"https://img.ejemplo.test/b.jpg"}}]</script></head></html>`;
    const out = ok(html);
    expect(out.items[0]!.media).toBeUndefined();
    expect(out.items[1]!.media).toEqual([{ url: 'https://img.ejemplo.test/b.jpg', mediaType: 'image/*', alt: '' }]);
  });

  it('el HTML dentro de un título o un extracto se vuelve texto llano', () => {
    const html = `<html><head><script type="application/ld+json">[
      {"@type":"Article","headline":"Uno &amp; <b>otro</b>","url":"https://ejemplo.test/1","description":"<p>Hola <i>mundo</i></p>"},
      {"@type":"Article","headline":"Dos","url":"https://ejemplo.test/2"}]</script></head></html>`;
    const [first] = ok(html).items;
    expect(first!.title).toBe('Uno & otro');
    expect(first!.summary).toBe('Hola mundo');
  });
});

const articlePage = `<!doctype html><html lang="es"><head>
<title>El largo camino del río | Diario de ejemplo</title>
<link rel="canonical" href="https://ejemplo.test/2026/11/camino-del-rio">
<meta property="og:type" content="article">
<meta property="og:title" content="El largo camino del río">
<meta property="og:description" content="Una crónica sobre el agua.">
<meta property="og:image" content="https://img.ejemplo.test/rio.jpg">
<meta property="article:published_time" content="2026-11-10T07:00:00Z">
<meta name="author" content="Lucía Paz">
<meta property="og:site_name" content="Diario de ejemplo">
</head><body>
<nav><a href="/">Inicio</a><a href="/secciones">Secciones</a></nav>
<article><h1>El largo camino del río</h1>
<p>${longText(1)}</p><p>${longText(2)}</p><p>${longText(3)}</p>
<div class="related-posts"><a href="/otro-1">Otro uno</a><a href="/otro-2">Otro dos</a><a href="/otro-3">Otro tres</a></div>
</article>
<footer><a href="/aviso">Aviso legal</a></footer>
</body></html>`;

describe('capa 2: Open Graph y página que es un artículo', () => {
  it('una página que dice ser un artículo da una sola entrada con su texto, sin contar los enlaces a otros', () => {
    const out = ok(articlePage, 'https://ejemplo.test/2026/11/camino-del-rio?utm_source=x');
    expect(out.items).toHaveLength(1);
    const [item] = out.items;
    expect(item).toMatchObject({
      url: 'https://ejemplo.test/2026/11/camino-del-rio',
      title: 'El largo camino del río',
      author: 'Lucía Paz',
      published: '2026-11-10T07:00:00.000Z',
      media: [{ url: 'https://img.ejemplo.test/rio.jpg' }],
    });
    expect(item!.text).toContain('párrafo número 1');
    expect(item!.text).toContain('párrafo número 3');
    expect(item!.text).not.toContain('Otro uno');
    expect(item!.text).not.toContain('Aviso legal');
    expect(item!.summary).toBe('Una crónica sobre el agua.');
    expect(out.title).toBe('Diario de ejemplo');
  });

  it('el JSON-LD de un artículo sin dirección propia habla de esta página', () => {
    const html = `<html><head><script type="application/ld+json">{"@type":"BlogPosting","headline":"Notas","datePublished":"2026-05-05","author":"Mar"}</script></head>
      <body><article><p>${longText(1)}</p><p>${longText(2)}</p></article></body></html>`;
    const out = ok(html, 'https://ejemplo.test/notas');
    expect(out.items).toHaveLength(1);
    expect(out.items[0]).toMatchObject({ url: 'https://ejemplo.test/notas', title: 'Notas', author: 'Mar', published: '2026-05-05T00:00:00.000Z' });
  });

  it('un único artículo con otra forma de escribir la dirección sigue siendo esta página', () => {
    const html = `<html><head><meta property="og:type" content="article"><meta property="og:title" content="Notas de otoño">
      <script type="application/ld+json">{"@type":"Article","headline":"Notas de otoño","url":"https://www.ejemplo.test/notas","author":"Mar"}</script></head>
      <body><article><p>${longText(1)}</p><p>${longText(2)}</p></article></body></html>`;
    const out = ok(html, 'https://ejemplo.test/notas');
    expect(out.items).toHaveLength(1);
    expect(out.items[0]).toMatchObject({ author: 'Mar', title: 'Notas de otoño' });
  });

  it('Open Graph de tipo «website» no crea entradas por sí solo', () => {
    const html = `<html><head><meta property="og:type" content="website"><meta property="og:title" content="Inicio"></head><body><p>Hola</p></body></html>`;
    expect(run(html)).toEqual({ ok: false, error: 'no-entries' });
  });
});

describe('capa 2: microdatos', () => {
  const blog = `<html><body><div class="blog-posts">
    <div class="post" itemscope itemtype="http://schema.org/BlogPosting">
      <h3 class="post-title" itemprop="name headline"><a itemprop="url" href="/2026/11/uno.html">Primera entrada</a></h3>
      <span itemprop="author" itemscope itemtype="http://schema.org/Person"><span itemprop="name">Dani</span></span>
      <time itemprop="datePublished" datetime="2026-11-12T10:00:00+01:00">12 de noviembre</time>
      <meta itemprop="image" content="https://img.ejemplo.test/uno.jpg">
    </div>
    <div class="post" itemscope itemtype="http://schema.org/BlogPosting">
      <h3 class="post-title" itemprop="name"><a href="/2026/11/dos.html">Segunda entrada</a></h3>
      <meta itemprop="datePublished" content="2026-11-11">
    </div>
  </div></body></html>`;

  it('lee entradas escritas con itemscope e itemprop, y el autor anidado no pisa el título', () => {
    const out = ok(blog);
    expect(out.via).toBe('microdata');
    expect(out.items).toHaveLength(2);
    expect(out.items[0]).toMatchObject({
      title: 'Primera entrada', url: 'https://ejemplo.test/2026/11/uno.html', author: 'Dani',
      published: '2026-11-12T09:00:00.000Z', media: [{ url: 'https://img.ejemplo.test/uno.jpg' }],
    });
    expect(out.items[1]).toMatchObject({ title: 'Segunda entrada', url: 'https://ejemplo.test/2026/11/dos.html', published: '2026-11-11T00:00:00.000Z' });
  });
});

// ───────────────────────────── Capa 3: listados ─────────────────────────────

const card = (n: number) => `
  <article class="post-${n} post type-post status-publish format-${n % 2 ? 'standard' : 'video'} hentry category-noticias">
    <header class="entry-header"><h2 class="entry-title"><a href="/2026/11/entrada-${n}/" rel="bookmark">Entrada número ${n} del blog</a></h2>
      <div class="entry-meta"><span class="byline">Por <a rel="author" href="/autor/ana/">Ana</a></span> <time class="entry-date" datetime="2026-11-${String(10 + n).padStart(2, '0')}T09:00:00+00:00">${10 + n} de noviembre de 2026</time></div></header>
    <a class="post-thumbnail" href="/2026/11/entrada-${n}/"><img src="/subidas/entrada-${n}.jpg" width="600" height="400" alt=""></a>
    <div class="entry-summary"><p>Un extracto de la entrada ${n} que cuenta de qué trata el texto completo.</p></div>
    <a class="more-link" href="/2026/11/entrada-${n}/">Leer más</a>
  </article>`;

const wpHome = `<!doctype html><html lang="es"><head><title>Un blog de ejemplo – cosas que pasan</title></head><body class="home blog">
  <header class="site-header"><div class="site-branding"><a href="/">Un blog de ejemplo</a></div>
    <nav class="main-navigation"><ul class="menu"><li class="menu-item"><a href="/acerca/">Acerca</a></li><li class="menu-item"><a href="/contacto/">Contacto</a></li><li class="menu-item"><a href="/archivo/">Archivo</a></li></ul></nav></header>
  <main id="primary" class="site-main">${[1, 2, 3, 4, 5].map(card).join('')}
    <nav class="pagination"><a href="/page/2/">Página 2</a></nav></main>
  <aside class="widget-area"><ul><li><a href="/2026/10/vieja-1/">Una entrada vieja del archivo lateral</a></li><li><a href="/2026/10/vieja-2/">Otra entrada vieja del archivo lateral</a></li><li><a href="/2026/10/vieja-3/">Una tercera entrada del archivo lateral</a></li></ul></aside>
  <footer class="site-footer"><ul><li><a href="/privacidad/">Privacidad</a></li><li><a href="/cookies/">Cookies</a></li><li><a href="/terminos/">Términos</a></li></ul></footer>
</body></html>`;

describe('capa 3: listados', () => {
  it('encuentra las entradas de una portada tipo WordPress sin confundirlas con el menú, la barra lateral ni el pie', () => {
    const out = ok(wpHome);
    expect(out.via).toBe('listing');
    expect(out.items.map((i) => i.url)).toEqual([1, 2, 3, 4, 5].map((n) => `https://ejemplo.test/2026/11/entrada-${n}/`));
    expect(out.items[0]).toMatchObject({
      title: 'Entrada número 1 del blog',
      author: 'Ana',
      published: '2026-11-11T09:00:00.000Z',
      summary: 'Un extracto de la entrada 1 que cuenta de qué trata el texto completo.',
      extra: { via: 'listing' },
    });
    // La miniatura es relativa: se resuelve contra la página.
    expect(out.items[0]!.media).toEqual([{ url: 'https://ejemplo.test/subidas/entrada-1.jpg', mediaType: 'image/*', alt: '' }]);
    expect(out.title).toBe('Un blog de ejemplo – cosas que pasan');
  });

  it('encuentra una cuadrícula de tarjetas repartida en filas', () => {
    const tile = (n: number) => `<div class="col-md-4"><div class="card"><a href="/curso/${n}"><img src="https://img.ejemplo.test/c${n}.jpg" alt=""></a>
      <div class="card-body"><h5 class="card-title"><a href="/curso/${n}">Curso de ejemplo número ${n}</a></h5><p class="card-text">Descripción del curso ${n}, con detalles suficientes.</p></div></div></div>`;
    const html = `<html><body><div class="container">
      <div class="row">${[1, 2, 3].map(tile).join('')}</div>
      <div class="row">${[4, 5, 6].map(tile).join('')}</div></div></body></html>`;
    const out = ok(html);
    expect(out.items).toHaveLength(6);
    expect(out.items[5]!.url).toBe('https://ejemplo.test/curso/6');
  });

  it('lee una lista simple de enlaces con fechas escritas a mano', () => {
    const html = `<html><body><h1>Notas</h1><ul class="archivo">
      <li>2026-11-12 · <a href="/notas/lluvia.html">Apuntes sobre la lluvia en la ciudad</a></li>
      <li>2026-11-03 · <a href="/notas/trenes.html">Los trenes que ya no pasan por aquí</a></li>
      <li>2026-10-21 · <a href="/notas/mapas.html">Mapas hechos a mano para perderse</a></li></ul></body></html>`;
    const out = ok(html);
    expect(out.items.map((i) => [i.title, i.published])).toEqual([
      ['Apuntes sobre la lluvia en la ciudad', '2026-11-12T00:00:00.000Z'],
      ['Los trenes que ya no pasan por aquí', '2026-11-03T00:00:00.000Z'],
      ['Mapas hechos a mano para perderse', '2026-10-21T00:00:00.000Z'],
    ]);
  });

  it('lee una tabla de enlaces externos como las de un agregador', () => {
    const row = (n: number) => `<tr class="athing"><td class="rank">${n}.</td><td class="title"><span class="titleline"><a href="https://sitio${n}.example.org/nota">Historia número ${n} que alguien envió al agregador</a></span></td></tr><tr><td colspan="2" class="subtext">${n * 10} puntos</td></tr>`;
    const html = `<html><body><table id="hnmain"><tr><td><a href="/">Agregador</a> <a href="/new">nuevo</a> <a href="/ask">preguntas</a></td></tr>${[1, 2, 3, 4].map(row).join('')}</table></body></html>`;
    const out = ok(html);
    expect(out.items).toHaveLength(4);
    expect(out.items[0]!.url).toBe('https://sitio1.example.org/nota');
  });

  it('no inventa entradas con un menú, un pie y enlaces sueltos', () => {
    const html = `<html><body><nav><ul><li><a href="/a">Inicio</a></li><li><a href="/b">Blog</a></li><li><a href="/c">Contacto</a></li></ul></nav>
      <main><h1>Bienvenida</h1><p>Un párrafo corto.</p><p><a href="/x">Un enlace</a> y <a href="/y">otro enlace</a>.</p></main>
      <footer><ul><li><a href="/p">Privacidad</a></li><li><a href="/q">Cookies</a></li><li><a href="/r">Términos</a></li></ul></footer></body></html>`;
    expect(run(html)).toEqual({ ok: false, error: 'no-entries' });
  });

  it('descarta enlaces a etiquetas, categorías y paginación aunque se repitan', () => {
    const html = `<html><body><main><ul class="temas">
      <li><a href="/tag/viajes/">Entradas sobre viajes largos</a></li>
      <li><a href="/category/ciencia/">Entradas sobre ciencia y técnica</a></li>
      <li><a href="/page/2/">Página siguiente de las entradas</a></li>
      <li><a href="/autor/ana/">Todas las entradas de la autora</a></li></ul></main></body></html>`;
    expect(run(html)).toEqual({ ok: false, error: 'no-entries' });
  });

  it('quita las marcas de rastreo y repite la misma entrada una sola vez', () => {
    const html = `<html><body><main>${[1, 2, 3].map((n) => `<article><h2><a href="/e/${n}?utm_source=portada&utm_medium=x#top">Entrada de ejemplo número ${n}</a></h2><a href="/e/${n}">Leer más</a></article>`).join('')}
      <article><h2><a href="/e/1">Entrada de ejemplo número 1</a></h2></article></main></body></html>`;
    const out = ok(html);
    expect(out.items.map((i) => i.url)).toEqual(['https://ejemplo.test/e/1', 'https://ejemplo.test/e/2', 'https://ejemplo.test/e/3']);
  });

  it('no pasa de 50 entradas', () => {
    const html = `<html><body><main>${Array.from({ length: 80 }, (_, n) => `<article><h2><a href="/e/${n}">Entrada de ejemplo número ${n}</a></h2></article>`).join('')}</main></body></html>`;
    expect(ok(html).items).toHaveLength(50);
  });
});

describe('capa 3: un artículo sin metadatos', () => {
  const plain = `<html><head><title>Cómo hacer pan en casa | Cocina lenta</title></head><body>
    <header><a href="/">Cocina lenta</a><nav><a href="/recetas">Recetas</a><a href="/sobre">Sobre mí</a></nav></header>
    <div id="content"><div class="post-body"><h1>Cómo hacer pan en casa</h1><p class="meta">Por Rosa · 3 de noviembre de 2026</p>
      <p>${longText(1)}</p><p>${longText(2)}</p><p>${longText(3)}</p>
      <p><a href="/otra">Lee también: algo más</a></p></div></div>
    <div class="sidebar"><p>Suscríbete al boletín para recibir novedades, noticias y mucho más cada semana.</p></div>
    <div class="comments"><p>Un comentario largo de alguien que opina sobre el artículo con muchas palabras seguidas.</p></div>
    </body></html>`;

  it('toma el contenedor con más texto y deja fuera el menú, la barra lateral y los comentarios', () => {
    const out = ok(plain, 'https://cocina.test/pan');
    expect(out.via).toBe('article');
    expect(out.items).toHaveLength(1);
    const [item] = out.items;
    expect(item).toMatchObject({ url: 'https://cocina.test/pan', title: 'Cómo hacer pan en casa' });
    expect(item!.text).toContain('párrafo número 2');
    expect(item!.text).not.toContain('Suscríbete');
    expect(item!.text).not.toContain('comentario largo');
    expect(item!.text).not.toContain('Lee también');
  });

  it('una página con poco texto no es un artículo', () => {
    expect(run('<html><body><div><p>Muy poco texto, nada más que eso.</p></div></body></html>')).toEqual({ ok: false, error: 'no-entries' });
  });

  it('recorta el texto al máximo del recolector', () => {
    const out = run(plain, 'https://cocina.test/pan', { maxTextChars: 300 });
    // `clip` cierra con una elipsis: puede pasarse un carácter del máximo.
    expect(out.ok && out.items[0]!.text!.length).toBeLessThanOrEqual(301);
    expect(out.ok && out.items[0]!.text!.endsWith('…')).toBe(true);
  });
});

describe('capa 3: otros marcados de uso común', () => {
  const para = (n: number) => `<p>Párrafo ${n} del artículo, con comas, ideas y bastantes palabras para que cuente como contenido del texto principal de la página.</p>`;

  it('tarjetas tipo Ghost: la etiqueta, el autor y la fecha no se mezclan con el título', () => {
    const post = (n: number) => `<article class="post-card post tag-news"><a class="post-card-image-link" href="/p${n}/"><img class="post-card-image" src="/img/${n}.jpg" alt=""></a>
      <div class="post-card-content"><a class="post-card-content-link" href="/p${n}/"><header class="post-card-header"><div class="post-card-primary-tag">Noticias</div><h2 class="post-card-title">Título del post de Ghost número ${n}</h2></header><div class="post-card-excerpt"><p>Resumen del post ${n} en la tarjeta de la portada.</p></div></a>
      <footer class="post-card-meta"><span class="post-card-byline-content"><a href="/author/ana/">Ana</a> <time datetime="2026-11-0${n}">${n} Nov 2026</time></span></footer></div></article>`;
    const html = `<html><body><div class="site-wrapper"><header class="site-header"><nav class="site-nav"><ul class="nav"><li><a href="/">Inicio</a></li><li><a href="/about/">Acerca de mí</a></li><li><a href="/contact/">Contacto</a></li></ul></nav></header>
      <main class="site-main"><div class="post-feed">${[1, 2, 3, 4, 5, 6].map(post).join('')}</div></main></div></body></html>`;
    const out = ok(html);
    expect(out.items).toHaveLength(6);
    expect(out.items[0]).toMatchObject({ title: 'Título del post de Ghost número 1', author: 'Ana', published: '2026-11-01T00:00:00.000Z' });
  });

  it('lista de Jekyll: fecha en un span y título en un encabezado', () => {
    const html = `<html><body><div class="wrapper"><h1>Mi blog</h1><ul class="post-list">${[1, 2, 3, 4].map((n) => `<li><span class="post-meta">Nov ${n}, 2026</span><h2><a class="post-link" href="/2026/11/0${n}/post.html">Un post de Jekyll número ${n}</a></h2></li>`).join('')}</ul></div></body></html>`;
    const out = ok(html);
    expect(out.items.map((i) => i.published)).toEqual([1, 2, 3, 4].map((n) => `2026-11-0${n}T00:00:00.000Z`));
  });

  it('portada de diario: toma las últimas noticias y no el «más leído» de la barra lateral ni el menú', () => {
    const html = `<html><body><header><nav><a href="/politica">Política</a><a href="/mundo">Mundo</a><a href="/deportes">Deportes</a></nav></header>
      <main><section class="hero"><article><h1><a href="/hero">Titular principal enorme de la portada del día</a></h1><p>Bajada del titular principal con detalles.</p></article></section>
      <section class="latest"><h2>Últimas</h2>${[1, 2, 3, 4, 5].map((n) => `<div class="story"><a href="/noticia/${n}"><img src="https://img.ejemplo.test/n${n}.jpg" alt=""></a><h3><a href="/noticia/${n}">Noticia de última hora número ${n} de la ciudad</a></h3><span class="time">hace ${n} horas</span></div>`).join('')}</section></main>
      <aside class="most-read"><ol>${[1, 2, 3].map((n) => `<li><a href="/mas/${n}">Lo más leído de la semana número ${n} del diario</a></li>`).join('')}</ol></aside></body></html>`;
    const out = ok(html);
    expect(out.items.map((i) => i.url)).toEqual([1, 2, 3, 4, 5].map((n) => `https://ejemplo.test/noticia/${n}`));
    // «hace 3 horas» no es una fecha que se pueda fijar: no se inventa.
    expect(out.items[0]!.published).toBeUndefined();
  });

  it('un artículo con una lista de «relacionados» vistosa sigue siendo un artículo', () => {
    const html = `<html><head><title>Un texto</title></head><body><main><article><h1>Un texto largo</h1>${[1, 2, 3, 4].map(para).join('')}</article>
      <div class="related"><h3>Relacionados</h3>${[1, 2, 3, 4].map((n) => `<div class="rel-item"><a href="/rel/${n}"><img src="https://img.ejemplo.test/r${n}.jpg" alt=""></a><h4><a href="/rel/${n}">Un texto relacionado con título largo número ${n}</a></h4><p>Resumen del relacionado ${n} con varias palabras.</p></div>`).join('')}</div></main></body></html>`;
    const out = ok(html, 'https://ejemplo.test/texto');
    expect(out.via).toBe('article');
    expect(out.items).toHaveLength(1);
  });

  it('enlaces a redes sociales no son un listado', () => {
    const html = `<html><body><main><h1>Contacto</h1><ul class="social"><li><a href="https://twitter.com/x">Twitter de la casa</a></li><li><a href="https://facebook.com/x">Facebook de la casa</a></li><li><a href="https://instagram.com/x">Instagram de la casa</a></li></ul></main></body></html>`;
    expect(run(html)).toEqual({ ok: false, error: 'no-entries' });
  });
});

// ───────────────────────────── Orquestación ─────────────────────────────

describe('cómo cooperan las capas', () => {
  it('si hay datos estructurados y listado, manda la capa 2 y se completan los vacíos con el listado', () => {
    const structured = `<script type="application/ld+json">{"@type":"ItemList","itemListElement":[
      {"@type":"ListItem","item":{"@type":"Article","headline":"Entrada de ejemplo número 1","url":"https://ejemplo.test/e/1","datePublished":"2026-11-01"}},
      {"@type":"ListItem","item":{"@type":"Article","headline":"Entrada de ejemplo número 2","url":"https://ejemplo.test/e/2","datePublished":"2026-11-02"}}]}</script>`;
    const list = [1, 2, 3].map((n) => `<article><h2><a href="/e/${n}">Entrada de ejemplo número ${n}</a></h2><p class="excerpt">Un extracto de la entrada ${n} bastante largo.</p></article>`).join('');
    const out = ok(`<html><head>${structured}</head><body><main>${list}</main></body></html>`);
    expect(out.via).toBe('json-ld');
    expect(out.items.map((i) => i.url)).toEqual(['https://ejemplo.test/e/1', 'https://ejemplo.test/e/2']);
    expect(out.items[0]).toMatchObject({ published: '2026-11-01T00:00:00.000Z', summary: 'Un extracto de la entrada 1 bastante largo.' });
  });

  it('si el listado tiene más del doble de entradas que los datos estructurados, manda el listado y toma de ellos lo que le falta', () => {
    const structured = `<script type="application/ld+json">[
      {"@type":"Article","headline":"Entrada de ejemplo número 1","url":"https://ejemplo.test/e/1","datePublished":"2026-11-01","author":"Eva"},
      {"@type":"Article","headline":"Entrada de ejemplo número 2","url":"https://ejemplo.test/e/2"}]</script>`;
    const list = [1, 2, 3, 4, 5, 6].map((n) => `<article><h2><a href="/e/${n}">Entrada de ejemplo número ${n}</a></h2></article>`).join('');
    const out = ok(`<html><head>${structured}</head><body><main>${list}</main></body></html>`);
    expect(out.via).toBe('listing');
    expect(out.items).toHaveLength(6);
    expect(out.items[0]).toMatchObject({ author: 'Eva', published: '2026-11-01T00:00:00.000Z' });
  });

  it('una sola entrada estructurada no es una lista: se busca el listado', () => {
    const structured = `<script type="application/ld+json">{"@type":"Article","headline":"Destacada de ejemplo","url":"https://ejemplo.test/destacada"}</script>`;
    const list = [1, 2, 3].map((n) => `<article><h2><a href="/e/${n}">Entrada de ejemplo número ${n}</a></h2></article>`).join('');
    const out = ok(`<html><head>${structured}</head><body><main>${list}</main></body></html>`);
    expect(out.via).toBe('listing');
    expect(MIN_STRUCTURED).toBe(2);
  });

  it('rechaza páginas con demasiados elementos antes de analizarlas', () => {
    const html = `<html><body>${'<li>x</li>'.repeat(25_000)}</body></html>`;
    expect(run(html)).toEqual({ ok: false, error: 'too-many-elements' });
  });

  it('pickLayer: valor de fábrica', () => {
    const entry = (n: number): PageEntry => ({ url: `https://ejemplo.test/${n}`, title: `T${n}`, via: 'listing' });
    const many = (n: number) => Array.from({ length: n }, (_, i) => entry(i));
    expect(pickLayer(many(3), many(5))).toBe('structured');
    expect(pickLayer(many(3), many(7))).toBe('listing');
  });
});

describe('fechas escritas para personas', () => {
  it.each([
    ['14 de noviembre de 2026', '2026-11-14T00:00:00.000Z'],
    ['Publicado el 3 Nov 2026', '2026-11-03T00:00:00.000Z'],
    ['November 14, 2026', '2026-11-14T00:00:00.000Z'],
    ['Sept. 5th, 2026', '2026-09-05T00:00:00.000Z'],
    ['2026-02-28', '2026-02-28T00:00:00.000Z'],
    ['25/12/2026', '2026-12-25T00:00:00.000Z'],
    ['12/25/2026', '2026-12-25T00:00:00.000Z'],
  ])('lee «%s»', (text, expected) => {
    expect(visibleDate(text)).toBe(expected);
  });

  it.each(['03/04/2026', '30 de febrero de 2026', 'hace 3 horas', '2026-13-40', 'Versión 3.2.1', ''])('no adivina «%s»', (text) => {
    expect(visibleDate(text)).toBeUndefined();
  });
});
