import { describe, expect, it } from 'vitest';
import type { Passphrase } from '../contracts';
import { createKeyring } from '../identity/keyring';
import { FakeGithub, textOf } from './fake-github';
import { GithubStore, gitBlobEtag, type HttpClient } from './github-store';
import { deriveSyncKeys } from './keys';
import { SealedStore, createSealedMirror, openSealedMirror } from './sealed-store';
import { Device, enc, manifest, randomScenario } from './testing';

const PASS = 'una frase larga, solo para las pruebas' as Passphrase;
const store = (gh: FakeGithub, extra: { http?: HttpClient; log?: (e: { host: string; ok: boolean }) => void } = {}) =>
  new GithubStore({ owner: 'persona', repo: 'mi-feed', token: gh.token, http: extra.http ?? gh.http, ...(extra.log ? { log: extra.log as never } : {}) });

describe('almacén de GitHub', () => {
  it('lee, lista y busca la huella de lo que ya hay', async () => {
    const gh = new FakeGithub();
    gh.pushFrom({ 'a/uno.txt': 'uno', 'b/dos.txt': 'dos' });
    const s = store(gh);
    expect(textOf((await s.read('a/uno.txt'))!)).toBe('uno');
    expect(await s.read('nada.txt')).toBeNull();
    expect((await s.stat('b/dos.txt'))?.etag).toBe(gitBlobEtag(enc('dos')));
    expect(await s.stat('a')).toBeNull(); // una carpeta no es un archivo
    const paths: string[] = [];
    for await (const e of s.list('a/')) paths.push(e.path);
    expect(paths).toEqual(['a/uno.txt']);
  });

  it('un lote es un solo commit, y escribir lo mismo no crea otro', async () => {
    const gh = new FakeGithub();
    const s = store(gh);
    const start = gh.commitCount();
    const r = await s.apply([
      { op: 'put', path: 'a.txt', data: enc('uno') },
      { op: 'put', path: 'dir/b.txt', data: enc('dos') },
    ], 'sync');
    expect(r.failed).toBeUndefined();
    expect(gh.commitCount()).toBe(start + 1);
    expect(textOf(gh.files().get('dir/b.txt'))).toBe('dos');
    await s.apply([{ op: 'put', path: 'a.txt', data: enc('uno') }]);
    expect(gh.commitCount()).toBe(start + 1);
    await s.apply([{ op: 'delete', path: 'a.txt' }]);
    expect(gh.files().has('a.txt')).toBe(false);
    expect(gh.commitCount()).toBe(start + 2);
  });

  it('con ifMatch erróneo no entra nada del lote', async () => {
    const gh = new FakeGithub();
    const s = store(gh);
    await s.apply([{ op: 'put', path: 'a.txt', data: enc('uno') }]);
    const start = gh.commitCount();
    const r = await s.apply([
      { op: 'put', path: 'b.txt', data: enc('dos') },
      { op: 'put', path: 'a.txt', data: enc('tres'), ifMatch: gitBlobEtag(enc('otra cosa')) },
    ]);
    expect(r.failed?.code).toBe('conflict');
    expect(gh.commitCount()).toBe(start);
    expect(gh.files().has('b.txt')).toBe(false);
    expect((await s.apply([{ op: 'put', path: 'a.txt', data: enc('x'), ifMatch: null }])).failed?.code).toBe('conflict');
    expect((await s.apply([{ op: 'put', path: 'a.txt', data: enc('tres'), ifMatch: gitBlobEtag(enc('uno')) }])).failed).toBeUndefined();
    expect((await s.apply([{ op: 'delete', path: 'no-existe.txt' }])).failed?.code).toBe('not-found');
  });

  it('si otro aparato empuja justo antes de actualizar la rama, es un choque y no se pisa nada', async () => {
    const gh = new FakeGithub();
    const s = store(gh);
    const real = gh.http;
    let pushed = false;
    const racy: HttpClient = async (req) => {
      if (req.method === 'PATCH' && !pushed) {
        pushed = true;
        gh.pushFrom({ 'del-otro.txt': 'otro aparato' });
      }
      return real(req);
    };
    const r = await store(gh, { http: racy }).apply([{ op: 'put', path: 'mio.txt', data: enc('mío') }]);
    expect(r.failed?.code).toBe('conflict');
    expect(gh.files().has('mio.txt')).toBe(false);
    expect(textOf(gh.files().get('del-otro.txt'))).toBe('otro aparato');
    expect((await s.apply([{ op: 'put', path: 'mio.txt', data: enc('mío') }])).failed).toBeUndefined();
  });

  it('cien archivos son unas pocas peticiones, no cien', async () => {
    const gh = new FakeGithub();
    const s = store(gh);
    gh.requests.length = 0;
    await s.apply(Array.from({ length: 100 }, (_, i) => ({ op: 'put' as const, path: `o/${i}.age`, data: enc(`-----BEGIN AGE ENCRYPTED FILE-----\n${i}\n`) })));
    expect(gh.requests.length).toBeLessThanOrEqual(7);
    expect(gh.files().size).toBe(100);
  });

  it('un archivo que no es texto va como objeto aparte y vuelve igual', async () => {
    const gh = new FakeGithub();
    const s = store(gh);
    const bytes = Uint8Array.from({ length: 300 }, (_, i) => (i * 7) % 256);
    await s.apply([{ op: 'put', path: 'medios/foto.bin', data: bytes }]);
    expect(gh.requests.some((r) => r.path === '/git/blobs')).toBe(true);
    expect(await s.read('medios/foto.bin')).toEqual(bytes);
  });

  it('el permiso nunca sale en un mensaje y los fallos tienen su código', async () => {
    const gh = new FakeGithub();
    const bad = new GithubStore({ owner: 'persona', repo: 'mi-feed', token: 'secreto-que-no-debe-salir', http: gh.http });
    const denied = (await bad.apply([{ op: 'put', path: 'a', data: enc('x') }])).failed!;
    expect(denied.code).toBe('denied');
    expect(JSON.stringify(denied)).not.toContain('secreto-que-no-debe-salir');

    const noBranch = (await new GithubStore({ owner: 'p', repo: 'r', branch: 'otra', token: gh.token, http: gh.http }).apply([{ op: 'put', path: 'a', data: enc('x') }])).failed!;
    expect(noBranch.code).toBe('not-found');

    const empty = (await store(new FakeGithub('t', { empty: true })).apply([{ op: 'put', path: 'a', data: enc('x') }])).failed!;
    expect(empty.code).toBe('unsupported');
    expect(empty.message).toMatch(/README/);

    const limited = store(gh, { http: async () => ({ status: 403, headers: { 'x-ratelimit-remaining': '0', 'retry-after': '60' }, body: enc('{"message":"API rate limit exceeded"}') }) });
    const rl = (await limited.apply([{ op: 'put', path: 'a', data: enc('x') }])).failed!;
    expect(rl.code).toBe('rate-limited');
    expect(rl.retryAfterMs).toBe(60_000);

    const forbidden = store(gh, { http: async () => ({ status: 403, headers: {}, body: enc('{"message":"Resource not accessible by personal access token"}') }) });
    expect((await forbidden.apply([{ op: 'put', path: 'a', data: enc('x') }])).failed?.code).toBe('denied');

    const down = store(gh, { http: async () => ({ status: 503, headers: {}, body: new Uint8Array() }) });
    expect((await down.apply([{ op: 'put', path: 'a', data: enc('x') }])).failed?.code).toBe('offline');

    const offline = store(gh, { http: async () => { throw new TypeError('network'); } });
    expect((await offline.apply([{ op: 'put', path: 'a', data: enc('x') }])).failed?.code).toBe('offline');
  });

  it('solo habla con api.github.com y avisa de cada petición, sin datos de la persona', async () => {
    const gh = new FakeGithub();
    const seen: { host: string; ok: boolean }[] = [];
    const urls: string[] = [];
    const s = store(gh, { http: async (req) => (urls.push(req.url), gh.http(req)), log: (e) => seen.push(e) });
    await s.apply([{ op: 'put', path: 'privado/mi-nota.md', data: enc('x') }]);
    expect(urls.every((u) => u.startsWith('https://api.github.com/repos/persona/mi-feed/'))).toBe(true);
    expect(seen.length).toBe(urls.length);
    expect(new Set(seen.map((e) => e.host))).toEqual(new Set(['api.github.com']));
    expect(JSON.stringify(seen)).not.toContain('mi-nota');
  });
});

