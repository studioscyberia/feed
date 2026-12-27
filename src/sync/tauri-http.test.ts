import { describe, expect, it } from 'vitest';
import { tauriHttpClient } from './tauri-http';

describe('cliente HTTP nativo', () => {
  it('manda el permiso solo a api.github.com, sin seguir redirecciones, y devuelve los encabezados en minúsculas', async () => {
    let seen: { url: string; init: Record<string, unknown> } | undefined;
    const http = tauriHttpClient((async (url: string, init: Record<string, unknown>) => {
      seen = { url, init };
      return new Response('{"ok":true}', { status: 201, headers: { 'X-RateLimit-Remaining': '42' } });
    }) as never);
    const r = await http({ method: 'POST', url: 'https://api.github.com/repos/a/b/git/blobs', headers: { Authorization: 'Bearer t' }, body: '{}' });
    expect(r.status).toBe(201);
    expect(r.headers['x-ratelimit-remaining']).toBe('42');
    expect(new TextDecoder().decode(r.body)).toBe('{"ok":true}');
    expect(seen?.init.maxRedirections).toBe(0);
  });

  it('se niega a mandar el permiso a otro servidor', async () => {
    const http = tauriHttpClient((async () => new Response('')) as never);
    await expect(http({ method: 'GET', url: 'https://ejemplo.test/x', headers: { Authorization: 'Bearer t' } })).rejects.toThrow(/api\.github\.com/);
  });
});
