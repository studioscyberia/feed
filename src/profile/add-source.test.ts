import { expect, it } from 'vitest';
import { readSources } from '../collector/collector';
import { MemoryStore } from '../stores/memory';
import { NOW } from '../testkit';
import { addSource } from './operations';

it.each([
  ['https://x.org/feed', true],
  ['http://x.org:80/feed', true],
  ['https://x.org:443/feed/#distinto', true],
  ['https://www.x.org/feed', false],
  ['https://x.org:80/feed', false],
  ['https://x.org/otro', false],
  ['https://x.org/feed?orden=fecha', false],
] as const)('compara una fuente existente con %s', async (address, same) => {
  const store = new MemoryStore();
  const original = await addSource(store, 'http://x.org/feed#inicio', NOW);
  const added = await addSource(store, address, NOW);

  expect(added.id === original.id).toBe(same);
  expect(await readSources(store)).toHaveLength(same ? 1 : 2);
});
