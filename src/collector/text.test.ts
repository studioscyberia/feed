import { describe, expect, it } from 'vitest';
import { decodeEntities, htmlToText, titleToText } from './text';

describe('entidades de texto', () => {
  it.each(['x &constructor; y', '&toString;', '&__proto__;', '&hasOwnProperty;'])('conserva %s como texto literal', (raw) => {
    expect(decodeEntities(raw)).toBe(raw);
    expect(htmlToText(raw)).toBe(raw);
  });

  it('sigue decodificando &amp;', () => {
    expect(decodeEntities('&amp;')).toBe('&');
    expect(htmlToText('&amp;')).toBe('&');
  });
});

describe('titleToText', () => {
  it.each([
    ['Por qué <script> bloquea el render', 'Por qué bloquea el render'],
    ['Cómo usar <!-- en HTML', 'Cómo usar <!-- en HTML'],
    ['Cómo usar <!-- y > en HTML', 'Cómo usar <!-- y > en HTML'],
    ['Guía de <style> y CSS en 2026', 'Guía de y CSS en 2026'],
    ['A &lt;script&gt; B', 'A <script> B'],
    ['  Café &amp; <b>libros</b>  ', 'Café & libros'],
    ['A<script>oculto</script><!-- también -->B', 'A B'],
  ])('convierte %s en %s', (raw, expected) => {
    expect(titleToText(raw)).toBe(expected);
  });

  it('recorta 2 MB de aperturas de script a 2.000 caracteres en menos de 200 ms', () => {
    const raw = '<script '.repeat(250_000);
    const start = performance.now();
    const result = titleToText(raw);
    const ms = performance.now() - start;
    console.info('título, 2 MB: %s ms', ms.toFixed(2));
    expect(result).toBe('<script '.repeat(250).trimEnd());
    expect(ms).toBeLessThan(200);
  });
});

describe('htmlToText', () => {
  // Salidas registradas con la implementación del commit 4507f86.
  it.each([
    ['', ''],
    [' \t\r\n ', ''],
    ['Texto llano.', 'Texto llano.'],
    ['<p>Hola</p><p>Mundo</p>', 'Hola\nMundo'],
    ['<div>A</div><div>B</div>', 'A\nB'],
    ['<ul><li>uno</li><li>dos</li></ul>', 'uno\ndos'],
    ['<ol><li>A <b>uno</b></li><li>B</li></ol>', 'A uno\nB'],
    ['<blockquote>A</blockquote>B', 'A\nB'],
    ['a<br>b<BR />c<br/>d', 'a\nb\nc\nd'],
    ['a<br class="salto">b', 'a b'],
    ['<h1>Uno</h1><H6>Dos</H6>', 'Uno\nDos'],
    ['a</P   >b', 'a\nb'],
    ['&amp; &#8220; &nbsp; b &#x1F600; &Aacute; &ntilde;', '& “ b 😀 Á ñ'],
    ['&amp;lt; &AMP; &desconocida;', '&lt; &AMP; &desconocida;'],
    ['&#10;A&#0;B&#1114112;C', 'A B C'],
    ['a&lt;b &gt; c &quot;hola&quot; &apos;x&apos;', 'a<b > c "hola" \'x\''],
    ['a<script>if (x > y) { a(); }</script>b', 'a b'],
    ['a<StYlE media="all">p { color: red }</sTyLe   >b', 'a b'],
    ['a<iframe src="x">alternativa</iframe>b', 'a b'],
    ['a<object>alternativa</object>b', 'a b'],
    ['a<embed>alternativa</embed>b', 'a b'],
    ['<embed src="x">Alternativa', 'Alternativa'],
    ['a<!-- <p>comentario</p> -->b', 'a b'],
    ['a<!---->b', 'a b'],
    ['a<!-- varios\nrenglones -->b', 'a b'],
    ['<![CDATA[texto &amp; otro]]> fin', 'fin'],
    ['a<![CDATA[<b>texto</b>]]>b', 'a texto ]]>b'],
    ['<a title="uno > dos">enlace</a>', 'dos">enlace'],
    ["<span title='1 > 0'>texto</span>", "0'>texto"],
    ['<a title="uno < dos">enlace</a>', 'enlace'],
    ['<a title="uno <br> dos">enlace</a>', 'enlace'],
    ['<a title="> luego <script>">enlace</a>', 'luego ">enlace'],
    ['<a title="> luego <script>">uno</a><script>texto</script><a title="> luego <script>">dos</a>', 'luego luego ">dos'],
    ['a<scripture>texto</script>b', 'a b'],
    ['a < b', 'a < b'],
    ['a <', 'a <'],
    ['a <b <i> c', 'a c'],
    ['A  \tB \f C\v D\u00a0E', 'A B C D E'],
    ['A \n \n \n B', 'A\n\nB'],
    ['A \r\n B\r\n\r\nC', 'A \r\nB\r\n\r\nC'],
    ['a<b>b</b>c<i>d</i>e', 'a b c d e'],
    ['<!DOCTYPE html><HTML><BODY>Texto</BODY></HTML>', 'Texto'],
    ['x <?xml version="1.0"?> y', 'x y'],
    ['<p>uno</p>\n\n<p>dos</p>', 'uno\n\ndos'],
  ])('conserva la salida de %j', (html, expected) => {
    expect(htmlToText(html)).toBe(expected);
  });

  it.each([
    ['<p>Precio < 5 y > 3</p>', 'Precio < 5 y > 3'],
    ['a<b', 'a'],
    ['1 <2', '1 <2'],
    ['1 <2 > 0', '1 <2 > 0'],
    ['x < /y', 'x < /y'],
    ['x < /y > z', 'x < /y > z'],
    ['a < b > c', 'a < b > c'],
    ['a <i', 'a'],
    ['Texto <', 'Texto <'],
  ])('distingue texto y etiquetas en %j', (html, expected) => {
    expect(htmlToText(html)).toBe(expected);
  });

  it.each(['<script ', '<style ', '<!--'])('descarta el resto desde %j cuando falta el cierre', (opening) => {
    expect(htmlToText('principio ' + opening + 'sin cierre <p>ni texto</p>')).toBe('principio');
  });

  it('descarta un bloque sin cierre después de una etiqueta incompleta', () => {
    expect(htmlToText('a < b <script <p>visible</p>')).toBe('a < b');
  });
});

