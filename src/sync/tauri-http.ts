/**
 * El cliente HTTP nativo para el espejo de GitHub (D96): el plugin HTTP de Tauri, el mismo que usa
 * el recolector, así que no depende de CORS ni de la política de la página y sirve igual en el
 * escritorio y en Android. El permiso de GitHub solo sale hacia `api.github.com`.
 */
import { fetch as pluginFetch } from '@tauri-apps/plugin-http';
import type { HttpClient, HttpResponse } from './github-store';

const TIMEOUT_MS = 30_000;
const MAX_BODY_BYTES = 120_000_000;

export function tauriHttpClient(doFetch: typeof pluginFetch = pluginFetch): HttpClient {
  return async (req) => {
    if (new URL(req.url).host !== 'api.github.com') throw new Error('Solo se habla con api.github.com.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      // Sin redirecciones: el permiso no debe seguir a otro servidor.
      const res = await doFetch(req.url, { method: req.method, headers: req.headers, ...(req.body === undefined ? {} : { body: req.body }), signal: controller.signal, connectTimeout: TIMEOUT_MS, maxRedirections: 0 });
      const headers: HttpResponse['headers'] = {};
      res.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      const body = new Uint8Array(await res.arrayBuffer());
      if (body.length > MAX_BODY_BYTES) throw new Error('La respuesta de GitHub es demasiado grande.');
      return { status: res.status, headers, body };
    } finally {
      clearTimeout(timer);
    }
  };
}
