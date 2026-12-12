# M1 · Lector de verdad

> **Consolidación (2026-11-12).** `09-consolidacion.md` añade tareas a este hito y cambia algunas de estas fichas. Donde digan otra cosa, manda aquel archivo.

**Qué entrega.** Leer cada día: fuentes reales por los tres transportes, texto legible, importación del pasado propio, espejos con resguardo visible, recolección programada y una instancia que se actualiza solo cuando la persona quiere.

**Terminado cuando:** pasa M1-V1 y el usuario leyó sus fuentes durante una semana desde su propia instancia.

**Depende de:** M0 completo, incluida su revisión de contratos. Las fichas siguen el formato de `01-m0-esqueleto.md`.

## Carril R · Recolección

### M1-R4 · Matriz de fuentes

- **Objetivo:** probar con hechos qué transporte sirve para cada tipo de fuente. Resuelve A04. Puede empezar antes que cualquier otra tarea: es un programa independiente.
- **Posee:** `tools/source-matrix/**`; `docs/fuentes.md`.
- **Depende de:** nada. **Paralela con:** todo.
- **Contratos:** produce `SourceMatrixEntry[]` (`recoleccion.ts`).
- **Terminado cuando:** `node tools/source-matrix/run.mjs` (después de M0-C1, también `pnpm matrix`) escribe `docs/fuentes.md` con una fila por tipo de fuente (blog RSS, YouTube, Reddit, Mastodon, Bluesky, Hacker News, arXiv, Wikipedia, y las del paquete del afuera) y el resultado de pedirla desde una página y desde Node, con fecha. La columna de la extensión queda "sin probar" hasta M1-E1.
- **Decisiones y ADR:** D58, A04 · ADR 0007.
- **Principios:** método, paso 1 (mapear lo que existe) · vigila Miedo (suponer en vez de comprobar).
- **Aprender haciendo:** el usuario añade tres fuentes suyas a la lista y escribe la función que clasifica una respuesta fallida como `cors`, `blocked` u otra.

### M1-R2 · Transporte de recolector y orden de terminal

- **Objetivo:** el recolector fuera del navegador y la orden `rz`: `collect`, `pack`, `unpack`, `verify`.
- **Posee:** `packages/collector/src/transports/node/**`; `apps/cli/**`.
- **Depende de:** M1-S1. **Paralela con:** M1-R3, M1-R5, M1-R6, M1-S6, M1-S7, M1-E1, M1-D2.
- **Contratos:** implementa `Transport` (`collector`); consume `Collector`, `Store`, `Bundler`.
- **Terminado cuando:** `pnpm --filter cli test` pasa contra un servidor de fuentes local: `rz collect` deja sedimento en una carpeta, es idempotente, y se detiene al agotar el presupuesto dejando el resto para la próxima corrida.
- **Decisiones y ADR:** D58, D15 · ADR 0007.
- **Principios:** línea 3 · vigila Poder.
- **Aprender haciendo:** el usuario escribe la comprobación del presupuesto: cuándo el recolector deja de pedir.

### M1-R3 · Turnos, reintentos y caducidad del sedimento

- **Objetivo:** decidir qué fuentes tocan en cada corrida, espaciar los reintentos tras un error y borrar el sedimento caducado.
- **Posee:** `packages/collector/src/schedule/**`; `packages/collector/src/expire/**`.
- **Depende de:** M0. **Paralela con:** M1-R2, M1-R5, M1-R6.
- **Contratos:** implementa `SourceState`, `RunReport`; consume `ProfileManifest.decay`.
- **Terminado cuando:** `pnpm --filter @rz/collector test schedule expire` pasa con reloj fijo: una fuente no se pide antes de su intervalo; tras tres errores se espacia; el sedimento más viejo que el plazo se borra y el reciente no.
- **Decisiones y ADR:** D60, D19 · ADR 0002, 0007.
- **Principios:** línea 4 (el olvido forma parte del proceso) · vigila Abolición.
- **Aprender haciendo:** el usuario escribe `isDue(fuente, estado, ahora)`.

### M1-R5 · Descubrir feeds

