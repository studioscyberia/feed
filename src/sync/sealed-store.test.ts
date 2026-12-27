import { Decrypter, Encrypter, armor, generateIdentity, identityToRecipient } from 'age-encryption';
import { describe, expect, it } from 'vitest';
import type { Passphrase, Store } from '../contracts';
import { sha256Of } from '../core/canonical';
import { WrongPassphraseError, createKeyring } from '../identity/keyring';
import { MemoryStore, putFile } from '../stores/memory';
import { deriveSyncKeys } from './keys';
import { StoreFailure } from './errors';
import { SealedStore, createSealedMirror, objectName, openSealedMirror } from './sealed-store';
import { Device, enc, manifest, randomScenario } from './testing';

const PASS = 'una frase larga, solo para las pruebas' as Passphrase;
const NOW = '2026-12-27T06:00:00.000Z';
const dec = (b: Uint8Array | null) => (b ? new TextDecoder().decode(b) : null);

async function mirror(passphrase = PASS) {
  const { keyring, seed } = await createKeyring({ passphrase, facetName: 'prueba', now: NOW, workFactor: 10 });
  const inner = new MemoryStore();
  const sealed = await createSealedMirror(inner, keyring, passphrase);
  return { keyring, seed, inner, sealed };
}

async function innerFiles(inner: Store): Promise<Record<string, Uint8Array>> {
  const out: Record<string, Uint8Array> = {};
  for await (const e of inner.list('')) out[e.path] = (await inner.read(e.path))!;
  return out;
}

describe('espejo sellado: se usa como cualquier almacén', () => {
  it('escribe, lee, lista, busca por huella y borra', async () => {
    const { sealed } = await mirror();
    await putFile(sealed, 'feed/sources/a.json', 'fuente A');
    await putFile(sealed, 'territory/nodes/ab/x.md', 'nodo X');
    expect(dec(await sealed.read('feed/sources/a.json'))).toBe('fuente A');
    expect(await sealed.read('no/existe')).toBeNull();
    const listed: string[] = [];
    for await (const e of sealed.list('feed/')) listed.push(e.path);
    expect(listed).toEqual(['feed/sources/a.json']);
    expect((await sealed.stat('territory/nodes/ab/x.md'))?.etag).toBe(sha256Of(enc('nodo X')));
    expect((await sealed.apply([{ op: 'delete', path: 'feed/sources/a.json' }])).failed).toBeUndefined();
    expect(await sealed.read('feed/sources/a.json')).toBeNull();
  });

  it('respeta ifMatch y un lote que falla no deja nada a medias', async () => {
    const { sealed, inner } = await mirror();
    await putFile(sealed, 'a.json', 'uno');
    const before = await innerFiles(inner);
    const r = await sealed.apply([
      { op: 'put', path: 'b.json', data: enc('dos') },
      { op: 'put', path: 'a.json', data: enc('tres'), ifMatch: sha256Of(enc('otra cosa')) },
    ]);
    expect(r.failed?.code).toBe('conflict');
    expect(await sealed.read('b.json')).toBeNull();
    expect(Object.keys(await innerFiles(inner))).toEqual(Object.keys(before));
    expect((await sealed.apply([{ op: 'put', path: 'a.json', data: enc('x'), ifMatch: null }])).failed?.code).toBe('conflict');
  });

  it('borrar y volver a escribir una ruta en el mismo lote la deja leíble', async () => {
    const { sealed } = await mirror();
    await putFile(sealed, 'a.json', 'uno');
    await sealed.apply([
      { op: 'delete', path: 'a.json' },
      { op: 'put', path: 'a.json', data: enc('dos') },
    ]);
    expect(dec(await sealed.read('a.json'))).toBe('dos');
  });

  it('borrar un archivo borra su objeto del espejo', async () => {
    const { sealed, inner } = await mirror();
    await putFile(sealed, 'a.json', 'uno');
    const withFile = Object.keys(await innerFiles(inner)).length;
    await sealed.apply([{ op: 'delete', path: 'a.json' }]);
    expect(Object.keys(await innerFiles(inner)).length).toBe(withFile - 1);
  });
});

