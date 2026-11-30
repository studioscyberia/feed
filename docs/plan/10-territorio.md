# Giro del territorio: plan

Lo que cambia en el plan tras `../territorio.md` y las decisiones D102 a D108 del 16 de noviembre de 2026. Este archivo **manda sobre los archivos de fase y sobre `09-consolidacion.md`** donde digan otra cosa.

Cuatro partes: qué se mueve, el formato «mundo en un texto», las fichas por corte vertical y los encargos de arranque.

## En qué carpetas se trabaja

El código real es un solo paquete, `src/`, con una carpeta por módulo (P01 de `../decisiones-provisionales.md`). Las fichas de este archivo nombran rutas de `src/`, no de `packages/`. Cada carpeta equivale al paquete del mismo nombre del plan original.

Los comandos de criterio son de la forma `pnpm vitest run src/<carpeta>`, que corre solo las pruebas de esa carpeta. `pnpm verify` debe pasar siempre: incluye el recorrido mínimo (`src/profile/journey.test.ts`), que ninguna tarea puede romper.

## Qué se mueve

| Qué pasa | Fichas | Por qué |
|---|---|---|
| **Suben al frente**, retomadas aquí con otro identificador | M0-K1 → T1-K1 · M0-K2 → T1-E1 · M3-W2 → T1-W1 · M3-W3 → T1-W2 · M3-W4 → T2-W3 · M3-P2 → T2-P1 · M3-P3 → T2-A2 · M3-RD1 → T3-RD1 · M2-SG3 → T3-SG1 · parte de M1-U3 → T2-U1 | Son el camino principal (D102) |
| **Conviene hacerla antes de probar con personas** | M0-S2 (copia de trabajo en el navegador) | Hoy recargar la pestaña pierde lo no guardado (P23). Con fotos traídas duele más |
| **Caen de la 1.0** | M3-W6 (plantillas de fábrica), M3-W7 (perillas), el editor de código de M3-A13 | D102: el mundo se hace fuera |
| **Queda como está** | M3-W1 (el diseño nace de la marca) | Ya existe en `src/world/tokens.ts`; sirve al mundo mínimo de fábrica |
| **Se reduce** | M3-A13 | Queda la bitácora (D81), después del corte 4 |
| **Cambia** | M3-A14 (citas y zonas) | Las zonas pasan a ser colecciones (D106). Se rehace al abrir M3 |
| **Sin cambio** | Todo lo demás de M1, M2 y M4 | El feed sigue su plan; este giro corre por delante |

No recalculé la cuenta de 100 tareas: quince fichas nuevas retoman diez que ya existían y tres salen. La cuenta se rehace cuando se cierre el corte 4.

**«Lo que la v1 no hace» gana tres líneas** (`00-indice.md`):

- No tiene constructor ni editor del mundo: el mundo se hace fuera (D102).
- No tiene carrito, pagos ni datos de compradores (D108).
- El código del mundo no hace peticiones a la red (D105).

## El formato «mundo en un texto», versión 0

Una IA de conversación no siempre puede entregar archivos. Este formato le permite entregar un mundo entero como un solo texto que la persona copia y la puerta desempaca. **Es provisional: el prototipo PT1 lo pone a prueba antes de que nadie construya sobre él.**

```
MUNDO EN UN TEXTO 1
=== world/index.html
<!doctype html>
…
=== world/estilo.css
…
=== comparto/taller-de-ceramica.md
---
{ "type": "Offer", "kind": "service", "title": "Taller de cerámica", "price": "a convenir" }
---
Clases para grupos pequeños los sábados.
=== comparto/galeria.json
{ "type": "Map", "kind": "collection", "title": "Piezas", "members": ["comparto/cuenco.md"] }
=== FIN
```

