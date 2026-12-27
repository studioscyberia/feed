/** Ayudas de las pruebas de sincronización: un aparato con su almacén y su base, y una foto de un almacén. */
import { expect } from 'vitest';
import type { Store, SyncBase } from '../contracts';
import { MemoryStore, putFile, readText } from '../stores/memory';
import { rng } from '../testkit';
import { lineKey } from './lines';
import { DEVICE_SYNC_SCOPE } from './plan';
import { syncOnce } from './run';

export const enc = (s: string) => new TextEncoder().encode(s);
export const item = (key: string, retrieved = '2026-12-01T10:00:00Z') => JSON.stringify({ key, retrieved });
export const manifest = (id = 'urn:uuid:perfil-1') => JSON.stringify({ id, schema: 1 });

export class Device {
  readonly store = new MemoryStore();
  base: SyncBase = {};
  constructor(readonly name: string) {}

  async write(path: string, content: string) {
    await putFile(this.store, path, content);
  }
  async remove(path: string) {
    await this.store.apply([{ op: 'delete', path }]);
  }
  async text(path: string) {
    return readText(this.store, path);
  }
  async sync(remote: Store, remoteName = 'espejo') {
    const run = await syncOnce(this.store, remote, { mirror: 'm', scope: DEVICE_SYNC_SCOPE, base: this.base, remoteName });
    expect(run.result.error).toBeUndefined();
    this.base = run.result.newBase;
    return run;
  }
}

export async function snapshot(store: Store, filter: (path: string) => boolean = () => true): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for await (const e of store.list('')) if (filter(e.path)) out[e.path] = new TextDecoder().decode((await store.read(e.path))!);
  return out;
}
export const inScopeOnly = (path: string) => DEVICE_SYNC_SCOPE !== 'all' && typeof DEVICE_SYNC_SCOPE === 'object' && DEVICE_SYNC_SCOPE.prefixes.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));


// ───────────────────────── La propiedad que importa ─────────────────────────

const PATHS = ['feed/sources/a.json', 'feed/sources/b.json', 'territory/nodes/ab/x.md', 'sediment/s1/2026-12-01.jsonl', 'sediment/s1/2026-12-02.jsonl', 'feed/acts/2026-12.jsonl', 'feed/state/s1.json'];
const isLines = (p: string) => p.endsWith('.jsonl');

function randomContent(rand: () => number, path: string): string {
  if (!isLines(path)) return `v${Math.floor(rand() * 4)}`;
  const n = 1 + Math.floor(rand() * 3);
  const lines = Array.from({ length: n }, () => {
    if (path.startsWith('feed/acts/')) return JSON.stringify({ at: `2026-12-0${1 + Math.floor(rand() * 3)}T10:00:00Z`, kind: rand() < 0.5 ? 'retain' : 'dismiss' });
    return item(`k${Math.floor(rand() * 4)}`, `2026-12-0${1 + Math.floor(rand() * 2)}T10:00:00Z`);
  });
  return `${lines.join('\n')}\n`;
}

/** Lo que cambió desde la última sincronización de este aparato, en cada lado: es lo que no se puede perder. */
async function changes(dev: Device, remote: Store): Promise<{ path: string; content: string }[]> {
  const out: { path: string; content: string }[] = [];
  for (const store of [dev.store, remote]) {
    for await (const e of store.list('')) {
      if (!inScopeOnly(e.path) || dev.base[e.path] === e.etag) continue;
      out.push({ path: e.path, content: new TextDecoder().decode((await store.read(e.path))!) });
    }
  }
  return out;
}


/**
 * Dos aparatos escriben, borran y sincronizan al azar contra el mismo espejo. Se comprueba, en cada
 * sincronización, que nada de lo escrito desde la última desaparece, y al final que los dos aparatos
 * y el espejo terminan iguales.
 */
export async function randomScenario(seed: number, remote: Store, steps = 40): Promise<void> {
  const rand = rng(seed);
  const devices = [new Device('pc'), new Device('cel')] as const;
  await devices[0].write('profile.json', manifest());
  for (let step = 0; step < steps; step += 1) {
    const dev = devices[rand() < 0.5 ? 0 : 1];
    const roll = rand();
    if (roll < 0.45) {
      const path = PATHS[Math.floor(rand() * PATHS.length)]!;
      await dev.write(path, randomContent(rand, path));
    } else if (roll < 0.6) {
      const existing = Object.keys(await snapshot(dev.store)).filter((p) => p !== 'profile.json');
      if (existing.length) await dev.remove(existing[Math.floor(rand() * existing.length)]!);
    } else {
      const pending = await changes(dev, remote);
      await dev.sync(remote);
      const after = await snapshot(dev.store);
      for (const c of pending) {
        if (isLines(c.path)) {
          // Cada línea sobrevive en el mismo archivo (con la misma clave).
          const keys = new Set(after[c.path]?.split('\n').filter(Boolean).map(lineKey));
          for (const line of c.content.split('\n').filter(Boolean)) expect(keys.has(lineKey(line)), `${c.path}: se perdió ${line}`).toBe(true);
        } else {
          expect(Object.values(after), `se perdió ${c.path}: ${c.content}`).toContain(c.content);
        }
      }
    }
  }
  // Al final, con conexión, los dos terminan iguales y con el espejo.
  for (const dev of [devices[0], devices[1], devices[0], devices[1]]) await dev.sync(remote);
  const a = await snapshot(devices[0].store, inScopeOnly);
  expect(await snapshot(devices[1].store, inScopeOnly)).toEqual(a);
  expect(await snapshot(remote)).toEqual(a);
  // Y sincronizar otra vez no cambia nada.
  expect((await devices[0].sync(remote)).plan.ops).toEqual([]);
  expect((await devices[1].sync(remote)).plan.ops).toEqual([]);

}
