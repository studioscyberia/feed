import { describe, expect, it, vi } from 'vitest';
import type { FetchRequest } from '../contracts';
import { TransportFailure } from './transport';
import { allowFeedUrl, TauriTransport } from './tauri-transport';

const request = (overrides: Partial<FetchRequest> = {}): FetchRequest => ({
  url: 'https://feeds.example.org/rss.xml',
  maxBytes: 1024,
  timeoutMs: 1000,
  ...overrides,
});

describe('TauriTransport', () => {
  it('solo permite HTTP(S) en direcciones públicas', () => {
    expect(allowFeedUrl(new URL('https://feeds.example.org/rss.xml'))).toBe(true);
    expect(allowFeedUrl(new URL('http://192.168.1.20/feed'))).toBe(false);
    expect(allowFeedUrl(new URL('http://169.254.169.254/metadata'))).toBe(false);
    expect(allowFeedUrl(new URL('http://localhost:8080/feed'))).toBe(false);
    expect(allowFeedUrl(new URL('http://printer.local/feed'))).toBe(false);
    expect(allowFeedUrl(new URL('http://[::1]/feed'))).toBe(false);
    expect(allowFeedUrl(new URL('http://[fe80::1]/feed'))).toBe(false);
    expect(allowFeedUrl(new URL('http://[fc00::1]/feed'))).toBe(false);
    expect(allowFeedUrl(new URL('file:///etc/passwd'))).toBe(false);
  });

  it('envía validadores y devuelve 304 como notModified', async () => {
    let sentHeaders = new Headers();
    const doFetch: typeof import('@tauri-apps/plugin-http').fetch = async (_url, init) => {
      sentHeaders = new Headers(init?.headers);
      return new Response(null, { status: 304, headers: { etag: '"v2"', 'last-modified': 'Mon, 01 Jan 2024 00:00:00 GMT' } });
    };
    const log = vi.fn();
    const transport = new TauriTransport(doFetch, log);

    const response = await transport.fetch(
      request({ conditional: { etag: '"v1"', lastModified: 'Sun, 31 Dec 2023 00:00:00 GMT' } }),
    );

    expect(transport.kind).toBe('collector');
    expect(sentHeaders.get('if-none-match')).toBe('"v1"');
    expect(sentHeaders.get('if-modified-since')).toBe('Sun, 31 Dec 2023 00:00:00 GMT');
    expect(response).toMatchObject({ status: 304, notModified: true, headers: { etag: '"v2"' } });
    expect(response.body).toEqual(new Uint8Array());
    expect(log).toHaveBeenCalledWith({ purpose: 'collect', host: 'feeds.example.org', ok: true, bytesOut: 0 });
  });

  it('bloquea redirecciones a redes privadas y limita el cuerpo por bytes', async () => {
    const privateRedirect: typeof import('@tauri-apps/plugin-http').fetch = async () =>
      new Response(null, { status: 302, headers: { location: 'http://10.0.0.7/feed' } });
    const blocked = new TauriTransport(privateRedirect);
    await expect(blocked.fetch(request())).rejects.toMatchObject({ error: { code: 'blocked' } });

    const largeResponse: typeof import('@tauri-apps/plugin-http').fetch = async () => new Response(new Uint8Array([1, 2, 3]));
    const capped = new TauriTransport(largeResponse);
    await expect(capped.fetch(request({ maxBytes: 2 }))).rejects.toMatchObject({ error: { code: 'too-large' } });
    await expect(capped.fetch(request({ url: 'http://127.0.0.1/feed' }))).rejects.toBeInstanceOf(TransportFailure);
  });

  it('traduce el vencimiento de timeout al código del contrato', async () => {
    const doFetch: typeof import('@tauri-apps/plugin-http').fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('Request cancelled')), { once: true });
      });

    await expect(new TauriTransport(doFetch).fetch(request({ timeoutMs: 5 }))).rejects.toMatchObject({ error: { code: 'timeout' } });
  });
});
