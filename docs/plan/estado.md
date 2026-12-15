# Estado del encargo a Fable

Dónde va el trabajo de `../prompt-plan-fable.md` y qué sigue. Las notas de cada tarea de construcción van en `estado/<id>.md`.

Última actualización: 2026-11-16.

## Capa 6: leer con tu navegador las páginas pintadas con JavaScript (12 de diciembre de 2026): construida, sin probar con el icono ni con la ventana real de permiso

Encargo del usuario: eligió «capas 4 y 6, sin IA» (la 4 ya estaba hecha). Decisión D119, `arquitectura/adr/0031-leer-con-el-navegador-de-la-persona.md`. Código: `src/bridge/render-service.ts` (lo que hace la extensión), `src/bridge/extension-renderer.ts` y `ask-extension.ts` (lo que hace la app), `src/collector/rendered-transport.ts` (el recolector), `extension-recetas/entrypoints/background.ts` y `picker/Picker.svelte`. Realiza el transporte `extension` del ADR 0016.

| Pieza | Estado |
|---|---|
| Protocolo: la app pide, la extensión comprueba (origen, permiso, dirección pública, destino final) | Hecha, con pruebas |
| Fondo de la extensión: pestaña en segundo plano, espera a que se pinte, cierre siempre, una lectura a la vez, respiro por sitio | Hecha, con pruebas |
| Permiso opcional por sitio, concedido y quitado desde la ventana de la extensión de recetas | Hecha; la ventana real del navegador **no** se vio |
| Recolector: transporte por fuente, `robots.txt` por la vía de siempre, cada lectura cuenta como petición | Hecha, con pruebas |
| Receta con `lectura: 'navegador'` y botón «Leer con mi navegador» por fuente en la app | Hecha |
| Suite completa y `pnpm verify` | Pasan (993 pruebas) |
| Prueba en Chromium con la extensión cargada (sitio pintado con JavaScript, apagar y encender, sin permiso, sin extensión, página rival) | Hecha con un navegador automatizado y sitios de mentira |
| Prueba pulsando el icono en Chrome, con la ventana de permiso real, en Firefox y contra sitios reales | **No** |
| Capa 5 (IA) | **No**: no se ha pedido |
| Pieza tuya | `renderGapMs` (`docs/aprendizaje/pendientes.md`, 25) |

Para probarla a mano: `pnpm start`, `pnpm ext:recetas:build` y carga `extension-recetas/.output/chrome-mv3`. En un sitio pintado con JavaScript, pulsa el icono, señala una entrada y activa «Leer esta página con mi navegador al actualizar» (el navegador te pedirá el permiso para ese sitio). Manda la receta, agrégala y mira cómo, al actualizar, se abre y se cierra una pestaña.

## Segunda extensión: señalar una entrada y generar la receta (8 de diciembre de 2026): construida, sin probar con el icono pulsado

Encargo del usuario: «otra extensión para las otras capas». Decisión D118, `arquitectura/adr/0030-la-extension-de-recetas-senala-una-entrada.md`. Código: `extension-recetas/` (WXT), `src/picker/`, `src/collector/recipe-infer*.ts`. Construye la capa 4 (receta por sitio generada). La capa 6 (navegador real) se construyó después (sección siguiente); la 5 (IA) no se ha pedido.

| Pieza | Estado |
|---|---|
| Deducir la receta de una entrada señalada (`recipe-infer.ts`, hilo con plazo) | Hecha, con pruebas |
| Pestaña de la extensión: réplica sin scripts, señalar con ratón o teclado, entradas marcadas, receta a la vista | Hecha |
| Comparar con lo que la app descarga (sin JavaScript) y avisar | Hecha |
| Oferta `{ type: 'recipe' }` por el puente (compartido con la primera extensión) y propuesta en la pantalla «Mi edición» | Hecha |
| Construcción para Chromium (`pnpm ext:recetas:build`) y Firefox (`pnpm ext:recetas:build:firefox`, manifiesto 3) | Hecha; Firefox sin probar |
| Prueba en Chromium con la extensión cargada (sitio servido completo, sitio pintado con JavaScript, señalar algo que no es lista, sin app, las dos extensiones a la vez) | Hecha con un navegador automatizado y sitios de mentira |
| Prueba pulsando el icono en Chrome, y en Firefox, y contra sitios reales | **No** |
| Capa 6 (leer con un navegador real, también al actualizar) | Hecha después, al confirmarla el usuario (sección siguiente) |
| Pieza tuya | `isStableClass` (`docs/aprendizaje/pendientes.md`, 24) |

