/**
 * Unir archivos de líneas (ADR 0008, 0028): sedimento (`sediment/<fuente>/<día>.jsonl`), actos
 * (`feed/acts/<mes>.jsonl`) y humus (`humus/<año>.jsonl`). Cada línea es un JSON. Cuando dos
 * aparatos escribieron en el mismo archivo, el resultado es la unión de las líneas de ambos,
 * sin repetir las que tienen la misma clave.
 *
 * La unión es **conmutativa, idempotente y asociativa**: unir A con B da lo mismo que unir B con A,
 * unir algo consigo mismo no cambia nada, y no importa el orden en que se unan tres copias. Es lo
 * que permite que dos aparatos lleguen al mismo resultado sin ponerse de acuerdo antes.
 */

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/** ¿Este archivo se une por líneas? Solo los de líneas conocidas; cualquier otro conserva las dos versiones. */
export function isLinesFile(path: string): boolean {
  return /^sediment\/.+\.jsonl$/.test(path) || /^feed\/acts\/.+\.jsonl$/.test(path) || /^humus\/.+\.jsonl$/.test(path);
}

function parsed(line: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(line);
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * La identidad de una línea. Un ítem de sedimento trae `key` (estable por fuente: es lo que evita
 * duplicados). Una línea sin `key` (un acto, una línea dañada) es idéntica solo a sí misma: así
 * nunca se descarta algo que no se entiende.
 */
export function lineKey(line: string): string {
  const key = parsed(line)?.key;
  return typeof key === 'string' ? `key:${key}` : `raw:${line}`;
}

/** Con qué se ordena el resultado: cuándo se recolectó o se hizo el acto; sin fecha, al principio. */
function lineTime(line: string): string {
  const value = parsed(line);
  const t = value?.retrieved ?? value?.at;
  return typeof t === 'string' ? t : '';
}

/**
 * TODO(human): cuando las dos copias tienen una línea con la misma clave pero distinto contenido
 * (por ejemplo, una trae la miniatura que la otra aún no completó), ¿cuál se queda?
 * Esta versión conserva la recolectada más tarde y, si empatan, la más larga (más datos).
 * Otras opciones: unir los campos de las dos (la miniatura de una y el resumen de la otra), o
 * quedarse siempre con la que ya estaba en este aparato.
 * No hace falta que sea simétrica: `mergeLines` siempre te las da en el mismo orden (la menor
 * primero), así que tu elección no puede romper que los dos aparatos converjan.
 */
export function pickLine(a: string, b: string): string {
  const ta = lineTime(a);
  const tb = lineTime(b);
  if (ta !== tb) return ta > tb ? a : b;
  if (a.length !== b.length) return a.length > b.length ? a : b;
  return a;
}

function linesOf(bytes: Uint8Array): string[] {
  return decoder
    .decode(bytes)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim() !== '');
}

/** Une dos archivos de líneas. El resultado no depende de cuál va primero. */
export function mergeLines(a: Uint8Array, b: Uint8Array): Uint8Array {
  const byKey = new Map<string, string>();
  for (const line of [...linesOf(a), ...linesOf(b)]) {
    const key = lineKey(line);
    const have = byKey.get(key);
    if (have === undefined || have === line) {
      byKey.set(key, line);
      continue;
    }
    // Siempre en el mismo orden, para que el orden de las dos copias no cambie el resultado.
    const [low, high] = have < line ? [have, line] : [line, have];
    byKey.set(key, pickLine(low, high));
  }
  const merged = [...byKey.entries()]
    .map(([key, line]) => ({ key, line, time: lineTime(line) }))
    .sort((x, y) => (x.time === y.time ? (x.key < y.key ? -1 : x.key > y.key ? 1 : 0) : x.time < y.time ? -1 : 1))
    .map((x) => x.line);
  return encoder.encode(merged.length ? `${merged.join('\n')}\n` : '');
}
