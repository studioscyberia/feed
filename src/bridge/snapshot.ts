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

/**
 * La foto de una página que se acaba de abrir para leerla (capa 6, ADR 0031): espera a que el
 * JavaScript de la página termine de pintar y entonces toma el documento. Se inyecta en la pestaña
 * como `snapshotDocument` (mismas reglas: no usa nada de fuera de la función), y devuelve una promesa.
 *
 * «Terminó de pintar» no se puede saber; se estima:
 * - con `waitFor` (el selector de la entrada de una receta): cuando ya hay algo que lo cumple y el
 *   documento lleva `quietMs` quieto;
 * - sin él: cuando el documento lleva `quietMs` sin cambios.
 * En ambos casos, a los `maxMs` se lee lo que haya: una página lenta da lo que alcanzó a pintar, y la
 * receta o la lectura dirán si es poco. Un selector que el navegador no entiende no se espera.
 */
export function settleAndSnapshot(max: number, waitFor: string | null, quietMs: number, maxMs: number): Promise<Snapshot> {
  return new Promise((resolve) => {
    const started = Date.now();
    let lastChange = started;
    const observer = new MutationObserver(() => {
      lastChange = Date.now();
    });
    observer.observe(document, { childList: true, subtree: true, attributes: true, characterData: true });
    const present = (): boolean => {
      if (!waitFor) return true;
      try {
        return document.querySelector(waitFor) !== null;
      } catch {
        return true;
      }
    };
    const finish = () => {
      observer.disconnect();
      const html = document.documentElement.outerHTML;
      resolve(html.length > max ? { ok: false, reason: 'too-large' } : { ok: true, url: location.href, title: document.title, html });
    };
    const tick = () => {
      const now = Date.now();
      if (now - started >= maxMs || (present() && now - lastChange >= quietMs)) finish();
      else setTimeout(tick, 100);
    };
    setTimeout(tick, 100);
  });
}
