# M0 · Contratos y esqueleto andante

> **Consolidación (2026-11-12).** `09-consolidacion.md` añade tareas a este hito y cambia algunas de estas fichas. Donde digan otra cosa, manda aquel archivo.

**Qué entrega.** El recorrido completo en su forma más delgada (D67). Tras la revisión del plan se sacaron de M0 cuatro tareas que el esqueleto no necesita (plan de sincronización, carpeta local, sistema de archivos y espejos): están en M1.

El recorrido: crear un perfil desde una marca, agregar una fuente, ver una edición con su porqué, retener un ítem, cerrar guardando una maleta, volver a abrirla y publicar una página.

**Terminado cuando:** pasa la tarea M0-V1 y el usuario hizo ese recorrido con una fuente real suya.

**Antes de tomar una ficha, lee:** `00-indice.md` (protocolo y roles), `../ingenieria.md` (definición de terminado) y los documentos que la ficha cita.

Cada ficha tiene los mismos campos. "Posee" lista los únicos archivos que la tarea puede crear o cambiar. "Paralela con" lista tareas que pueden correr a la vez porque no comparten archivos ni se necesitan.

## Carril C · Contratos y base

### M0-C1 · Andamiaje del repositorio

- **Objetivo:** dejar el repositorio listo para que muchas tareas trabajen sin pisarse: espacios de trabajo, configuración de tipos, estilo, pruebas e integración continua, `pnpm verify` funcionando con paquetes vacíos, el generador de registros (`tools/gen-registry`, que arma la lista de lentes y conectores a partir de sus carpetas para que nadie edite un archivo común) y `pnpm check:pending`, que lista las piezas del usuario aún sin escribir. Antes de instalar, verificar versión vigente y licencia de cada herramienta del stack (`arquitectura/README.md`).
- **Posee:** archivos de la raíz (`package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`, `.prettierrc`, `vitest.workspace.ts`, `.gitattributes`, `.gitignore`, `LICENSE`); `tools/**` salvo `tools/source-matrix/`, `tools/principles/` y `tools/perf/`; `.github/workflows/ci.yml`; `docs/dependencias.md`; y el `package.json`, `tsconfig.json` y `src/index.ts` vacío de cada paquete y app salvo `packages/contracts` y `packages/starter`, con todas las subrutas de `ingenieria.md` ya declaradas.
- **Depende de:** nada. **Paralela con:** M0-C2, M0-C4, M1-R4.
- **Contratos:** ninguno. Fija las puertas 1, 2, 3, 10, 11 y 12 de `ingenieria.md`.
- **Terminado cuando:** en un directorio limpio, `pnpm install --frozen-lockfile --ignore-scripts && pnpm verify` pasa; y `pnpm --filter tools test` demuestra que `pnpm lint` falla ante tres casos sembrados: un paquete puro que importa `node:fs`, un paquete que importa otro sin declararlo y un `{@html}` fuera del saneador.
- **Decisiones y ADR:** D14, D55, D83 · ADR 0018.
- **Principios:** líneas 2 y 7 · vigila Poder (que la integración continua sea un nodo obligado: todo corre en local).
- **Aprender haciendo:** el usuario escribe la lista de licencias permitidas en `tools/check-licenses/allowed.ts` y una frase por cada una diciendo por qué es compatible con la AGPL.

### M0-C2 · Los contratos como paquete

