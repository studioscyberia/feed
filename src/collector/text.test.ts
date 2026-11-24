import { describe, expect, it } from 'vitest';
import { htmlToText } from './text';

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
    ['a</P   >b< /div >c', 'a\nb\nc'],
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
    ['a < b > c', 'a c'],
    ['a <i', 'a <i'],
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

  it.each(['<script ', '<style ', '<!--'])('descarta el resto desde %j cuando falta el cierre', (opening) => {
    expect(htmlToText('principio ' + opening + 'sin cierre <p>ni texto</p>')).toBe('principio');
  });

  it('descarta un bloque sin cierre después de una etiqueta incompleta', () => {
    expect(htmlToText('a < b <script <p>visible</p>')).toBe('a < b');
  });
});

const MB = 2_000_000;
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
  ...pathologicalBlocks.map(([name, unit]) => [name, () => repeatTo(unit, MB)] as const),
  ['100.000 párrafos anidados', () => '<p>'.repeat(100_000) + 'texto'.padEnd(MB - 600_000) + '</p>'.repeat(100_000)],
  ['texto normal', () => repeatTo('Texto llano con palabras y saltos.\n', MB)],
] as const;

function measure(html: string): number {
  const start = performance.now();
  htmlToText(html);
  return performance.now() - start;
}

describe('rendimiento de htmlToText', () => {
  it.each(content)('procesa 2 MB de %s en menos de 2 s', (name, input) => {
    const ms = measure(input());
    console.info('%s, 2 MB: %s ms', name, ms.toFixed(2));
    expect(ms).toBeLessThan(2000);
  });

  it.each(pathologicalBlocks)('escala de 50 a 200 KB con %s', (name, unit) => {
    const inputs = [50_000, 100_000, 200_000].map((size) => repeatTo(unit, size));
    for (const html of inputs) measure(html);
    const samples = inputs.map((): number[] => []);
    // Intercala tamaños para que la carga de otros procesos afecte a todas las muestras.
    for (let round = 0; round < 9; round += 1) {
      inputs.forEach((_, index) => {
        const sample = (index + round) % inputs.length;
        samples[sample]!.push(measure(inputs[sample]!));
      });
    }
    const [small, middle, large] = samples.map((times) => times.sort((a, b) => a - b)[4]!) as [number, number, number];
    const ratio = large / small;
    console.info('%s, 50/100/200 KB: %s/%s/%s ms (×%s entre extremos)',
      name, small.toFixed(3), middle.toFixed(3), large.toFixed(3), ratio.toFixed(2));
    expect(ratio).toBeLessThan(8);
  }, 30_000);
});