Para probarla a mano: `pnpm start`, `pnpm ext:recetas:build`, y en `chrome://extensions` (modo de desarrollador) «Cargar descomprimida» sobre `extension-recetas/.output/chrome-mv3`. Abre tu Feed en `http://localhost:4173`, ve a un sitio sin feed y pulsa el icono.

## Extensión de navegador que ofrece el sitio que estás viendo (7 de diciembre de 2026): construida, sin probar con el icono pulsado

Encargo del usuario: que lo de las capas 1 a 3 también fuera una extensión de navegador. Decisión D117, `arquitectura/adr/0029-la-extension-ofrece-el-sitio-que-estas-viendo.md`. Código: `extension/` (WXT) y `src/bridge/`. Es el primer gesto de la pieza de núcleo del ADR 0016.

| Pieza | Estado |
|---|---|
| Ventana de la extensión: lee la pestaña (`activeTab`) con las capas 1 a 3 y enseña lo que encontró | Hecha |
| Puente a la pestaña de la app (origen comprobado) y propuesta en la pantalla «Mi edición» | Hecho |
| Primera lectura con la foto del navegador (transporte sembrado), sin tocar el recolector | Hecho |
| Construcción para Chromium (`pnpm ext:build`) y Firefox (`pnpm ext:build:firefox`, manifiesto 3) | Hecha; Firefox sin probar |
| Prueba en Chromium con la extensión cargada (sitio pintado con JavaScript, sitio con feed, otra página local, sin app) | Hecha con un navegador automatizado y un sitio de mentira |
| Prueba pulsando el icono en Chrome, y en Firefox | **No** |
| Los otros gestos (guardar página, citar selección, transporte) y la distribución | **No** (plan M1-E1, M1-E2) |
| Pieza tuya | `isInstanceOrigin` (`docs/aprendizaje/pendientes.md`, 23) |

Para probarla a mano: `pnpm start`, `pnpm ext:build`, y en `chrome://extensions` (modo de desarrollador) «Cargar descomprimida» sobre `extension/.output/chrome-mv3`. Abre tu Feed en `http://localhost:4173`, ve a un sitio y pulsa el icono.

## Lectura de páginas sin feed (1 de diciembre de 2026): construida, sin probar en sitios reales

Encargo del usuario: pasarle un sitio a la app y que traiga su contenido, hasta la capa 3 (feeds nativos, datos estructurados, lectura genérica). Decisiones D115 y D116, `arquitectura/adr/0028-lectura-de-paginas-sin-feed.md`. Código: `src/collector/page-*.ts`.

| Pieza | Estado |
|---|---|
| Capa 1: feeds anunciados, API de WordPress, rutas típicas | Ya estaba; ahora también corre en la versión web (D116) |
| Capa 2: JSON-LD, microdatos, Open Graph | Hecha |
| Capa 3: listados y artículo suelto | Hecha |
| Enganche con el recolector, descarga y hilo comunes con las recetas | Hecho |
| Aviso en la pantalla («Sin feed: la app lee la propia página») | Hecho |
| Prueba en sitios reales | **No**: el entorno no tenía internet |
| Pieza tuya | `pickLayer` (`docs/aprendizaje/pendientes.md`, 22) |

## Giro del territorio (16 de noviembre de 2026): diseño terminado, sin construir

Encargo: `../prompt-fable-territorio.md`. El usuario lo cambió en la primera ronda: el territorio se hace **fuera** de la app, con la IA de cada persona, y lo que se construye es recibirlo, conectarlo y el feed.

