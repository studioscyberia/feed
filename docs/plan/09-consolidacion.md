# Consolidación del plan

Lo que cambia en el plan tras `../consolidacion.md` y las decisiones D84 a D101 del 12 de noviembre de 2026. Este archivo **manda sobre los archivos de fase** donde digan otra cosa.

Tres partes: lo que cambia en fichas que ya existían, las veinte fichas nuevas, y lo que pasa a la versión 1.1.

## Una prueba más en cada tarea

Toda ficha, vieja o nueva, gana dos líneas que el constructor escribe en su nota de traspaso:

- **La prueba de la persona que no programa** (D84): ¿puede usar esto alguien que nunca abrió una terminal, desde el aparato que ya tiene, sin pagar y sin pedir ayuda? Si la tarea no tiene parte visible, se dice "no aplica".
- **Cómo se abusa de esto** (D94): una línea sobre cómo usaría alguien esta pieza para dañar, y qué lo impide.

## Etapas de lanzamiento (D84)

| Etapa | Al cerrar | Quién puede usarla con comodidad | Condición |
|---|---|---|---|
| Alfa del constructor | M1 | El usuario | — |
| Alfa invitada | M2 | Pocas personas que el usuario invita y acompaña | Pruebas con cinco personas de M0, M1 y M2 hechas |
| Beta pública | M3 | Cualquiera, con aviso de que es una beta | Revisión externa de seguridad hecha (M3-SG4) |
| 1.0 | M4 | Cualquiera | Todo lo de `05-m4-exploracion.md` |

## Cambios en fichas existentes

| Ficha | Cambio | Decisión |
|---|---|---|
| M0-C1 | Usa pnpm 11 con una semana de espera para versiones nuevas. Añade `SECURITY.md`, el análisis de los flujos de integración continua, la búsqueda de fallos conocidos en dependencias y de secretos escritos por error, y las puertas `pnpm check:supply` y `pnpm test:hostile`. Declara los paquetes nuevos `packages/surface/` y `kit/` | D94 |
| M0-C2 | Incluye el contrato nuevo `superficies.ts` y los tipos añadidos a `perfil.ts`, `mundo.ts` y `red.ts`: módulos, revisión de entrada, maleta en dos, sobres, anillos, perillas | D86, D88, D90 |
| M0-I2 | Las cajas del llavero son archivos age. Vectores conocidos del formato como dorados | D95 |
| M0-S4 | La maleta tiene una parte principal y paquetes de medios que solo se añaden. La prueba incluye un perfil con 200 imágenes: guardar tras cambiar un texto no reescribe ningún paquete de medios | D98 |
| M0-A1 | Activa Trusted Types en la política de contenido. Cada pantalla se diseña a la vez para 360 píxeles y para escritorio. Usa los componentes de M0-U1 | D90, D94, D99 |
| M0-A2 | Depende además de M0-K2 y M0-I3. Abre también un "mundo en un texto". La llave se pide cuando hay algo que proteger, no en el primer segundo | D86, D97 |
| M0-A3, M0-A4 | Llaman a las intenciones de M0-SF1; no hablan con los paquetes del núcleo por su cuenta. M0-A4 entrega "descargar mi mundo" como carpeta lista para arrastrar a un hosting | D90, D93 |
| M0-V1 | Añade: la primera prueba con cinco personas, y el recorrido STRIDE de los componentes de M0 | D94, D99 |
| M1-R6 | Compara Readability y Defuddle sobre los mismos veinte artículos y elige con el resultado; lo registra como acuerdo de dependencia | Q16 |
| M1-S7 | Sella con age: cada parte de la maleta por separado | D95 |
| M1-V1 | Añade: prueba con cinco personas; lista ASVS; dos aparatos de la misma persona (teléfono y portátil) editando el mismo perfil durante una semana | D94, D99, C06 |
| M2-V1 | Añade: prueba con cinco personas. Es la condición de la alfa invitada | D84 |
| M3 (criterio del hito) | Donde decía "lo edita con código y con una sugerencia de IA", dice: "lo edita con código y con plantillas con perillas, y entra por la revisión de entrada un mundo hecho con el kit y la IA del usuario" | D86, D101 |
| M3-P2 | Publica también, si la persona quiere, a quién sigue, sus anillos y las marcas de huéspedes | D88, D89 |
| M3-V1 | La beta pública exige M3-SG4. Quita la prueba n−1 "sin IA", que ya no aplica | D84, D101 |
| M4-V1 | Añade: lista ASVS y prueba con cinco personas de la 1.0 | D94, D99 |

