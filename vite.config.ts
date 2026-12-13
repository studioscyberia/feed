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
    {
      // Política de contenido estricta solo en la versión construida (en desarrollo, Vite necesita scripts en línea).
      name: 'rz-csp',
      apply: 'serve',
      transformIndexHtml: (html) => html.replace(/^ *<meta http-equiv="Content-Security-Policy"[^>]*>\r?\n/m, ''),
    },
  ],
  build: { target: 'es2023', outDir: 'dist' },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'], testTimeout: 30000 },
});
