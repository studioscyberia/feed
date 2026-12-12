/**
 * La segunda extensión de navegador (ADR 0030): señalar una entrada de una página y generar la receta
 * (capa 4 del ADR 0028). Se construye con WXT para Chromium y Firefox: `pnpm ext:recetas:build` o
 * `pnpm ext:recetas:build:firefox`. La salida queda en `extension-recetas/.output/`.
 *
 * Es otra extensión, con otro id y otros permisos, a propósito: la primera solo lee y ofrece sitios;
 * esta además genera recetas. Se pueden instalar las dos.
 *
 * Permisos mínimos, los mismos que la primera:
 * - `activeTab` + `scripting`: leer la pestaña actual solo cuando la persona pulsa el icono.
 * - `storage`: recordar la dirección de su Feed.
 * - `host_permissions` solo en este equipo (`localhost`, `127.0.0.1`): para hablar con la pestaña de su Feed.
 * - `optional_host_permissions` para cualquier sitio web, **sin concederse**: la persona autoriza un sitio
 *   a la vez, en la ventana de la extensión, cuando quiere que su Feed lo lea con su navegador (ADR 0031).
 * No pide acceso a ningún otro sitio por su cuenta, ni observa la navegación.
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
    name: 'Feed rizomático: recetas',
    version,
    description: 'Señala una entrada de la página que estás viendo y genera la receta para que tu Feed lea todas las demás.',
    permissions: ['activeTab', 'scripting', 'storage'],
    action: { default_title: 'Señalar una entrada de esta página' },
    optional_host_permissions: ['http://*/*', 'https://*/*'],
    // `-m e2e` es solo para probar con un navegador automatizado, que no puede «pulsar el icono» y dar `activeTab`
    // ni aceptar el aviso de un permiso. `-m e2e-sin-permiso` es lo mismo pero sin conceder ningún sitio: prueba que se niega.
    host_permissions: [...LOCAL_PATTERNS, ...(mode === 'e2e' ? ['https://*/*'] : [])],
    // Solo para Firefox, que pide declarar qué datos recoge la extensión: ninguno; lo que lee se queda en el equipo (ADR 0030).
    // El `id` es provisional: se cambia por el definitivo al firmar para distribuir.
    ...(browser === 'firefox'
      ? { browser_specific_settings: { gecko: { id: 'feed-rizomatico-recetas@feed.invalid', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } } } }
      : {}),
  }),
  vite: () => ({
    plugins: [svelte()],
    build: { target: 'es2023' },
  }),
});
