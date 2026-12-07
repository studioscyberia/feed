/**
 * La extensión de navegador (ADR 0016, pieza de núcleo; ADR 0029). Se construye con WXT para Chromium
 * y Firefox: `pnpm ext:build` (Chromium) o `pnpm ext:build:firefox`. La salida queda en `extension/.output/`.
 *
 * Permisos mínimos, a propósito:
 * - `activeTab` + `scripting`: leer la pestaña actual solo cuando la persona pulsa el icono.
 * - `storage`: recordar la dirección de su Feed.
 * - `host_permissions` solo en este equipo (`localhost`, `127.0.0.1`): para hablar con la pestaña de su Feed.
 * No pide acceso a ningún otro sitio, ni observa la navegación.
 */
import { readFileSync } from 'node:fs';
import { defineConfig } from 'wxt';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { LOCAL_PATTERNS } from '../src/bridge/protocol';

// La versión de la extensión es la del proyecto.
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  outDir: '.output',
  manifest: ({ mode, browser }) => ({
    name: 'Feed rizomático',
    version,
    description: 'Lee el sitio que estás viendo (su feed, sus datos estructurados o su contenido) y se lo ofrece a tu Feed.',
    permissions: ['activeTab', 'scripting', 'storage'],
    // `-m e2e` es solo para probar con un navegador automatizado, que no puede «pulsar el icono» y dar `activeTab`.
    host_permissions: [...LOCAL_PATTERNS, ...(mode === 'e2e' ? ['https://*/*'] : [])],
    // Solo para Firefox, que pide declarar qué datos recoge la extensión: ninguno; lo que lee se queda en el equipo (ADR 0029).
    // El `id` es provisional: se cambia por el definitivo al firmar para distribuir.
    ...(browser === 'firefox'
      ? { browser_specific_settings: { gecko: { id: 'feed-rizomatico@feed.invalid', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } } } }
      : {}),
  }),
  vite: () => ({
    plugins: [svelte()],
    build: { target: 'es2023' },
  }),
});