## Fichas nuevas

Mismo formato que `01-m0-esqueleto.md`, con las dos líneas nuevas.

### En M0

#### M0-U1 · Componentes y palabras llanas

- **Objetivo:** una docena de componentes de interfaz accesibles (botón, campo, lista, aviso, diálogo, pestañas, tarjeta de entrada, indicador), y el vocabulario de la interfaz en dos capas: la palabra llana y, debajo, el término del proyecto.
- **Posee:** `apps/web/src/ui/**`; `packages/i18n/glossary/**`; `docs/guias/estilo.md`.
- **Depende de:** M0-C1. **Paralela con:** todo M0 salvo M0-A1, que la consume.
- **Contratos:** consume `Brief` (`superficies.ts`).
- **Terminado cuando:** `pnpm --filter web test ui` y `pnpm test:a11y -- ui` pasan: cada componente funciona con teclado y lector de pantalla a 360 píxeles y en escritorio; `pnpm check:i18n` falla si una pantalla usa un término del proyecto sin su palabra llana.
- **Decisiones y ADR:** D99, D90 · ADR 0015, 0025.
- **Principios:** líneas 5 y 6 · vigila Miedo (copiar patrones de plataforma porque "así se hace").
- **No programa:** es la tarea que más lo decide. **Abuso:** un componente que oculte un aviso de seguridad; los avisos no se pueden cerrar sin leerlos.
- **Aprender haciendo:** el usuario elige las palabras llanas de diez términos (sedimento, humus, lente, receta, plegar, retener…) y escribe por qué.

#### M0-U2 · Guion de pruebas con personas

- **Objetivo:** el método para probar con cinco personas que no programan: cómo invitarlas, tres tareas por hito, qué se observa, qué no se dice y cómo se anota. Puede empezar ya: no depende de código.
- **Posee:** `docs/uso/**`.
- **Depende de:** nada. **Paralela con:** todo.
- **Contratos:** ninguno.
- **Terminado cuando:** existe `docs/uso/guion.md` con las tres tareas de M0 y una hoja de observación, y el usuario lo ensayó con una persona sobre un prototipo en papel.
- **Decisiones y ADR:** D99, D84.
- **Principios:** segunda de las dos preguntas ("¿qué pasa de verdad?") · vigila Intérprete universal (interpretar a la persona en vez de mirar lo que hace).
- **No programa:** es su instrumento. **Abuso:** recoger datos de quien prueba; no se graba ni se guarda nada que la identifique.
- **Aprender haciendo:** el usuario escribe las tres tareas de M0 con sus palabras, sin nombrar ninguna pieza de la interfaz.

#### M0-K1 · Kit para tu IA

- **Objetivo:** la carpeta pública con que cualquier IA puede ayudar a alguien a crear su mundo: el formato explicado en lenguaje llano, un texto listo para pegar que entrevista a la persona, el formato "mundo en un texto" y tres ejemplos.
- **Posee:** `kit/**`.
- **Depende de:** M0-C2. **Paralela con:** M0-C3, M0-C4, M0-U1.
- **Contratos:** consume los esquemas de `@rz/contracts`; define el formato de `ProfileSource` `text-bundle`.
- **Terminado cuando:** `pnpm --filter kit test` valida los tres ejemplos contra los esquemas; y el usuario creó un mundo con su propia IA usando solo el kit, y ese mundo pasó la revisión de entrada. El texto del kit nunca pide datos privados ni menciona llaves.
- **Decisiones y ADR:** D86 · ADR 0022.
- **Principios:** líneas 1, 2 y 7 (artesano con sus herramientas) · vigila Intérprete universal: el kit pregunta, no deduce quién es la persona.
- **No programa:** copiar un texto, conversar, copiar el resultado. **Abuso:** un kit falso que pida la frase; el verdadero dice que ninguna IA la necesita.
- **Aprender haciendo:** el usuario escribe las cinco preguntas con que la IA empieza la entrevista: qué le pediría a alguien para ayudarlo a encontrar su marca.

