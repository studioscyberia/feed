# Prototipo Tauri 2

## Alcance

Se añadió un shell Tauri 2 para escritorio y Android, con la ventana cargando `dist` y el servidor de Vite en desarrollo. El identificador es `app.feedrizomatico.prototipo` y el nombre visible es «Feed rizomático (prototipo)».

El transporte nativo usa el plugin HTTP de Tauri. Su `kind` es `collector`, porque el contrato `TransportKind` solo ofrece `direct`, `collector` y `extension`, y aquí reemplaza al recolector local al pedir feeds. El transporte conserva los límites de bytes y tiempo, las cabeceras condicionales, el tratamiento de 304, los códigos de error del contrato y el registro `OutboundLog`. Comprueba cada redirección y descarta cuerpos que exceden el límite.

`allowFeedUrl` permite HTTP y HTTPS y rechaza nombres locales, loopback, direcciones privadas y direcciones locales de enlace. La decisión es síncrona y no resuelve DNS; la pieza pendiente para quien mantiene el proyecto es elegir cómo reducir el riesgo de DNS rebinding. En la carpeta de datos de Tauri, `maletas/` guarda los archivos y el botón de la puerta abre el más reciente. Fuera de Tauri sigue la descarga del navegador.

Los permisos de HTTP admiten cualquier destino HTTP o HTTPS. Los permisos de archivos cubren solo las operaciones necesarias dentro de `$APPDATA/maletas`; se concede el permiso de rutas para obtener la carpeta de datos.

## Principios aplicados

- **Tres cuerpos:** se conserva la app Svelte y se añaden dos adaptadores pequeños para transporte y almacenamiento nativos; no se duplica la interfaz.
- **Dos preguntas:** se comprueba si el shell compila y si los límites del transporte y del almacenamiento se pueden expresar con los plugins permitidos. Este entorno no permitió llegar a la compilación Rust ni a la ejecución manual.
- **Abrir y cerrar:** la app gana acceso a feeds HTTP/HTTPS y a sus maletas locales. No se añade una cuenta, un servicio central ni sincronización remota.
- **Cuatro desviaciones:** la comprobación de URL no evita por sí sola DNS rebinding; los permisos se basan en la carpeta de datos resuelta por Tauri; la lectura/escritura de maletas depende de los permisos del plugin FS; y el estado de compilación no demuestra el comportamiento en ejecución.

## Contratos que condicionaron el prototipo

- `TransportKind` no tiene un valor `tauri`; por eso se usa `collector`.
- `FetchResponse` entrega el cuerpo como bytes y tiene `notModified`; el transporte arma un `Uint8Array` acotado desde el stream y representa 304 con un cuerpo vacío y `notModified: true`.
- El contrato de transporte permite expresar tiempo, máximo de bytes y validadores condicionales, pero no una política de URL ni la verificación DNS. La política queda dentro del adaptador.
- Guardar era una acción de navegador. Se hizo asíncrona para poder usar el plugin FS bajo Tauri y devolver la ruta guardada; no hubo que cambiar contratos protegidos.

## Versiones exactas

| Paquete | Versión |
| --- | --- |
| `@tauri-apps/cli` | `2.12.4` |
| `@tauri-apps/api` | `2.12.4` |
| `@tauri-apps/plugin-http` | `2.9.0` |
| `@tauri-apps/plugin-fs` | `2.7.1` |
| crate `tauri` | `2.12.7` |
| crate `tauri-build` | `2.7.6` |
| crate `tauri-plugin-http` | `2.9.0` |
| crate `tauri-plugin-fs` | `2.7.1` |

Se fijó `minimumReleaseAge: 10080` en pnpm para conservar la espera de una semana. Las versiones JS más nuevas encontradas aún no cumplían esa espera; se fijaron las versiones elegibles indicadas arriba.

## Comandos y resultados

