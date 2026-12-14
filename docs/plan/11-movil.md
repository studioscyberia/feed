# App móvil: plan

Lo que se construye tras `../movil.md` y la decisión D122 (13 de diciembre de 2026): la app del teléfono empieza por **Android**, con **tres piezas nativas** dentro de Tauri y **sin navegador completo**. Este archivo **manda sobre la fila X18 de `06-prototipos.md`**; no cambia ninguna otra ficha.

Cuatro partes: qué se mueve, las fichas por peldaño, quién posee qué y el encargo de arranque.

## En qué carpetas se trabaja

- El código de TypeScript nuevo vive en `src/mobile/`, con una prueba al lado de cada archivo. La interfaz que lo use entra por el carril de la app (`src/app/`), en fila con el resto (comparten `es.json` y `App.svelte`).
- El código nativo vive en un complemento de Tauri, `src-tauri/plugins/rz-mobile/` (propuesta; quien lo cree puede moverlo y lo anota). Lleva su parte de Rust, su carpeta `android/` en Kotlin y, en X18e, su carpeta `ios/` en Swift.
- `src-tauri/gen/android/` es **generado** por Tauri: lo que se edite a mano ahí puede perderse al regenerarlo. Los cambios del manifiesto de Android van por el complemento, no a mano.
- Los comandos de criterio son de la forma `pnpm vitest run src/mobile`. `pnpm verify` debe pasar siempre, incluido el recorrido mínimo (`src/profile/journey.test.ts`).
- **Depende del PR #7** (el contrato `PageRenderer`, `src/bridge/render-service.ts`, `src/bridge/snapshot.ts`). X18a y X18b pueden empezar sin él. X18c y X18d se construyen encima: si el PR no se ha unido, se parte de su rama y se dice en la nota de traspaso.

## Qué se mueve