| Entregable | Estado |
|---|---|
| Leer el diseño y el código | Hecho |
| Ronda 1: enfoque | Hecho. D102 a D105 en `../decisiones.md` |
| Ronda 2: qué se comparte, medios y comercio | Hecho. D106 a D108; el usuario eligió lo recomendado |
| `../territorio.md` | Hecho, con fuentes fechadas y una lista de lo que no se pudo verificar |
| Contratos | Hecho en `src/contracts/`: `OfferNode`, `OfferContact`, `WorkMedium`, clase `collection`, `MediaRef.bytes` y `.reduced`, tres hallazgos de entrada y tres problemas de publicación. `pnpm verify` pasa: tipos, 86 pruebas y construcción |
| ADR 0027, el territorio se trae hecho | Hecho |
| Amenazas 28 a 33 | Hecho en `../arquitectura/03-amenazas.md` |
| Plan | Hecho en `10-territorio.md`: quince fichas en cuatro cortes, el prototipo PT1 y seis encargos de arranque |
| El inicio como flujo, por tramos o sin fin | Hecho: D109, `ProfileManifest.flow` en `src/contracts/perfil.ts` y la ficha T3-A5 |
| Caducidad modulable y continuación del flujo | Hecho: D110 y D111. El plazo `null` («no caduca») ya se respeta en `src/profile/operations.ts`, con seis pruebas. La pantalla de ajustes y la deriva son de T3-A5. «Pedir más a las fuentes» espera a M4-R9 y a un acuerdo de contrato |
| Estética de la app | Hecho: D120, piel «Micelio» de la app: placa de circuito atravesada por micelio (`src/world/skin.ts`, `src/app/app.css`, `src/app/skin.css`, tipografías empaquetadas, modo sobrio). La página publicada no cambia. Hecho: D121, piel modulable con panel «Piel» (estilo Soplado por defecto, Bordado o Facetado; transparencia; textura; organización). |
| `../README.md`, `../mapa-del-proceso.md`, `00-indice.md`, `../aprendizaje/pendientes.md` | Actualizados |

### Lo que queda abierto

| Punto | Quién |
|---|---|
| A10: si un mundo publicado puede conectarse a servidores que declara | El usuario, con lo que prepare T3-SG1 |
| La pieza del usuario en el contrato: `OfferContact` en `src/contracts/datos.ts` | El usuario |
| El formato «mundo en un texto» es provisional | Lo confirma o lo cambia el prototipo PT1 |
| La cuenta de 100 tareas no se recalculó | Se rehace al cerrar el corte 4 |
| `arquitectura/README.md`, `01-contexto-y-componentes.md`, `02-flujos.md` y `vision.md` siguen describiendo el editor del mundo dentro de la app | Quien tome T1-A1 propone el ajuste por acuerdo; mientras tanto manda `territorio.md` |
| Nada de esta sesión está en un commit | El usuario |

### Lo que no se hizo y conviene saber

- No se construyó ni se probó nada del giro: solo cambiaron tipos y documentos. El único cambio en código que corre es una línea en `src/core/codec.ts`, para que el codec conozca los campos de `Offer`.
- Ningún hecho legal se leyó en su fuente primaria. La lista está al final de `../territorio.md`.
- Las pruebas en navegador que piden T1-M1, T1-W2 y T2-W3 no se pueden automatizar hoy, porque el repositorio no tiene Playwright (P04). Sus fichas lo dicen.

**Qué sigue:** abrir hasta tres sesiones con los encargos de `10-territorio.md`. Recomendados: PT1, T1-E1 y T1-W1.

## Construcción del recorrido mínimo (15 de noviembre de 2026)

Un solo constructor (Claude) levantó **solo el recorrido**: crear un perfil desde un color → agregar una fuente RSS → ver una edición con su porqué → retener → cerrar guardando la maleta `.mundo` → reabrirla → marcar algo como público → descargar la carpeta pública. Todo lo demás de M0 quedó fuera. Las elecciones propias están en `../decisiones-provisionales.md` (P01–P32) y las piezas del usuario en `../aprendizaje/pendientes.md` (12, con `pnpm check:pending`).