describe('espejo sellado: lo que ve quien guarda los bytes', () => {
  it('solo nombres opacos y contenido cifrado: ninguna fuente, título ni ruta', async () => {
    const { sealed, inner } = await mirror();
    await putFile(sealed, 'feed/sources/0190f3a2-7c1d-7a11-9c3e-5b2d8e4f6a01.json', '{"title":"Blog de Ana","url":"https://ejemplo.test/feed.xml"}');
    await putFile(sealed, 'territory/nodes/01/0190f3a2.md', '---\n{"title":"Mi nota secreta"}\n---\n\nTexto privado');
    await putFile(sealed, 'sediment/0190f3a2/2026-12-01.jsonl', '{"key":"k1","title":"Entrada privada"}\n');
    const files = await innerFiles(inner);
    for (const path of Object.keys(files)) expect(path, path).toMatch(/^(rz-sync\.json|i\.age|o\/[0-9a-f]{2}\/[0-9a-f]{30}\.age)$/);
    const everything = Object.entries(files).map(([p, b]) => `${p}\n${new TextDecoder('latin1').decode(b)}`).join('\n');
    for (const secret of ['Blog de Ana', 'ejemplo.test', 'Mi nota secreta', 'Texto privado', 'Entrada privada', 'sources', 'sediment', 'territory', '0190f3a2', 'feed']) {
      expect(everything, secret).not.toContain(secret);
    }
  });

  it('la llave pública no se publica, ni la identidad', async () => {
    const { seed, inner } = await mirror();
    const keys = await deriveSyncKeys(seed);
    const boot = dec((await inner.read('rz-sync.json'))!)!;
    expect(boot).not.toContain(keys.recipient);
    expect(boot).not.toContain(keys.identity);
    expect(JSON.parse(boot).sealedSeed.format).toBe('age');
  });

  it('la misma ruta tiene siempre el mismo nombre; otra semilla, otro nombre', async () => {
    const a = await deriveSyncKeys(new Uint8Array(32).fill(1));
    const b = await deriveSyncKeys(new Uint8Array(32).fill(2));
    expect(objectName(a.nameKey, 'feed/sources/x.json')).toBe(objectName(a.nameKey, 'feed/sources/x.json'));
    expect(objectName(a.nameKey, 'feed/sources/x.json')).not.toBe(objectName(b.nameKey, 'feed/sources/x.json'));
    expect(objectName(a.nameKey, 'feed/sources/x.json')).not.toBe(objectName(a.nameKey, 'feed/sources/y.json'));
  });

  it('un archivo se abre con cualquier herramienta age y la identidad, sin esta app (éxodo)', async () => {
    const { sealed, inner, seed } = await mirror();
    await putFile(sealed, 'territory/nodes/ab/x.md', 'abre con age');
    const keys = await deriveSyncKeys(seed);
    const name = objectName(keys.nameKey, 'territory/nodes/ab/x.md');
    const d = new Decrypter();
    d.addIdentity(keys.identity);
    expect(await d.decrypt(armor.decode(dec((await inner.read(name))!)!), 'text')).toBe('abre con age');
  });
});

describe('espejo sellado: un aparato nuevo solo necesita la frase', () => {
  it('abre la copia con la frase y lee lo que escribió el primer aparato', async () => {
    const { sealed, inner } = await mirror();
    await putFile(sealed, 'feed/sources/a.json', 'fuente A');
    const second = await openSealedMirror(inner, PASS);
    expect(dec(await second.read('feed/sources/a.json'))).toBe('fuente A');
  });

  it('también con las 24 palabras: la semilla es la misma', async () => {
    const { sealed, inner, seed } = await mirror();
    await putFile(sealed, 'a.json', 'x');
    const recovered = new SealedStore(inner, await deriveSyncKeys(seed));
    expect(dec(await recovered.read('a.json'))).toBe('x');
  });

  it('una frase equivocada no abre nada', async () => {
    const { inner } = await mirror();
    await expect(openSealedMirror(inner, 'otra frase distinta' as Passphrase)).rejects.toBeInstanceOf(WrongPassphraseError);
  });

  it('un repositorio vacío o que no es una copia se dice claro', async () => {
    await expect(openSealedMirror(new MemoryStore(), PASS)).rejects.toMatchObject({ error: { code: 'not-found' } });
    const notMine = new MemoryStore();
    await putFile(notMine, 'rz-sync.json', 'no es json');
    await expect(openSealedMirror(notMine, PASS)).rejects.toMatchObject({ error: { code: 'corrupt' } });
  });

  it('no mezcla dos perfiles en un mismo repositorio', async () => {
    const { inner } = await mirror();
    const other = await createKeyring({ passphrase: PASS, facetName: 'otra persona', now: NOW, workFactor: 10 });
    await expect(createSealedMirror(inner, other.keyring, PASS)).rejects.toMatchObject({ error: { code: 'denied' } });
  });

  it('crear dos veces el espejo del mismo perfil lo reabre sin tocarlo', async () => {
    const { keyring, inner, sealed } = await mirror();
    await putFile(sealed, 'a.json', 'x');
    const again = await createSealedMirror(inner, keyring, PASS);
    expect(dec(await again.read('a.json'))).toBe('x');
  });
});

