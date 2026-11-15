import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import { MemoryStore, isSafePath, putFile } from './memory';
import { BundleError, DEFAULT_LIMITS, packBundle, unpackBundle } from './bundle';
import { sha256Of } from '../core/canonical';

const enc = (s: string) => new TextEncoder().encode(s);

describe('almacén en memoria (conformidad)', () => {
  it('lee, escribe, lista y borra', async () => {
    const s = new MemoryStore();
    await putFile(s, 'a/uno.txt', 'uno');
    await putFile(s, 'b/dos.txt', 'dos');
    expect(new TextDecoder().decode((await s.read('a/uno.txt'))!)).toBe('uno');
    expect(await s.read('nada')).toBeNull();
    const paths: string[] = [];
    for await (const e of s.list('a/')) paths.push(e.path);
    expect(paths).toEqual(['a/uno.txt']);
    expect((await s.apply([{ op: 'delete', path: 'a/uno.txt' }])).failed).toBeUndefined();
    expect(await s.stat('a/uno.txt')).toBeNull();
  });

  it('escribir con una huella equivocada devuelve conflict y no cambia el archivo', async () => {
    const s = new MemoryStore();
    await putFile(s, 'x.txt', 'original');
    const r = await s.apply([{ op: 'put', path: 'x.txt', data: enc('otro'), ifMatch: sha256Of(enc('no coincide')) }]);
    expect(r.failed?.code).toBe('conflict');
    expect(new TextDecoder().decode((await s.read('x.txt'))!)).toBe('original');
  });

  it('con la huella correcta escribe; con ifMatch null solo crea', async () => {
    const s = new MemoryStore();
    expect((await s.apply([{ op: 'put', path: 'n.txt', data: enc('1'), ifMatch: null }])).failed).toBeUndefined();
    expect((await s.apply([{ op: 'put', path: 'n.txt', data: enc('2'), ifMatch: null }])).failed?.code).toBe('conflict');
    const etag = (await s.stat('n.txt'))!.etag;
    expect((await s.apply([{ op: 'put', path: 'n.txt', data: enc('3'), ifMatch: etag }])).failed).toBeUndefined();
  });

  it('un lote es atómico: si una operación falla, ninguna entra', async () => {
    const s = new MemoryStore();
    const r = await s.apply([
      { op: 'put', path: 'ok.txt', data: enc('ok') },
      { op: 'delete', path: 'no-existe.txt' },
    ]);
    expect(r.failed?.code).toBe('not-found');
    expect(await s.stat('ok.txt')).toBeNull();
  });

  it('rechaza rutas que escapan', async () => {
    expect(isSafePath('../fuera')).toBe(false);
    expect(isSafePath('/abs')).toBe(false);
    expect(isSafePath('a//b')).toBe(false);
    expect(isSafePath('a\\b')).toBe(false);
    expect(isSafePath('a/b.txt')).toBe(true);
    const r = await new MemoryStore().apply([{ op: 'put', path: '../x', data: enc('x') }]);
    expect(r.failed?.code).toBe('denied');
  });
});

describe('maleta', () => {
  async function sample() {
    const s = new MemoryStore();
    await putFile(s, 'profile.json', '{"schema":1}');
    await putFile(s, 'territory/nodes/ab/x.md', '---\n{}\n---\n\ntexto');
    await putFile(s, '.rz/index.json', 'estado local');
    return s;
  }

  it('empacar y desempacar da los mismos archivos, sin .rz/', async () => {
    const s = await sample();
    const { blob, files } = await packBundle(s, '2026-11-15T12:00:00Z');
    expect(files).toBe(2);
    const into = new MemoryStore();
    const r = await unpackBundle(new Uint8Array(await blob.arrayBuffer()), into);
    expect(r.files).toBe(2);
    expect(await into.stat('.rz/index.json')).toBeNull();
    for (const p of ['profile.json', 'territory/nodes/ab/x.md']) expect((await into.stat(p))!.etag).toBe((await s.stat(p))!.etag);
  });

  it('es un ZIP corriente con su cabecera', async () => {
    const { blob } = await packBundle(await sample(), '2026-11-15T12:00:00Z');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect([...bytes.slice(0, 2)]).toEqual([0x50, 0x4b]); // «PK»
  });

  it('dos empaques del mismo perfil dan los mismos bytes', async () => {
    const s = await sample();
    const a = new Uint8Array(await (await packBundle(s, 'T')).blob.arrayBuffer());
    const b = new Uint8Array(await (await packBundle(s, 'T')).blob.arrayBuffer());
    expect(a).toEqual(b);
  });

  const zip = (files: Record<string, string>, header = true) =>
    zipSync({
      ...Object.fromEntries(Object.entries(files).map(([k, v]) => [k, enc(v)])),
      ...(header ? { 'bundle.json': enc(JSON.stringify({ format: 'rz-bundle', schema: 1, sealed: false, created: 'x', parts: [] })) } : {}),
    });

  it('rechaza rutas que salen de la carpeta, sin escribir nada', async () => {
    const into = new MemoryStore();
    await expect(unpackBundle(zip({ '../escape.txt': 'x', 'ok.txt': 'ok' }), into)).rejects.toMatchObject({ code: 'bad-path' });
    expect(await into.stat('ok.txt')).toBeNull();
  });

  it('rechaza demasiados archivos y archivos enormes', async () => {
    await expect(unpackBundle(zip({ a: '1', b: '2', c: '3' }), new MemoryStore(), { ...DEFAULT_LIMITS, maxFiles: 2 })).rejects.toMatchObject({ code: 'too-many-files' });
    await expect(unpackBundle(zip({ a: 'x'.repeat(2000) }), new MemoryStore(), { ...DEFAULT_LIMITS, maxFileBytes: 1000 })).rejects.toMatchObject({ code: 'too-large' });
  });

  it('una bomba ZIP no se expande: el límite se aplica antes de descomprimir', async () => {
    const bomb = zip({ 'grande.txt': 'a'.repeat(5_000_000) });
    expect(bomb.length).toBeLessThan(50_000);
    await expect(unpackBundle(bomb, new MemoryStore(), { ...DEFAULT_LIMITS, maxFileBytes: 1_000_000 })).rejects.toBeInstanceOf(BundleError);
  });

  it('rechaza lo que no es una maleta y las de una versión más nueva', async () => {
    await expect(unpackBundle(zip({ 'a.txt': 'x' }, false), new MemoryStore())).rejects.toMatchObject({ code: 'corrupt' });
    const future = zipSync({ 'bundle.json': enc(JSON.stringify({ format: 'rz-bundle', schema: 99, sealed: false, created: 'x', parts: [] })) });
    await expect(unpackBundle(future, new MemoryStore())).rejects.toMatchObject({ code: 'unknown-schema' });
    await expect(unpackBundle(enc('no soy un zip'), new MemoryStore())).rejects.toBeDefined();
  });
});
