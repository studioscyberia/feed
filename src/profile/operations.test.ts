import { describe, expect, it } from 'vitest';
import { MemoryStore, listPaths, putFile } from '../stores/memory';
import { FakeTransport, NOW } from '../testkit';
import { readDecayDays, refresh } from './operations';

const OLD = 'sediment/fuente/2020-01-01.jsonl';

async function profileWith(decay: unknown) {
  const store = new MemoryStore();
  await putFile(store, 'profile.json', JSON.stringify(decay === undefined ? {} : { decay }));
  await putFile(store, OLD, '{}\n');
  return store;
}

describe('caducidad de lo que llega (D110)', () => {
  it('un perfil sin ajuste usa el valor de fábrica', async () => {
    expect(await readDecayDays(await profileWith(undefined))).toBe(30);
  });

  it('la persona puede elegir otro plazo', async () => {
    expect(await readDecayDays(await profileWith({ sedimentDays: 90 }))).toBe(90);
  });

  it('«no caduca» se respeta: no se convierte en el valor de fábrica', async () => {
    expect(await readDecayDays(await profileWith({ sedimentDays: null }))).toBeNull();
  });

  it('un valor que no se entiende cae en el valor de fábrica', async () => {
    expect(await readDecayDays(await profileWith({ sedimentDays: -5 }))).toBe(30);
    expect(await readDecayDays(await profileWith({ sedimentDays: 'siempre' }))).toBe(30);
  });

  it('con plazo, actualizar borra lo viejo', async () => {
    const store = await profileWith({ sedimentDays: 30 });
    const report = await refresh(store, new FakeTransport({}), NOW);
    expect(report.expired).toBe(1);
    expect(await listPaths(store, 'sediment/')).toEqual([]);
  });

  it('sin plazo, actualizar no borra nada', async () => {
    const store = await profileWith({ sedimentDays: null });
    const report = await refresh(store, new FakeTransport({}), NOW);
    expect(report.expired).toBe(0);
    expect(await listPaths(store, 'sediment/')).toEqual([OLD]);
  });
});
