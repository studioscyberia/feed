/**
 * La ventana de la extensión le habla a la app de escritorio (D123, ADR 0032). La app no es una pestaña:
 * escucha en una puerta local (`src-tauri/src/extension_server.rs`) y la extensión llama a ella con `fetch`.
 * El permiso de red a `127.0.0.1` ya lo tiene la extensión (`LOCAL_PATTERNS`); no hace falta ninguno nuevo.
 *
 * Dos llamadas, siempre POST (el navegador pone el `Origin` de la extensión y ninguna página puede cambiarlo):
 * - `/hola`: ¿quién escucha en este puerto? Solo se manda la oferta a quien contesta que es la app.
 * - `/oferta`: la oferta, en JSON. Contesta lo mismo que una pestaña (`BridgeAnswer`).
 */

/** Cuánto se espera a que alguien conteste a `/hola`: en este equipo, un puerto sin nadie falla al instante. */
export const HELLO_TIMEOUT_MS = 1000;
/** Cuánto se espera la respuesta a una oferta: la app espera 2 s a su ventana, y esto la deja holgada. */
export const OFFER_TIMEOUT_MS = 6000;

export type DesktopPath = '/hola' | '/oferta';

/** Hace la llamada y devuelve el JSON que contestó la app. Falla si nadie contesta o contesta con un error. */
export async function askDesktop(fetcher: typeof fetch, port: number, path: DesktopPath, body: string): Promise<unknown> {
  const response = await fetcher(`http://127.0.0.1:${port}${path}`, {
    method: 'POST',
    body,
    // `text/plain` es una petición simple: el navegador no hace una consulta previa (preflight) que la app no atiende.
    headers: { 'content-type': 'text/plain;charset=UTF-8' },
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(path === '/hola' ? HELLO_TIMEOUT_MS : OFFER_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`La app contestó ${response.status}`);
  return response.json();
}
