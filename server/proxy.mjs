// Recolector local (ADR 0007, transporte `collector`): hace por la persona la petición que el
// navegador no puede (CORS). Solo atiende a la propia app: si otra página intentara usarlo,
// el navegador manda `Sec-Fetch-Site: cross-site` y se rechaza; y se exige que el Host sea local
// para impedir el "DNS rebinding". No guarda nada y no tiene la llave de nadie (D62).

const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 15_000;

/** @param {import('node:http').IncomingMessage} req */
export function isLocalRequest(req) {
  const host = String(req.headers.host ?? '');
  const hostOk = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const site = req.headers['sec-fetch-site'];
  const siteOk = site === undefined || site === 'same-origin' || site === 'none';
  return hostOk && siteOk;
}

function fail(res, status, code, message) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify({ code, message }));
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
export async function fetchHandler(req, res) {
  if (!isLocalRequest(req)) return fail(res, 403, 'blocked', 'Solo la propia app puede usar este recolector.');
  const params = new URL(req.url ?? '/', 'http://local').searchParams;
  let target;
  try {
    target = new URL(params.get('url') ?? '');
  } catch {
    return fail(res, 400, 'unavailable', 'La dirección no es válida.');
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return fail(res, 400, 'unavailable', 'Solo se aceptan direcciones http o https.');
  }
  const headers = { 'user-agent': 'feed-rizomatico-collector/0.0', accept: 'application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, */*;q=0.5' };
  const etag = params.get('etag');
  const lastModified = params.get('lastModified');
  if (etag) headers['if-none-match'] = etag;
  if (lastModified) headers['if-modified-since'] = lastModified;
  const maxBytes = Math.min(Number(params.get('maxBytes')) || MAX_BYTES, MAX_BYTES);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.min(Number(params.get('timeoutMs')) || TIMEOUT_MS, TIMEOUT_MS));
  try {
    const upstream = await fetch(target, { headers, signal: ctrl.signal, redirect: 'follow' });
    const chunks = [];
    let total = 0;
    let tooLarge = false;
    if (upstream.body) {
      try {
        for await (const chunk of upstream.body) {
          total += chunk.length;
          if (total > maxBytes) {
            tooLarge = true;
            ctrl.abort(); // deja de descargar: no se acumula lo que sobra
            break;
          }
          chunks.push(chunk);
        }
      } catch (err) {
        if (!tooLarge) throw err;
      }
    }
    if (tooLarge) return fail(res, 413, 'too-large', 'La respuesta es demasiado grande.');
    res.statusCode = 200;
    res.setHeader('cache-control', 'no-store');
    res.setHeader('content-type', 'application/octet-stream');
    res.setHeader('x-rz-status', String(upstream.status));
    res.setHeader('x-rz-final-url', encodeURIComponent(upstream.url));
    res.setHeader('x-rz-content-type', encodeURIComponent(upstream.headers.get('content-type') ?? ''));
    const e = upstream.headers.get('etag');
    const m = upstream.headers.get('last-modified');
    if (e) res.setHeader('x-rz-etag', encodeURIComponent(e));
    if (m) res.setHeader('x-rz-last-modified', encodeURIComponent(m));
    res.end(Buffer.concat(chunks));
  } catch (err) {
    if (res.headersSent) return;
    const timedOut = err && err.name === 'AbortError';
    fail(res, 502, timedOut ? 'timeout' : 'offline', timedOut ? 'La fuente tardó demasiado.' : 'No se pudo llegar a la fuente.');
  } finally {
    clearTimeout(timer);
  }
}
