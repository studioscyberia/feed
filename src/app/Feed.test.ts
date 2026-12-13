import { afterEach, expect, it, vi } from 'vitest';
import { t } from './i18n';

afterEach(() => {
  vi.doUnmock('./state.svelte');
  vi.resetModules();
});

it.each([
  ['web', false, true],
  ['Tauri', true, false],
] as const)('renderiza el botón de ejemplo según el entorno %s', async (_environment, inTauri, showDemo) => {
  vi.doMock('./state.svelte', async (importOriginal) => ({
    ...await importOriginal<typeof import('./state.svelte')>(),
    inTauri,
  }));
  const { render } = await import('svelte/server');
  const { default: Feed } = await import('./Feed.svelte');
  const { body } = render(Feed);

  expect(body).toContain(t('feed.add.submit'));
  expect(body.includes(t('feed.add.demo'))).toBe(showDemo);
});