- **Objetivo:** mover `docs/arquitectura/contratos/*.ts` a `packages/contracts/src/`, escribir un validador Zod por cada tipo que se guarda en disco, generar su JSON Schema y crear los primeros archivos dorados del formato.
- **Posee:** `packages/contracts/**`; `golden/v1/format/**`; `docs/arquitectura/contratos/` (queda un `README.md` que apunta al paquete).
- **Depende de:** nada para empezar; M0-C1 para integrarse. **Paralela con:** M0-C1, M0-C4, M1-R4.
- **Contratos:** implementa todos como tipos y validadores. No cambia ninguno: lo que haya que ajustar pasa por un acuerdo.
- **Terminado cuando:** `pnpm --filter @rz/contracts test` valida cada archivo de `golden/v1/format/` contra su esquema y rechaza los de `golden/v1/format/invalid/`; `packages/contracts/schema/*.json` se regenera sin diferencias; y `pnpm check:contracts` falla si se altera un dorado sin subir `SCHEMA_VERSION`.
- **Decisiones y ADR:** D20, D21, D60, D61 · ADR 0002, 0003, 0004.
- **Principios:** línea 1 (los campos desconocidos se conservan) · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe a mano un dorado: una cita (`Quote`) de algo que le importe, en `golden/v1/format/quote-ejemplo.md`, con sus metadatos y su ancla.

### M0-C3 · Banco de pruebas y almacén en memoria

- **Objetivo:** los dobles que usarán todas las demás tareas: almacén en memoria, batería de conformidad de almacenes, transporte de mentira con respuestas guardadas, reloj fijo, azar con semilla y un constructor de perfiles de ejemplo.
- **Posee:** `packages/testkit/**`; `packages/stores/src/memory/**`.
- **Depende de:** M0-C1, M0-C2. **Paralela con:** M0-C4.
- **Contratos:** implementa `Store` (memoria) y `Transport` (de mentira). Define la batería que todo `Store` debe pasar.
- **Terminado cuando:** `pnpm --filter @rz/testkit test` pasa y el almacén en memoria supera la batería de conformidad, incluida la escritura condicional y `apply` con lotes atómicos.
- **Decisiones y ADR:** D59 · ADR 0001, 0018.
- **Principios:** línea 7 (segmentos verificables) · vigila Abolición (pruebas que dependen de internet y se abandonan).
- **Aprender haciendo:** el usuario escribe un caso de la batería: "escribir con una huella equivocada devuelve `conflict` y no cambia el archivo".

### M0-C4 · Datos de fábrica

- **Objetivo:** los archivos con que nace un perfil, como datos editables (D71): vocabulario local, doce tipos de enlace con sus textos en español e inglés, tres recetas de ejemplo, una plantilla de mundo sin JavaScript, listas de palabras vacías, la plantilla de `AGENTS.md` y un primer paquete de fuentes del afuera marcado como "sin verificar".
- **Posee:** `packages/starter/**` salvo `packages/starter/workflows/` y `packages/starter/templates/` distintas de `hoja/`.
- **Depende de:** nada para empezar; M0-C2 para su criterio. **Paralela con:** M0-C1, M0-C2, M1-R4.
- **Contratos:** consume `Vocabulary`, `RecipeNode`, `SourceNode`, `WorldManifest`.
- **Terminado cuando:** `pnpm --filter @rz/starter test` valida cada archivo contra su esquema, y una prueba confirma que ninguna receta se marca como "por defecto".
- **Decisiones y ADR:** D71, D31, D75 · ADR 0004.
- **Principios:** líneas 1 y 6 (plantillas como punto de partida) · vigila Poder (lo de fábrica como canon).
- **Aprender haciendo:** el usuario añade un tipo de enlace propio a `link-types.json` y escribe el texto inverso de tres de los doce ("me ayudó a comprender" visto desde el otro lado).

## Carril N · Núcleo

### M0-N1 · Leer, escribir, forma canónica y hash