#### M0-K2 · Revisión de entrada

- **Objetivo:** revisar, sin ejecutar nada, todo perfil que no creó esta puerta: límites, rutas, esquemas; dejar fuera llavero, permisos y espejos ajenos; mostrar el resultado antes de entrar.
- **Posee:** `packages/core/src/entry/**`; `apps/web/src/areas/entry/**`; `packages/i18n/messages/es/entry.json`.
- **Depende de:** M0-N1, M0-S4. **Paralela con:** M0-N2, M0-I1, M0-X1.
- **Contratos:** implementa `Door.review`, `EntryReview`, `EntryFinding`, `EntryLimits`.
- **Terminado cuando:** `pnpm --filter @rz/core test entry` pasa con doce perfiles hostiles: rutas que salen de la carpeta, un archivo que se expande sin fin, cien mil archivos, un llavero plantado, permisos plantados, un esquema del futuro. Ninguno entra sin aviso y ninguno escribe fuera de su copia.
- **Decisiones y ADR:** D86, D94 · ADR 0022, 0026.
- **Principios:** línea 6 (la membrana también filtra lo que entra) · vigila Claridad (rechazar por sospecha: se informa y la persona decide, salvo lo que bloquea).
- **No programa:** ve una lista corta en palabras llanas. **Abuso:** es justo lo que la tarea impide: amenaza 21.
- **Aprender haciendo:** el usuario escribe los tres límites iniciales y el texto de un hallazgo.

#### M0-SF1 · Intenciones

- **Objetivo:** la capa que el núcleo ofrece a cualquier superficie: capturar, escribir, leer la edición, retener, responder, ver el resguardo; y la forma breve de cada resultado.
- **Posee:** `packages/surface/**`.
- **Depende de:** M0-C2, M0-C3. **Paralela con:** la primera ola de M0.
- **Contratos:** implementa `Intents`, `Intent`, `Brief`, `Surface`.
- **Terminado cuando:** `pnpm --filter @rz/surface test` recorre el esqueleto de M0 solo con intenciones, sin navegador, contra los dobles del banco de pruebas.
- **Decisiones y ADR:** D90 · ADR 0025.
- **Principios:** líneas 1 y 2 · vigila Hipnosis (ninguna superficie puede más que otra).
- **No programa:** no aplica. **Abuso:** una superficie que salte la llave; una intención que exige llave responde `locked`.
- **Aprender haciendo:** el usuario escribe la forma breve de una entrada del feed: título, una línea y un porqué.

#### M0-SG1 · Modelo de amenazas vivo

- **Objetivo:** dibujar el modelo con Threat Dragon a partir de `arquitectura/`, recorrerlo por elemento con STRIDE y dejar la plantilla de casos de abuso. Puede empezar ya.
- **Posee:** `docs/seguridad/**` salvo `privacidad.md` y `revision-externa.md`.
- **Depende de:** nada. **Paralela con:** todo.
- **Contratos:** ninguno.
- **Terminado cuando:** `docs/seguridad/modelo.json` abre en Threat Dragon y cubre cada componente y cada flujo de `arquitectura/`; cada amenaza de `03-amenazas.md` está en el modelo; y las que el recorrido encuentre de más quedan añadidas a `03-amenazas.md` por acuerdo.
- **Decisiones y ADR:** D94 · ADR 0026.
- **Principios:** salvaguarda 3 · vigila Claridad.
- **No programa:** no aplica. **Abuso:** un modelo que tranquiliza en vez de buscar; el criterio es encontrar, no cubrir.
- **Aprender haciendo:** el usuario recorre un componente, la puerta, con las seis preguntas y escribe lo que encuentra antes de leer lo del agente.

#### M0-I3 · Hoja de rescate