const SMALL = 200_000;
const LARGE = 2_000_000;
const repeatTo = (unit: string, length: number) => unit.repeat(Math.ceil(length / unit.length)).slice(0, length);
const pathologicalBlocks = [
  ['script sin cierre', '<script '],
  ['comentario sin cierre', '<!--'],
  ['style sin cierre', '<style '],
  ['etiqueta sin >', '<a '],
  ['CDATA sin cierre', '<![CDATA['],
  ['entidad sin punto y coma', '&entidadincompleta'],
] as const;
const content = [
  ...pathologicalBlocks.map(([name, unit]) => [name, (size: number) => repeatTo(unit, size)] as const),
  ['párrafos anidados', (size: number) => {
    const count = size / 20;
    return '<p>'.repeat(count) + 'texto'.padEnd(size - 7 * count) + '</p>'.repeat(count);
  }],
  ['texto normal', (size: number) => repeatTo('Texto llano con palabras y saltos.\n', size)],
] as const;

function measure(html: string): number {
  const start = performance.now();
  htmlToText(html);
  return performance.now() - start;
}

function expectLinearGrowth(name: string, small: string, large: string): void {
  const smallTimes: number[] = [];
  const largeTimes: number[] = [];
  for (let round = 0; round < 3; round += 1) {
    smallTimes.push(measure(small));
    largeTimes.push(measure(large));
  }
  const smallMs = Math.min(...smallTimes);
  const largeMs = Math.min(...largeTimes);
  const ratio = largeMs / smallMs;
  console.info('%s, 200 KB/2 MB: %s/%s ms (×%s)', name, smallMs.toFixed(3), largeMs.toFixed(3), ratio.toFixed(2));
  expect(largeMs).toBeLessThanOrEqual(10_000);
  expect(ratio).toBeLessThanOrEqual(25);
}

describe('rendimiento de htmlToText', () => {
  it.each(content)('escala de 200 KB a 2 MB con %s', (name, input) => {
    expectLinearGrowth(name, input(SMALL), input(LARGE));
  });

  it.each([
    ['scripts cerrados y uno sin cierre', (size: number) => {
      const script = '<script>x</script>';
      const count = Math.floor((size - '<script>'.length) / script.length);
      return [(script.repeat(count) + '<script>').padEnd(size), ''] as const;
    }],
    ['< seguido de espacios', (size: number) => ['<'.padEnd(size), '<'] as const],
    ['<br seguido de espacios sin >', (size: number) => ['<br'.padEnd(size), ''] as const],
    ['entidad numérica larga', (size: number) => ['A &#'.padEnd(size - 3, '9') + '; B', 'A B'] as const],
    ['entidad numérica larga sin punto y coma', (size: number) => {
      const html = '&#'.padEnd(size, '9');
      return [html, html] as const;
    }],
  ] as const)('conserva el resultado al escalar de 200 KB a 2 MB con %s', (name, input) => {
    const [small] = input(SMALL);
    const [large, expected] = input(LARGE);
    const result = htmlToText(large);
    expect(result).toBe(expected);
    expectLinearGrowth(name, small, large);
  });
});