- **Objetivo:** el `Codec`: leer y escribir nodos en Markdown con metadatos o en JSON según la regla única, conservar los campos desconocidos, producir la forma canónica JCS y su hash.
- **Posee:** `packages/core/src/codec/**`; `golden/v1/canon/**`.
- **Depende de:** M0-C2, M0-C3. **Paralela con:** M0-S2, M0-S4, M0-I2, M0-F1, M0-R1, M0-A1.
- **Contratos:** implementa `Codec`, `Stored` (`datos.ts`).
- **Terminado cuando:** `pnpm --filter @rz/core test codec` pasa: leer y escribir cada dorado da el mismo archivo byte a byte; los vectores de la RFC 8785 pasan; y una prueba de propiedades confirma que el hash no depende del orden de las claves ni de los campos desconocidos presentes.
- **Decisiones y ADR:** D20, D61 · ADR 0003, 0004.
- **Principios:** líneas 1 y 3 · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe `pathOf(node)`: la función que decide en qué carpeta y con qué nombre se guarda cada nodo.

### M0-N2 · Retener, tocar y migrar

- **Objetivo:** pasar un ítem del sedimento al territorio con su procedencia, registrar que un nodo fue tocado y dejar listo el camino de migraciones aunque solo exista la versión 1.
- **Posee:** `packages/core/src/territory/**`; `packages/core/src/migrate/**`.
- **Depende de:** M0-N1. **Paralela con:** M0-X1, M0-I1, M0-P1.
- **Contratos:** implementa `Retain`, `Migration`, `MigrationReport`, `Decay` (`datos.ts`).
- **Terminado cuando:** `pnpm --filter @rz/core test territory migrate` pasa: retener un ítem dorado da el nodo dorado; una migración de prueba de la versión 0 a la 1 transforma su dorado; y un archivo con versión 2 se lee sin tocarse.
- **Decisiones y ADR:** D60 · ADR 0002, 0004.
- **Principios:** líneas 4 y 6 (curar es hacer territorio) · vigila Abolición.
- **Aprender haciendo:** el usuario escribe el cuerpo de `retain`: qué campos del ítem pasan al nodo y cuáles quedan en la procedencia.

## Carril S · Almacenes

M0 solo necesita la copia de trabajo del navegador y la maleta. La carpeta local, el sistema de archivos y la sincronización entre almacenes llegan en M1.

### M0-S2 · Almacén del navegador (OPFS)

- **Objetivo:** la copia de trabajo dentro del navegador, con petición de almacenamiento persistente y la marca `evictable`.
- **Posee:** `packages/stores/src/opfs/**`.
- **Depende de:** M0-C3. **Paralela con:** M0-S4, M0-N1, M0-I2.
- **Contratos:** implementa `Store`.
- **Terminado cuando:** la batería de conformidad pasa dentro de Chromium, Firefox y WebKit con `pnpm --filter @rz/stores test:browser opfs`.
- **Decisiones y ADR:** D59, D62 · ADR 0001.
- **Principios:** línea 3 · vigila Abolición (confiar en un almacén que el navegador borra).
- **Aprender haciendo:** el usuario escribe `requestPersistence()`: pide persistencia y devuelve uno de tres estados que la interfaz mostrará.

### M0-S4 · La maleta

- **Objetivo:** empacar el perfil en un archivo `.mundo` y desempacarlo, sin sellar.
- **Posee:** `packages/stores/src/bundle/**`.
- **Depende de:** M0-C3. **Paralela con:** M0-S2, M0-N1, M0-I2.
- **Contratos:** implementa `Bundler`, `BundleHeader`.
- **Terminado cuando:** `pnpm --filter @rz/stores test bundle` pasa: empacar y desempacar el perfil de ejemplo da los mismos archivos; `.rz/` no entra; y el archivo lo abre una herramienta ZIP estándar.
- **Decisiones y ADR:** D62 · ADR 0006.
- **Principios:** línea 3 · vigila Abolición.
- **Aprender haciendo:** el usuario escribe el filtro que decide qué rutas entran en la maleta.

## Carril I · Identidad

### M0-I1 · Semilla, facetas y firmas

