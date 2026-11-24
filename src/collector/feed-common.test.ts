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
