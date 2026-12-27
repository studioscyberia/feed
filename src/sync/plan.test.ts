import { describe, expect, it } from 'vitest';
import type { StoreEntry, SyncBase } from '../contracts';
import { sha256Of } from '../core/canonical';
import { DEVICE_SYNC_SCOPE, conflictPath, inScope, planSync } from './plan';

const enc = (s: string) => new TextEncoder().encode(s);
const etag = (s: string) => sha256Of(enc(s));
const entry = (path: string, content: string): StoreEntry => ({ path, size: content.length, etag: etag(content) });
const baseOf = (files: Record<string, string>): SyncBase => Object.fromEntries(Object.entries(files).map(([p, c]) => [p, etag(c)]));
const plan = (local: StoreEntry[], remote: StoreEntry[], base: SyncBase) => planSync(local, remote, base, 'all', { mirror: 'm', remoteName: 'pc' });

const P = 'feed/sources/a.json';

describe('plan de tres lados: un archivo', () => {
  it('igual en los dos lados: nada', () => {
    expect(plan([entry(P, 'x')], [entry(P, 'x')], {}).ops).toEqual([]);
    expect(plan([], [], baseOf({ [P]: 'x' })).ops).toEqual([]);
  });

  it('solo cambió aquí: se copia al espejo; solo cambió allá: se copia aquí', () => {
    const base = baseOf({ [P]: 'v1' });
    expect(plan([entry(P, 'v2')], [entry(P, 'v1')], base).ops).toEqual([{ op: 'copy-to-remote', path: P }]);
    expect(plan([entry(P, 'v1')], [entry(P, 'v2')], base).ops).toEqual([{ op: 'copy-to-local', path: P }]);
  });

  it('archivo nuevo en un lado: se copia al otro', () => {
    expect(plan([entry(P, 'x')], [], {}).ops).toEqual([{ op: 'copy-to-remote', path: P }]);
    expect(plan([], [entry(P, 'x')], {}).ops).toEqual([{ op: 'copy-to-local', path: P }]);
  });

  it('borrado en un lado y sin tocar en el otro: el borrado se propaga', () => {
    const base = baseOf({ [P]: 'v1' });
    expect(plan([], [entry(P, 'v1')], base).ops).toEqual([{ op: 'delete-remote', path: P }]);
    expect(plan([entry(P, 'v1')], [], base).ops).toEqual([{ op: 'delete-local', path: P }]);
  });

  it('borrado en un lado y cambiado en el otro: gana el cambio, en los dos sentidos', () => {
    const base = baseOf({ [P]: 'v1' });
    expect(plan([], [entry(P, 'v2')], base).ops).toEqual([{ op: 'copy-to-local', path: P }]);
    expect(plan([entry(P, 'v2')], [], base).ops).toEqual([{ op: 'copy-to-remote', path: P }]);
  });

  it('cambiado distinto en los dos lados: se conservan las dos y se avisa', () => {
    const base = baseOf({ [P]: 'v1' });
    const p = plan([entry(P, 'mia')], [entry(P, 'suya')], base);
    expect(p.ops).toEqual([{ op: 'keep-both', path: P, conflictPath: conflictPath(P, 'pc', etag('suya')) }]);
    expect(p.conflicts).toEqual([{ path: P, local: etag('mia'), remote: etag('suya'), base: etag('v1') }]);
  });

  it('creado distinto en los dos lados con el mismo nombre: también se conservan las dos', () => {
    expect(plan([entry(P, 'mia')], [entry(P, 'suya')], {}).ops[0]?.op).toBe('keep-both');
  });

  it('un archivo de líneas que cambió en los dos lados se une', () => {
    const f = 'sediment/s/2026-12-01.jsonl';
    expect(plan([entry(f, 'a\n')], [entry(f, 'b\n')], baseOf({ [f]: '' })).ops).toEqual([{ op: 'merge-lines', path: f }]);
  });
});

describe('la copia de un choque', () => {
  it('va en una carpeta aparte con la ruta original dentro, y lleva la huella', () => {
    const c = conflictPath('feed/sources/a.json', 'Mi PC!', etag('x'));
    expect(c).toMatch(/^conflicts\/Mi-PC-[A-Za-z0-9_-]{8}\/feed\/sources\/a\.json$/);
  });

  it('no cae dentro de ninguna carpeta que la app lea como viva', () => {
    const c = conflictPath('sediment/s/2026-12-01.jsonl', 'pc', etag('x'));
    for (const live of ['sediment/', 'feed/sources/', 'territory/nodes/', 'feed/recipes/', 'world/current/']) expect(c.startsWith(live)).toBe(false);
  });

  it('dos choques distintos del mismo archivo no se pisan; el mismo choque da la misma ruta', () => {
    expect(conflictPath(P, 'pc', etag('uno'))).not.toBe(conflictPath(P, 'pc', etag('dos')));
    expect(conflictPath(P, 'pc', etag('uno'))).toBe(conflictPath(P, 'pc', etag('uno')));
  });
});

describe('qué viaja', () => {
  it('lo local nunca, ni con alcance «todo»', () => {
    expect(inScope('.rz/sync/m.json', 'all')).toBe(false);
    expect(plan([entry('.rz/x', '1')], [], {}).ops).toEqual([]);
  });

  it('entre aparatos de la misma persona: lo que hace y guarda, no lo que cada aparato recuerda de sus lecturas', () => {
    for (const p of ['profile.json', 'keyring.json', 'feed/sources/a.json', 'feed/recipes/r.json', 'feed/acts/2026-12.jsonl', 'sediment/s/2026-12-01.jsonl', 'territory/nodes/ab/x.md', 'humus/2026.jsonl', 'world/world.json', 'conflicts/pc-12345678/feed/sources/a.json']) {
      expect(inScope(p, DEVICE_SYNC_SCOPE)).toBe(true);
    }
    for (const p of ['feed/state/s.json', '.rz/sync/m.json', 'plugins/p.json', 'envelopes/e.json']) expect(inScope(p, DEVICE_SYNC_SCOPE)).toBe(false);
  });

  it('un prefijo sin barra es un archivo, no una carpeta', () => {
    expect(inScope('profile.json.bak', DEVICE_SYNC_SCOPE)).toBe(false);
    expect(inScope('feed/sources-viejo/a.json', DEVICE_SYNC_SCOPE)).toBe(false);
  });

  it('los alcances «sediment-and-feed» y «public-only»', () => {
    expect(inScope('sediment/s/d.jsonl', 'sediment-and-feed')).toBe(true);
    expect(inScope('territory/nodes/ab/x.md', 'sediment-and-feed')).toBe(false);
    expect(inScope('world/current/index.html', 'public-only')).toBe(true);
    expect(inScope('feed/sources/a.json', 'public-only')).toBe(false);
  });
});

describe('es pura', () => {
  it('las mismas listas dan el mismo plan, en cualquier orden de entrada', () => {
    const local = [entry('b.json', '1'), entry('a.json', '2')];
    const remote = [entry('c.json', '3')];
    const p1 = planSync(local, remote, {}, 'all');
    const p2 = planSync([...local].reverse(), remote, {}, 'all');
    expect(p2).toEqual(p1);
  });
});