- **Objetivo:** crear la semilla y sus 24 palabras, derivar llaves de faceta, nombrarlas con `did:key`, firmar un nodo y verificarlo.
- **Posee:** `packages/identity/src/keys/**`.
- **Depende de:** M0-N1. **Paralela con:** M0-N2, M0-X1.
- **Contratos:** implementa `Verifier` y la parte de firma de `Signer`; `Proof` (`datos.ts`).
- **Terminado cuando:** `pnpm --filter @rz/identity test keys` pasa con vectores conocidos de BIP-39 y de `did:key`; firmar y verificar funciona; cambiar un byte invalida; una prueba de tipo desconocido se informa como desconocida.
- **Decisiones y ADR:** D61, D65 · ADR 0003, 0005.
- **Principios:** líneas 2 y 6 · vigila Miedo. Nunca código propio para firmar: solo lo que trae el navegador y bibliotecas auditadas.
- **Aprender haciendo:** el usuario escribe la clasificación de `verify`: cómo se reparte cada prueba entre válida, inválida y desconocida.

### M0-I2 · Llavero y secretos

- **Objetivo:** guardar la semilla y los secretos cifrados con la frase, y abrirlos.
- **Posee:** `packages/identity/src/keyring/**`.
- **Depende de:** M0-C2, M0-C3. **Paralela con:** M0-N1, M0-I1.
- **Contratos:** implementa `Keyring`, `SealedBox`, `KdfParams` y la parte de secretos de `Signer` (`perfil.ts`).
- **Terminado cuando:** `pnpm --filter @rz/identity test keyring` pasa: la frase equivocada falla sin dar pistas; los parámetros viajan con la caja; abrir tarda entre 0,5 y 2 segundos; y una prueba busca un secreto de ejemplo en toda la salida y no lo encuentra.
- **Decisiones y ADR:** D62, D65 · ADR 0005.
- **Principios:** línea 3 · vigila Abolición (perder el acceso).
- **Aprender haciendo:** el usuario escribe la estimación de fuerza de la frase y el umbral por debajo del cual la app avisa.

## Carriles F, R y X · Feed, recolección e índice

### M0-F1 · Plegar y la lente de novedades

- **Objetivo:** la función `fold` con un compositor mínimo, el azar con semilla y la primera lente.
- **Posee:** `packages/feed/src/fold/**`; `packages/feed/src/lenses/novelties/**`; `golden/v1/feed/m0/**`.
- **Depende de:** M0-C2, M0-C3. **Paralela con:** M0-N1, M0-R1, M0-A1.
- **Contratos:** implementa `Fold`, `Lens`, `Why`, `EditionNode` (`feed.ts`).
- **Terminado cuando:** `pnpm --filter @rz/feed test fold` pasa: la misma entrada y semilla dan la edición dorada; sin sedimento, la edición trae un intervalo que lo explica y no falla.
- **Decisiones y ADR:** D69, D31 · ADR 0009.
- **Principios:** línea 4 (cada entrada con su ruta) · vigila Poder (un puntaje global).
- **Aprender haciendo:** el usuario escribe el orden de la lente de novedades y su desempate.

### M0-R1 · Conector de feeds y recolector mínimo

- **Objetivo:** leer RSS, Atom y JSON Feed, y un recolector que recorre las fuentes con el transporte directo.
- **Posee:** `packages/connectors/src/feed-xml/**`; `packages/collector/src/run/**`; `packages/collector/src/transports/direct/**`.
- **Depende de:** M0-C2, M0-C3. **Paralela con:** M0-N1, M0-F1, M0-A1.
- **Contratos:** implementa `Connector`, `Collector`, `Transport` (`recoleccion.ts`).
- **Terminado cuando:** `pnpm --filter @rz/connectors test feed-xml` y `pnpm --filter @rz/collector test run` pasan: tres feeds de ejemplo dan su sedimento dorado; correr dos veces no duplica; una respuesta "sin cambios" no escribe nada.
- **Decisiones y ADR:** D58, D60 · ADR 0007.
- **Principios:** línea 3 · vigila Poder.
- **Aprender haciendo:** el usuario escribe el paso de un `<item>` de RSS a un ítem de sedimento: qué campo va dónde.