- **Objetivo:** convertir una dirección cualquiera en candidatos de fuente: descubrimiento en la página, canales de YouTube, subreddits, perfiles del fediverso y listas de blogs.
- **Posee:** `packages/connectors/src/discover/**`.
- **Depende de:** M0, M1-R4 (sus resultados). **Paralela con:** M1-R2, M1-R3, M1-R6.
- **Contratos:** implementa `Connector.discover`, `SourceCandidate`.
- **Terminado cuando:** `pnpm --filter @rz/connectors test discover` pasa con páginas guardadas de cada tipo, y cada candidato trae el motivo por el que se propone.
- **Decisiones y ADR:** D30 · ADR 0007.
- **Principios:** línea 1 · vigila Poder (reglas especiales para pocas plataformas grandes).
- **Aprender haciendo:** el usuario escribe una regla: de la dirección de un subreddit a la de su feed.

### M1-R6 · Texto legible y saneado

- **Objetivo:** extraer el artículo de una página, convertirlo a Markdown, y el módulo único por donde pasa todo HTML ajeno antes de mostrarse.
- **Posee:** `packages/connectors/src/readable/**`; `apps/web/src/lib/sanitize/**`.
- **Depende de:** M0. **Paralela con:** M1-R2, M1-R3, M1-R5.
- **Contratos:** produce `SedimentItem.text`; fija la regla 1 de seguridad.
- **Terminado cuando:** `pnpm --filter @rz/connectors test readable` da el Markdown dorado de tres artículos, y `pnpm --filter web test sanitize` deja inofensivos veinte ejemplos de HTML hostil.
- **Decisiones y ADR:** D58 · ADR 0007; `arquitectura/03-amenazas.md`, amenaza 1.
- **Principios:** salvaguarda 3 · vigila Hipnosis (medios que se cuelan).
- **Aprender haciendo:** el usuario escribe la lista de etiquetas y atributos permitidos, y dice por qué deja fuera `style`.

### M1-R7 · Importadores: suscripciones y marcadores

- **Objetivo:** empezar con el pasado propio: una lista OPML y los marcadores exportados del navegador.
- **Posee:** `packages/connectors/src/importers/opml/**`; `packages/connectors/src/importers/bookmarks/**`; `apps/web/src/areas/import/**`; `packages/i18n/messages/es/import.json`.
- **Depende de:** M0, M1-R5. **Paralela con:** M1-S8, M1-A5, M1-A6.
- **Contratos:** implementa `Importer`.
- **Terminado cuando:** `pnpm --filter @rz/connectors test importers` y `pnpm test:e2e -- import` pasan: un OPML crea fuentes; un archivo de marcadores entra como sedimento, no como territorio.
- **Decisiones y ADR:** D73 · ADR 0007.
- **Principios:** línea 3 (éxodo desde servicios cerrados) · vigila el cuerpo canceroso (importarlo todo al territorio).
- **Aprender haciendo:** el usuario escribe el paso de un marcador a un ítem de sedimento.

## Carril E · Extensión

### M1-E1 · La extensión como transporte

> **Adelanto (7 de diciembre de 2026):** antes de esta ficha se construyó un gesto de la pieza de núcleo, «ofrecer a la app el sitio que se está viendo» (D117, ADR 0029), en `extension/` y `src/bridge/` con la estructura plana actual del repositorio. Esta ficha y M1-E2 siguen pendientes: el transporte, guardar la página y citar la selección. Falta además la comprobación de origen del transporte; la del puente es `isInstanceOrigin`. El 8 de diciembre se añadió una segunda extensión aparte (`extension-recetas/`, D118, ADR 0030) que genera recetas al señalar una entrada; usa el mismo puente. El 12 de diciembre esa extensión ganó la lectura de páginas a pedido de la app, con permiso por sitio (capa 6, D119, ADR 0031): conviene revisar esta ficha contra ese código antes de empezarla.

