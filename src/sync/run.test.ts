import { describe, expect, it } from 'vitest';
import type { Store } from '../contracts';
import { MemoryStore, putFile, readText } from '../stores/memory';
import { lineKey } from './lines';
import { Device, item, manifest, randomScenario, snapshot } from './testing';
import { DEVICE_SYNC_SCOPE } from './plan';
import { ProfileMismatchError, syncOnce } from './run';


describe('dos aparatos y un espejo', () => {
  it('el primer aparato sube todo y el segundo, vacío, lo baja todo', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest());
    await pc.write('feed/sources/a.json', '{"id":"a"}');
    await pc.write('sediment/a/2026-12-01.jsonl', `${item('k1')}\n`);
    await pc.sync(remote);
    await cel.sync(remote);
    expect(await snapshot(cel.store)).toEqual(await snapshot(pc.store));
    expect(await snapshot(remote)).toEqual(await snapshot(pc.store));
  });

  it('cosas distintas en cada aparato: los dos terminan con todo', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest());
    await pc.sync(remote);
    await cel.sync(remote);

    await cel.write('territory/nodes/ab/x.md', 'guardada en el celular');
    await pc.write('feed/sources/b.json', 'fuente nueva en el PC');
    await cel.sync(remote);
    await pc.sync(remote);
    await cel.sync(remote);

    expect(await cel.text('feed/sources/b.json')).toBe('fuente nueva en el PC');
    expect(await pc.text('territory/nodes/ab/x.md')).toBe('guardada en el celular');
    expect(await snapshot(cel.store)).toEqual(await snapshot(pc.store));
  });

  it('el mismo archivo de sedimento en los dos: se unen las líneas', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest());
    await pc.write('sediment/a/2026-12-01.jsonl', `${item('k1')}\n`);
    await pc.sync(remote);
    await cel.sync(remote);

    await pc.write('sediment/a/2026-12-01.jsonl', `${item('k1')}\n${item('k2')}\n`);
    await cel.write('sediment/a/2026-12-01.jsonl', `${item('k1')}\n${item('k3')}\n`);
    await pc.sync(remote);
    await cel.sync(remote);
    await pc.sync(remote);

    const merged = (await pc.text('sediment/a/2026-12-01.jsonl'))!.trim().split('\n').map(lineKey);
    expect(merged).toEqual(['key:k1', 'key:k2', 'key:k3']);
    expect(await cel.text('sediment/a/2026-12-01.jsonl')).toBe(await pc.text('sediment/a/2026-12-01.jsonl'));
  });

  it('borré una fuente en el PC y la renombré en el celular: gana el cambio y la fuente vuelve', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest());
    await pc.write('feed/sources/a.json', '{"title":"Blog"}');
    await pc.sync(remote);
    await cel.sync(remote);

    await pc.remove('feed/sources/a.json');
    await cel.write('feed/sources/a.json', '{"title":"Blog de Ana"}');
    await pc.sync(remote);
    await cel.sync(remote);
    await pc.sync(remote);

    expect(await pc.text('feed/sources/a.json')).toBe('{"title":"Blog de Ana"}');
    expect(await cel.text('feed/sources/a.json')).toBe('{"title":"Blog de Ana"}');
  });

  it('el mismo nodo editado distinto en los dos: queda cada versión, y nada sin avisar', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest());
    await pc.write('territory/nodes/ab/x.md', 'original');
    await pc.sync(remote);
    await cel.sync(remote);

    await pc.write('territory/nodes/ab/x.md', 'versión del PC');
    await cel.write('territory/nodes/ab/x.md', 'versión del celular');
    await pc.sync(remote);
    const run = await cel.sync(remote);
    expect(run.result.conflicts).toBe(1);
    expect(run.plan.conflicts[0]?.path).toBe('territory/nodes/ab/x.md');
    await pc.sync(remote);
    await cel.sync(remote);

    const a = await snapshot(pc.store);
    const b = await snapshot(cel.store);
    expect(a).toEqual(b);
    expect(a['territory/nodes/ab/x.md']).toBe('versión del celular');
    const kept = Object.entries(a).filter(([p]) => p.startsWith('conflicts/') && p.endsWith('/territory/nodes/ab/x.md'));
    expect(kept.map(([, v]) => v)).toEqual(['versión del PC']);
  });

  it('si la persona borró la copia de un choque y la misma versión vuelve a chocar, la copia se rehace', async () => {
    // Lo encontró la prueba con azar (semilla 251): el borrado de la copia vieja, que llega con la
    // sincronización, y la copia nueva caen en la misma ruta y el borrado se llevaba la copia nueva.
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest());
    await pc.write('feed/sources/a.json', 'v0');
    await pc.sync(remote);
    await cel.sync(remote);
    await pc.write('feed/sources/a.json', 'v2');
    await cel.write('feed/sources/a.json', 'v1');
    await pc.sync(remote);
    await cel.sync(remote); // choque: v2 queda en conflicts/
    await pc.sync(remote);
    const copies = Object.keys(await snapshot(pc.store)).filter((p) => p.startsWith('conflicts/'));
    expect(copies).toHaveLength(1);
    await pc.remove(copies[0]!);
    await pc.sync(remote); // el borrado llega al espejo; el celular aún no lo sabe
    await pc.write('feed/sources/a.json', 'v2');
    await pc.sync(remote);
    await cel.write('feed/sources/a.json', 'v9');
    await cel.sync(remote); // trae el borrado de la copia vieja y, a la vez, el mismo choque de nuevo
    await pc.sync(remote);
    await cel.sync(remote);
    const again = Object.entries(await snapshot(cel.store)).filter(([p]) => p.startsWith('conflicts/'));
    expect(again.map(([, v]) => v)).toEqual(['v2']);
    expect(await snapshot(cel.store)).toEqual(await snapshot(pc.store));
  });

  it('sincronizar dos veces seguidas no hace nada la segunda', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    await pc.write('profile.json', manifest());
    await pc.write('feed/sources/a.json', 'x');
    const first = await pc.sync(remote);
    expect(first.plan.ops.length).toBeGreaterThan(0);
    const second = await pc.sync(remote);
    expect(second.plan.ops).toEqual([]);
  });

  it('lo que es de cada aparato (feed/state, .rz) no viaja', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest());
    await pc.write('feed/state/a.json', 'estado del PC');
    await pc.write('.rz/sync/m.json', '{}');
    await pc.sync(remote);
    await cel.sync(remote);
    expect(await cel.text('feed/state/a.json')).toBeNull();
    expect(await snapshot(remote, (p) => p.startsWith('feed/state/') || p.startsWith('.rz/'))).toEqual({});
  });

  it('dos perfiles distintos no se mezclan: se avisa y no se toca nada', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest('urn:uuid:uno'));
    await pc.write('feed/sources/a.json', 'del PC');
    await pc.sync(remote);
    await cel.write('profile.json', manifest('urn:uuid:otro'));
    await cel.write('feed/sources/z.json', 'del celular');
    await expect(syncOnce(cel.store, remote, { mirror: 'm', scope: DEVICE_SYNC_SCOPE, base: {} })).rejects.toBeInstanceOf(ProfileMismatchError);
    expect(await cel.text('feed/sources/a.json')).toBeNull();
    expect(await readText(remote, 'feed/sources/z.json')).toBeNull();
  });

  it('si el espejo falla (sin red, sin permiso) devuelve el error y deja la base como estaba', async () => {
    const pc = new Device('pc');
    await pc.write('profile.json', manifest());
    const broken: Store = {
      kind: 'roto',
      capabilities: { atomicBatch: false, conditionalWrite: false, versions: false, watch: false, evictable: false },
      read: async () => null,
      stat: async () => null,
      async *list() {
        throw new Error('sin conexión');
      },
      apply: async () => ({ applied: [] }),
    };
    const base = { 'feed/sources/a.json': pc.base['x'] ?? ('sha256-abc' as const) };
    const run = await syncOnce(pc.store, broken, { mirror: 'm', scope: DEVICE_SYNC_SCOPE, base });
    expect(run.result.error?.code).toBe('offline');
    expect(run.result.newBase).toEqual(base);
  });

  it('si otro aparato escribe en el espejo justo entonces, se reintenta desde las listas', async () => {
    const remote = new MemoryStore();
    const pc = new Device('pc');
    const cel = new Device('cel');
    await pc.write('profile.json', manifest());
    await pc.sync(remote);
    await cel.sync(remote);

    // El espejo recibe una escritura ajena justo antes de que apliquemos nuestro lote, una sola vez.
    let interfered = false;
    const racy: Store = {
      kind: remote.kind,
      capabilities: remote.capabilities,
      read: (p) => remote.read(p),
      stat: (p) => remote.stat(p),
      list: (p) => remote.list(p),
      async apply(ops) {
        if (!interfered) {
          interfered = true;
          await putFile(remote, 'feed/sources/ajena.json', 'de otro aparato');
          await putFile(remote, ops[0]!.path, 'otro contenido');
        }
        return remote.apply(ops);
      },
    };
    await pc.write('feed/sources/a.json', 'mía');
    const run = await syncOnce(pc.store, racy, { mirror: 'm', scope: DEVICE_SYNC_SCOPE, base: pc.base });
    expect(run.result.error).toBeUndefined();
    expect(interfered).toBe(true);
    expect(await readText(pc.store, 'feed/sources/ajena.json')).toBe('de otro aparato');
  });
});

describe('con azar: nada de lo que se escribió desde la última sincronización desaparece', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    it(`semilla ${seed}`, () => randomScenario(seed, new MemoryStore()));
  }
});