| Ficha de M0 | Estado |
|---|---|
| M0-C1 andamiaje | **Parcial**: un solo paquete, `pnpm verify` (tipos + pruebas + construcción) y `pnpm check:pending`. Sin lint de fronteras, CI, licencias, deps ni tamaño (P01, P04) |
| M0-C2 contratos | **Parcial**: movidos a `src/contracts/` y compilan; sin Zod, JSON Schema ni dorados (P02) |
| M0-C3 banco de pruebas | **Parcial**: almacén en memoria con pruebas de conformidad, transporte de mentira (`src/testkit.ts`) |
| M0-C4 datos de fábrica | **Mínimo**: una receta de fábrica; sin vocabulario ni plantillas ni fuentes del afuera |
| M0-N1 codec | Hecho (sin vectores oficiales de JCS; ver P06) |
| M0-N2 retener | Hecho; migraciones **no** (solo existe la versión 1) |
| M0-S2 OPFS | **Hecho en versión mínima** (2026-11-30, D114): guarda solo y una pestaña; falta la salida «borrar de este navegador» |
| M0-S4 maleta | Hecho en versión mínima (P24, P25) |
| M0-I1, M0-I2 identidad y llavero | Hecho (vectores BIP-39 y `did:key` probados; age con la biblioteca fijada) |
| M0-I3 hoja de rescate | **No** |
| M0-F1 plegar | Hecho |
| M0-R1 conector y recolector | Hecho (RSS, Atom, JSON Feed; sin transporte `direct`, P18) |
| M0-X1 índice | **No** (P32) |
| M0-P1 publicador | Hecho en versión mínima: página sin JavaScript, datos firmados, `mundo.json`, `identity.json`, Atom y JSON Feed |
| M0-A1…A4 app | Hecho (puerta, feed, territorio, publicar) a 360 px y escritorio; sin *service worker* |
| M0-U1, U2, K1, K2, SF1, SG1 | **No** (solo `src/profile/operations.ts` como intenciones mínimas) |
| M0-V1 verificación | **Parcial**: el recorrido pasa en Vitest y se hizo a mano en el navegador. Sin pruebas de principios, lector de pantalla, cinco personas ni revisión de contratos |

### Qué sigue (propuesta, el usuario decide)

1. Probar con una fuente tuya real y anotar qué estorba.
2. ~~Persistencia en el navegador (OPFS) para no perder lo no guardado (P23).~~ Hecho en D114 (versión mínima).
3. Reescribir las 12 piezas tuyas.
4. Cerrar M0 de verdad: K2 completo antes de abrir maletas ajenas, hoja de rescate, pruebas de principios y accesibilidad con herramienta.

### Revisión de contratos (lo que estorbó)

- `Retain` no recibe un identificador; hace falta inyectarlo (P08).
- `Zone` no dice si es pública (P10).
- `Session` obliga a `outbound`, `rescueSheet` y `sync`, que M0 no necesita (P26).
- `BundleHeader` supone partes `core` + `media` y maleta sellada; M0 usa una parte sin sellar (P24).
- Firmar la vista pública y no el nodo completo (P09) no está escrito en `mundo.ts`.

## El encargo a Fable está terminado, salvo el paso 0

| Paso | Resultado |
|---|---|
| 0. Versionar | **Pendiente del usuario.** El repositorio está inicializado y los documentos originales están preparados para el primer commit. Falta configurar el nombre y el correo de Git: el usuario eligió hacerlo a mano. |
| 1. Leer todo | Hecho. |
| 2. Evaluación | `../evaluacion.md`: 27 hallazgos (5 bloqueantes, 9 altos, 9 medios, 4 bajos), con 37 fuentes fechadas. |
| 3. Propuestas | `../propuestas.md`: 27 recomendadas, 14 para prototipo, 11 descartadas. |
| 4. Rondas de preguntas | Seis rondas más la del perfil portátil. Registradas en `../decisiones.md` como D58 a D83, y D07, D09, D16, D19, D20, D27, D38, D42, D45, D47, D48, D56 y D57 actualizadas. Solo queda abierta D54 (piso legal de la red), que no bloquea la v1. |
| 5. Arquitectura | `../arquitectura/`: contexto y componentes, ocho contratos en TypeScript que compilan en modo estricto, diez flujos, modelo de amenazas, evolución y veinte ADR. Stack aprobado por el usuario. `arquitectura-v1.md` quedó integrada y se retiró. |
| 6. Ingeniería | `../ingenieria.md`: quince puertas de calidad, cada una un comando. |
| 7. Plan | `00-indice.md` y un archivo por fase: 85 fichas de tarea, 10 prototipos, la fase de red hasta sus criterios de decisión y lo posterior. |
| 8. Revisión del plan | En `00-indice.md`, sección "Revisión del plan": ocho correcciones aplicadas, las cuatro pruebas, los seis peligros, un premortem y los riesgos residuales. |
| 9. Arranque | En `00-indice.md`, sección "Arranque": cuatro encargos listos para pegar (M0-C1, M0-C2, M0-C4, M1-R4). |