- **Objetivo:** una extensión que hace peticiones a pedido de la app y de nadie más.
- **Posee:** `apps/extension/**` salvo `apps/extension/src/capture/**`; `packages/collector/src/transports/extension/**`.
- **Depende de:** M0. **Paralela con:** M1-R2, M1-S6, M1-D2.
- **Contratos:** implementa `Transport` (`extension`), `ExtensionRequest`, `ExtensionResponse`.
- **Terminado cuando:** `pnpm --filter extension test:e2e` pasa en Chromium y Firefox: la app lee por la extensión una fuente sin CORS; un mensaje desde otra dirección se ignora; los permisos de red se piden por sitio.
- **Decisiones y ADR:** D66, D58 · ADR 0016.
- **Principios:** línea 3 · vigila Poder (las tiendas) y Miedo.
- **Aprender haciendo:** el usuario escribe la comprobación de origen: de quién acepta mensajes la extensión.

### M1-E2 · Guardar esta página y citar la selección

- **Objetivo:** los dos gestos de captura que la persona inicia.
- **Posee:** `apps/extension/src/capture/**`; `apps/web/src/areas/capture/**`; `packages/i18n/messages/es/capture.json`.
- **Depende de:** M1-E1, M1-R6. **Paralela con:** M1-S8, M1-A5.
- **Contratos:** implementa la rama `capture` de `ExtensionRequest`; produce `TextQuoteSelector`.
- **Terminado cuando:** `pnpm --filter extension test:e2e capture` pasa: guardar una página deja un ítem con su texto legible; citar una selección deja una cita con su ancla, y el ancla vuelve a encontrar el texto en la página.
- **Decisiones y ADR:** D66, D21 · ADR 0016.
- **Principios:** línea 6 (curar es hacer territorio) · vigila Claridad.
- **Aprender haciendo:** el usuario escribe cómo se arma el ancla de una selección: el texto exacto y un poco de lo que hay antes y después.

## Carril S · Almacenes y resguardo

Las cuatro primeras fichas vienen de M0: el esqueleto no las necesitaba.

### M1-N3 · Plan de sincronización

- **Objetivo:** la función pura que compara tres lados y decide qué copiar, unir o conservar por duplicado.
- **Posee:** `packages/core/src/sync/**`.
- **Depende de:** M0. **Paralela con:** M1-S1, M1-S3, M1-R2, M1-R4, M1-E1.
- **Contratos:** implementa `PlanSync`, `SyncPlan`, `SyncOp` (`perfil.ts`).
- **Terminado cuando:** `pnpm --filter @rz/core test sync` pasa, incluida la prueba de propiedades con al menos mil casos: tras aplicar el plan en memoria, toda versión que estaba en algún lado sigue existiendo en ambos.
- **Decisiones y ADR:** D59 · ADR 0008.
- **Principios:** líneas 3 y 7 · vigila Abolición (perder trabajo en silencio).
- **Aprender haciendo:** el usuario escribe la rama "cambiaron los dos lados" de `decide(local, remoto, base, ruta)`: cuándo se unen líneas y cuándo se conservan ambas versiones.


### M1-S1 · Almacén del sistema de archivos

- **Objetivo:** el adaptador para Node, que usarán la orden de terminal y el recolector.
- **Posee:** `packages/stores/src/node-fs/**`.
- **Depende de:** M0. **Paralela con:** M1-N3, M1-S3, M1-E1, M1-D2.
- **Contratos:** implementa `Store`.
- **Terminado cuando:** `pnpm --filter @rz/stores test node-fs` supera la batería de conformidad en un directorio temporal.
- **Decisiones y ADR:** D59, D15 · ADR 0001.
- **Principios:** línea 3 · vigila Poder.
- **Aprender haciendo:** el usuario escribe la comprobación de rutas: rechazar `..`, rutas absolutas y nombres reservados.


### M1-S3 · Almacén de carpeta local

- **Objetivo:** abrir una carpeta del equipo (una USB, por ejemplo) y trabajar sobre ella directamente, en navegadores que lo permiten.
- **Posee:** `packages/stores/src/folder/**`.
- **Depende de:** M0. **Paralela con:** M1-N3, M1-S1, M1-E1, M1-D2.
- **Contratos:** implementa `Store`.
- **Terminado cuando:** la batería de conformidad pasa en Chromium usando un directorio de OPFS como carpeta, y una prueba cubre el permiso revocado (`denied`) y su nueva petición.
- **Decisiones y ADR:** D59, D62 · ADR 0001.
- **Principios:** línea 3 (territorio transportable) · vigila Poder.
- **Aprender haciendo:** el usuario escribe la detección de soporte: qué devuelve la app cuando el navegador no abre carpetas, y qué ofrece en su lugar.