### M0-X1 · Índice en memoria

- **Objetivo:** el grafo y la búsqueda de texto en memoria, reconstruibles desde los archivos.
- **Posee:** `packages/index/**`.
- **Depende de:** M0-N1. **Paralela con:** M0-N2, M0-I1, M0-P1.
- **Contratos:** implementa `Index`, `TerritoryView` (`feed.ts`).
- **Terminado cuando:** `pnpm --filter @rz/index test` pasa: borrar y reconstruir da las mismas respuestas a una batería de consultas; y reconstruir el perfil de referencia cumple el presupuesto de 2 segundos.
- **Decisiones y ADR:** A05 · ADR 0010.
- **Principios:** línea 2 · sin peligro relevante.
- **Aprender haciendo:** el usuario escribe `links(id, dir, rel)`: la consulta de vecinos que salta los enlaces cortados.

## Carril P · Publicar

### M0-P1 · Publicador mínimo

- **Objetivo:** armar una carpeta pública simple: una página HTML con los nodos públicos, sus datos firmados, `mundo.json` y un feed Atom. Sin cáscara ni JavaScript del mundo todavía.
- **Posee:** `packages/publisher/src/plan/**`; `packages/publisher/src/feeds/atom/**`; `golden/v1/publish/m0/**`.
- **Depende de:** M0-N1, M0-I1. **Paralela con:** M0-N2, M0-X1.
- **Contratos:** implementa `Publisher.plan`, `PublicManifest`, `PublicIndex`, `PublishIssue` (`mundo.ts`).
- **Terminado cuando:** `pnpm --filter @rz/publisher test plan` pasa: el perfil de ejemplo da la carpeta dorada; bloquea ante un nodo sin firma, una referencia a algo privado y un medio ajeno copiado; todo nodo publicado verifica.
- **Decisiones y ADR:** D26, D45, D68 · ADR 0012.
- **Principios:** línea 6 (membrana) · vigila Claridad (que publicar exponga a terceros).
- **Aprender haciendo:** el usuario escribe `isPublic(node, zones)`: el predicado que decide qué cruza la membrana.

## Carril A · App

### M0-A1 · Armazón de la app

- **Objetivo:** la app vacía: rutas que se descubren por carpeta, función de traducción, política de contenido estricta, *service worker* mínimo que no se actualiza solo, y el lugar del indicador de resguardo.
- **Posee:** `apps/web/**` salvo `apps/web/src/areas/**`, `apps/web/e2e/**` y `apps/web/package.json` (que es de M0-C1); `packages/i18n/src/**`; `packages/i18n/messages/es/app.json`.
- **Depende de:** M0-C1. **Paralela con:** todo M0 salvo las demás tareas del carril A.
- **Contratos:** consume `BackupStatus`, `RouteStep.key`.
- **Terminado cuando:** `pnpm --filter web build` pasa; una prueba de humo carga la app, corta la red y vuelve a cargarla; `pnpm check:offline` y `pnpm check:size` pasan.
- **Decisiones y ADR:** D13, D16, D63 · ADR 0014, 0015.
- **Principios:** líneas 2 y 5 · vigila Hipnosis y Miedo.
- **Aprender haciendo:** el usuario escribe su primer componente Svelte: el indicador de resguardo, que recibe un estado y muestra un texto y un símbolo.

### M0-A2 · La puerta: entrar y salir