describe('copia sellada en GitHub: dos aparatos', () => {
  async function setup() {
    const gh = new FakeGithub();
    const { keyring } = await createKeyring({ passphrase: PASS, facetName: 'prueba', now: '2026-12-27T06:00:00.000Z', workFactor: 10 });
    const pcMirror = await createSealedMirror(store(gh), keyring, PASS);
    return { gh, keyring, pcMirror };
  }

  it('GitHub solo guarda nombres opacos y texto cifrado', async () => {
    const { gh, pcMirror } = await setup();
    const pc = new Device('pc');
    await pc.write('profile.json', manifest());
    await pc.write('feed/sources/0190f3a2-7c1d.json', '{"title":"Blog de Ana","url":"https://ejemplo.test/feed.xml"}');
    await pc.write('sediment/0190f3a2/2026-12-01.jsonl', '{"key":"k1","title":"Entrada privada"}\n');
    await pc.sync(pcMirror);
    const files = gh.files();
    for (const path of files.keys()) expect(path, path).toMatch(/^(README\.md|rz-sync\.json|i\.age|o\/[0-9a-f]{2}\/[0-9a-f]{30}\.age)$|^$/);
    const all = [...files].map(([p, b]) => `${p}\n${textOf(b)}`).join('\n');
    for (const secret of ['Blog de Ana', 'ejemplo.test', 'Entrada privada', 'sources', 'sediment', 'feed', '0190f3a2']) expect(all, secret).not.toContain(secret);
  });

  it('el PC sube, el celular (solo con el acceso y la frase) baja, y la siguiente sincronización solo sube lo que cambió', async () => {
    const { gh, pcMirror } = await setup();
    const pc = new Device('pc');
    await pc.write('profile.json', manifest());
    for (let i = 0; i < 5; i += 1) await pc.write(`feed/sources/${i}.json`, `fuente ${i}`);
    await pc.sync(pcMirror);

    const cel = new Device('cel');
    const celMirror = await openSealedMirror(store(gh), PASS);
    await cel.sync(celMirror);
    expect(await cel.text('feed/sources/3.json')).toBe('fuente 3');

    const before = new Map(gh.files());
    await cel.write('feed/sources/3.json', 'fuente 3, editada en el celular');
    await cel.sync(celMirror);
    await pc.sync(pcMirror);
    expect(await pc.text('feed/sources/3.json')).toBe('fuente 3, editada en el celular');
    const changed = [...gh.files()].filter(([p, b]) => before.get(p) === undefined || textOf(before.get(p)) !== textOf(b)).map(([p]) => p);
    expect(changed).toHaveLength(2); // el archivo editado y el índice
    expect(changed).toContain('i.age');
  });

  it('si otro aparato empuja en medio de una sincronización, se reintenta y no se pierde nada', async () => {
    const { gh, keyring, pcMirror } = await setup();
    const pc = new Device('pc');
    await pc.write('profile.json', manifest());
    await pc.sync(pcMirror);
    const cel = new Device('cel');
    const celMirror = await openSealedMirror(store(gh), PASS);
    await cel.sync(celMirror);

    // El celular sube algo justo cuando el PC va a actualizar la rama, una sola vez.
    let interfered = false;
    const real = gh.http;
    const racy: HttpClient = async (req) => {
      if (req.method === 'PATCH' && !interfered) {
        interfered = true;
        await cel.write('feed/sources/del-celular.json', 'del celular');
        await cel.sync(celMirror);
      }
      return real(req);
    };
    const racyMirror = await createSealedMirror(store(gh, { http: racy }), keyring, PASS);
    await pc.write('feed/sources/del-pc.json', 'del PC');
    const run = await pc.sync(racyMirror);
    expect(interfered).toBe(true);
    expect(run.result.error).toBeUndefined();
    expect(await pc.text('feed/sources/del-celular.json')).toBe('del celular');
    await cel.sync(celMirror);
    expect(await cel.text('feed/sources/del-pc.json')).toBe('del PC');
  });

  it('el escenario al azar de dos aparatos da lo mismo contra el GitHub de mentira', async () => {
    for (let seed = 1; seed <= 5; seed += 1) {
      const gh = new FakeGithub();
      const keys = await deriveSyncKeys(new Uint8Array(32).fill(seed));
      await randomScenario(seed, new SealedStore(store(gh), keys), 25);
    }
  });

  it('un repositorio que aún no tiene copia sellada se dice claro', async () => {
    await expect(openSealedMirror(store(new FakeGithub()), PASS)).rejects.toMatchObject({ error: { code: 'not-found' } });
  });
});