El ejecutable `pnpm` no estaba en `PATH`, aunque Node sí estaba instalado. Se preparó pnpm de forma local en la caché permitida, sin instalación global ni cambios persistentes de variables:

```powershell
npm install --prefix 'C:\Users\miste\AppData\Local\pnpm\bootstrap' --no-save --no-package-lock --cache 'C:\Users\miste\AppData\Local\pnpm\store\bootstrap-npm-cache' pnpm@11.28.11
```

Para los comandos pnpm se antepuso temporalmente `C:\Users\miste\AppData\Local\pnpm\bootstrap\node_modules\.bin` al `PATH` del proceso.

| Comando | Resultado |
| --- | --- |
| `pnpm install` | Correcto; lockfile sincronizado, sin paquetes pendientes de instalar. |
| `pnpm verify` | Correcto. TypeScript y Svelte: 384 archivos, 0 errores y 0 advertencias. Vitest: 10 archivos y 84 pruebas pasaron. Vite: build de producción completado, 262 módulos transformados. |
| `cargo check` (desde `src-tauri`) | No compiló: Cargo no pudo cargar la configuración de crates.io. Tras varios intentos, Schannel devolvió `SEC_E_NO_CREDENTIALS (0x8009030e)` al abrir TLS. |
| `pnpm tauri build --debug --no-bundle` | El `beforeBuildCommand` ejecutó correctamente `pnpm build`; después Cargo falló al acceder a crates.io con el mismo error Schannel. No se generó el `.exe`. |
| `pnpm tauri android init` | Falló: `ANDROID_HOME` apunta a `C:\Users\miste\AppData\Local\Android\Sdk`; la carpeta existe pero está vacía. `NDK_HOME` también apunta a una carpeta vacía. Tauri informó que no encontró el Android SDK en esa ruta. No se generó `src-tauri/gen/android`. |
| `pnpm tauri android build --debug --apk --target x86_64` | Falló porque `src-tauri/gen/android` no existe; depende de que `android init` termine correctamente. |
| `pnpm check:pending` | Correcto, código de salida 0; muestra 13 piezas pendientes. El checkout ya traía 12 marcas, una en `src/contracts/perfil.ts`, que no se tocó por la restricción de no modificar contratos; esta tarea añadió la pieza del transporte. |
| `git add package.json pnpm-lock.yaml pnpm-workspace.yaml src-tauri; git commit -m "Preparar el esqueleto Tauri 2"` | Git no pudo crear `index.lock` en `..\feed\.git\worktrees\feed-tauri`, fuera del worktree y sin permiso de escritura. No se creó ningún commit ni se modificó la carpeta principal. |

Node pudo leer `https://index.crates.io/config.json` con respuesta 200, pero el intento de preparar un relay local temporal fue rechazado por la política de ejecución antes de ejecutarse. No se creó archivo de configuración ni proceso auxiliar. El error de Cargo y el SDK incompleto no se pudieron resolver desde este entorno sin cambiar la configuración TLS o instalar componentes del SDK fuera de las rutas permitidas. Se documentan como bloqueos de entorno; no se afirma que el proyecto Rust o Android compile.

## Artefactos y pruebas manuales

- Tamaño del `.exe`: no generado; Cargo no pudo descargar la configuración del registro por el error Schannel.
- Tamaño del APK: no generado; faltan los componentes del SDK Android en la ruta indicada y, por ello, el proyecto `gen/android`.
- Falta traer un feed real desde la aplicación empaquetada en `.exe`.
- Falta guardar una maleta y abrir la última guardada dentro de Tauri.
- Falta construir y correr el APK en un emulador.
- No se abrió una app gráfica ni un emulador, según las instrucciones del prototipo.

## Verificación en Linux (2026-11-30)

Se repitió la verificación en un contenedor Linux (Ubuntu 24.04, Rust 1.97, Node 22) porque en tu equipo el bloqueo fue de entorno (TLS de Cargo y SDK de Android vacío), no del código.

