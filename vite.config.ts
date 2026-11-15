import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fetchHandler } from './server/proxy.mjs';

// En desarrollo, el mismo proxy de recolección que usa `pnpm start` (ADR 0007: transporte `collector`).
export default defineConfig({
  plugins: [
    svelte(),
    {
      name: 'rz-collector-dev',
      configureServer(server) {
        server.middlewares.use('/api/fetch', (req, res) => void fetchHandler(req, res));
      },
    },
  ],
  build: { target: 'es2023', outDir: 'dist' },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'], testTimeout: 30000 },
});
