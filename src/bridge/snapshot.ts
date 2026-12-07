/**
 * La foto de la pestaña. `snapshotDocument` se inyecta en la página con `scripting.executeScript`:
 * el navegador la copia como texto y la corre allí, así que **no puede usar nada de fuera de ella**
 * (ni imports ni constantes del módulo). Recibe el tope como argumento por eso.
 *
 * Lee el documento tal como está ahora, con lo que escribió el JavaScript de la página: es la gracia
 * de leer desde el navegador de la persona y no desde un servidor.
 */
export type Snapshot =
  | { ok: true; url: string; title: string; html: string }
  | { ok: false; reason: 'too-large' };

export function snapshotDocument(max: number): Snapshot {
  const html = document.documentElement.outerHTML;
  // Cada carácter ocupa al menos un byte: pasado el tope en caracteres ya no cabe. La cuenta en bytes la repite quien recibe.
  if (html.length > max) return { ok: false, reason: 'too-large' };
  return { ok: true, url: location.href, title: document.title, html };
}