### M1-S5 · Aplicar la sincronización y el resguardo

- **Objetivo:** ejecutar un plan entre dos almacenes, guardar la base nueva y calcular el estado de resguardo.
- **Posee:** `packages/stores/src/sync/**`.
- **Depende de:** M1-N3. **Paralela con:** M1-S6, M1-S7, M1-R2.
- **Contratos:** implementa `SyncResult`, `BackupStatus`; consume `PlanSync`.
- **Terminado cuando:** `pnpm --filter @rz/stores test sync` pasa: dos almacenes en memoria convergen; una aplicación interrumpida se repite sin daño; un conflicto deja las dos versiones.
- **Decisiones y ADR:** D59 · ADR 0008.
- **Principios:** línea 3 · vigila Abolición.
- **Aprender haciendo:** el usuario escribe la regla de `backupState`: cuándo es "a salvo", "pendiente" o "en riesgo".



### M1-S6 · Almacén de GitHub

- **Objetivo:** leer y escribir un repositorio por la API, sin servidor intermedio, con varios archivos por commit.
- **Posee:** `packages/stores/src/github/**`.
- **Depende de:** M0. **Paralela con:** M1-S7, M1-R2, M1-E1.
- **Contratos:** implementa `Store` con `atomicBatch` y `versions`.
- **Terminado cuando:** la batería de conformidad pasa contra una API de GitHub de mentira, incluidos el límite de peticiones y el conflicto; y existe una prueba manual documentada contra un repositorio real del usuario.
- **Decisiones y ADR:** D19, D59 · ADR 0001.
- **Principios:** línea 3 · vigila Poder (GitHub como centro).
- **Aprender haciendo:** el usuario escribe la tabla que convierte cada código de respuesta de la API en un código de error del contrato.

### M1-S7 · Maleta sellada

- **Objetivo:** cifrar la maleta con la frase.
- **Posee:** `packages/stores/src/bundle-sealed/**`.
- **Depende de:** M0-S4, M0-I2. **Paralela con:** M1-S6.
- **Contratos:** implementa `Bundler` con `sealWith`; `BundleHeader.sealed`.
- **Terminado cuando:** `pnpm --filter @rz/stores test bundle-sealed` pasa: sellar y abrir devuelve los mismos archivos; la frase equivocada falla; cambiar un byte falla; la cabecera se lee sin frase.
- **Decisiones y ADR:** D62 · ADR 0006.
- **Principios:** línea 3 (refugio) · vigila Abolición. Solo cifrado del navegador y bibliotecas auditadas.
- **Aprender haciendo:** el usuario escribe la lectura y escritura de la cabecera en claro, y decide qué campos lleva.

### M1-S8 · Espejos e indicador de resguardo

- **Objetivo:** configurar espejos con su alcance, sincronizar, ver conflictos y tener siempre a la vista qué no está resguardado.
- **Posee:** `apps/web/src/areas/mirrors/**`; `packages/i18n/messages/es/mirrors.json`.
- **Depende de:** M1-S6, M1-S7, M1-S5, M1-S3. **Paralela con:** M1-R7, M1-E2, M1-A5, M1-A6.
- **Contratos:** consume `MirrorConfig`, `MirrorScope`, `SyncResult`, `BackupStatus`.
- **Terminado cuando:** `pnpm test:e2e -- mirrors` pasa: un espejo de carpeta y uno de GitHub de mentira se sincronizan; un conflicto muestra las dos versiones; el token se guarda en el llavero y no aparece en ningún archivo del espejo.
- **Decisiones y ADR:** D59, D62 · ADR 0008.
- **Principios:** línea 3 · vigila Abolición.
- **Aprender haciendo:** el usuario escribe el texto y la lógica del aviso de conflicto: qué se le dice a la persona y qué puede elegir.