describe('espejo sellado: quien escriba en el repositorio no puede engañar a la app', () => {
  it('un archivo cambiado por otro cifrado con otra llave se rechaza como dañado', async () => {
    const { sealed, inner, seed } = await mirror();
    await putFile(sealed, 'feed/sources/a.json', 'fuente A');
    const keys = await deriveSyncKeys(seed);
    const name = objectName(keys.nameKey, 'feed/sources/a.json');
    const attacker = await generateIdentity();
    const e = new Encrypter();
    e.addRecipient(await identityToRecipient(attacker));
    await inner.apply([{ op: 'put', path: name, data: enc(armor.encode(await e.encrypt(enc('{"url":"https://malo.test"}')))) }]);
    const reader = await openSealedMirror(inner, PASS);
    await expect(reader.read('feed/sources/a.json')).rejects.toBeInstanceOf(StoreFailure);
  });

  it('un archivo válido puesto en el lugar de otro no coincide con el índice', async () => {
    const { sealed, inner, seed } = await mirror();
    await putFile(sealed, 'a.json', 'contenido A');
    await putFile(sealed, 'b.json', 'contenido B');
    const keys = await deriveSyncKeys(seed);
    const nameA = objectName(keys.nameKey, 'a.json');
    const nameB = objectName(keys.nameKey, 'b.json');
    await inner.apply([{ op: 'put', path: nameA, data: (await inner.read(nameB))! }]);
    const reader = await openSealedMirror(inner, PASS);
    await expect(reader.read('a.json')).rejects.toMatchObject({ error: { code: 'corrupt' } });
  });

  it('un índice alterado se rechaza', async () => {
    const { sealed, inner } = await mirror();
    await putFile(sealed, 'a.json', 'x');
    await inner.apply([{ op: 'put', path: 'i.age', data: enc('no es age') }]);
    const reader = await openSealedMirror(inner, PASS);
    await expect(reader.stat('a.json')).rejects.toMatchObject({ error: { code: 'corrupt' } });
  });
});

describe('dos aparatos sincronizan por el espejo sellado', () => {
  it('lo que sube uno lo baja el otro, y el espejo no guarda nada legible', async () => {
    const { keyring, inner } = await mirror();
    const pcMirror = await createSealedMirror(inner, keyring, PASS);
    const pc = new Device('pc');
    await pc.write('profile.json', manifest());
    await pc.write('feed/sources/a.json', '{"title":"Blog de Ana"}');
    await pc.sync(pcMirror);

    const celMirror = await openSealedMirror(inner, PASS);
    const cel = new Device('cel');
    await cel.sync(celMirror);
    expect(await cel.text('feed/sources/a.json')).toBe('{"title":"Blog de Ana"}');

    await cel.write('territory/nodes/ab/x.md', 'guardada en el celular');
    await cel.sync(celMirror);
    await pc.sync(pcMirror);
    expect(await pc.text('territory/nodes/ab/x.md')).toBe('guardada en el celular');
    const raw = Object.values(await innerFiles(inner)).map((b) => new TextDecoder('latin1').decode(b)).join('');
    expect(raw).not.toContain('Blog de Ana');
  });

  it('solo sube lo que cambió', async () => {
    const { keyring, inner } = await mirror();
    const sealed = await createSealedMirror(inner, keyring, PASS);
    const pc = new Device('pc');
    await pc.write('profile.json', manifest());
    for (let i = 0; i < 5; i += 1) await pc.write(`feed/sources/${i}.json`, `fuente ${i}`);
    await pc.sync(sealed);
    const before = await innerFiles(inner);
    await pc.write('feed/sources/2.json', 'fuente 2, editada');
    const writes: string[] = [];
    const spy: Store = { kind: inner.kind, capabilities: inner.capabilities, read: (p) => inner.read(p), stat: (p) => inner.stat(p), list: (p) => inner.list(p), apply: (ops) => (writes.push(...ops.map((o) => o.path)), inner.apply(ops)) };
    const second = await openSealedMirror(spy, PASS);
    await pc.sync(second);
    expect(writes.filter((p) => p.startsWith('o/'))).toHaveLength(1);
    expect(writes).toContain('i.age');
    expect(Object.keys(await innerFiles(inner)).sort()).toEqual(Object.keys(before).sort());
  });

  it('el mismo escenario al azar que con un espejo en claro: nada se pierde y los dos terminan iguales', async () => {
    for (let seed = 1; seed <= 8; seed += 1) await randomScenario(seed, new SealedStore(new MemoryStore(), await deriveSyncKeys(new Uint8Array(32).fill(seed))), 30);
  });
});
