/**
 * Lo que la ventana de las recetas toma de la pestaña (ADR 0030): la página como la ve el navegador
 * (con lo que escribió su JavaScript) y, aparte, como la descargaría la app. Las dos se piden con
 * `scripting.executeScript`, que solo funciona porque la persona pulsó el icono (`activeTab`).
 */
import { MAX_OFFER_BYTES } from '../bridge/protocol';
import { fetchRawDocument, snapshotDocument, type RawFetch, type Snapshot } from '../bridge/snapshot';

/** Corre una función dentro de la pestaña y devuelve lo que contestó; nada si el navegador no lo permitió. */
export type InjectApi = <Result>(tabId: number, func: (max: number) => Result | Promise<Result>, max: number) => Promise<Result | undefined>;

export type Capture =
  | { ok: true; url: string; title: string; html: string; raw: RawFetch }
  | { ok: false; reason: 'unreadable' | 'too-large' };

export async function capturePage(inject: InjectApi, tabId: number): Promise<Capture> {
  const [snapshot, raw] = await Promise.all([
    inject<Snapshot>(tabId, snapshotDocument, MAX_OFFER_BYTES),
    inject<RawFetch>(tabId, fetchRawDocument, MAX_OFFER_BYTES),
  ]);
  if (!snapshot) return { ok: false, reason: 'unreadable' };
  if (!snapshot.ok) return { ok: false, reason: 'too-large' };
  // El tope en bytes (no en caracteres): una página en español pasa de los 2 MB de bytes antes que de caracteres.
  if (new TextEncoder().encode(snapshot.html).byteLength > MAX_OFFER_BYTES) return { ok: false, reason: 'too-large' };
  return { ok: true, url: snapshot.url, title: snapshot.title, html: snapshot.html, raw: raw ?? { ok: false, reason: 'failed' } };
}
