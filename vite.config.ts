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
      apply: 'build',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
          },
          injectTo: 'head-prepend',
        },
      ],
    },
  ],
  build: { target: 'es2023', outDir: 'dist' },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'], testTimeout: 30000 },
});