| Comando | Resultado |
| --- | --- |
| Paquetes del sistema (`libwebkit2gtk-4.1-dev`, `build-essential`, `libxdo-dev`, `libssl-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`) | Hacen falta antes de compilar: sin ellos `cargo check` falla en `gdk-sys` por no encontrar `gdk-3.0`. |
| `cargo check --locked` (desde `src-tauri`) | **Compila.** 0 errores; el lockfile es coherente. |
| `pnpm tauri build --debug --no-bundle` | **Compila y enlaza** `src-tauri/target/debug/feed-rizomatico-prototipo` (unos 255 MB en depuración; no es el tamaño de un instalador). |
| Ejecutar el binario con una pantalla virtual (Xvfb) y captura | **Abre y dibuja la app**: cabecera «Feed», «Mi feed», el formulario «Agregar una fuente» y «Mis fuentes» vacío. Ventana de 800 × 600 como en `tauri.conf.json`. |

Lo que sigue **sin probar** (no se puede desde un contenedor sin entorno gráfico real ni red abierta):

- Traer un feed real desde la app empaquetada. En el contenedor la red sale por un proxy con su propia autoridad de certificados, que el plugin HTTP (rustls con raíces propias) no reconoce, así que un fallo allí no diría nada del código.
- Guardar una maleta en `$APPDATA/maletas` y abrir la última.
- Windows (`.exe`) y Android (APK + emulador): solo se comprobó Linux.

Conclusión: el bloqueo de «nunca se compiló» era del equipo, no del proyecto. Lo que falta es ejecución con red real, que necesita tu máquina o una ejecución de CI en Windows.

## Recibir lo que ofrece la extensión (2026-12-15, D123)

La app de escritorio ya recibe lo que la extensión de navegador le ofrece («Mandar a mi Feed»), sin `pnpm start` ni pestaña. Al arrancar abre un servidor local en `127.0.0.1` (primer puerto libre de 47319 a 47323); detalle y límites en `docs/arquitectura/adr/0032-la-app-de-escritorio-recibe-ofertas-por-una-puerta-local.md`. Código: `src-tauri/src/extension_server.rs` (el servidor, solo con la biblioteca estándar), `src-tauri/src/extension_bridge.rs` (lo une con la ventana) y `src/app/desktop-offer.ts` (lo que escucha la ventana). Permiso nuevo: `core:event:allow-unlisten`.

| Qué | Resultado |
| --- | --- |
| `cargo check --locked` y `cargo test --locked --lib` (Linux) | Compila sin avisos; 16 pruebas del servidor pasan (por conexiones reales a `127.0.0.1`). |
| `pnpm tauri build --debug --no-bundle` y ejecutar con pantalla virtual (Xvfb) | La app abre con la piel Micelio y escucha en 47319–47323 (tomó 47320 porque otro proceso mío tenía 47319: así se probó también el puerto siguiente). |
| Chromium automatizado con la extensión cargada (construida con `-m e2e`), contra la app corriendo | La extensión leyó una página de mentira, la ofreció y la app mostró «La extensión te propone agregar blog.test» con la dirección ya puesta en el formulario. La extensión respondió «Listo». |
| Una página web (`Origin` de un sitio) o un `Host` ajeno llamando a la puerta | 403 y 421 (con `curl` contra la app corriendo y en las pruebas de Rust). |
| Windows (`.exe`), el icono pulsado a mano, Firefox | **Sin probar.** |
| Ponerse al frente al recibir (`set_focus`) | **Sin probar:** una pantalla virtual no tiene gestor de ventanas. En Windows puede que solo parpadee el icono de la barra. |

Qué prueba la persona en su equipo: abrir la app de escritorio, cargar la extensión nueva (`pnpm ext:build`, o el archivo `feed-rizomatico-extension` que deja la integración continua al marcar «extension»), ir a un sitio y pulsar **Mandar a mi Feed**.