- **Objetivo:** la página para imprimir con las 24 palabras, su código y las instrucciones; y recuperar un perfil con ella.
- **Posee:** `packages/identity/src/rescue/**`; `apps/web/src/areas/rescue/**`; `packages/i18n/messages/es/rescue.json`.
- **Depende de:** M0-I1, M0-I2. **Paralela con:** M0-P1, M0-K2.
- **Contratos:** implementa `RescueSheet`, `Session.rescueSheet`.
- **Terminado cuando:** `pnpm test:e2e -- rescue` pasa: con la hoja y sin la frase se abre un llavero y se pone una frase nueva; la hoja no se guarda en ningún archivo ni queda en caché; dice en grande qué es.
- **Decisiones y ADR:** D97, D65 · ADR 0024.
- **Principios:** línea 3 · vigila Abolición.
- **No programa:** imprimir y guardar. **Abuso:** amenaza 24; la hoja lo advierte.
- **Aprender haciendo:** el usuario escribe el texto de la hoja: qué es, dónde guardarla, qué hacer si la pierde.

### En M1

#### M1-A8 · Escribir

- **Objetivo:** un editor en el que se escribe como en una app de notas y que guarda Markdown: notas, publicaciones y comentarios. La biblioteca se elige al empezar, comparando dos, por acuerdo de dependencia.
- **Posee:** `apps/web/src/areas/write/**`; `packages/core/src/compose/**`; `packages/i18n/messages/es/write.json`.
- **Depende de:** M0. **Paralela con:** todo M1 salvo M1-A9.
- **Contratos:** implementa la intención `write`; produce `FragmentNode` con `body`.
- **Terminado cuando:** `pnpm test:e2e -- write` y su prueba de accesibilidad pasan: lo escrito se guarda como Markdown legible; abrir el archivo con otro editor, cambiarlo y volver no pierde nada; funciona a 360 píxeles; pegar HTML ajeno pasa por el saneador.
- **Decisiones y ADR:** D91 · ADR 0015.
- **Principios:** línea 6 (hacer territorio propio) · vigila el cuerpo canceroso (un procesador de textos entero).
- **No programa:** es para ella. **Abuso:** pegar contenido hostil; se sanea.
- **Aprender haciendo:** el usuario decide qué formatos ofrece la barra y cuáles deja fuera, y escribe por qué.

#### M1-A9 · Compartir a mi mundo

- **Objetivo:** en Android, la app instalada aparece al compartir desde otras apps y convierte lo compartido en una captura. En los demás aparatos, pegar una dirección hace lo mismo.
- **Posee:** `apps/web/src/areas/share/**`; la entrada de compartir del manifiesto de la app (por acuerdo con M0-A1); `packages/i18n/messages/es/share.json`.
- **Depende de:** M0-SF1. **Paralela con:** M1-A8, M1-E2.
- **Contratos:** implementa la intención `capture`.
- **Terminado cuando:** `pnpm test:e2e -- share` pasa en Android emulado: compartir una dirección deja un ítem; sin llave, la captura queda en la copia de trabajo y se avisa.
- **Decisiones y ADR:** D90 · ADR 0025.
- **Principios:** línea 6 · vigila Hipnosis.
- **No programa:** el gesto que ya conoce. **Abuso:** otra app que comparta sin que la persona lo quiera; nada se guarda sin confirmación.
- **Aprender haciendo:** el usuario escribe qué pasa con un texto compartido que no trae dirección.

#### M1-A10 · Registro de salidas

- **Objetivo:** anotar cada petición a la red con su propósito y su servidor, y mostrarla: "esto salió de tu equipo hoy".
- **Posee:** `packages/core/src/outbound/**`; `apps/web/src/areas/outbound/**`; `packages/i18n/messages/es/outbound.json`.
- **Depende de:** M0. **Paralela con:** todo M1.
- **Contratos:** implementa `OutboundEntry`, `Session.outbound`. Los transportes, los almacenes remotos y el publicador escriben en él.
- **Terminado cuando:** `pnpm test:e2e -- outbound` pasa: una prueba intercepta toda la red y confirma que cada petición está en el registro; el registro no contiene direcciones completas ni contenido, no entra en la maleta ni en ningún espejo y se borra en "equipo ajeno".
- **Decisiones y ADR:** D96 · ADR 0026.
- **Principios:** línea 4 y salvaguarda 2 · vigila Claridad.
- **No programa:** una lista legible por servidor y motivo. **Abuso:** amenaza 25.
- **Aprender haciendo:** el usuario escribe cómo se resume un día de salidas en tres líneas.

