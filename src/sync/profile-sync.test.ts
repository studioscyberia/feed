import { describe, expect, it } from 'vitest';
import type { Passphrase } from '../contracts';
import { LAYOUT } from '../contracts';
import { addSource } from '../profile/operations';
import { openFeedProfile, openFromBundle, type ProfileSession } from '../profile/session';
import { putFile, readText } from '../stores/memory';
import { FakeGithub } from './fake-github';
import { GITHUB_MIRROR_ID, GITHUB_SECRET, SyncProblemError, connectFirst, connectJoin, disconnect, syncNow, syncStatus, type SyncProblem } from './profile-sync';
import { snapshot } from './testing';

const PASS = 'una frase larga, solo para las pruebas' as Passphrase;
const REPO = { owner: 'persona', repo: 'mi-feed' };
let tick = 0;
const clock = () => `2026-12-27T10:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;

async function device(): Promise<ProfileSession> {
  const session = await openFeedProfile(clock);
  session.markSaved();
  session.workFactor = 8; // las pruebas no necesitan que derivar la llave sea lento
  return session;
}

const input = (gh: FakeGithub, passphrase = PASS) => ({ repo: REPO, token: gh.token, passphrase });
const deps = (gh: FakeGithub, extra: { onWords?: (w: string[]) => void } = {}) => ({ http: gh.http, now: clock, ...extra });

async function problemOf(run: Promise<unknown>): Promise<SyncProblem> {
  try {
    await run;
  } catch (error) {
    if (error instanceof SyncProblemError) return error.problem;
    throw error;
  }
  throw new Error('Se esperaba un fallo y no hubo.');
}

/** El perfil de una persona con una fuente guardada, para tener algo que viaje. */
async function addFeed(session: ProfileSession, address: string): Promise<void> {
  await addSource(session.store, address, clock());
}

describe('activar la sincronización (PC, primer aparato)', () => {
  it('crea la llave, deja el repositorio sellado y sube el perfil; GitHub no ve nada legible', async () => {
    const gh = new FakeGithub();
    const pc = await device();
    await addFeed(pc, 'https://ejemplo-secreto.test/feed.xml');
    const words: string[][] = [];

    const summary = await connectFirst(pc, input(gh), deps(gh, { onWords: (w) => words.push(w) }));

    expect(words).toHaveLength(1);
    expect(words[0]).toHaveLength(24);
    expect(summary.applied).toBeGreaterThan(0);
    expect(pc.keyring).not.toBeNull();
    expect(pc.signer).not.toBeNull();
    expect(pc.manifest.mirrors.map((m) => [m.id, m.kind, m.sealed, m.label])).toEqual([[GITHUB_MIRROR_ID, 'github', true, 'persona/mi-feed']]);
    // Lo que ve GitHub: el arranque, el índice y archivos con nombres opacos.
    const names = [...gh.files().keys()];
    expect(names).toContain('rz-sync.json');
    expect(names).toContain('i.age');
    expect(names.every((n) => n === 'rz-sync.json' || n === 'i.age' || /^o\/[0-9a-f]{2}\/[0-9a-f]{30}\.age$/.test(n))).toBe(true);
    const everything = [...gh.files().values()].map((b) => new TextDecoder().decode(b)).join('\n');
    expect(everything).not.toContain('ejemplo-secreto');
    expect(everything).not.toContain(gh.token);
    expect(everything).not.toContain(PASS);
  });

  it('el permiso queda guardado en el llavero y sobrevive a cerrar y abrir el perfil', async () => {
    const gh = new FakeGithub();
    const pc = await device();
    await connectFirst(pc, input(gh), deps(gh));
    expect(await pc.signer!.secret(GITHUB_SECRET)).toBe(gh.token);

    // Se guarda como maleta y se abre otra vez: la base y el llavero viajan con ella.
    const { blob } = await pc.toBundle();
    const reopened = await openFromBundle(new Uint8Array(await blob.arrayBuffer()), 'own', clock);
    reopened.workFactor = 8;
    expect(reopened.signer).toBeNull(); // la llave se abre con la frase, no sola
    expect((await syncStatus(reopened)).locked).toBe(true);
    expect(await problemOf(syncNow(reopened, deps(gh)))).toEqual({ kind: 'locked' });

    await reopened.unlock(PASS);
    expect(await reopened.signer!.secret(GITHUB_SECRET)).toBe(gh.token);
    const again = await syncNow(reopened, deps(gh));
    // Con la base guardada no hay nada que rehacer ni choques inventados.
    expect(again.applied).toBe(0);
    expect(again.conflicts).toBe(0);
  });

  it('un repositorio público se rechaza antes de crear la llave', async () => {
    const gh = new FakeGithub(undefined, { private: false });
    const pc = await device();
    expect(await problemOf(connectFirst(pc, input(gh), deps(gh)))).toEqual({ kind: 'repo-public' });
    expect(pc.keyring).toBeNull();
    expect(gh.files().has('rz-sync.json')).toBe(false);
  });

  it('un permiso malo, un repositorio vacío o uno que ya guarda otra copia se dicen claro y no dejan llave a medias', async () => {
    const pc = await device();
    const gh = new FakeGithub();
    expect(await problemOf(connectFirst(pc, { ...input(gh), token: 'otro' }, deps(gh)))).toMatchObject({ kind: 'store', error: { code: 'denied' } });
    const vacio = new FakeGithub(undefined, { empty: true });
    expect(await problemOf(connectFirst(pc, input(vacio), deps(vacio)))).toMatchObject({ kind: 'store', error: { code: 'unsupported' } });
    expect(pc.keyring).toBeNull();

    // Si el repositorio ya trae una copia, este aparato (sin llave) debe conectarse como aparato nuevo.
    const otro = await device();
    await connectFirst(otro, input(gh), deps(gh));
    expect(await problemOf(connectFirst(pc, input(gh), deps(gh)))).toEqual({ kind: 'repo-has-copy' });
    expect(pc.keyring).toBeNull();
  });

  it('una frase equivocada con una llave ya creada no cambia nada', async () => {
    const gh = new FakeGithub();
    const pc = await device();
    await connectFirst(pc, input(gh), deps(gh));
    const before = gh.commitCount();
    pc.lock();
    expect(await problemOf(connectFirst(pc, input(gh, 'otra frase distinta' as Passphrase), deps(gh)))).toEqual({ kind: 'wrong-passphrase' });
    expect(gh.commitCount()).toBe(before);
  });

  it('si la red se cae después de crear las palabras, ya se entregaron y reintentar no crea otra llave', async () => {
    const gh = new FakeGithub();
    const pc = await device();
    const words: string[][] = [];
    // Falla todo lo que escribe (POST/PATCH) pero deja leer: el repositorio pasa la comprobación y la subida cae.
    gh.intercept = (req) => (req.method === 'GET' ? undefined : { status: 500, headers: {}, body: new Uint8Array() });
    expect(await problemOf(connectFirst(pc, input(gh), deps(gh, { onWords: (w) => words.push(w) })))).toMatchObject({ kind: 'store', error: { code: 'offline' } });
    expect(words).toHaveLength(1);
    const firstDid = pc.keyring!.facets[0]!.did;

    delete gh.intercept;
    await connectFirst(pc, input(gh), deps(gh, { onWords: (w) => words.push(w) }));
    expect(words).toHaveLength(1); // no hubo palabras nuevas
    expect(pc.keyring!.facets[0]!.did).toBe(firstDid);
    expect(gh.files().has('rz-sync.json')).toBe(true);
  });
});

describe('conectar el celular y vivir con los dos', () => {
  async function pair() {
    const gh = new FakeGithub();
    const pc = await device();
    await addFeed(pc, 'https://uno.test/feed.xml');
    await connectFirst(pc, input(gh), deps(gh));
    const phone = await device();
    return { gh, pc, phone };
  }

  it('el celular, con el repositorio, el permiso y la frase, adopta el perfil y baja todo', async () => {
    const { gh, pc, phone } = await pair();
    await connectJoin(phone, input(gh), deps(gh));

    expect(phone.manifest.id).toBe(pc.manifest.id);
    expect(phone.keyring).not.toBeNull();
    expect(await phone.signer!.secret(GITHUB_SECRET)).toBe(gh.token);
    const inScope = (p: string) => !p.startsWith('sync/') && !p.startsWith('feed/state/') && !p.startsWith('.rz/');
    expect(await snapshot(phone.store, inScope)).toEqual(await snapshot(pc.store, inScope));
    // La receta de fábrica del celular no se queda junto a la del PC.
    const recipes: string[] = [];
    for await (const e of phone.store.list(LAYOUT.recipes)) recipes.push(e.path);
    expect(recipes).toHaveLength(1);
    // Y quedó al día: no hay nada pendiente.
    expect((await syncNow(phone, deps(gh))).applied).toBe(0);
  });

  it('una entrada del celular llega al PC y una fuente del PC llega al celular; las dos cosas distintas se conservan', async () => {
    const { gh, pc, phone } = await pair();
    await connectJoin(phone, input(gh), deps(gh));

    await addFeed(phone, 'https://del-celular.test/feed.xml');
    await addFeed(pc, 'https://del-pc.test/feed.xml');
    await syncNow(phone, deps(gh));
    const r = await syncNow(pc, deps(gh));
    await syncNow(phone, deps(gh));

    expect(r.conflicts).toBe(0);
    const sources = async (s: ProfileSession) => (await snapshot(s.store, (p) => p.startsWith(LAYOUT.sources)));
    expect(Object.keys(await sources(pc)).sort()).toEqual(Object.keys(await sources(phone)).sort());
    expect(Object.keys(await sources(pc))).toHaveLength(3);
  });

  it('si los dos cambian lo mismo, se conservan las dos versiones y se avisa', async () => {
    const { gh, pc, phone } = await pair();
    await connectJoin(phone, input(gh), deps(gh));
    const [path] = Object.keys(await snapshot(pc.store, (p) => p.startsWith(LAYOUT.sources)));
    await putFile(pc.store, path!, '{"editado":"en el pc"}\n');
    await putFile(phone.store, path!, '{"editado":"en el celular"}\n');

    await syncNow(pc, deps(gh));
    const r = await syncNow(phone, deps(gh));

    expect(r.conflicts).toBe(1);
    const status = await syncStatus(phone);
    expect(status.conflictCopies).toBe(1);
    const texts = [await readText(phone.store, path!), ...(await Promise.all((await snapshot(phone.store, (p) => p.startsWith(LAYOUT.conflicts)).then(Object.values))))];
    expect(texts.join('')).toContain('en el pc');
    expect(texts.join('')).toContain('en el celular');
  });

  it('un celular que ya tenía cosas propias se une a la copia sin perder nada', async () => {
    const { gh, pc, phone } = await pair();
    await addFeed(phone, 'https://ya-tenia.test/feed.xml');
    const own = Object.keys(await snapshot(phone.store, (p) => p.startsWith(LAYOUT.sources)));

    await connectJoin(phone, input(gh), deps(gh));

    const after = Object.keys(await snapshot(phone.store, (p) => p.startsWith(LAYOUT.sources)));
    for (const path of own) expect(after).toContain(path);
    expect(after).toHaveLength(2);
    await syncNow(phone, deps(gh));
    await syncNow(pc, deps(gh));
    expect(Object.keys(await snapshot(pc.store, (p) => p.startsWith(LAYOUT.sources)))).toHaveLength(2);
  });

  it('frase equivocada, repositorio sin copia o aparato con llave propia: se dicen claro y no tocan el perfil', async () => {
    const { gh, phone } = await pair();
    const before = await snapshot(phone.store);
    expect(await problemOf(connectJoin(phone, input(gh, 'otra frase distinta' as Passphrase), deps(gh)))).toEqual({ kind: 'wrong-passphrase' });
    const sinCopia = new FakeGithub();
    expect(await problemOf(connectJoin(phone, input(sinCopia), deps(sinCopia)))).toEqual({ kind: 'no-copy' });
    expect(await snapshot(phone.store)).toEqual(before);

    const conLlave = await device();
    await connectFirst(conLlave, input(new FakeGithub()), deps(new FakeGithub()));
    expect(await problemOf(connectJoin(conLlave, input(gh), deps(gh)))).toEqual({ kind: 'has-own-key' });
  });

  it('desconectar quita el espejo y el permiso, y deja los datos y la copia como estaban', async () => {
    const { gh, pc } = await pair();
    const copy = [...gh.files().keys()].sort();
    const sources = Object.keys(await snapshot(pc.store, (p) => p.startsWith(LAYOUT.sources)));
    await disconnect(pc);
    expect(pc.manifest.mirrors).toEqual([]);
    expect(await pc.signer!.secret(GITHUB_SECRET)).toBeNull();
    expect((await syncStatus(pc)).connected).toBe(false);
    expect(await problemOf(syncNow(pc, deps(gh)))).toEqual({ kind: 'not-connected' });
    expect([...gh.files().keys()].sort()).toEqual(copy);
    expect(Object.keys(await snapshot(pc.store, (p) => p.startsWith(LAYOUT.sources)))).toEqual(sources);
  });

  it('cerrar el perfil suelta la frase: después de cerrar no se puede sincronizar', async () => {
    const { gh, pc } = await pair();
    await pc.close();
    expect(pc.signer).toBeNull();
    await expect(pc.syncKeys()).rejects.toThrow();
    expect(await problemOf(syncNow(pc, deps(gh)))).toEqual({ kind: 'locked' });
  });
});