| Regla | Por qué |
|---|---|
| La primera línea es exacta y lleva la versión | La puerta sabe qué está leyendo y rechaza versiones futuras |
| Cada archivo empieza con una línea `=== ruta` | Lo más simple que una IA reproduce sin equivocarse |
| Solo texto. Las fotos y los videos se **nombran**, no viajan | Los tiene la persona, no la IA. La puerta los pide (`missing-media`) |
| Un nodo se nombra por su ruta. El identificador, las fechas y el esquema los pone la puerta | Una IA no genera identificadores fiables |
| Todo lo de `comparto/` entra como público; lo de `privado/`, como privado | Una carpeta se entiende mejor que un campo |
| Una línea de contenido que empiece por `===` se escribe con `\` delante | Para que no se confunda con un corte |

Quien pueda entregar archivos entrega un ZIP con las mismas rutas. La puerta lo trata igual.

## Prototipo

### PT1 · ¿Puede una IA corriente producir un mundo que pase?

- **Pregunta:** con un texto de kit de una página, ¿una IA en su versión gratuita produce un mundo que respeta el formato, no pide nada a la red y muestra lo que comparte?
- **Posee:** `prototipos/pt1/**`; `docs/plan/estado/PT1.md`.
- **Depende de:** nada. **Paralela con:** todo.
- **Qué se hace:** un borrador del texto del kit; un programa pequeño que lee un «mundo en un texto» y dice si respeta el formato y qué referencias externas trae; y quince intentos: cinco pedidos distintos (una ceramista que da talleres, un lector que comparte su biblioteca, una ilustradora con portafolio, un consultor con servicios, un espacio personal con un juego) en tres IA distintas.
- **Criterio de decisión:** en al menos doce de quince intentos, el mundo pasa a la primera o tras una sola corrección que la persona pide copiando el aviso del programa.
  - **Si pasa:** el formato queda fijado y T1-K1 escribe el kit definitivo.
  - **Si no pasa:** se simplifica el formato o el texto y se repite. No se construye T1-K1 ni T1-A1 hasta que pase.
- **Decisiones y ADR:** D102, D105 · ADR 0027.
- **Principios:** segunda de las dos preguntas («¿qué pasa de verdad?») · vigila Poder (que solo funcione con una IA: se prueban tres) e Intérprete universal (que el texto haga a la IA deducir quién es la persona en vez de preguntar).
- **No programa:** es la pregunta entera. **Abuso:** un kit que pida datos privados; el borrador no pide nada que no se vaya a mostrar.
- **Aprender haciendo:** el usuario hace él mismo tres de los quince intentos, con sus propios pedidos, y anota dónde tuvo que explicarle algo a la IA.

## Corte 1 · Tráelo y míralo

**Qué entrega.** Una persona hace una página con fotos fuera de la app, la trae, ve en palabras llanas qué trae y la ve funcionar en la caja aislada.

### T1-E1 · Revisión de entrada y mundo en un texto

- **Objetivo:** leer un «mundo en un texto» o un ZIP que no creó esta puerta y revisarlo sin ejecutar nada: límites, rutas, esquemas, llavero y permisos plantados, referencias a otros servidores, medios que faltan. Poner identificadores y fechas a los nodos que llegan sin ellos.
- **Posee:** `src/entry/**`.
- **Depende de:** nada (los contratos ya están). **Paralela con:** PT1, T1-M1, T1-W1, T2-U1, T3-SG1.
- **Contratos:** implementa `Door.review`, `EntryReview`, `EntryFinding`, `EntryLimits` y la lectura de `ProfileSource` `text-bundle` (`perfil.ts`). No toca `src/stores/bundle.ts`: lo usa.
- **Terminado cuando:** `pnpm vitest run src/entry` pasa con quince entradas hostiles (rutas que salen de la carpeta, un archivo que se expande sin fin, cien mil archivos, un llavero plantado, un esquema del futuro, un texto sin cabecera) y con tres mundos de ejemplo: ninguna hostil entra sin aviso; un mundo que carga una tipografía de otro servidor produce `external-reference` con el servidor; uno que nombra una foto que no trae produce `missing-media`; ningún hallazgo sale de ejecutar código.
- **Decisiones y ADR:** D86, D102, D105, D94 · ADR 0022, 0027.
- **Principios:** línea 6 (la membrana también filtra lo que entra) · vigila Claridad (rechazar por sospecha: se informa y la persona decide, salvo lo que bloquea).
- **No programa:** no aplica; la parte visible es T1-A1. **Abuso:** amenazas 21 y 28: es lo que la tarea impide.
- **Aprender haciendo:** el usuario escribe la función que decide si una dirección dentro del código es «externa»: qué cuenta y qué no (¿un enlace que la persona pulsa?, ¿una imagen?).

### T1-M1 · Medios al entrar

- **Objetivo:** recibir una foto, producir su copia reducida en JPEG sin metadatos, calcular su huella y su tamaño, y decir si un video o un audio supera el límite.
- **Posee:** `src/media/**`.
- **Depende de:** nada. **Paralela con:** PT1, T1-E1, T1-W1, T2-U1, T3-SG1.
- **Contratos:** produce `MediaRef` con `hash`, `bytes` y `reduced` (`datos.ts`).
- **Terminado cuando:** `pnpm vitest run src/media` pasa: la parte pura (elegir dimensiones, nombrar por huella, clasificar por tamaño) tiene sus pruebas; y una prueba en navegador con una foto que lleva ubicación demuestra que la copia reducida no la conserva. Si esa prueba no se puede automatizar aún (no hay Playwright, P04), queda como comprobación manual descrita en la nota de traspaso, y se dice.
- **Decisiones y ADR:** D107, D98 · ADR 0024, 0027.
- **Principios:** líneas 3 y 6 · vigila Claridad (no se inspecciona qué muestra la foto).
- **No programa:** no aplica. **Abuso:** amenaza 29; una imagen preparada para agotar la memoria al decodificarla: límite de dimensiones antes de dibujar.
- **Aprender haciendo:** el usuario elige el lado mayor y la calidad de la copia reducida viendo tres fotos suyas a tres tamaños, y escribe la función que calcula las dimensiones.

### T1-W1 · Vista pública y puente

- **Objetivo:** un solo lugar que decide qué ve el código del mundo, con los tipos nuevos (`Offer`, colección, obra), y atender las peticiones del puente con límite de ritmo.
- **Posee:** `src/world/public-view.ts` y su prueba; `src/world/bridge/**`; `src/publisher/publish.ts`, solo para mover `isPublic` y `publicView` a su sitio nuevo sin cambiar lo que hacen.
- **Depende de:** nada. **Paralela con:** PT1, T1-E1, T1-M1, T2-U1, T3-SG1.
- **Contratos:** implementa `PublicNode`, `PublicQuery`, `BridgeRequest`, `BridgeResponse` (`mundo.ts`).
- **Terminado cuando:** `pnpm vitest run src/world` pasa, con una prueba que genera mil territorios al azar y comprueba que ningún nodo privado ni campo interno aparece en ninguna respuesta; una colección solo lista miembros públicos; y `pnpm verify` sigue pasando.
- **Decisiones y ADR:** D64 (barrera 1), D103, D106 · ADR 0011, 0027.
- **Principios:** línea 6 (membrana) · vigila Claridad.
- **No programa:** no aplica. **Abuso:** una consulta hecha para sacar lo privado por un vecino público; la prueba al azar lo cubre.
- **Aprender haciendo:** `isPublic` ya es pieza del usuario (la número 1 de `../aprendizaje/pendientes.md`). Se añade su compañera: la lista de campos de una `Offer` que pasan a la vista pública.

### T1-W2 · Caja aislada

- **Objetivo:** cargar el código del mundo en un marco sin acceso a la app ni a la red, darle `window.mundo`, y no correr un mundo traído hasta que la persona lo pida.
- **Posee:** `src/world/sandbox/**`.
- **Depende de:** T1-W1. **Paralela con:** T1-K1, T2-W3.
- **Contratos:** implementa `SandboxPolicy` y `WorldApi` del lado de la caja.
- **Terminado cuando:** una prueba en navegador con un mundo hostil que intenta pedir a la red, navegar la página, abrir ventanas, leer el almacenamiento y alcanzar a la app demuestra que todo falla y la app sigue respondiendo; un mundo no aceptado no carga ninguna imagen remota. Mismo aviso que T1-M1 si la prueba no se puede automatizar todavía.
- **Decisiones y ADR:** D64 (barrera 2), D105 · ADR 0011, 0027.
- **Principios:** salvaguarda 3 · vigila el cuerpo vacío (un mundo que no puede hacer nada).
- **No programa:** no aplica. **Abuso:** amenazas 3, 28, 31 y 33.
- **Aprender haciendo:** el usuario escribe un ataque más para el mundo hostil y comprueba que falla.

### T1-K1 · Kit para tu IA

- **Objetivo:** la carpeta pública con que cualquier IA ayuda a alguien a hacer su mundo: el formato en lenguaje llano, el texto para pegar, lo que el código puede y no puede, y cinco ejemplos.
- **Posee:** `kit/**`.
- **Depende de:** PT1 (aprobado), T1-E1. **Paralela con:** T1-W2, T2-W3.
- **Contratos:** fija el formato de `ProfileSource` `text-bundle`.
- **Terminado cuando:** `pnpm vitest run kit` pasa los cinco ejemplos por la revisión de T1-E1 sin hallazgos que bloqueen ni referencias externas; el texto del kit dice que todo viaja dentro del mundo, pide texto alternativo y contraste, empieza preguntando por la marca, y no pide datos privados, la frase ni la llave.
- **Decisiones y ADR:** D86, D102, D105, D44 · ADR 0022, 0027.
- **Principios:** líneas 1, 2 y 7 · vigila Intérprete universal (el kit pregunta, no deduce) y Poder (no nombra ninguna IA).
- **No programa:** copiar un texto, conversar, copiar el resultado. **Abuso:** amenazas 27 y 30.
- **Aprender haciendo:** el usuario escribe las cinco preguntas con que empieza la entrevista.

### T1-A1 · Traer mi mundo

- **Objetivo:** la puerta con tres caminos (traer mi mundo, todavía no tengo, solo mirar), la pantalla que muestra la revisión en palabras llanas, pedir las fotos que faltan con su texto alternativo, y ver el mundo en la caja. Sin pedir la frase.
- **Posee:** `src/app/Door.svelte`; `src/app/Bring.svelte`; `src/app/WorldView.svelte`; `src/app/App.svelte`; `src/app/state.svelte.ts`; `src/app/es.json`; `src/profile/session.ts`; `src/profile/bring.ts`.
- **Depende de:** T1-E1, T1-M1, T1-W2. **Paralela con:** T2-W3, T2-U1.
- **Contratos:** consume `EntryReview`, `Door.open` (un perfil abierto sin llave se lee y no actúa).
- **Terminado cuando:** una prueba recorre: pegar un mundo de ejemplo del kit, ver sus hallazgos, añadir dos fotos con su texto alternativo, ver el mundo en la caja y guardar la maleta, todo sin frase; `pnpm verify` pasa con el recorrido anterior intacto; la prueba de textos (`src/app/i18n.test.ts`) pasa; cada pantalla se comprobó a 360 píxeles y con teclado.
- **Decisiones y ADR:** D102, D97, D84, D99 · ADR 0027.
- **Principios:** línea 6 (marca antes que formulario) · vigila Miedo (un asistente de registro).
- **No programa:** es su primera pantalla. Se prueba con el guion de M0-U2. **Abuso:** un aviso de la revisión que se pueda saltar sin leer.
- **Aprender haciendo:** el usuario escribe el texto llano de cuatro hallazgos: referencia externa, foto que falta, llavero plantado y «trae código».

## Corte 2 · Publícalo

**Qué entrega.** La persona ve su mundo como lo verá un visitante, crea su llave en ese momento, descarga la carpeta pública y la arrastra a un hosting.

### T2-W3 · Cáscara

- **Objetivo:** la página pública que carga el mundo como dato dentro de la misma caja, la versión de `window.mundo` que lee archivos estáticos, y el contenido como HTML simple para quien no tiene JavaScript.
- **Posee:** `src/world/shell/**`.
- **Depende de:** T1-W1. **Paralela con:** T1-W2, T1-K1, T1-A1.
- **Contratos:** implementa `WorldApi` (publicado).
- **Terminado cuando:** una prueba en navegador demuestra que una carpeta pública servida desde la misma dirección que una página con un secreto guardado no puede leerlo; el mismo mundo se ve igual en la app y publicado; sin JavaScript la página lista lo que el mundo comparte, con sus textos alternativos.
- **Decisiones y ADR:** D64 (barrera 3), D26 · ADR 0011.
- **Principios:** línea 3 (funciona en cualquier hosting) · vigila Poder (la cáscara como pieza obligada).
- **No programa:** no aplica. **Abuso:** amenaza 4.
- **Aprender haciendo:** el usuario escribe el HTML sin JavaScript de una oferta.

### T2-P1 · Publicador con mundo, tipos nuevos y medios

- **Objetivo:** la carpeta pública con la cáscara, el código del mundo como dato, los nodos firmados de todos los tipos, las copias reducidas de las imágenes y los avisos nuevos.
- **Posee:** `src/publisher/**` (lo retoma de T1-W1).
- **Depende de:** T2-W3, T1-W1, T1-M1. **Paralela con:** T2-U1.
- **Contratos:** implementa `Publisher`, `PublishPlan` y los problemas `media-not-reduced`, `no-alt` y `media-too-large`.
- **Terminado cuando:** `pnpm vitest run src/publisher` pasa: publicar dos veces no cambia nada; una imagen pública sin copia reducida bloquea; un medio marcado como ajeno no sale; un video de 30 MB avisa; cada nodo publicado verifica con su llave; los feeds siguen validando.
- **Decisiones y ADR:** D26, D45, D68, D106, D107 · ADR 0012, 0027.
- **Principios:** líneas 1 y 6 · vigila Claridad.
- **No programa:** no aplica. **Abuso:** amenazas 19 y 29.
- **Aprender haciendo:** el usuario escribe cómo aparece una oferta en el feed Atom: qué va en el título y qué en el resumen.

### T2-A2 · Cómo me ven, la llave y descargar

- **Objetivo:** ver el mundo como un visitante antes de publicar, crear la llave en ese momento con su frase y sus palabras, resolver los avisos y descargar la carpeta.
- **Posee:** `src/app/Publish.svelte`; `src/app/Unlock.svelte`; `src/app/Words.svelte`; y retoma de T1-A1 `src/app/App.svelte`, `src/app/state.svelte.ts`, `src/app/es.json` y `src/profile/session.ts`.
- **Depende de:** T2-P1, T1-A1. **Paralela con:** T2-U1, T3-SG1.
- **Contratos:** consume `Publisher`, `PublishIssue`, `Signer`.
- **Terminado cuando:** una prueba recorre: «cómo me ven» sin frase, crear la llave, publicar, y comprobar que la carpeta descargada verifica; cada aviso lleva a lo que lo causa; la primera vez no se puede publicar sin haber pasado por «cómo me ven».
- **Decisiones y ADR:** D78, D97, D62, D93 · ADR 0012, 0024.
- **Principios:** líneas 4 y 6 (ver antes de actuar) · vigila Claridad.
- **No programa:** es el paso que más la puede detener. **Abuso:** amenaza 31: la frase solo se pide fuera del área del mundo.
- **Aprender haciendo:** el usuario escribe el texto de los tres avisos nuevos y qué hacer con cada uno.

### T2-U1 · Guía para publicar

- **Objetivo:** la guía con capturas para arrastrar la carpeta a un hosting gratuito, con al menos dos opciones y lo que cada una no admite.
- **Posee:** `docs/guias/publicar/**`.
- **Depende de:** nada: el publicador actual ya produce una carpeta. **Paralela con:** todo.
- **Contratos:** ninguno.
- **Terminado cuando:** existen dos guías probadas de extremo a extremo por el usuario con una carpeta real; cada una dice su límite de tamaño, si admite video y si admite mostrar productos, con enlace y fecha de la fuente; una persona que no programa completa una sin ayuda.
- **Decisiones y ADR:** D93, D104, D107, D108.
- **Principios:** línea 3 · vigila Poder (recomendar un solo hosting).
- **No programa:** es para ella. **Abuso:** una guía que lleve a un sitio falso; solo direcciones oficiales.
- **Aprender haciendo:** el usuario sigue una guía como si no supiera nada y marca dónde se perdió.

## Corte 3 · Conéctalo

**Qué entrega.** Otra persona pega la dirección de un mundo y ve en su feed lo que ese mundo comparte, con su porqué. El inicio pasa a ser ese flujo, por tramos o sin fin (D109).

### T3-RD1 · Leer otros mundos

- **Objetivo:** resolver una dirección como mundo, leer su manifiesto y sus nodos, verificar sus firmas y entregarlos como sedimento.
- **Posee:** `src/network/**`.
- **Depende de:** T2-P1. **Paralela con:** T3-SG1.
- **Contratos:** implementa `NetworkAdapter` (`static`), `ToSediment`, `VerifiedNode` (`red.ts`).
- **Terminado cuando:** `pnpm vitest run src/network` pasa con dos mundos de ejemplo: seguir, leer lo nuevo, rechazar una firma inválida, tratar una dirección que no es un mundo como feed normal, y entregar una oferta y una colección como entradas legibles.
- **Decisiones y ADR:** D68, D104, D106 · ADR 0012.
- **Principios:** línea 1 y prueba 3 (abre) · vigila Poder.
- **No programa:** no aplica. **Abuso:** amenazas 11 y 32.
- **Aprender haciendo:** el usuario escribe `toSediment` para una oferta: cómo se ve en su feed el servicio de otra persona.

### T3-A3 · Seguir un mundo y ver lo que comparte

- **Objetivo:** pegar una dirección, seguir ese mundo y ver en el feed lo que comparte, cada cosa según su tipo, con su porqué y su procedencia.
- **Posee:** `src/app/Feed.svelte`; `src/app/SharedItem.svelte`; `src/profile/operations.ts`; y retoma `src/app/es.json`.
- **Depende de:** T3-RD1, T2-A2. **Paralela con:** T3-SG1.
- **Contratos:** consume `NetworkAdapter`, `SedimentItem`.
- **Terminado cuando:** una prueba recorre: seguir un mundo de ejemplo y ver una nota, una foto con su texto alternativo, una colección y una oferta; la oferta no tiene botón de compra y su enlace muestra a qué servidor lleva; nada se reproduce solo.
- **Decisiones y ADR:** D68, D38, D108 · ADR 0012.
- **Principios:** líneas 4 y 5 · vigila Hipnosis y Miedo (una vitrina de tienda).
- **No programa:** pegar una dirección. **Abuso:** amenaza 32.
- **Aprender haciendo:** el usuario decide cómo se pinta una oferta ajena en el feed y escribe ese componente.

### T3-A5 · El inicio es el flujo

- **Objetivo:** que la pantalla de inicio sea el flujo continuo de la receta elegida, y que la persona module tres cosas desde una pantalla de ajustes del flujo:
  1. **El modo:** por tramos (un intervalo y un gesto al final de cada tramo) o sin fin (el tramo siguiente carga solo).
  2. **Qué pasa cuando se acaba lo que eligió la receta:** detenerse y decirlo, o seguir con la deriva (entradas al azar de lo que llegó y la receta no eligió, cada una marcada como «al azar» con su fuente).
  3. **Cuánto dura lo que llega:** un número de días o «no caduca», mostrando antes de aplicar cuánto ocupa lo guardado y cuánto se iría o se quedaría.
- **Posee:** `src/app/Flow.svelte`; `src/app/FlowSettings.svelte`; `src/feed/flow.ts` y su prueba; y retoma de T3-A3 `src/app/Feed.svelte`, `src/app/App.svelte`, `src/app/es.json` y `src/profile/operations.ts`.
- **Depende de:** T3-A3. **Paralela con:** ninguna del carril de la app. Puede ir antes o después de T4-A4, nunca a la vez.
- **Contratos:** consume `Rhythm` (`mode`, `pageSize`) de `feed.ts` y `ProfileManifest.flow` y `.decay` de `perfil.ts`; cada tramo es un `EditionNode`. La lectura del plazo ya existe y está probada (`readDecayDays` en `src/profile/operations.ts`).
- **Queda fuera:** el interruptor «pedir más a las fuentes» (`flow.whenDone.fetchMore`). El contrato `Connector` no sabe pedir entradas más antiguas; hace falta un acuerdo de contrato y llega con los conectores de APIs abiertas (M4-R9). La deriva usa también lo que haya entregado cualquier capturador (A12, resuelto).
- **Terminado cuando:** `pnpm vitest run src/feed` pasa: la misma receta y la misma semilla dan la misma fila de tramos, también con deriva; ninguna entrada se repite entre tramos; con la deriva apagada el flujo se detiene y lo dice; con la deriva encendida cada entrada al azar lleva su porqué; cuando no queda nada, el flujo lo dice. Y una prueba recorre: abrir la app y ver el flujo, seguir por tramos con el gesto, activar el modo sin fin y ver que carga solo, detener la carga con su control, cambiar el plazo a «no caduca» viendo su consecuencia, y comprobar que una receta ajena con cualquier contenido no cambia ninguno de los tres ajustes. Con teclado y lector de pantalla se llega a cada entrada y al control de detener.
- **Decisiones y ADR:** D109, D110, D111, D37, D38, D79, D10 · ADR 0002, 0009.
- **Principios:** líneas 4 y 5 (meseta: sin pico ni cifra) · vigila Hipnosis y el agujero negro (un sedimento que nunca caduca).
- **No programa:** es lo primero que ve cada día. Los tres ajustes se leen sin vocabulario del proyecto. **Abuso:** una receta compartida hecha para retener a quien la toma; ninguno de los tres ajustes viaja en la receta.
- **Aprender haciendo:** el usuario decide cuántas entradas trae un tramo y cómo se mezcla la deriva con lo demás, y escribe la función que arma el tramo siguiente a partir de lo ya visto.

### T3-SG1 · Privacidad con método

- **Objetivo:** recorrer con LINDDUN lo que cambia al traer un mundo y exponerse: qué enlaza dos caras de una persona, qué la identifica, qué se detecta de lo que lee. Dejar la recomendación para A10 (red del código publicado).
- **Posee:** `docs/seguridad/privacidad.md`.
- **Depende de:** nada. **Paralela con:** todo.
- **Contratos:** puede abrir acuerdos sobre `IdentityDocument` y `PublicManifest`.
- **Terminado cuando:** el documento existe; cada hallazgo tiene mitigación o se acepta por escrito; las opciones de A10 llegan al usuario con sus efectos y una recomendación.
- **Decisiones y ADR:** D94, D25, D105 · ADR 0026.
- **Principios:** línea 6 (distancia crítica) · vigila Claridad.
- **No programa:** el resultado son avisos claros. **Abuso:** amenazas 26, 28 y 30.
- **Aprender haciendo:** el usuario escribe qué delataría que dos de sus caras son la misma persona.

## Corte 4 · Comparte algo nuevo

**Qué entrega.** La persona añade una nota, una foto o una oferta desde la app y su mundo la muestra sin volver a la IA.

### T4-A4 · Añadir a lo que comparto

- **Objetivo:** crear desde la app una nota, una foto, un enlace, una obra o una oferta; agruparlas en una colección; y marcar como público algo retenido del feed.
- **Posee:** `src/app/Territory.svelte`; `src/app/Share.svelte`; `src/profile/compose.ts`; y retoma `src/app/es.json`.
- **Depende de:** T3-A3. **Paralela con:** ninguna del carril de la app.
- **Contratos:** produce `FragmentNode`, `EntityNode`, `OfferNode`, `MapNode`.
- **Terminado cuando:** una prueba recorre: añadir una foto y una oferta, ponerlas en una colección, y comprobar que el mundo de ejemplo las muestra por `window.mundo` sin cambiar su código; lo creado se guarda como archivos legibles.
- **Decisiones y ADR:** D103, D106, D107, D108 · ADR 0027.
- **Principios:** línea 6 (retener es hacer territorio) · vigila el cuerpo canceroso (un formulario por tipo que crezca hasta ser un constructor).
- **No programa:** es para ella. **Abuso:** publicar por descuido; el aviso de «hacer público» sigue en pie.
- **Aprender haciendo:** `OfferContact` es pieza del usuario (la número 13 de `../aprendizaje/pendientes.md`): qué canales de contacto admite una oferta.

### T4-V1 · Verificación del giro

- **Objetivo:** comprobar el recorrido entero con un mundo real y con personas.
- **Posee:** `src/profile/territory-journey.test.ts`; `docs/plan/estado/T4-V1.md`.
- **Depende de:** todas las anteriores. **Paralela con:** ninguna.
- **Contratos:** los consume todos; no cambia ninguno.
- **Terminado cuando:** la prueba del recorrido pasa; el usuario publicó un mundo hecho con su IA en un hosting gratuito y otro perfil lo sigue; cinco personas que no programan hicieron el corte 1 con el guion de M0-U2; se recorrieron las amenazas 28 a 33; se hizo el recorrido con lector de pantalla del mundo publicado.
- **Decisiones y ADR:** D67, D70, D84, D99.
- **Principios:** abre o cierra: ¿el mundo publicado abre a otros, o es una página solitaria?
- **No programa:** es su prueba. **Abuso:** recoger datos de quien prueba; no se guarda nada que la identifique.
- **Aprender haciendo:** el usuario anota qué le faltó para sentir suyo el mundo publicado.

## Quién posee qué

Ninguna pareja de tareas paralelas posee el mismo archivo.

| Carril | Tareas, en orden | Archivos |
|---|---|---|
| Prototipo | PT1 | `prototipos/pt1/**` |
| Entrada | T1-E1 | `src/entry/**` |
| Medios | T1-M1 | `src/media/**` |
| Mundo | T1-W1 → T1-W2, T2-W3 | `src/world/public-view.ts`, `src/world/bridge/**` → `src/world/sandbox/**`, `src/world/shell/**` |
| Publicar | T1-W1 → T2-P1 | `src/publisher/**` (primero solo `publish.ts`, para mover dos funciones) |
| Kit | T1-K1 | `kit/**` |
| Red | T3-RD1 | `src/network/**` |
| App | T1-A1 → T2-A2 → T3-A3 → T3-A5 y T4-A4, una tras otra | `src/app/**`, `src/profile/**`, `src/feed/flow.ts`. **Un solo carril, en fila:** comparten `es.json`, `App.svelte` y `session.ts` |
| Guías | T2-U1 | `docs/guias/publicar/**` |
| Seguridad | T3-SG1 | `docs/seguridad/privacidad.md` |
| Verificación | T4-V1 | `src/profile/territory-journey.test.ts` |

```mermaid
flowchart LR
  subgraph ya [Empiezan ya]
    PT1
    E1[T1-E1]
    M1[T1-M1]
    W1[T1-W1]
    U1[T2-U1]
    SG1[T3-SG1]
  end
  PT1 --> K1[T1-K1]
  E1 --> K1
  W1 --> W2[T1-W2]
  W1 --> W3[T2-W3]
  E1 & M1 & W2 --> A1[T1-A1]
  W3 & M1 --> P1[T2-P1]
  P1 & A1 --> A2[T2-A2]
  P1 --> RD1[T3-RD1]
  RD1 & A2 --> A3[T3-A3]
  A3 --> A5[T3-A5]
  A5 --> A4[T4-A4]
  A4 & K1 & U1 & SG1 --> V1{{T4-V1}}
```

## Encargos de arranque

Seis tareas pueden empezar de inmediato y a la vez. Cada encargo está listo para pegar en una sesión nueva, en su propio árbol de trabajo. Se recomienda abrir tres: PT1, T1-E1 y T1-W1.

---

**Encargo A · PT1 · ¿Puede una IA corriente producir un mundo que pase?**

```
Eres constructor del prototipo PT1 del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca.

Lee, en este orden: CLAUDE.md; docs/territorio.md completo; docs/plan/10-territorio.md (secciones «El formato mundo en un texto» y la ficha PT1); docs/arquitectura/adr/0027-el-territorio-se-trae-hecho.md y 0022; y docs/plan/00-indice.md (secciones «Cómo se trabaja» y «Protocolo de traspaso e integración»).

Tu tarea: averiguar con hechos si una IA en su versión gratuita puede producir un mundo que respete el formato. Escribe (1) un borrador del texto del kit, de una página, que entreviste a la persona empezando por su marca y le pida a la IA un «mundo en un texto»; (2) un programa pequeño en Node, sin dependencias, que lea ese texto y diga si respeta el formato y qué referencias a otros servidores trae; (3) una hoja para anotar quince intentos.

Es un prototipo: se tira. No toques src/ ni kit/. Posees solo prototipos/pt1/** y docs/plan/estado/PT1.md.

No puedes hablar tú con otras IA: los intentos los hace el usuario copiando tu texto. Prepáralo todo para que cada intento le tome cinco minutos, y pídele que haga él mismo al menos tres con sus propios pedidos. Esa es su pieza.

Criterio de decisión: en al menos doce de quince intentos (cinco pedidos por tres IA), el mundo pasa a la primera o tras una sola corrección que la persona pide copiando el aviso de tu programa. Si no se alcanza, propone al usuario qué simplificar del formato o del texto, con opciones y sus efectos, y repite. No declares que pasó sin los quince resultados anotados.

Al terminar, escribe en docs/plan/estado/PT1.md el resultado, qué falló más a menudo y qué cambiarías del formato. Si el formato cambia, dilo: T1-E1 y T1-K1 dependen de él.
```

---

**Encargo B · T1-E1 · Revisión de entrada y mundo en un texto**

```
Eres constructor de la tarea T1-E1 del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca. El primero aquí es «revisar sin ejecutar»: explícalo con un ejemplo antes de escribir código.

Lee, en este orden: CLAUDE.md; docs/territorio.md (secciones 4, 5 y 6); docs/plan/10-territorio.md (la sección del formato y la ficha T1-E1); docs/arquitectura/adr/0022 y 0027; las amenazas 21 y 28 de docs/arquitectura/03-amenazas.md; en src/contracts/perfil.ts, los tipos ProfileSource, EntryLimits, EntryFinding, EntryReview y Door; src/stores/bundle.ts, que ya hace una revisión mínima; y docs/plan/00-indice.md (secciones «Cómo se trabaja» y «Protocolo de traspaso e integración»).

Tu tarea: leer un «mundo en un texto» o un ZIP que no creó esta puerta y revisarlo sin ejecutar nada. Comprueba límites, rutas y esquemas; deja fuera llavero, permisos y espejos que traiga; busca en el HTML y el CSS referencias a otros servidores y las informa con el nombre del servidor; informa de los medios que el mundo nombra y no trae; pone identificador, fechas y esquema a los nodos que llegan sin ellos.

Posees solo src/entry/**. No toques src/stores/bundle.ts: úsalo. No cambies ningún contrato: si uno estorba, abre un acuerdo en docs/plan/acuerdos/. Tu código no devuelve textos para la persona, solo códigos de hallazgo: los textos son de T1-A1.

El formato «mundo en un texto» es provisional hasta que termine el prototipo PT1, que corre a la vez. Aísla su lectura en un solo archivo para que cambiarlo sea barato.

Deja una sola pieza para el usuario, marcada TODO(human): la función que decide si una dirección dentro del código es «externa». Pídesela con contexto (¿cuenta un enlace que la persona pulsa?, ¿una imagen?) y sigue con lo demás mientras llega.

Terminado cuando: `pnpm vitest run src/entry` pasa con quince entradas hostiles y tres mundos de ejemplo, como dice la ficha; y `pnpm verify` pasa.

Al terminar, escribe la nota de traspaso en docs/plan/estado/T1-E1.md, con la prueba de la persona que no programa y la línea «cómo se abusa de esto».
```

---

**Encargo C · T1-W1 · Vista pública y puente**

```
Eres constructor de la tarea T1-W1 del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca. El primero aquí es la «vista pública»: explícalo con un nodo de ejemplo antes de escribir código.

Lee, en este orden: CLAUDE.md; docs/territorio.md (sección 4); docs/plan/10-territorio.md (la ficha T1-W1); docs/arquitectura/adr/0011 y 0027; src/contracts/mundo.ts completo; en src/contracts/datos.ts, OfferNode, EntityNode, MapNode y MediaRef; src/publisher/publish.ts; y docs/plan/00-indice.md (secciones «Cómo se trabaja» y «Protocolo de traspaso e integración»).

Tu tarea: que exista un solo lugar que decide qué puede ver el código del mundo. Mueve isPublic y publicView de src/publisher/publish.ts a src/world/public-view.ts sin cambiar lo que hacen, añade la vista pública de Offer, de la colección (Map de clase collection, que solo lista miembros públicos) y de la obra (Entity de clase work), y escribe el puente: la función que atiende BridgeRequest y devuelve BridgeResponse, con límite de ritmo.

Posees solo src/world/public-view.ts y su prueba, src/world/bridge/**, y src/publisher/publish.ts únicamente para mover esas dos funciones. No toques nada más. isPublic lleva una marca TODO(human): muévela con su marca, no la reescribas.

Deja una sola pieza nueva para el usuario, marcada TODO(human): la lista de campos de una Offer que pasan a la vista pública. Pídesela con contexto y sigue con lo demás.

Terminado cuando: `pnpm vitest run src/world` pasa, incluida una prueba que genera mil territorios al azar y comprueba que ningún nodo privado ni campo interno aparece en ninguna respuesta, sea cual sea la consulta; y `pnpm verify` pasa con el recorrido mínimo intacto.

Al terminar, escribe la nota de traspaso en docs/plan/estado/T1-W1.md.
```

---

**Encargo D · T1-M1 · Medios al entrar**

```
Eres constructor de la tarea T1-M1 del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca. El primero aquí son los metadatos de una foto (EXIF): muéstrale los de una foto suya antes de escribir código.

Lee, en este orden: CLAUDE.md; docs/territorio.md (sección 9.2 y Fuentes T-03, T-05); docs/plan/10-territorio.md (la ficha T1-M1); la decisión D107 en docs/decisiones.md; docs/arquitectura/adr/0024; la amenaza 29 de docs/arquitectura/03-amenazas.md; MediaRef en src/contracts/datos.ts; y docs/plan/00-indice.md (secciones «Cómo se trabaja» y «Protocolo de traspaso e integración»).

Tu tarea: recibir una foto y producir su copia reducida en JPEG, sin metadatos, con su huella y su tamaño; y decir si un video o un audio supera 25 MB. Separa lo puro (calcular dimensiones, nombrar por huella, clasificar por tamaño), que se prueba en Node, de lo que necesita el navegador (decodificar y volver a codificar en un lienzo). Limita las dimensiones antes de dibujar. Safari no codifica WebP desde un lienzo: usa JPEG.

Posees solo src/media/**. No añadas dependencias sin un acuerdo en docs/plan/acuerdos/.

Deja una sola pieza para el usuario, marcada TODO(human): la función que calcula las dimensiones de la copia reducida. Antes, enséñale tres fotos suyas a tres tamaños para que elija viendo.

Terminado cuando: `pnpm vitest run src/media` pasa la parte pura; y una foto con ubicación, pasada por tu código en un navegador, sale sin ella. El repositorio no tiene pruebas en navegador todavía: si no puedes automatizar esa comprobación, descríbela paso a paso en tu nota y di con claridad que es manual. No la des por hecha sin haberla visto.

Al terminar, escribe la nota de traspaso en docs/plan/estado/T1-M1.md.
```

---

**Encargo E · T2-U1 · Guía para publicar**

```
Eres constructor de la tarea T2-U1 del proyecto de esta carpeta. Trabaja en español. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca. El primero aquí es «hosting estático»: explícalo con un ejemplo.

Lee, en este orden: CLAUDE.md; docs/territorio.md (sección 7 y Fuentes); docs/plan/10-territorio.md (la ficha T2-U1); las decisiones D93, D104, D107 y D108 en docs/decisiones.md; y docs/plan/00-indice.md (secciones «Cómo se trabaja» y «Protocolo de traspaso e integración»).

Tu tarea: dos guías, paso a paso y con capturas, para que alguien que nunca abrió una terminal arrastre su carpeta pública a un hosting gratuito. Antes de escribir, verifica en la página oficial de cada hosting, con enlace y fecha, su límite de tamaño, el archivo más grande que admite, si admite video y si sus condiciones permiten mostrar servicios o productos. Elige los dos con el usuario, dándole opciones con sus efectos. Una de las dos guías debe servir a quien muestra productos.

Posees solo docs/guias/publicar/**. La carpeta de prueba la produce la app actual: `pnpm start`, crear un perfil, hacer algo público y descargar.

Las capturas las toma el usuario siguiendo tu borrador: esa es su pieza. Pídele que lo siga como si no supiera nada y que marque dónde se perdió.

Terminado cuando: las dos guías están probadas de extremo a extremo por el usuario con una carpeta real, y cada dato de un hosting lleva su fuente y su fecha. No des una guía por probada si nadie la siguió.

Al terminar, escribe la nota de traspaso en docs/plan/estado/T2-U1.md.
```

---

**Encargo F · T3-SG1 · Privacidad con método**

```
Eres constructor de la tarea T3-SG1 del proyecto de esta carpeta. Trabaja en español. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca. El primero aquí es LINDDUN: explícalo con un ejemplo de este proyecto antes de empezar.

Lee, en este orden: CLAUDE.md; docs/principios.md; docs/territorio.md completo; docs/arquitectura/03-amenazas.md; docs/arquitectura/adr/0005, 0011, 0026 y 0027; la sección 6 de docs/consolidacion.md; IdentityDocument en src/contracts/perfil.ts y PublicManifest en src/contracts/mundo.ts; la ficha T3-SG1 en docs/plan/10-territorio.md; y docs/plan/00-indice.md (secciones «Cómo se trabaja» y «Protocolo de traspaso e integración»).

Tu tarea: recorrer con LINDDUN lo que cambia cuando una persona trae un mundo hecho fuera y se expone: qué permite enlazar dos caras suyas, qué la identifica, qué se detecta de lo que lee, qué revela una foto, qué queda en la IA que usó. Y dejar resuelto para el usuario el punto abierto A10 de docs/decisiones.md: si un mundo publicado puede declarar a qué servidores se conecta. Llévale las opciones con sus efectos, el peligro de cada una y tu recomendación; la decisión es suya.

Posees solo docs/seguridad/privacidad.md. Si encuentras una amenaza que no está en 03-amenazas.md, o un cambio necesario en un contrato, no los edites: abre un acuerdo en docs/plan/acuerdos/.

Deja una sola pieza para el usuario: que escriba, antes de leer lo tuyo, qué delataría que dos de sus caras son la misma persona.

Terminado cuando: el documento existe; cada hallazgo tiene mitigación o está aceptado por escrito; y las opciones de A10 llegaron al usuario. El criterio de tu trabajo es encontrar, no tranquilizar.

Al terminar, escribe la nota de traspaso en docs/plan/estado/T3-SG1.md.
```

---

### Lo que sigue al arranque

Cuando una tarea tenga su nota «integrada», se abren las que dependían de ella, con el encargo genérico del final de `00-indice.md` cambiando el identificador y añadiendo: «tu ficha está en `docs/plan/10-territorio.md`». T1-K1 y T1-A1 esperan además a que PT1 pase.