#### M1-D3 · La huella de la puerta

- **Objetivo:** que toda puerta muestre el hash de su versión y lo compare con los que publican varios firmantes.
- **Posee:** `apps/web/src/areas/door-check/**`; `tools/release-sign/**`; `docs/guias/puertas.md`.
- **Depende de:** M1-D2. **Paralela con:** M1-R2, M1-S6.
- **Contratos:** amplía `version.json` (ADR 0014, 0021).
- **Terminado cuando:** `pnpm test:e2e -- door-check` pasa: una construcción alterada muestra "esta versión no coincide con ninguna publicada"; la comparación es un gesto de la persona y queda en el registro de salidas.
- **Decisiones y ADR:** D85, D63 · ADR 0021.
- **Principios:** línea 2 · vigila Poder.
- **No programa:** un aviso claro, verde o no. **Abuso:** amenaza 22.
- **Aprender haciendo:** el usuario escribe el texto del aviso cuando la huella no coincide.

#### M1-U3 · Guías con capturas

- **Objetivo:** las guías de lo que ocurre fuera de la app: guardar la hoja de rescate, llevar el perfil en una USB o en la nube propia, publicar arrastrando la carpeta a un hosting gratuito, instalar la extensión.
- **Posee:** `docs/guias/primeros-pasos/**`.
- **Depende de:** M0. **Paralela con:** todo M1.
- **Contratos:** ninguno.
- **Terminado cuando:** una persona que no programa completa cada guía sin ayuda, dentro de la prueba con cinco personas de M1.
- **Decisiones y ADR:** D93, D99.
- **Principios:** línea 6 · vigila Poder (recomendar un solo hosting: cada guía ofrece al menos dos).
- **No programa:** es para ella. **Abuso:** una guía que lleve a un sitio falso; solo direcciones oficiales.
- **Aprender haciendo:** el usuario sigue una guía como si no supiera nada y marca dónde se perdió.

#### M1-SG2 · Entradas hostiles

- **Objetivo:** un banco de archivos hechos para romper cada lector: maletas, feeds, Markdown, metadatos, perfiles.
- **Posee:** `packages/testkit/hostile/**`; `tools/hostile/**`.
- **Depende de:** M0. **Paralela con:** todo M1.
- **Contratos:** los ejercita todos.
- **Terminado cuando:** `pnpm test:hostile` corre el banco y datos generados al azar contra cada lector: ninguno se cuelga, agota la memoria, escribe fuera de su carpeta ni altera el prototipo de un objeto.
- **Decisiones y ADR:** D94 · ADR 0026.
- **Principios:** segunda de las dos preguntas · sin peligro relevante.
- **No programa:** no aplica. **Abuso:** es su objeto.
- **Aprender haciendo:** el usuario inventa un archivo hostil propio y comprueba qué hace la app.

### En M2

#### M2-SG3 · Privacidad con método

- **Objetivo:** recorrer el diseño con LINDDUN antes de construir facetas y publicación: qué permite enlazar dos facetas, identificar a la persona o detectar lo que lee.
- **Posee:** `docs/seguridad/privacidad.md`.
- **Depende de:** M0-SG1. **Paralela con:** todo M2.
- **Contratos:** puede abrir acuerdos sobre `IdentityDocument` y `PublicManifest`.
- **Terminado cuando:** el documento existe, cada hallazgo tiene mitigación o se acepta por escrito, y los que toquen una decisión se llevaron al usuario.
- **Decisiones y ADR:** D94, D25 · ADR 0026.
- **Principios:** línea 6 (distancia crítica) · vigila Claridad.
- **No programa:** el resultado son avisos claros en M3. **Abuso:** amenaza 26.
- **Aprender haciendo:** el usuario escribe qué delataría que dos de sus facetas son la misma persona.

### En M3

#### M3-W7 · Plantillas con perillas

