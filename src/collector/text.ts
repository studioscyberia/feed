/**
 * Texto llano a partir de HTML ajeno. El sedimento solo guarda texto: nada de lo que viene de
 * una fuente llega al navegador como marcado (regla de seguridad 1: nada ajeno se inserta sin sanear).
 * Aquí no se "sanea" HTML: se descarta todo el marcado y se queda el texto.
 */

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', iquest: '¿', iexcl: '¡',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', copy: '©',
};
const ENTITIES = /&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi;

export function decodeEntities(s: string): string {
  return s.replace(ENTITIES, decodeEntity);
}

function decodeEntity(whole: string, name: string): string {
  if (name.startsWith('#')) {
    const code = name[1]?.toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
  }
  return Object.hasOwn(NAMED, name) ? NAMED[name]! : whole;
}

export function htmlToText(html: string): string {
  return scanText(html, false);
}

export function titleToText(raw: string): string {
  return scanText(raw.slice(0, 2_000), true);
}

function scanText(html: string, lenient: boolean): string {
  const tokens = /[^ \t\f\v\u00a0\n<>&"']+|[ \t\f\v\u00a0]+|\n+|[<>&"']/y;
  const horizontal = /^[ \t\f\v\u00a0]/;
  const tagInitial = /^[a-z!?/]/i;
  const blockInitial = /^[sioe]$/i;
  const breakInitial = /^[\s/b]$/i;
  const opening = /<(script|style|iframe|object|embed)/iy;
  const blockBoundary = /^(?:[\s/>]|$)/;
  const lineBreak = /<\s*(?:br|\/p|\/div|\/li|\/h[1-6]|\/blockquote)\s*\/?>/iy;
  const entity = new RegExp(ENTITIES.source, 'iy');
  const withoutEnd = new Set<string>();
  const parts: string[] = [];
  let separator = '';
  let tagOutput = -1;
  let tagSeparator = '';
  let insideTag = false;
  let quote = '';
  let cursor = 0;

  while (cursor < html.length) {
    tokens.lastIndex = cursor;
    let part = tokens.exec(html)![0];
    const start = cursor;
    cursor = tokens.lastIndex;

    if (part === '<') {
      const next = html[cursor] ?? '';
      const opensTag = tagInitial.test(next);
      opening.lastIndex = start;
      const block = blockInitial.test(next) ? opening.exec(html) : null;
      const comment = next === '!' && html.startsWith('<!--', start);
      const name = comment ? '!--' : block?.[1]?.toLowerCase();
      if (name) {
        // Cada clase de bloque sin cierre se busca hasta el final una sola vez.
        let end = -1;
        if (!withoutEnd.has(name)) {
          if (comment) {
            const close = html.indexOf('-->', start + 4);
            if (close !== -1) end = close + 3;
          } else {
            const close = new RegExp('</' + name + '\\s*>', 'gi');
            close.lastIndex = opening.lastIndex;
            if (close.test(html)) end = close.lastIndex;
          }
          if (end === -1) withoutEnd.add(name);
        }
        if (end !== -1) {
          if (quote && html.slice(start, end).includes(quote)) {
            quote = '';
            insideTag = false;
          }
          cursor = end;
          separator ||= ' ';
          continue;
        }
        const unfinished = (name === 'script' || name === 'style')
          && blockBoundary.test(html[opening.lastIndex] ?? '');
        if (!quote) {
          if (!lenient && (comment || unfinished)) break;
          if (comment) {
            // En un título, un «>» suelto tampoco cierra el comentario literal.
            if (separator) parts.push(separator);
            parts.push('<!--');
            separator = '';
            cursor = start + 4;
            continue;
          }
        }
      }

      lineBreak.lastIndex = start;
      if ((opensTag || lenient) && breakInitial.test(next) && lineBreak.test(html)) {
        cursor = lineBreak.lastIndex;
        part = '\n';
      } else if (opensTag || lenient || insideTag) {
        insideTag ||= opensTag;
        if (tagOutput === -1) {
          // Guarda desde dónde se descarta el marcado al encontrar «>» o al terminar el HTML.
          tagOutput = parts.length;
          tagSeparator = separator;
        }
      }
    } else if (part === '>') {
      // Un «>» entre comillas sí corta el texto descartado, pero no cierra el atributo.
      if (!quote) insideTag = false;
      if (tagOutput !== -1) {
        parts.length = tagOutput;
        tagOutput = -1;
        separator = tagSeparator || ' ';
        continue;
      }
    } else if (insideTag && (part === '"' || part === "'")) {
      if (!quote) quote = part;
      else if (quote === part) quote = '';
    } else if (part === '&') {
      entity.lastIndex = start;
      const match = entity.exec(html);
      if (match) {
        cursor = entity.lastIndex;
        part = decodeEntity(match[0], match[1]!);
      }
    }

    if (horizontal.test(part)) {
      separator ||= ' ';
    } else if (part[0] === '\n') {
      separator = separator.startsWith('\n') || part.length > 1 ? '\n\n' : '\n';
    } else {
      if (separator) parts.push(separator);
      parts.push(part);
      separator = '';
    }
  }
  if (!lenient && tagOutput !== -1) parts.length = tagOutput;
  return parts.join('').trim();
}

export function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}