## Consolidación del 12 de noviembre de 2026

A pedido del usuario, una segunda revisión con un criterio nuevo: la herramienta es para todo el mundo y debe ser funcional y cómoda.

| Qué | Dónde |
|---|---|
| Quince puntos de mejora, comparación de herramientas, la composición de diez elementos, el método de seguridad y veinte propuestas | `../consolidacion.md` |
| Dieciocho decisiones nuevas | `../decisiones.md`, D84 a D101 |
| Seis ADR nuevos y un contrato nuevo (`superficies.ts`); los nueve contratos compilan | `../arquitectura/adr/0021` a `0026`, `../arquitectura/contratos/` |
| Siete amenazas nuevas (21 a 27) | `../arquitectura/03-amenazas.md` |
| Veinte tareas nuevas, cambios a fichas existentes, etapas de lanzamiento y cinco tareas aplazadas a la 1.1 | `09-consolidacion.md` |
| Siete prototipos nuevos o adelantados | `06-prototipos.md` |

La versión 1.0 queda en 100 tareas. Seis carriles pueden empezar ya: los cuatro de antes más M0-U2 y M0-SG1.

## Qué sigue

1. **El usuario hace el primer commit** (paso 0) y un segundo commit con lo que escribió Fable.
2. El usuario lee `../evaluacion.md` y `00-indice.md`.
3. Se abren los carriles de arranque con los encargos de `00-indice.md`.

## Puntos que el usuario debería mirar

Fable tomó estas decisiones menores al escribir. Ninguna es difícil de cambiar ahora; todas lo serán después de M0.

| Punto | Dónde | Qué se asumió |
|---|---|---|
| El tamaño de M0 | `09-consolidacion.md` | M0 pasó de 19 a 26 tareas. Si se alarga, lo primero que sale es la hoja de rescate (M0-I3), que puede esperar a M1. |
| La revisión externa antes de la beta | ADR 0026 | Sin ella no hay beta pública. Si no hay financiación, vale una revisión voluntaria de alguien con oficio, dicho así en el aviso de la beta. |
| Bibliotecas jóvenes | ADR 0024 | El cifrado estándar usa una biblioteca en la versión 0.3 y con poca actividad. Se fija y se prueba; el formato es público y hay otras implementaciones. |
| Hechos sin verificar de la consolidación | `../consolidacion.md`, final | Cinco puntos que no pude confirmar el 12 de noviembre; ninguno sostiene una decisión. |
| Nombres de carpetas del perfil | ADR 0004 | En inglés (`territory`, `sediment`, `world`), como las claves de los datos. La tarea M0-C2 se lo pregunta al usuario antes de fijarlo. |
| Claves de datos en inglés | D16 | El usuario dijo "la interfaz en varios idiomas, el código puede estar en inglés". Que las claves de datos sigan al código es interpretación de Fable. |
| La bitácora de aprendizaje es una carpeta | D76 | `docs/aprendizaje/<tarea>.md` en vez de un solo archivo, para que dos tareas no editen el mismo. |
| Plazo de caducidad del territorio | ADR 0002 | Empieza desactivado: nada pasa al humus hasta que el usuario elija un plazo viendo sus consecuencias (D10). |
| Sedimento: 30 días | ADR 0002 | Valor inicial; ajustable. |
| El espejo de GitHub es legible, no sellado | ADR 0006 | El recolector necesita leer las fuentes. Lo privado se puede dejar fuera con el alcance del espejo. |
| La cáscara como tercera barrera del mundo | ADR 0011 | El código del mundo publicado nunca se sirve como página, para que funcione en hostings que comparten dirección. |

## Hechos que quedaron sin verificar

Están listados al final de `../evaluacion.md`. Los resuelve la tarea M1-R4 (matriz de fuentes), que puede empezar ya.