- **Objetivo:** que cada plantilla declare lo que se puede ajustar y la app genere los controles.
- **Posee:** `packages/world/src/knobs/**`; `apps/web/src/areas/knobs/**`; `packages/i18n/messages/es/knobs.json`.
- **Depende de:** M3-W1, M3-W6. **Paralela con:** M3-W3, M3-W4, M3-I3.
- **Contratos:** implementa `Knob`, `KnobValue`, `TemplateManifest`, `WorldManifest.knobs`.
- **Terminado cuando:** `pnpm test:e2e -- knobs` pasa: mover una perilla cambia el mundo en la vista previa y crea un cambio de diseño; el contraste se mantiene con cualquier color; todo funciona a 360 píxeles y con teclado.
- **Decisiones y ADR:** D92 · ADR 0011.
- **Principios:** línea 6 (punto de partida, no molde) · vigila Poder (las plantillas de fábrica como canon).
- **No programa:** es su camino para tener un mundo propio. **Abuso:** una plantilla ajena con valores que rompen la página; se validan.
- **Aprender haciendo:** el usuario declara las perillas de la plantilla que escribió en M3-W6.

#### M3-RD3 · Sobres

- **Objetivo:** empacar nodos firmados en un archivo o un enlace, abrirlos, verificarlos y dejarlos entrar como sedimento si la persona acepta.
- **Posee:** `packages/network/src/envelope/**`; `apps/web/src/areas/envelopes/**`; `packages/i18n/messages/es/envelopes.json`.
- **Depende de:** M3-P2, M3-RD1. **Paralela con:** M3-W7.
- **Contratos:** implementa `Envelope`, `EnvelopeCodec`, `OpenedEnvelope`; la intención `open-envelope`.
- **Terminado cuando:** `pnpm --filter @rz/network test envelope` y `pnpm test:e2e -- envelopes` pasan: un sobre va y vuelve entre dos perfiles; sin firma válida se muestra como anónimo; diez sobres hostiles no dañan nada; nada entra sin que la persona lo abra.
- **Decisiones y ADR:** D88 · ADR 0023.
- **Principios:** líneas 1 y 6 · vigila Claridad (correo no deseado).
- **No programa:** enviar un archivo o un enlace por donde ya habla con esa persona. **Abuso:** amenaza 23.
- **Aprender haciendo:** el usuario escribe qué muestra la app al abrir un sobre anónimo.

#### M3-RD4 · Huéspedes por sobre

- **Objetivo:** que alguien deje una marca en un mundo enviando un sobre, y que el dueño decida si la publica.
- **Posee:** `packages/network/src/guests/**`; `apps/web/src/areas/guests/**`; `packages/i18n/messages/es/guests.json`.
- **Depende de:** M3-RD3. **Paralela con:** M3-A14, M3-W7.
- **Contratos:** produce `data/guests.json`; consume `Envelope` de tipo `guest-mark`.
- **Terminado cuando:** `pnpm test:e2e -- guests` pasa: una marca recibida no se publica sola; la publicada lleva la firma de quien la escribió; el dueño puede retirarla.
- **Decisiones y ADR:** D88, D29 · ADR 0023.
- **Principios:** línea 6 · vigila Claridad; el piso legal (D54) alcanza a lo que el dueño publica de otros.
- **No programa:** aceptar o no una marca. **Abuso:** marcas ofensivas; nada se publica sin el dueño.
- **Aprender haciendo:** el usuario escribe el aviso que ve el dueño antes de publicar la marca de otro.

#### M3-SG4 · Revisión externa antes de la beta

- **Objetivo:** que alguien de fuera revise la identidad, el cifrado, la caja aislada, la revisión de entrada y los sobres.
- **Posee:** `docs/seguridad/revision-externa.md`.
- **Depende de:** todo M3 salvo M3-V1. **Paralela con:** ninguna.
- **Contratos:** ninguno.
- **Terminado cuando:** hay un informe de una persona o grupo ajeno al proyecto, y cada hallazgo alto está corregido o aceptado por el usuario por escrito. Sin esto no hay beta pública.
- **Decisiones y ADR:** D94, D84 · ADR 0026.
- **Principios:** salvaguarda 3 · vigila Miedo (no lanzar nunca: si no hay financiación, vale una revisión voluntaria de alguien con oficio, dicho así en el aviso de la beta).
- **No programa:** es lo que la protege. **Abuso:** no aplica.
- **Aprender haciendo:** el usuario escribe el alcance que le pide al revisor.

