import { describe, expect, it } from 'vitest';
import * as feeds from './feed-common';

const base = 'https://ejemplo.test/entrada/';
const media = (url: string) => ({ url, mediaType: 'image/*', alt: '' });

describe('firstContentImage', () => {
  it('elige la primera portada utilizable y omite tamaños, clases y URL de descarte', () => {
    const html = `
      <img src="/rastreo.jpg" width="1" height="1">
      <img src="/icono.jpg" height="16">
      <img class="wp-emoji" src="/simbolo.png">
      <img class="wp-smiley" src="/sonrisa.png">
      <img class="Avatar" src="/perfil.jpg">
      <img src="/emoji/cara.png"><img src="https://gravatar.com/a">
      <img src="/avatar-a.jpg"><img src="/pixel.jpg"><img src="/spacer.jpg">
      <img src="/1x1.jpg"><img src="/blank.gif"><img src="/ads/a.jpg">
      <img src="https://doubleclick.net/a.jpg">
      <IMG SRC="primera.jpg?a=1&amp;b=2" alt="Portada"><img src="/segunda.jpg" width="900">
    `;
    expect(feeds.firstContentImage(html, base)).toEqual(media(`${base}primera.jpg?a=1&b=2`));
  });

  it.each([
    ['src="data:image/gif;base64,AA" data-src="//cdn.ejemplo.test/x.jpg" data-lazy-src="/otra.jpg"', 'https://cdn.ejemplo.test/x.jpg'],
    ['src="/spacer.gif" data-lazy-src="/portada.jpg" data-original="/otra.jpg"', 'https://ejemplo.test/portada.jpg'],
    ['data-original="/original.jpg" srcset="/otra.jpg 2x"', 'https://ejemplo.test/original.jpg'],
    ['srcset="primera.jpg 1x, segunda.jpg 2x"', `${base}primera.jpg`],
    ['srcset="primera.jpg, segunda.jpg 2x"', `${base}primera.jpg`],
    ['src="/directa.jpg" data-src="/otra.jpg"', 'https://ejemplo.test/directa.jpg'],
  ])('resuelve la dirección con %s', (attrs, expected) => {
    expect(feeds.firstContentImage(`<img ${attrs}>`, base)).toEqual(media(expected));
  });

  it('ignora comentarios, texto de scripts y etiquetas dentro de atributos', () => {
    const html = `<!-- <img src="/comentario.jpg"> -->
      <script>const imagen = '<img src="/script.jpg">';</script>
      <div title='<img src="/atributo.jpg">'><img src="/portada.jpg"></div>`;
    expect(feeds.firstContentImage(html, base)).toEqual(media('https://ejemplo.test/portada.jpg'));
  });

  it('ignora los candidatos posteriores al primero en srcset', () => {
    const html = '<img srcset="http://ejemplo.test/a.jpg 1x, /b.jpg 2x"><img src="/real.jpg">';
    expect(feeds.firstContentImage(html, base)).toEqual(media('https://ejemplo.test/real.jpg'));
  });

  it.each([39, 40])('limita la búsqueda tras %i imágenes descartadas', (discarded) => {
    const html = '<img width="1" src="/icono.png">'.repeat(discarded) + '<img src="/portada.jpg">';
    expect(feeds.firstContentImage(html, base)).toEqual(
      discarded === 39 ? media('https://ejemplo.test/portada.jpg') : undefined,
    );
  });

  it.each([
    'libro-711x1024.jpg', 'foto-801x1200.png', 'portada-221x165.jpg', 'foto-300x200.jpg',
    'google-pixel-9.jpg', 'pixel-art-gato.png', 'avatars-of-heroes.jpg',
    'foto_1x1.jpg', 'foto-1x1.jpg', '/-1x1.jpg', 'foto_1x1.png',
    'https://pixel.test/portada.jpg', 'https://x.test/pixel.assets/portada.jpg',
    'https://i1.wp.com/blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgKDFo.jpg',
    'https://facebook.com/tr/portada.jpg', 'https://facebook.com/travel.jpg',
    'https://facebook.com/imagenes/tr', 'https://x.test/facebook.com/tr?u=1',
    'https://x.test/portada.jpg?u=facebook.com/tr',
    'https://google-analytics.com.ejemplo.test/collect', 'https://list-manage.com/portada.jpg',
  ])('acepta la portada %s', (url) => {
    expect(feeds.firstContentImage('<img src="' + url + '">', base)).toEqual(media(new URL(url, base).href));
  });

  it.each([
    'https://x.test/1x1.gif', 'https://x.test/img/spacer.gif', 'https://x.test/pixel.gif',
    'https://x.test/a/blank.gif', 'https://secure.gravatar.com/avatar/abc',
    'https://x.test/avatars/u1.png', 'https://stats.wordpress.com/b.gif?x=1',
    'https://x.test/track/open?id=1', 'https://ad.doubleclick.net/x',
    'https://x.test/pixel/a.jpg', 'https://x.test/stats.gif', 'https://x.test/b.gif',
    'https://x.test/_/stat', 'https://pixel.wp.com/g.gif', 'https://stats.wordpress.com/g.gif',
    'https://x.test/avatar42.png', '/avatar-42.png', '/avatar.png', '/avatar.jpg', '/avatar.gif', '/avatar.webp',
    '/1x1.png', '/foto_1x1.gif', '/foto-1x1-animada.gif', '/__utm.gif',
    'https://list-manage.com/track/open.php?u=1', 'https://blog.list-manage.com/track/open.php?u=1',
    'https://facebook.com/tr?u=1', 'https://www.facebook.com/tr/?u=1',
    'https://google-analytics.com/collect', 'https://www.google-analytics.com/collect',
  ])('rechaza el marcador %s', (url) => {
    expect(feeds.firstContentImage('<img src="' + url + '">', base)).toBeUndefined();
  });

  it.each([
    ['1px', false], ['1 px', false], ['0', false], ['16', false], ['17', true],
    ['100%', true], ['auto', true], ['-5', true], ['1e3', true], ['', true],
    ['16.5px', true], [' 16 PX ', false],
  ])('trata width="%s" y height con el mismo valor (acepta: %s)', (dimension, accepted) => {
    const expected = accepted ? media(base + 'portada.jpg') : undefined;
    for (const attr of ['width', 'height']) {
      expect(feeds.firstContentImage('<img src="portada.jpg" ' + attr + '="' + dimension + '">', base)).toEqual(expected);
    }
  });

  it.each([
    ['&#104;ttps://publico.test/x.jpg', 'https://publico.test/x.jpg'],
    ['https&colon;//publico.test/x.jpg', base + 'https&colon;//publico.test/x.jpg'],
    ['JaVaScRiPt:void(0)', undefined],
    ['DATA:image/png;base64,AA', undefined],
    ['https://user:pass@publico.test/x.jpg', undefined],
    ['https://localhost./x.jpg', undefined],
    ['https://2130706433/x.jpg', undefined],
    ['https://0x7f000001/x.jpg', undefined],
  ])('resuelve o descarta la dirección %s', (url, expected) => {
    expect(feeds.firstContentImage('<img src="' + url + '">', base)).toEqual(expected ? media(expected) : undefined);
  });

  // Una ruta relativa o sin esquema hereda el HTTP de la base y las portadas exigen HTTPS.
  it.each(['portada.jpg', '//publico.test/x.jpg'])('rechaza %s con una base HTTP', (url) => {
    expect(feeds.firstContentImage('<img src="' + url + '">', 'http://ejemplo.test/entrada/')).toBeUndefined();
  });

  it.each([
    ['<noscript><img src="/portada.jpg"></noscript>', true],
    ['<!-- <img src="/portada.jpg"> -->', false],
    ['<script>const ejemplo = \'<img src="/portada.jpg">\';</script>', false],
    ['<picture><source srcset="/otra.webp 2x"><img src="/portada.jpg"></picture>', true],
  ])('elige la portada en %s (acepta: %s)', (html, accepted) => {
    expect(feeds.firstContentImage(html, base)).toEqual(accepted ? media('https://ejemplo.test/portada.jpg') : undefined);
  });

  it.each([
    ['etiquetas incompletas repetidas', () => '<img '.repeat(400_000)],
    ['comillas sin cerrar', () => '<img src="' + '<img '.repeat(399_998)],
    ['un src enorme', () => '<img src="data:image/png;base64,' + 'A'.repeat(1_999_966) + '">'],
  ] as const)('termina en menos de tres segundos con 2 MB de %s', (_, input) => {
    const html = input();
    const start = performance.now();
    expect(feeds.firstContentImage(html, base)).toBeUndefined();
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