- **Objetivo:** crear un perfil desde una marca de color, abrirlo desde una maleta, elegir "equipo propio" o "equipo ajeno", escribir la frase y cerrar guardando.
- **Posee:** `apps/web/src/areas/door/**`; `packages/i18n/messages/es/door.json`.
- **Depende de:** M0-A1, M0-S2, M0-S4, M0-I1, M0-I2, M0-C4. **Paralela con:** M0-A3.
- **Contratos:** implementa `Door`, `Session`, `DeviceTrust`.
- **Terminado cuando:** `pnpm test:e2e -- door` pasa: crear un perfil muestra las 24 palabras una sola vez; cerrar entrega la maleta; reabrir funciona; la frase equivocada da un mensaje claro; en "equipo ajeno" no queda nada en el almacenamiento del navegador tras cerrar.
- **Decisiones y ADR:** D62, D65, D44 · ADR 0005, 0006.
- **Principios:** líneas 3 y 6 (marca antes que perfil) · vigila Miedo (un formulario de registro disfrazado).
- **Aprender haciendo:** el usuario escribe `wipe()`: la lista de lo que hay que borrar al salir de un equipo ajeno.

### M0-A3 · Feed y territorio mínimos

- **Objetivo:** agregar una fuente por dirección, ver la edición con el porqué de cada entrada, retener, y ver lo retenido.
- **Posee:** `apps/web/src/areas/feed/**`; `apps/web/src/areas/territory/**`; `packages/i18n/messages/es/feed.json` y `territory.json`.
- **Depende de:** M0-A1, M0-F1, M0-R1, M0-X1, M0-N2. **Paralela con:** M0-A2.
- **Contratos:** consume `Fold`, `Collector`, `Index`, `Retain`.
- **Terminado cuando:** `pnpm test:e2e -- feed` pasa contra una fuente de mentira servida en local: agregar, ver la edición, retener y encontrar el ítem en el territorio.
- **Decisiones y ADR:** D31, D35, D60 · ADR 0009.
- **Principios:** línea 4 · vigila Hipnosis.
- **Aprender haciendo:** el usuario escribe el componente que pinta el porqué de una entrada a partir de su ruta.

### M0-A4 · Publicar mínimo

- **Objetivo:** marcar un nodo como público y publicar la carpeta en una carpeta local o como descarga.
- **Posee:** `apps/web/src/areas/publish/**`; `packages/i18n/messages/es/publish.json`.
- **Depende de:** M0-A2, M0-P1. **Paralela con:** ninguna del carril A.
- **Contratos:** consume `Publisher`, `PublishPlan`.
- **Terminado cuando:** `pnpm test:e2e -- publish` pasa: publicar exige haber escrito la frase; la página generada muestra el ítem público y no muestra uno privado.
- **Decisiones y ADR:** D26, D62 · ADR 0012.
- **Principios:** línea 6 · vigila Claridad.
- **Aprender haciendo:** el usuario escribe el manejador del interruptor "público / privado" de un nodo y decide qué aviso muestra antes de hacerlo público.

## Verificación

### M0-V1 · Verificación de M0

- **Objetivo:** comprobar el hito de extremo a extremo y estrenar las pruebas de principios.
- **Posee:** `apps/web/e2e/m0.spec.ts`; `tools/principles/**`; `tools/perf/**`; `docs/plan/estado/M0.md`.
- **Depende de:** todas las de M0. **Paralela con:** ninguna.
- **Contratos:** consume todos.
- **Terminado cuando:** `pnpm test:e2e -- m0` recorre el esqueleto completo; `pnpm test:principles` pasa éxodo y refugio en su primera versión; se hizo el recorrido con lector de pantalla de la puerta y del feed; el usuario hizo el recorrido con una fuente suya y anotó en `docs/plan/estado/M0.md` qué le estorbó; y esa nota incluye la **revisión de contratos**: qué contrato estorbó a alguna tarea y qué acuerdos quedan por aplicar antes de abrir M1.
- **Decisiones y ADR:** D67, D70 · ADR 0018.
- **Principios:** las cuatro pruebas aplicadas al hito · vigila el cuerpo canceroso (lo que sobró) y el vacío (lo que faltó para que sirva).
- **Aprender haciendo:** el usuario escribe la comparación de la prueba de éxodo: qué significa que dos perfiles sean "el mismo".