### En M4

#### M4-RD5 · Vecindarios y anillos

- **Objetivo:** ofrecer los mundos que siguen tus vecinos, con su ruta; crear y unirse a un anillo.
- **Posee:** `packages/network/src/neighborhood/**`; `apps/web/src/areas/rings/**`; `packages/i18n/messages/es/rings.json`.
- **Depende de:** M3-RD1, M3-P2. **Paralela con:** M4-RD2, M4-F12.
- **Contratos:** implementa `FindNeighbors`, `Neighbor`, `Ring`.
- **Terminado cuando:** `pnpm --filter @rz/network test neighborhood` y `pnpm test:e2e -- rings` pasan: un mundo que todos siguen pesa menos; publicar a quién sigues es opcional y está apagado al empezar; la interfaz no muestra ningún número de seguidores.
- **Decisiones y ADR:** D89 · ADR 0023.
- **Principios:** líneas 1, 2 y 4 · vigila Poder y la cifra.
- **No programa:** "mundos cerca de los tuyos". **Abuso:** rastrear a quién sigue alguien; solo se ve si lo publica.
- **Aprender haciendo:** el usuario escribe las reglas de su propio anillo.

#### M4-RD6 · Posada manual

- **Objetivo:** que cualquiera pueda cuidar una posada: recibir mundos por sobre, verificarlos y armar la carpeta para su hosting.
- **Posee:** `apps/cli/src/posada/**`; `docs/guias/posada.md`.
- **Depende de:** M3-RD3, M4-RD5. **Paralela con:** M4-R8.
- **Contratos:** consume `Ring` con `hosts: true`, `Envelope` de tipo `world-submission`.
- **Terminado cuando:** `pnpm --filter cli test posada` pasa: tres mundos enviados por sobre quedan en una carpeta con su anillo; uno con firma inválida se rechaza; la guía dice qué asume quien aloja contenido de otros.
- **Decisiones y ADR:** D87 · ADR 0023.
- **Principios:** línea 2 (muchas posadas, ninguna obligatoria) · vigila Poder y Claridad.
- **No programa:** quien cuida necesita la terminal por ahora; quien entra, no. **Abuso:** una posada que altere los mundos; cada uno va firmado.
- **Aprender haciendo:** el usuario abre una posada de prueba con dos mundos.

## Lo que pasa a la versión 1.1 (D101)

| Ficha | Qué era | Por qué puede esperar |
|---|---|---|
| M3-IA1, M3-IA2 | Adaptadores de IA dentro de la app | En la 1.0 la persona usa su IA fuera de la app, con el kit |
| M3-IA3, M3-IA4 | Cartógrafa y bandeja de sugerencias | Dependen de las anteriores. D47 y D48 siguen vigentes para cuando lleguen |
| M4-PL1 | Anfitrión de plugins con pantalla de permisos | Va junto al SDK. Los módulos de fábrica siguen separados por contratos |

Sus fichas siguen en los archivos de fase, marcadas como aplazadas, para no perder el trabajo de definirlas.

## Cuenta

| | Tareas |
|---|---|
| Plan anterior | 85 |
| Nuevas | 20 |
| Aplazadas a la 1.1 | −5 |
| **Versión 1.0** | **100** |

| Hito | Antes | Ahora |
|---|---|---|
| M0 | 19 | 26 |
| M1 | 23 | 29 |
| M2 | 15 | 16 |
| M3 | 17 | 17 |
| M4 | 11 | 12 |

M0 creció y hay que decirlo: 26 tareas no es un esqueleto delgado. Tres de las nuevas no son código (M0-U2, M0-SG1 y el kit, que es texto) y pueden empezar ya; las otras cuatro son las que hacen que la primera versión que alguien toque sea la de "para todos" y no una que haya que rehacer. Si M0 se alarga, lo primero que sale es M0-I3 (hoja de rescate), que puede esperar a M1.