## Carril D · Despliegue e instancia

### M1-D1 · Recolección programada

- **Objetivo:** que la persona active desde la app un flujo que recolecta cada hora en su espejo, con la versión del recolector fijada y sin ninguna llave.
- **Posee:** `packages/starter/workflows/**`; `apps/web/src/areas/schedule/**`; `docs/guias/recoleccion-programada.md`; `packages/i18n/messages/es/schedule.json`.
- **Depende de:** M1-R2, M1-R3, M1-S6. **Paralela con:** M1-D2, M1-A7.
- **Contratos:** consume `Collector`, `MirrorScope` (`sediment-and-feed`).
- **Terminado cuando:** `pnpm --filter @rz/starter test workflows` pasa: la plantilla se genera con un commit fijado, corre como máximo cada hora, no nombra ningún secreto de la persona y escribe el sedimento en su rama; una prueba ejecuta sus pasos en una carpeta temporal.
- **Decisiones y ADR:** D19, D58, D62 · ADR 0007.
- **Principios:** línea 3 · vigila Poder. La tarea programada nunca tiene la llave.
- **Aprender haciendo:** el usuario escribe las líneas del horario y del grupo de concurrencia del flujo, y explica qué pasa si dos corridas se pisan.

### M1-D2 · Tu instancia: versión, actualización y despliegue

- **Objetivo:** que cada persona despliegue su copia y decida cuándo actualizar, viendo antes qué cambia.
- **Posee:** `apps/web/src/sw/**`; `apps/web/src/areas/instance/**`; `.github/workflows/deploy.yml`; `tools/repro/**`; `docs/guias/tu-instancia.md`; `packages/i18n/messages/es/instance.json`.
- **Depende de:** M0-A1. **Paralela con:** M1-R2, M1-S6, M1-E1, M1-D1.
- **Contratos:** fija `version.json` (ADR 0014).
- **Terminado cuando:** `pnpm test:e2e -- instance` pasa con dos construcciones: la nueva no se activa sola; aceptar la activa; "volver a la anterior" funciona; y `pnpm check:repro` da el mismo hash en dos construcciones.
- **Decisiones y ADR:** D63 · ADR 0014.
- **Principios:** líneas 2 y 4 · vigila Poder (los mantenedores como centro).
- **Aprender haciendo:** el usuario escribe la comparación de permisos entre dos versiones: qué cuenta como "permiso nuevo".

## Carriles F y X · Feed e índice

### M1-F2 · Ritmo y lo ya visto

- **Objetivo:** ediciones acotadas o flujo por páginas que piden un gesto, y el registro de lo ya mostrado.
- **Posee:** `packages/feed/src/rhythm/**`; `packages/feed/src/seen/**`.
- **Depende de:** M0-F1. **Paralela con:** M1-X2 y todo el carril R.
- **Contratos:** implementa `Rhythm`; consume `FoldInput.seen`.
- **Terminado cuando:** `pnpm --filter @rz/feed test rhythm seen` pasa: la segunda página no repite la primera; lo visto no vuelve en la edición siguiente.
- **Decisiones y ADR:** D37, D38 · ADR 0009.
- **Principios:** línea 5 (meseta) · vigila Hipnosis.
- **Aprender haciendo:** el usuario escribe el corte de páginas del modo continuo.

### M1-X2 · Instantánea y actualización del índice

- **Objetivo:** abrir rápido con una instantánea y actualizar solo lo que cambió.
- **Posee:** `packages/index/src/snapshot/**`; `packages/index/src/update/**`.
- **Depende de:** M0-X1. **Paralela con:** M1-F2.
- **Contratos:** implementa `Index.snapshot`, `restore`, `update`.
- **Terminado cuando:** `pnpm --filter @rz/index test snapshot update` pasa: restaurar una instantánea da las mismas respuestas que reconstruir; una instantánea que no coincide con los archivos se descarta.
- **Decisiones y ADR:** A05 · ADR 0010.
- **Principios:** línea 3 (la caché siempre se puede borrar) · sin peligro relevante.
- **Aprender haciendo:** el usuario escribe la comprobación de que una instantánea sigue siendo válida.

