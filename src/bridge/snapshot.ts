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

/**
 * Lo que la app descargaría de esta misma dirección: la página como la entrega el servidor, sin que
 * corra su JavaScript. Se inyecta en la pestaña como `snapshotDocument` (mismas reglas: no usa nada de
 * fuera de la función) y pide la página desde allí, del mismo origen, **sin cookies** (`credentials:
 * 'omit'`): la app tampoco las lleva, y así no se compara contra lo que solo ve la persona con su sesión.
 * Es una aproximación (el servidor puede responder distinto según quién pregunta), por eso la ventana
 * lo presenta como aviso y no como prohibición.
 */
export type RawFetch =
  | { ok: true; html: string }
  | { ok: false; reason: 'too-large' | 'status' | 'not-html' | 'failed' };

export async function fetchRawDocument(max: number): Promise<RawFetch> {
  try {
    const response = await fetch(location.href, { credentials: 'omit', cache: 'no-store', headers: { Accept: 'text/html,application/xhtml+xml' } });
    if (!response.ok) return { ok: false, reason: 'status' };
    if (!/html|xml/i.test(response.headers.get('content-type') ?? '')) return { ok: false, reason: 'not-html' };
    const html = await response.text();
    return html.length > max ? { ok: false, reason: 'too-large' } : { ok: true, html };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