| Qué pasa | Fichas | Por qué |
|---|---|---|
| X18 de `06-prototipos.md` se parte en cinco | X18a a X18e | D122 elige el camino; cada peldaño se puede usar y se puede dejar ahí |
| Se **retoma** una medición pendiente | D112 (plazo de 5 s medido en un PC) → X18a | Hay un método escrito (`../prototipos/medicion-plazo-recetas.md`, PR #7) y falta un teléfono |
| Se **añade** una comprobación | La piel «Micelio» (D120, D121, PR #8) en el teléfono | Alejandro la quiere también en el móvil (14 de diciembre de 2026). Es la misma app de Svelte, así que llega sola cuando el PR #8 se una a `main`; aquí solo se mide cómo se porta en un Redmi. No se edita `src/app/skin.css` desde este carril |
| **Sin cambio** | M1 a M4, el giro del territorio, la fase de red | La app móvil corre al lado; no bloquea ningún hito |

Un peldaño pasa **solo si cumple su criterio** (regla 3 de `06-prototipos.md`): si agota su límite, la respuesta es «todavía no» y se le dice al usuario con opciones. Ninguna ficha de aquí abre iPhone, tiendas ni un navegador completo.

## Fichas

### X18a · El APK de hoy

- **Objetivo:** construir el APK de depuración con la integración continua, correrlo en un teléfono Android y escribir lo que falla.
- **Posee:** el trabajo `android` en `.github/workflows/ci.yml` (solo ese trabajo); `docs/prototipos/tauri/android.md`; `src/mobile/update-policy.ts` y su prueba.
- **Depende de:** nada. **Paralela con:** cualquier tarea de otro carril.
- **Contratos:** ninguno.
- **Terminado cuando:** el CI deja el APK como archivo descargable (como el `.exe` de Windows); el usuario lo instala y recorre agregar una fuente por su dirección, ver las entradas, retener, guardar la maleta, cerrar la app y volver a abrirla viendo lo guardado; `android.md` trae una tabla de qué funciona y qué falla (teclado, botón de atrás, pantalla de 360 px, arranque en frío, tamaño del APK) y **la medición del plazo de las recetas** en ese teléfono, con modelo y versión de Android; `pnpm verify` sigue pasando.
- **Decisiones y ADR:** D13, D90, D112, D114 · X06, X18 · ADR 0021, 0025.
- **Principios:** línea 3 (la maleta guardada se reabre) · vigila Abolición (perder lo hecho: la prueba de cerrar y reabrir es la que importa).
- **No programa:** instalar un APK a mano es un obstáculo real. Se anota cuántos pasos fueron y dónde se atascó el usuario; es el dato más útil de la ficha.
- **Abuso:** el APK de depuración permite tráfico sin cifrar (`usesCleartextTraffic` en `src-tauri/gen/android/app/build.gradle.kts`) y se firma con la llave de depuración: **no se distribuye** a nadie más. La versión de salida lo apaga.
- **Aprender haciendo:** `canUpdateNow(red, ahorro)` en `src/mobile/update-policy.ts`: cuándo deja la app actualizar (¿solo con Wi-Fi?, ¿con el ahorro de batería encendido?). 3 a 8 líneas. Se escribe ya, aunque la usen X18c y X18d: es la regla 5 de `../movil.md`, sección 7, y su valor por defecto lo define el usuario (D10).

### X18b · Recibir lo compartido

- **Objetivo:** que la app aparezca en «Compartir» de Android, reciba una dirección y la muestre como **propuesta** (nada se agrega solo).
- **Posee:** `src/mobile/share-intake.ts` y su prueba; `src-tauri/plugins/rz-mobile/**` (la parte de compartir y el registro del complemento).
- **Depende de:** X18a. **Paralela con:** ninguna que toque el complemento (X18c y X18d van después, en fila).
- **Contratos:** `ExtensionOffer` (PR #7) exige `html`, y compartir solo trae la dirección. **Pide un acuerdo** (`acuerdos/`): una variante sin `html`, o un tipo propio `SharedOffer`. No se cambia el contrato por la libre.
- **Terminado cuando:** desde Chrome, compartir una página de un sitio con feed abre la app con la propuesta y el feed ya descubierto por las capas 1 a 4; quince textos hostiles (varias direcciones mezcladas, esquemas raros como `javascript:` o `file:`, direcciones privadas, texto enorme) no agregan nada ni rompen la app; `pnpm vitest run src/mobile` y `pnpm verify` pasan.
- **Decisiones y ADR:** D90, D117, D122 · ADR 0025 (Q10a de `consolidacion.md`).
- **Principios:** líneas 1 y 6 · vigila Claridad (la app no juzga lo que le comparten, solo extrae una dirección).
- **No programa:** el gesto debe ser «Compartir → Feed» sin pasos extra.
- **Abuso:** amenaza M3 de `../movil.md`: cualquier otra app puede mandar cualquier cosa. La dirección pasa por `publicFeedUrl` y la propuesta nunca se agrega sola.
- **Aprender haciendo:** `urlFromShared(texto)`: qué dirección se saca de lo compartido. Android manda «Título https://…», a veces con más de una. 4 a 10 líneas.

### X18c · Leer sin pantalla

- **Objetivo:** un `PageRenderer` nativo para Android sobre una WebView plana, sin puente de Tauri, que cumpla las mismas reglas que la lectura de la extensión.
- **Posee:** `src/mobile/native-renderer.ts` y su prueba; `src-tauri/plugins/rz-mobile/**` (la parte del lector).
- **Depende de:** X18b (comparten el complemento: en fila) y del PR #7. **Paralela con:** ninguna que toque el complemento.
- **Contratos:** implementa `PageRenderer` y `RenderApi` (PR #7). **Decisión que cierra esta ficha:** reutilizar el valor `extension` de `TransportKind` o añadir `webview`. Lo segundo es aditivo y pide un acuerdo.
- **Terminado cuando:** con el sitio de mentira de la prueba de punta a punta del ADR 0031 (la app sola lee 0 entradas, con el lector 4) y con cinco sitios reales que la persona elige: lee, y **destruye la WebView** (la memoria no crece tras 20 lecturas seguidas); respeta 25 s y 2 MB; rechaza una redirección a otro sitio; hace una lectura a la vez; se prueba **con y sin** la WebView pegada a la ventana (1×1 píxel) y queda escrito cuál hace falta; la minificación de Vite no rompe `settleAndSnapshot`; `pnpm vitest run src/mobile` y `pnpm verify` pasan.
- **Decisiones y ADR:** D112, D119, D122 · ADR 0031.
- **Principios:** líneas 1 y 3 (sin el lector, las fuentes normales siguen) · prueba n−1 (D70) · vigila Poder.
- **No programa:** una fuente «con navegador» que falla dice por qué y cómo apagarla, igual que en el escritorio.
- **Abuso:** amenazas M1, M2, M7 y M8 de `../movil.md`. La prueba más importante es un sitio hostil que intenta llamar a la app desde la WebView: debe fracasar.
- **Aprender haciendo:** `quietMsFor(red)`: cuánta calma se espera antes de dar la página por pintada, según la red (en datos móviles, más). 3 a 8 líneas.

### X18d · La ventana de acceso

- **Objetivo:** una WebView visible, atada a un solo sitio y sin barra de direcciones libre, donde la persona inicia sesión o acepta el aviso de cookies; el lector aprovecha lo que quede.
- **Posee:** `src/mobile/access-window.ts` y `src/mobile/closed-platforms.ts` con sus pruebas; `src-tauri/plugins/rz-mobile/**` (la ventana y «olvidar sesiones»).
- **Depende de:** X18c (comparten el almacén de datos de la WebView).
- **Contratos:** ninguno nuevo.
- **Terminado cuando:** se inicia sesión en un sitio de prueba; la siguiente lectura trae lo que solo ve quien tiene sesión; «Olvidar mis sesiones» lo borra; la ventana no navega fuera del sitio de la fuente; queda escrita la lista de lo que **no** deja hacerse (Google, desafíos contra robots); tres personas que no programan la usan sin ayuda; `pnpm vitest run src/mobile` y `pnpm verify` pasan.
- **Decisiones y ADR:** D50, D119, D122, A12 · ADR 0031 («Efectos»).
- **Principios:** línea 6 (el círculo se abre por donde la persona decide) · vigila Hipnosis (sin barra de direcciones ni historial: no es un navegador) y Poder.
- **No programa:** es la prueba central de la ficha. Quien no programa debe entender qué pasa con su sesión; la ventana lo dice con las palabras del ADR 0031.
- **Abuso:** que la ventana se use como puerta para plataformas cerradas (D50): la lista de la pieza del usuario la cierra.
- **Aprender haciendo:** `isClosedPlatform(host)`: a qué sitios la app no ofrece la ventana (D50, A12). 3 a 10 líneas.

### X18e · iPhone

No tiene ficha todavía. **Se escribe al cerrar X18d** y solo si Android pasó: pide una Mac o un ejecutor de macOS, la cuenta de Apple y el repaso de la regla 4.2.2 y de la licencia AGPL (`../movil.md`, sección 9).

## Quién posee qué

Ninguna pareja de tareas paralelas posee el mismo archivo. **Todo el carril del teléfono va en fila**, porque comparte el complemento nativo.

| Carril | Tareas, en orden | Archivos |
|---|---|---|
| Teléfono | X18a → X18b → X18c → X18d | `src/mobile/**`, `src-tauri/plugins/rz-mobile/**` |
| Compilación | X18a | el trabajo `android` de `.github/workflows/ci.yml`; `docs/prototipos/tauri/android.md` |
| App | La interfaz de cada peldaño entra por el carril de la app | `src/app/**`, en fila con el resto |

```mermaid
flowchart LR
  A[X18a<br>El APK de hoy] --> B[X18b<br>Recibir lo compartido]
  B --> C[X18c<br>Leer sin pantalla]
  C --> D[X18d<br>Ventana de acceso]
  D --> E{{X18e<br>iPhone: ficha después}}
  PR7[PR #7<br>PageRenderer, render-service] -.-> C
```

## Encargo de arranque

Solo **X18a** puede empezar ya. El resto tiene su ficha y su encargo se escribe cuando el anterior pase.

**Encargo · X18a · El APK de hoy**

```
Eres constructor de la tarea X18a del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca. Los primeros aquí son «APK», «SDK de Android» y «llave de depuración»: explícalos con su efecto práctico antes de usarlos.

Lee, en este orden: CLAUDE.md; docs/movil.md completo; docs/plan/11-movil.md (la ficha X18a); docs/prototipos/tauri/NOTAS.md; docs/prototipos/medicion-plazo-recetas.md si existe en tu rama (viene con el PR #7); .github/workflows/ci.yml; src-tauri/ (tauri.conf.json, Cargo.toml, capabilities/default.json y gen/android/); src/collector/tauri-transport.ts y src/app/tauri-autosave.ts.

Tu tarea: hacer que exista un APK de depuración construido por la integración continua y averiguar con hechos qué le pasa a la app que ya existe en un teléfono Android real. Añade al CI un trabajo `android` (a mano, como el del .exe de Windows: workflow_dispatch) que instale el SDK y el NDK, construya con `pnpm tauri android build --debug --apk` y deje el APK descargable. Escribe docs/prototipos/tauri/android.md con la tabla de lo que funciona y lo que falla, y la medición del plazo de las recetas en el teléfono (vía B del documento de medición).

No modifiques src/ salvo src/mobile/update-policy.ts. No cambies ningún contrato. No toques src-tauri/gen/android a mano: está generado. No distribuyas el APK a nadie más que al usuario: es de depuración y permite tráfico sin cifrar.

El usuario no tiene que tener el SDK de Android instalado: el CI lo trae. Pregúntale al inicio qué teléfono Android tiene (modelo y versión). Si no tiene ninguno, dilo y propón un emulador como alternativa, con sus límites; no declares que pasó sin una ejecución real.

Deja una sola pieza para el usuario, marcada TODO(human): `canUpdateNow(red, ahorro)` en src/mobile/update-policy.ts (cuándo deja la app actualizar: ¿solo con Wi-Fi?, ¿con el ahorro de batería encendido?). Pídesela con contexto y sigue con lo demás mientras llega.

Criterio de decisión: el APK se construye en el CI; el usuario lo instala; el recorrido (agregar fuente, ver entradas, retener, guardar maleta, cerrar, reabrir) termina sin perder lo guardado; y la tabla de android.md tiene al menos teclado, botón de atrás, pantalla de 360 px, arranque en frío, tamaño del APK y plazo de las recetas. Si algo del recorrido falla, anótalo y propón al usuario qué arreglar antes de X18b, con opciones y sus efectos.

Al terminar, escribe la nota de traspaso en docs/plan/estado/X18a.md, con la prueba de la persona que no programa (cuántos pasos tomó instalar el APK) y la línea «cómo se abusa de esto». Corre pnpm verify.
```

### Lo que sigue al arranque

1. Con X18a cerrado, el usuario decide si sigue con X18b (recomendado) o se detiene ahí. También decide aquí **las tiendas y las puertas** (A13): con lo que X18a enseñe sobre instalar a mano.
2. El encargo de X18b se escribe al cerrar X18a, con el acuerdo de `ExtensionOffer` ya abierto.
   - **La piel en el teléfono.** El PR #8 se unió a `main` el 14 de diciembre de 2026 y el APK nuevo ya lo incluye; se corre la comprobación de `../prototipos/tauri/android.md`, sección «La piel Micelio en el teléfono». Si el desplazamiento se traba, el arreglo es de la piel (menos desenfoque en pantallas pequeñas), no del plugin móvil; se le pide al hilo de la piel y se registra.
3. Si X18b o X18c chocan con algo que Tauri no deja hacer, se le propone al usuario el plan B de `../movil.md`, sección 5.F (Capacitor), con el costo de cambiar a la vista.