## Carril A · App

### M1-A5 · Fuentes

- **Objetivo:** agregar con descubrimiento, pausar, ver errores y ver por qué transporte llega cada fuente.
- **Posee:** `apps/web/src/areas/sources/**`; `packages/i18n/messages/es/sources.json`.
- **Depende de:** M1-R5, M1-R3. **Paralela con:** M1-A6, M1-S8, M1-R7.
- **Contratos:** consume `SourceNode`, `SourceState`, `SourceCandidate`.
- **Terminado cuando:** `pnpm test:e2e -- sources` y su prueba de accesibilidad pasan: una fuente sin transporte disponible lo dice y ofrece instalar la extensión o usar la terminal.
- **Decisiones y ADR:** D30, D58 · ADR 0007.
- **Principios:** línea 4 (se ve de dónde viene) · vigila Poder.
- **Aprender haciendo:** el usuario escribe el mensaje para cada tipo de error de fuente.

### M1-A6 · Leer un ítem

- **Objetivo:** la vista de lectura: texto saneado, imágenes que cargan al acercarse y sin referente, ajuste para no cargarlas, abrir el original; y, al retener, guardar si la persona quiere una copia local del medio, marcada como ajena para que no salga a lo público.
- **Posee:** `apps/web/src/areas/reader/**`; `packages/core/src/media/**`; `packages/i18n/messages/es/reader.json`.
- **Depende de:** M1-R6. **Paralela con:** M1-A5, M1-S8.
- **Contratos:** consume `SedimentItem`, `FragmentNode`.
- **Terminado cuando:** `pnpm test:e2e -- reader` pasa, incluida la prueba con un feed hostil: nada se ejecuta y ningún medio se reproduce solo.
- **Decisiones y ADR:** D38 · ADR 0015; amenazas 1 y 12.
- **Principios:** línea 5 · vigila Hipnosis.
- **Aprender haciendo:** el usuario escribe el componente de imagen: cuándo carga y qué muestra mientras tanto.

### M1-A7 · Entrada en gradientes

- **Objetivo:** el primer minuto sin ninguna cuenta, y cada conexión como un paso opcional: importar, fuentes del afuera, extensión, espejo, recolección programada.
- **Posee:** `apps/web/src/areas/start/**`; `packages/i18n/messages/es/start.json`.
- **Depende de:** M1-R7, M0-A2. **Paralela con:** M1-D1.
- **Contratos:** consume `Importer`, `SourceNode`.
- **Terminado cuando:** `pnpm test:e2e -- start` pasa: una persona nueva llega a una edición con contenido en menos de un minuto sin crear ninguna cuenta; ningún paso es obligatorio.
- **Decisiones y ADR:** D67, D75 · ADR 0015.
- **Principios:** líneas 5 y 6 (sin formulario; se abre por donde la persona decide) · vigila el cuerpo vacío.
- **Aprender haciendo:** el usuario escribe el orden y los textos de los pasos opcionales.

## Verificación

### M1-V1 · Verificación de M1

- **Objetivo:** comprobar el hito, traducirlo y revisar amenazas.
- **Posee:** `apps/web/e2e/m1.spec.ts`; `packages/i18n/messages/en/**`; `docs/plan/estado/M1.md`.
- **Depende de:** todas las de M1. **Paralela con:** ninguna.
- **Contratos:** consume todos.
- **Terminado cuando:** `pnpm test:e2e -- m1` pasa; borrar el índice y reconstruirlo da el mismo estado; `pnpm test:principles` pasa éxodo, refugio y n−1 quitando la extensión, el espejo de GitHub y la terminal; `pnpm check:i18n --milestone` pasa con el inglés completo; se hizo el recorrido con lector de pantalla; se revisó `arquitectura/03-amenazas.md`; y la columna de la extensión de `docs/fuentes.md` está completa.
- **Decisiones y ADR:** D67, D70, D16.
- **Principios:** las cuatro pruebas aplicadas al hito.
- **Aprender haciendo:** el usuario escribe un caso de la prueba n−1 y traduce un catálogo al inglés.
