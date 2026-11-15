# Evaluación de la propuesta

Revisión adversarial y premortem del diseño descrito en `vision.md`, `principios.md`, `decisiones.md` y `arquitectura-v1.md`. La escribió Fable el 11 de noviembre de 2026 siguiendo `prompt-plan-fable.md` (paso 2).

- Los hallazgos se citan como **E01…E27**. Las decisiones, como D01…D57; los abiertos, como A01…A09.
- Cada hecho externo lleva su fuente en la sección [Fuentes](#fuentes), citada como **[F-n]**. Todas se consultaron el 2026-11-11.
- Evalúa el diseño tal como estaba el 11 de noviembre de 2026. `arquitectura-v1.md`, que aquí se cita como evidencia, quedó después integrada en `arquitectura/` y se retiró: sigue en el historial de Git.
- Este documento **no decide nada**. Las decisiones las toma el usuario (paso 4) y se registran en `decisiones.md`.

## Veredicto en un párrafo

El diseño conceptual es sólido y poco común: principios con pruebas operables, un modelo de datos que no depende de ningún proveedor y una idea de producto con identidad propia. Lo que falla es la **capa de ejecución en el navegador**: tal como está escrita, la v1 no puede recolectar la mayoría de sus fuentes (E01), no puede hablar Git con GitHub sin un intermediario (E02), no tiene un lugar seguro donde vivan "los archivos de la persona" (E03) y guardaría decenas de miles de archivos que nadie va a releer (E04). Ninguno de estos problemas obliga a cambiar la filosofía; todos se resuelven fijando mejor tres contratos (transporte, almacén y datos) antes de escribir código. El segundo riesgo es de **alcance**: 57 decisiones para dos constructores. El tercero es de **centros escondidos**: quien sirve la app, GitHub y el vocabulario por defecto.

| Severidad | Cantidad | Hallazgos |
|---|---|---|
| Bloqueante | 5 | E01, E02, E03, E04, E05 |
| Alta | 9 | E06, E07, E08, E09, E10, E11, E12, E13, E14 |
| Media | 9 | E15, E16, E17, E18, E19, E20, E21, E22, E23 |
| Baja | 4 | E24, E25, E26, E27 |

**Bloqueante** significa: hay que decidirlo antes de fijar contratos, porque cambia su forma. No significa que el proyecto sea inviable.

## Fortalezas que hay que conservar

| ID | Fortaleza | Dónde está | Por qué importa |
|---|---|---|---|
| F1 | **Archivos legibles como fuente de verdad, índice reconstruible.** | D17, D20, hito M1 | El éxodo es real: los datos sobreviven a la app. Además, cualquier agente de IA puede trabajar sobre los archivos sin que la app lo sepa. |
| F2 | **Grafo donde el enlace es nodo, con anclas W3C y procedencia.** | D21, D03 | Es el modelo correcto para citar, responder y enlazar cosas heterogéneas, y es neutral frente a cualquier capa de red. |
| F3 | **Lentes y recetas visibles, con el porqué de cada ítem y vista previa de consecuencias.** | D31, D35, D39 | Es lo que distingue este feed de cualquier lector. Pocas herramientas explican y dejan ensayar su propio orden. |
| F4 | **IA opcional y cartógrafa.** | D36, D46–D48 | El sistema funciona sin IA y la IA propone conexiones en vez de clasificar personas. |
| F5 | **Lo público es una carpeta estática con espejos.** | D26 | Barato, duradero, sin servidor y sin centro. Es la pieza más resistente del diseño. |
| F6 | **La red se aplaza y se prototipa.** | D27, A01 | Evita pagar la complejidad distribuida antes de saber qué interacción se quiere. |
| F7 | **Sin métricas públicas; respuestas relacionales.** | D51 | Quita el motor de la economía de la atención sin quitar la respuesta. |
| F8 | **El riesgo legal de la captura vive fuera del núcleo.** | D50, D49 | Protege al proyecto de lo que haga un plugin. |
| F9 | **Principios con pruebas, y decisiones con estado.** | D09, `README.md` | Hace gobernable el trabajo con agentes: cada cambio se puede probar contra un criterio escrito. |
| F10 | **Memoria corta y praxis por potencia.** | D34, D56, D57 | Da al producto una identidad propia frente a los lectores que acumulan. |
| F11 | **Hitos que se usan solos.** | D07 | Cada hito entrega algo que el usuario usa de verdad. |

## Premortem: noviembre de 2027, el proyecto fracasó

Se imagina el fracaso y se explica hacia atrás. Seis causas, de la más a la menos probable.

1. **Nunca hubo un M1 usable.** Los primeros meses se fueron en contratos para la red, los plugins y la identidad con subclaves. El usuario no tuvo nada que abrir cada mañana, dejó de aprender haciendo y el proyecto se enfrió (E14).
2. **El lector no leía.** La PWA no pudo traer YouTube ni la mayoría de blogs por CORS; las tareas programadas recibían 403 de Reddit; se añadió un proxy "temporal" que se volvió un centro y luego se cayó (E01, E07).
3. **Se perdieron datos una vez, y bastó.** Safari borró el almacenamiento local tras una semana sin abrir la app, o una sincronización a medias dejó el repositorio en un estado raro. Tras la primera pérdida, el usuario dejó de confiar (E03, E02).
4. **El almacén se volvió un pantano.** Decenas de miles de archivos JSON de ítems jamás releídos; sincronizar tardaba minutos; el guardado se convirtió en un agujero negro donde todo caía y nada salía (E04, E21).
5. **El mundo quedó solo.** Sin red y sin nadie a quien leer, el mundo fue la "página personal heroica y solitaria" que `vision.md` nombra como el riesgo romántico. El pinzón aislado empobreció su canto (E13, E21).
6. **Un tercero cortó una pieza.** GitHub cambió una condición, una tienda retiró la extensión o una plataforma bloqueó la cuenta del usuario por la captura pasiva (E07, E11).

Las causas 1 a 4 son de construcción y se atacan en el plan. Las causas 5 y 6 son de diseño y se atacan con propuestas (`propuestas.md`).

## Hallazgos bloqueantes

### E01 · La app no puede recolectar la mayoría de sus fuentes desde el navegador

- **Severidad:** bloqueante.
- **Concepto.** **CORS** es la regla del navegador que impide a una página leer respuestas de otro sitio, salvo que ese sitio lo autorice con una cabecera. Un programa fuera del navegador no tiene esa restricción.
- **Evidencia.** D14 ("la recolección corre con la app abierta y con tareas programadas"), D30, `arquitectura-v1.md` (Recolectores; hito M1). Los feeds RSS de YouTube no envían la cabecera de autorización y fallan desde JavaScript [F-15]; lo mismo pasa con la mayoría de blogs y foros. Reddit devuelve 403 a las IPs de centros de datos, que es donde corren las tareas de GitHub [F-16]. La búsqueda de Bluesky pide autenticación o falla desde centros de datos [F-18]. La sincronización periódica en segundo plano solo existe en Chromium, con la app instalada, y el navegador decide la frecuencia [F-12].
- **Consecuencia.** El criterio de terminado de M1 ("el usuario lee en la PWA lo nuevo de sus fuentes") no se cumple con la PWA sola. Si se resuelve con un proxy compartido, nace un centro que ve todo lo que lee cada persona.
- **Opciones.**
  1. *Solo tareas programadas.* Simple, pero depende de GitHub (E07) y pierde Reddit.
  2. *La extensión como transporte.* Una extensión sí puede pedir cualquier URL. Efecto: la extensión pasa de M4 a M1 y se vuelve obligatoria para leer con la app abierta.
  3. *Un recolector portátil.* El mismo paquete corre en las tareas programadas, en el equipo del usuario (una orden de terminal con el programador de tareas del sistema) y en la extensión. Efecto: D15 ("todo en local") se vuelve verdad.
  4. *Un proxy propio de cada persona* (por ejemplo, un Worker gratuito). Efecto: otra cuenta y otro proveedor; sirve como adaptador opcional, no como base.
- **Recomendación.** Opción 3 con la 2 como segundo transporte: definir un contrato `Transporte` ("quién hace la petición") con tres implementaciones: directa (fuentes que sí autorizan), recolector (tareas programadas o equipo local) y extensión. Verificar fuente por fuente con una prueba automática (una "matriz de fuentes") en lugar de suponer.

### E02 · Git en el navegador exige un intermediario o una API propietaria

- **Severidad:** bloqueante.
- **Evidencia.** D18, D19 (P), A05. GitHub no autoriza CORS en su protocolo Git; `isomorphic-git` (Git escrito en JavaScript) necesita un **proxy** (un servidor intermedio) y el proxy público del proyecto es para pruebas [F-2]. En cambio, la API REST de GitHub sí autoriza peticiones desde cualquier origen [F-1].
- **Consecuencia.** Con proxy, un tercero ve el token (la llave de acceso) del repositorio privado: un centro y un riesgo de seguridad. Sin proxy, el adaptador ya no habla "Git" sino "la API de GitHub", y el supuesto de que cualquier proveedor Git sirve deja de ser cierto.
- **Opciones.**
  1. *API de GitHub* (crea blobs, árboles y commits en una sola operación). Sin proxy; específica de GitHub.
  2. *isomorphic-git con proxy propio.* Neutral, pero añade un servidor.
  3. *Sin Git en el navegador:* la app escribe archivos (carpeta local u OPFS) y la sincronización la hace el recolector de E01 con Git de verdad.
  4. *Contrato de almacén por capacidades* que admite las tres.
- **Recomendación.** Opción 4: el contrato no es "Git", es "un árbol de archivos con versiones opcionales". Implementaciones de la v1: almacenamiento del navegador, carpeta local y API de GitHub. Ningún proxy. `isomorphic-git` queda como prototipo para servidores Forgejo que sí autoricen CORS.

### E03 · "Los archivos de la persona" no tienen dónde vivir dentro de una PWA

- **Severidad:** bloqueante.
- **Concepto.** **OPFS** es un sistema de archivos privado que el navegador da a cada sitio. La **API de acceso a archivos** permite a una página leer y escribir una carpeta real del equipo.
- **Evidencia.** D15, D17, D20 (P), D22. Safari borra el almacenamiento escribible de un sitio tras siete días de uso del navegador sin visitarlo, salvo que la app esté instalada en la pantalla de inicio, y suele negar la petición de almacenamiento persistente [F-10]. La API de acceso a archivos solo existe en navegadores Chromium; Firefox y Safari se oponen [F-11].
- **Consecuencia.** Lo que no se haya sincronizado puede desaparecer. D15 solo se cumple de verdad en Chromium de escritorio.
- **Opciones.** (1) OPFS con petición de persistencia y aviso visible de lo no resguardado. (2) Carpeta local en Chromium. (3) Exigir la app instalada. (4) Adelantar una app de escritorio. (5) El recolector local de E01 como guardián de la copia en disco.
- **Recomendación.** Tratar el almacenamiento del navegador como **copia de trabajo**, nunca como copia única: (1) + (2) + (5), con un indicador permanente de "qué no está resguardado y dónde". Prototipar la app de escritorio antes de la red, no junto con ella (ver `propuestas.md`).

### E04 · Un archivo por nodo no aguanta todo lo recolectado

- **Severidad:** bloqueante.
- **Evidencia.** D20 (P), D21, D56 (P), M1 ("los recolectores guardan los ítems como nodos"). Con 200 ítems diarios son unos 73.000 archivos al año. GitHub recomienda repositorios de hasta 1 GB [F-6] y limita la API a 5.000 peticiones por hora.
- **Consecuencia.** Sincronización lenta, historial inflado y un almacén lleno de cosas que la persona nunca tocó. Además contradice la memoria corta (línea 4): se versionaría para siempre lo que debía olvidarse.
- **Opciones.** (1) Todo es nodo durable (lo actual). (2) Dos capas: un **sedimento** efímero y compacto que caduca, y un **territorio** durable con lo que la persona toca. (3) No guardar el sedimento en absoluto.
- **Recomendación.** Opción 2. El sedimento va en archivos compactos por fuente y día, sin firma, con caducidad. Un ítem se vuelve nodo durable cuando la persona lo guarda, lo cita, lo enlaza o lo marca. La doble articulación del libro (sedimentar y plegar) queda en el modelo de datos.

### E05 · La identidad del nodo no está definida

- **Severidad:** bloqueante.
- **Evidencia.** D21 ("hash y firma desde el primer día", "cualquier URI es un nodo"), D20 (P), D23, D25. Ningún documento dice qué es el identificador de un nodo, qué se firma ni con qué clave se firma lo privado.
- **Consecuencia.** No se puede escribir el contrato de datos. Y hay cuatro trampas: (a) un nodo que cambia (una faceta, un mapa) no puede identificarse por el hash de su contenido; (b) si el identificador contiene el proveedor (una URL de GitHub), el éxodo rompe todos los enlaces; (c) firmar archivos que la persona y la IA editan a mano rompe las firmas en cada edición; (d) la curva de la firma ata a una red futura: Nostr usa secp256k1; Iroh, Willow, p2panda y Hypercore usan Ed25519 (A05).
- **Opciones.** (1) Identificador = hash del contenido. (2) Identificador estable y aleatorio, más un hash por versión. (3) Identificador dentro del espacio de una faceta.
- **Recomendación.** Opción 2: identificador estable (`urn:uuid:` versión 7, que se ordena por fecha), hash del contenido en forma canónica por versión, y la firma en un **sobre separado** que admite varios algoritmos. La firma es **obligatoria al cruzar la membrana** (publicar, exportar, enviar) y opcional en lo privado. Así "desde el primer día" queda cumplido en el contrato sin pagar su costo en cada edición privada. Detalle en `propuestas.md`.

## Hallazgos altos

### E06 · Quien sirve la app es un centro escondido

- **Severidad:** alta.
- **Evidencia.** Salvaguarda 2 de `principios.md` ("sin parámetros remotos"), D04, D05, D39. Una PWA se actualiza sola desde el servidor que la aloja. Lo mismo pasa con el código que las tareas programadas descargan y con las extensiones que las tiendas actualizan.
- **Consecuencia.** Quien controle ese servidor (los mantenedores, o quien robe su cuenta) puede cambiar el código que corre con las llaves y los datos de todas las personas. Es el parámetro remoto más grande posible. Es el peligro **Poder**.
- **Opciones.** (1) Una instancia central con actualizaciones automáticas. (2) Cada persona despliega su copia desde su propio repositorio y actualiza cuando quiere. (3) Versiones fijadas por hash, con la actualización como acto visible.
- **Recomendación.** (2) + (3): "tu instancia es tuya". La actualización pasa por la misma vista previa de consecuencias que una receta: qué cambia, qué permisos nuevos pide, cómo se revierte. Las tareas programadas fijan la versión del recolector por hash.

### E07 · GitHub concentra almacén, tareas, publicación y acceso

- **Severidad:** alta.
- **Evidencia.** D19 (P), D05, A03. Los términos de GitHub prohíben usar Actions para actividades ajenas al proyecto de software del repositorio y como parte de una aplicación sin servidor [F-3]. El plan gratuito incluye 2.000 minutos al mes en repositorios privados [F-4]; cada ejecución se redondea al minuto, así que cada hora cabe (unos 720 minutos) y cada cuarto de hora no. Las tareas programadas se retrasan en horas de carga y se desactivan a los 60 días sin actividad en repositorios públicos [F-5]. Pages en repositorios privados exige plan de pago [F-6]. El espejo propuesto no sirve para lo privado: Codeberg tolera hasta 100 MB de contenido privado y solo a quien contribuye a software libre [F-7].
- **Consecuencia.** Un cambio de términos o una suspensión de cuenta corta tres piezas a la vez. La copia local salva los datos, pero no el funcionamiento. Usar Actions como recolector personal es una práctica tolerada, no un derecho.
- **Opciones.** (1) Aceptar GitHub como arquitectura. (2) GitHub como primer adaptador, con el recolector portátil de E01 y espejo de lo público en otro hosting. (3) Empezar sin GitHub.
- **Recomendación.** Opción 2. Confirmar D19 solo con esa condición. Presupuesto: recolección cada hora como máximo. Espejo privado: carpeta local más cualquier almacén que la persona ya tenga. Espejo público: cualquier hosting estático [F-8].

### E08 · La caja del mundo tiene fugas

- **Severidad:** alta.
- **Concepto.** Un **iframe en sandbox** es una página dentro de otra, con permisos recortados. **CSP** es una lista de lo que una página puede cargar o contactar.
- **Evidencia.** D41, sección Seguridad de `arquitectura-v1.md`. CSP no cubre WebRTC ni la navegación: la directiva `navigate-to` nunca se implementó y la directiva `webrtc` no tiene soporte [F-13]. Además, si el mundo publicado se sirve desde el mismo origen que la app (por ejemplo `usuario.github.io/app` y `usuario.github.io/mundo`), el código del mundo comparte almacenamiento con la app, tokens incluidos.
- **Consecuencia.** Código del mundo generado por IA o copiado de una plantilla ajena puede sacar datos aprobados o, en el peor caso, llaves.
- **Opciones.** (1) Solo sandbox y CSP. (2) Además, regla de datos: el mundo solo recibe lo que la persona ya decidió mostrar. (3) Además, origen distinto para el mundo publicado. (4) Además, la cabecera `Connection-Allowlist` donde exista [F-13].
- **Recomendación.** Las cuatro, por capas. La regla de datos es la principal: si el mundo solo ve lo publicable, una fuga no revela nada nuevo. Las zonas privadas las pinta la app, no el código del mundo.

### E09 · IA con escritura autónoma más contenido ajeno es inyección de instrucciones

- **Severidad:** alta.
- **Concepto.** **Inyección de instrucciones:** un texto leído por la IA (un artículo del feed) contiene órdenes que la IA obedece como si vinieran de la persona.
- **Evidencia.** D47 (P: "aplica sola en lo privado, porque se deshace con Git"), D48 (P), D46, D21 (los enlaces ya tienen estado "sugerido"). La API de Anthropic acepta llamadas directas desde el navegador con una cabecera cuyo nombre advierte del riesgo: la clave queda al alcance de cualquier código de la página [F-19].
- **Consecuencia.** Un ítem malicioso podría hacer que la IA cambie recetas o fuentes (influencia persistente) o escriba código del mundo que filtre datos. "Se deshace con Git" no sirve si nadie nota el cambio.
- **Opciones.** (1) Lo propuesto. (2) La IA nunca escribe directo: produce propuestas en estado "sugerido" en una zona aparte, y la persona acepta. (3) Autonomía por zonas, con recetas, fuentes, llaves y código del mundo siempre bajo aprobación.
- **Recomendación.** (2) como valor inicial y (3) como ajuste que la persona puede abrir. Las tareas programadas de la v1 no usan IA, así que no hay claves de IA en secretos del repositorio. La app no carga ningún script de terceros.

### E10 · La identidad con subclaves es compleja y frágil para la v1

- **Severidad:** alta.
- **Evidencia.** D23, D25, sección Seguridad. Una "clave de uso en los almacenes" es una clave privada guardada en un servicio de terceros. La revocación no tiene a quién avisar mientras no haya red. Derivar llaves de cifrado desde una passkey (extensión PRF de WebAuthn) todavía falla en parte de Safari y Firefox [F-26].
- **Consecuencia.** O se construye un sistema de certificados que nadie usa en la v1, o se guarda una clave privada sin cifrar en GitHub.
- **Opciones.** (1) Lo propuesto, completo. (2) Esquema mínimo: semilla raíz en palabras, anotada fuera; claves de faceta derivadas; claves de dispositivo no extraíbles; un documento público `identidad.json` con las claves vigentes y revocadas. (3) Sin identidad hasta la red.
- **Recomendación.** Opción 2. Ningún almacén guarda jamás una clave privada sin cifrar. Ed25519 ya funciona en WebCrypto en los tres motores [F-14]. La passkey queda como mejora opcional.

### E11 · La captura pasiva expone la cuenta del usuario y a la extensión

- **Severidad:** alta.
- **Evidencia.** D50, D14, hito M4, salvaguarda 3. En *Meta contra Bright Data* (enero de 2024) el tribunal distinguió: extraer datos públicos sin sesión iniciada no violó los términos; con sesión iniciada, los términos sí obligan [F-20]. La captura pasiva ocurre, por definición, con la sesión del usuario. Meta ha demandado a creadores de extensiones que extraían datos [F-20]. Chrome solo instala extensiones fuera de su tienda en modo desarrollador; Firefox permite distribuirlas por cuenta propia si Mozilla las firma [F-36].
- **Consecuencia.** El riesgo no es solo del plugin: la cuenta del usuario en la plataforma puede ser suspendida, y la extensión del proyecto puede ser retirada de una tienda (otro centro).
- **Opciones.** (1) Lo propuesto. (2) Partir la extensión: una pieza de núcleo de bajo riesgo ("guardar esta página", "citar esta selección", transporte de feeds) y el plugin de plataformas cerradas aparte. (3) No escribir captura pasiva: importar archivos de una herramienta de archivado general que la persona ya use, como ArchiveWeb.page [F-35], más las exportaciones oficiales.
- **Recomendación.** (2) para la v1 y (3) como prototipo antes de escribir cualquier captura de plataformas cerradas. Las exportaciones oficiales van primero.

### E12 · Publicar citas toca derechos de autor y datos personales

- **Severidad:** alta (solo para lo público).
- **Evidencia.** D45, D26, D43. El derecho de cita andino (Decisión 351, art. 22) cubre fragmentos, con fuente y autor, conforme a los usos honrados; el Tribunal Andino confirmó que aplica a blogs y redes sociales [F-22]. Republicar una obra entera, por ejemplo una foto, no es citar. La Ley 1581 de 2012 no aplica a archivos de ámbito exclusivamente personal o doméstico, pero pide informar al titular cuando se suministran a terceros [F-21]. En Europa, publicar en internet para un número indefinido de personas queda fuera de la exención doméstica (caso *Lindqvist*) [F-23].
- **Consecuencia.** El almacén privado está cubierto. La zona pública de citas, no del todo.
- **Opciones.** (1) Copia completa en lo público. (2) Cita por referencia: fragmento, atribución y enlace al original; los medios ajenos no se copian a la carpeta pública. (3) Solo enlaces.
- **Recomendación.** Opción 2 como comportamiento del publicador. Las copias completas se quedan en lo privado. El mundo publicado incluye una forma de contacto para pedir retiros.

### E13 · El arranque es frío, solitario y pide demasiadas cuentas

- **Severidad:** alta.
- **Evidencia.** D01, D05 ("para que cualquiera pueda replicar"), D31, D44, `vision.md` (riesgo romántico). Empezar exige hoy: cuenta de GitHub, repositorio privado, token con permisos finos, tareas programadas, repositorio público, hosting, extensión y, si se quiere, una clave de IA. Mientras no haya red, no hay nadie a quien leer ni que lea.
- **Consecuencia.** El criterio de D05 se cumple en el precio y falla en el esfuerzo. Y la v1 arriesga cerrar en eco (prueba 3).
- **Opciones.** (1) Aceptarlo: la v1 es para una persona que programa. (2) Entrada en gradientes: minuto uno sin cuenta, todo local; cada conexión es opcional y posterior. (3) Importadores: el arranque en frío se resuelve con el pasado de la persona (suscripciones, marcadores, exportaciones). (4) Una "red cero": mundos que se leen entre sí por su carpeta estática, sin capa de red.
- **Recomendación.** (2), (3) y (4). Las tres están desarrolladas en `propuestas.md`.

### E14 · La superficie es demasiado grande para dos constructores

- **Severidad:** alta.
- **Evidencia.** D11 (sobriedad) frente al conjunto: lentes, recetas, vista previa, ediciones, facetas, mapa, editor del mundo, bitácora, IA, plugins en dos niveles, extensión, identidad con subclaves y publicador. D07 (P).
- **Consecuencia.** Es la causa 1 del premortem. También es la prueba de los tres cuerpos: el riesgo es el cuerpo **canceroso** (la configurabilidad prolifera) y, por reacción, el **vacío** (el purismo deja un primer día sin nada que ver).
- **Opciones.** (1) Mantener M1–M4. (2) Añadir un **M0, esqueleto andante**: el recorrido completo más delgado posible (una fuente, una lente, guardar, sincronizar, publicar una página). (3) Además, una lista explícita de lo que la v1 no hace, y la API de plugins solo interna hasta que existan dos plugins reales.
- **Recomendación.** (2) + (3). El detalle del nuevo corte se lleva al usuario con D07.

## Hallazgos medios

| ID | Hallazgo | Evidencia | Consecuencia | Opciones | Recomendación |
|---|---|---|---|---|---|
| E15 | **La vista previa de consecuencias exige lentes deterministas.** No está dicho en ningún lado. | D39, A08, D31 | Si una lente usa azar o la hora sin control, la vista previa miente. | (a) Calcularla aparte. (b) Definir el plegado como función pura: mismo sedimento, receta, estado y semilla dan la misma edición. | (b). La vista previa es la diferencia entre dos plegados. Resuelve A08 y hace las lentes fáciles de probar. |
| E16 | **La bitácora y el deshacer dependen de Git, pero el almacén es intercambiable.** | D43, D47 (P), D18 | Con un almacén que no sea Git no hay bitácora ni deshacer. | (a) Exigir Git. (b) Versiones como dato: instantáneas del mundo y nodos "cambio de diseño". (c) Capacidad opcional del almacén. | (b) para el mundo, (c) como extra. |
| E17 | **Dos formatos y un JSON-LD que puede llamar a casa.** | D20 (P) | No queda claro si una publicación es un `.md`, un `.json` o ambos. Y un procesador JSON-LD estándar descarga el vocabulario (`@context`) de un servidor remoto: una dependencia de red y una fuga. | (a) JSON-LD completo. (b) JSON con forma JSON-LD y contexto local, versionado y nunca remoto. (c) JSON propio. | (b), con una sola regla: Markdown con metadatos si el nodo tiene cuerpo; JSON si es pura estructura. |
| E18 | **Estados mezclados y hitos apoyados en decisiones propuestas.** | D37, D42, D47, D07 (P), D19 (P), D20 (P) | Un agente no sabe si puede construir sobre "Decidido / Propuesto". | Partir cada decisión mixta en dos filas. | Hacerlo al registrar las respuestas del paso 4. |
| E19 | **"Sin receta por defecto" esconde un valor por defecto.** | D31, D10 | El orden en que se muestran las recetas al empezar actúa como defecto (sesgo de la primera posición). | (a) Orden fijo. (b) Orden aleatorio y vista previa de cada receta antes de elegir. | (b). |
| E20 | **La indagación inferida roza "no interpretar personas".** | D35, D32, D33, D48 (P), línea 4 | Una inferencia guardada como rasgo de la persona es un perfil. | (a) Quitarla. (b) Inferir solo de actos explícitos, mostrarla como sugerencia con su ruta, dejarla caducar y nunca guardarla como rasgo. | (b). |
| E21 | **Centros escondidos menores y un agujero negro.** El vocabulario base de 12 tipos de enlace, las plantillas y recetas de ejemplo, un futuro registro de plugins y las tiendas de extensiones son puntos que ordenan. Y el "guardar" sin retorno es el agujero negro del cuarto desvío. | D21, D31, D42, D49, D14; pruebas 3 y 4 | El proyecto decide por todos qué relaciones existen; lo guardado se acumula y no vuelve. | (a) Dejarlo. (b) Todo lo que viene "de fábrica" es dato bifurcable, no código. Lo guardado vuelve por una lente y caduca si no se toca. | (b). |
| E22 | **Los planes gratuitos cambian.** Omnivore cerró en noviembre de 2024 y Pocket en 2025 [F-37]; Netlify pasó a créditos en septiembre de 2025 [F-9]; GitHub anunció cambios de precios de Actions en diciembre de 2025 [F-4]. | D05, D19 (P), D26, A03 | Cualquier proveedor puede dejar de ser gratis. | (a) Confiar. (b) Convertir la salida en una prueba automática: exportar, importar en una instancia limpia y comparar. | (b): la "prueba de éxodo" como puerta de calidad. |
| E23 | **"P2P puro" no existe dentro de un navegador.** | D27, A01 | Un navegador no abre conexiones directas arbitrarias: Iroh en el navegador solo funciona por relevos [F-27]; Hypercore necesita su propio entorno. La preferencia de D27 no se puede cumplir desde una PWA. | (a) Mantenerla y esperar a la app de escritorio. (b) Reformularla: "sin centro obligatorio: relevos intercambiables y elegidos por la persona". | (b). El estado de cada candidato está en `propuestas.md`. |

## Hallazgos bajos

| ID | Hallazgo | Evidencia | Recomendación |
|---|---|---|---|
| E24 | **Piso legal de la red y licencia.** Cuando los huéspedes dejen marcas en un mundo (D29), su dueño aloja contenido de terceros. En Colombia la Corte Constitucional sostiene que el intermediario no responde por lo que publican otros, salvo orden judicial [F-24]. La AGPL no presenta problemas para una app sin servidor. Dos notas: aceptar contribuciones con DCO (una declaración de origen) y no con CLA (una cesión que crea un centro capaz de cambiar la licencia); y el código generado solo por IA puede no tener derecho de autor [F-25], lo que debilita el copyleft. | D54, A02, D55, D02 | Mantener A02 abierto con este alcance. Las piezas que escribe el usuario no solo enseñan: también son autoría humana. |
| E25 | **Qué dificulta el trabajo en paralelo.** (a) Los contratos de datos aún no existen. (b) Archivos compartidos: configuración del espacio de trabajo, textos de la interfaz, exportaciones. (c) Servicios externos sin dobles de prueba. (d) Cada tarea reserva una pieza para el usuario, y el usuario es uno. (e) Las decisiones propuestas esperan confirmación. | D02, D07, `prompt-plan-fable.md` | Contratos primero; un dueño por archivo; un almacén en memoria y un transporte de mentira desde el día uno; agrupar las piezas del usuario en sesiones. Se desarrolla en `plan/`. |
| E26 | **El mapa necesita su lista equivalente.** La especificación de origen lo exigía; `arquitectura-v1.md` no lo recoge. | D40, D03 | Recuperar la "doble vista obligatoria" como requisito de accesibilidad. |
| E27 | **El nombre y el idioma de los datos.** Sin nombre (A07) no hay nombre de paquetes ni dirección del vocabulario. D16 (P) no dice en qué idioma van las claves de los archivos de datos, que la persona sí lee. | A07, D16 (P) | Usar un nombre en clave hasta decidir. Claves de datos en inglés donde ya hay un vocabulario estándar; textos de interfaz externalizados desde el inicio. |

## Hallazgos por eje

| Eje | Hallazgos | Nota |
|---|---|---|
| Coherencia | E04, E05, E15, E16, E17, E18, E19, E20 | El choque mayor es D21/D20 contra la memoria corta (E04). |
| Viabilidad en el navegador | E01, E02, E03, E08, E23 | Es el eje más débil del diseño. |
| Producto | E13, E14, E19, E21 | Arranque en frío y alcance. |
| Seguridad y privacidad | E06, E08, E09, E10 | La cadena de suministro es E06. |
| Legal | E11, E12, E24 | El almacén privado está cubierto por el ámbito personal; lo público, no del todo. |
| Sostenibilidad | E07, E22 | |
| Filosofía | E06, E07, E14, E20, E21, y la tabla siguiente | |
| Evolución a la red | E05, E10, E23 | El modelo de datos aguanta si se fijan identificadores y firma (E05). |
| Construcción con agentes | E14, E25 | |

### Las cuatro pruebas y los seis peligros, aplicados al diseño completo

| Prueba o peligro | Resultado | Hallazgo |
|---|---|---|
| Tres cuerpos | Riesgo **canceroso** por configurabilidad, plugins e IA. Riesgo **vacío** por purismo: primer día sin receta, sin fuentes y sin nadie. | E14, E13 |
| Dos preguntas | Lo que el diseño prejuzga sin decirlo: que la persona tiene cuenta de GitHub, usa Chromium y programa. | E13, E03, E07 |
| Abre o cierra | La v1 sola puede cerrar en eco: un pinzón aislado. | E13 |
| Cuatro desvíos | Agujero negro: el guardado sin retorno. Regla fija que bloquea: ninguna grave. | E21 |
| Miedo | El flujo continuo (D37) copia el organismo de las plataformas; es admisible porque es una elección visible, no el defecto. | — |
| Claridad | Sin hallazgos en la v1: listas, etiquetadores y moderación llegan con la red (D53). | E24 |
| Poder | Quien sirve la app, GitHub, las tiendas, el vocabulario de fábrica. Y el propio planificador: un plan con un agente coordinador sería un centro. | E06, E07, E21, E25 |
| Abolición | Rechazar todo defecto y toda medida deja a la persona sin saber si la herramienta le sirve. Un espejo privado y local de su propio uso no es una métrica pública. | E19; ver `propuestas.md` |
| Intérprete universal | La IA con escritura autónoma y la indagación inferida. También un vocabulario único que traduce todas las relaciones a 12 tipos. | E09, E20, E21 |
| Hipnosis | D38 lo cubre para audio y video. Faltan dos fuentes de hipnosis: las notificaciones y el desplazamiento infinito del flujo continuo. | Añadir ambas a D38 al confirmarla. |

## Cobertura: cada decisión y cada abierto

| ID | Revisado en | ID | Revisado en | ID | Revisado en |
|---|---|---|---|---|---|
| D01 | E13 | D23 | E10, E05 | D45 | E12 |
| D02 | E24, E25 | D24 | Sin hallazgo: lo cubren F1 y E22 | D46 | E09 |
| D03 | F2; E26 | D25 | E05, E10 | D47 | E09, E16, E18 |
| D04 | E06 | D26 | F5; E08, E12 | D48 | E09, E20 |
| D05 | E07, E13, E22 | D27 | F6; E23 | D49 | E14, E21 |
| D06 | E13, E14 | D28 | Sin hallazgo: coherente con D26 | D50 | E11 |
| D07 | E14, E18 | D29 | E24 (huéspedes) | D51 | F7; sin hallazgo |
| D08 | E13 (riesgo romántico) | D30 | E01 | D52 | Sin hallazgo en la v1: es de la fase de red |
| D09 | F9; tabla de pruebas | D31 | E19, E15 | D53 | E24; peligro Claridad |
| D10 | E19 | D32 | E20 | D54 | E24 |
| D11 | E14 | D33 | E20; A09 | D55 | E24 |
| D12 | Sin hallazgo: coherente con E16 | D34 | F10; sin hallazgo | D56 | E04, E21 |
| D13 | E03 | D35 | E20 | D57 | F10; sin hallazgo: falta definir su forma de dato |
| D14 | E01, E11 | D36 | F4; E15 | A01 | E23 |
| D15 | E01, E03 | D37 | E18; peligro Hipnosis | A02 | E12, E24 |
| D16 | E27 | D38 | Peligro Hipnosis | A03 | E07, E22 |
| D17 | E03 | D39 | E15, E06 | A04 | E01 |
| D18 | E02, E16 | D40 | E26 | A05 | E02, E03, E05, E10 |
| D19 | E07 | D41 | E08 | A06 | E09 |
| D20 | E04, E17 | D42 | E18, E08 | A07 | E27 |
| D21 | E04, E05 | D43 | E16 | A08 | E15 |
| D22 | E03 | D44 | E13; sin choque | A09 | Sin hallazgo: hay algoritmos sin IA suficientes (ver `propuestas.md`) |

## Fuentes

Consultadas el 2026-11-11. Donde la fuente es secundaria o anecdótica, se indica.

| ID | Hecho | Fuente |
|---|---|---|
| F-1 | La API REST de GitHub autoriza CORS desde cualquier origen. | [GitHub Docs: CORS y JSONP](https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests) |
| F-2 | `isomorphic-git` lista a GitHub sin CORS y requiere proxy; el proxy público es un servicio de cortesía. | [isomorphic-git: documentación](https://isomorphic-git.org/docs/en/headers) · [paquete cors-proxy](https://www.npmjs.com/package/@isomorphic-git/cors-proxy) |
| F-3 | Términos de Actions: no usar para actividades ajenas al proyecto de software ni como parte de una aplicación sin servidor. | [GitHub Terms for Additional Products and Features](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features) |
| F-4 | 2.000 minutos al mes en repositorios privados del plan gratuito; cambios de precios anunciados el 2025-12-16. | [GitHub Docs: facturación de Actions](https://docs.github.com/billing/managing-billing-for-your-products/managing-billing-for-github-actions) · [GitHub Changelog, 2025-12-16](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/) |
| F-5 | Las tareas programadas se desactivan tras 60 días sin actividad en repositorios públicos. Los retrasos en horas de carga son práctica documentada (fuente secundaria). | [GitHub Docs: desactivar y activar flujos](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows) |
| F-6 | Pages: sitio de hasta 1 GB, 100 GB de tráfico al mes como límite blando; repositorio recomendado de hasta 1 GB. | [GitHub Docs: límites de Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |
| F-7 | Codeberg: hasta 100 MB de contenido privado para quien contribuye a software libre; no ofrece alojamiento privado. | [Codeberg FAQ](https://docs.codeberg.org/getting-started/faq/) |
| F-8 | Cloudflare Pages gratuito: 500 compilaciones al mes, 20.000 archivos, 25 MiB por archivo. | [Cloudflare Pages: límites](https://developers.cloudflare.com/pages/platform/limits) |
| F-9 | Netlify: plan gratuito de 300 créditos al mes desde septiembre de 2025. | [Netlify: planes por créditos](https://www.netlify.com/changelog/netlify-pricing-update-introducing-credit-based-plans/) |
| F-10 | Safari: tope de siete días para el almacenamiento escribible; las apps en la pantalla de inicio tienen contador propio; la persistencia suele negarse (esto último, fuente secundaria). | [WebKit Bugzilla 237350](https://bugs.webkit.org/show_bug.cgi?id=237350) · [Foro de Apple](https://developer.apple.com/forums/thread/710157) |
| F-11 | API de acceso a archivos: solo Chromium; Firefox y Safari con posición negativa. | [web-features explorer](https://web-platform-dx.github.io/web-features-explorer/features/file-system-access) · [Chrome Docs](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access) |
| F-12 | Sincronización periódica en segundo plano: solo Chromium, con app instalada. | [MDN](https://developer.mozilla.org/docs/Web/API/Web_Periodic_Background_Synchronization_API) · [Chrome Docs](https://developer.chrome.com/docs/capabilities/periodic-background-sync) |
| F-13 | CSP no cubre WebRTC ni navegaciones; `Connection-Allowlist` en prueba en Chrome 148–151. | [Bugzilla de Mozilla 1783489](https://bugzilla.mozilla.org/show_bug.cgi?id=1783489) · [Chrome: Connection Allowlists, 2026-04-16](https://developer.chrome.com/blog/connection-allowlists-origin-trial) |
| F-14 | Ed25519 en WebCrypto: Safari 17, Firefox 129, Chrome 137 (mayo de 2025). | [Blog de IPFS, 2025-08](https://blog.ipfs.tech/2025-08-ed25519/) · [caniuse](https://caniuse.com/mdn-api_subtlecrypto_importkey_ed25519) |
| F-15 | Los feeds RSS de YouTube fallan desde JavaScript por CORS (informe de foro; anecdótico, por verificar con la matriz de fuentes). | [CodeProject](https://forum.codeproject.com/topic/696354/using-fetch-url-to-get-xml-youtube-feed) |
| F-16 | Reddit devuelve 403 a IPs de centros de datos (varios informes; sin confirmación oficial). | [Open RSS](https://openrss.org/work/161) · [Foro de n8n](https://community.n8n.io/t/rss-feed-node-with-reddit-rss-suddently-errors-with-403-on-scheduled-workflow/229997) |
| F-17 | YouTube Data API: 10.000 unidades al día; una búsqueda cuesta 100. | [Google: costo de cuota](https://developers.google.com/youtube/v3/determine_quota_cost) |
| F-18 | Búsqueda de publicaciones en Bluesky: acceso inconsistente sin autenticación (fuentes secundarias). | [Bluesky Docs: searchPosts](https://docs.bsky.app/docs/api/app-bsky-feed-search-posts) |
| F-19 | La API de Anthropic admite llamadas directas del navegador con una cabecera de advertencia. | [Simon Willison, 2024-08-23](https://simonwillison.net/2024/Aug/23/anthropic-dangerous-direct-browser-access) |
| F-20 | *Meta v. Bright Data*: los términos no alcanzan la extracción sin sesión iniciada. Meta demandó a creadores de extensiones en 2020. | [MediaPost](https://www.mediapost.com/publications/article/392920/bright-data-didnt-violate-metas-terms-by-scrapin.html) · [Meta, 2020-10](https://about.fb.com/news/2020/10/taking-legal-action-against-data-scraping/) |
| F-21 | Ley 1581 de 2012, art. 2, lit. a: excepción del ámbito personal o doméstico y deber de informar si se suministra a terceros. | [Texto de la ley](https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=49981) |
| F-22 | El Tribunal Andino aplica el derecho de cita (Decisión 351, art. 22) a páginas web, blogs y redes sociales. | [Proceso 413-IP-2022, WIPO Lex](https://www.wipo.int/wipolex/es/judgments/details/3238) |
| F-23 | *Lindqvist* (C-101/01): publicar en internet queda fuera de la exención doméstica. | [Resumen del caso](https://www.thomashelbing.com/en/wissen/dsgvo-hub/rechtsprechung/1.4.43-eugh-lindqvist) · [Autoridad irlandesa](https://dataprotection.ie/en/faqs/general/what-household-exemption) |
| F-24 | SU-420 de 2019: los intermediarios no responden por contenido de terceros; un juez puede ordenar el retiro. | [Corte Constitucional](https://www.corteconstitucional.gov.co/relatoria/2019/SU420-19.htm) |
| F-25 | Oficina de Derechos de Autor de EE. UU. (enero de 2025): sin autoría humana no hay protección. La consecuencia para el copyleft es una inferencia, no un fallo. | [Jones Day](https://www.jonesday.com/en/insights/2025/02/copyrightability-of-ai-outputs-us-copyright-office-analyzes-human-authorship-requirement) |
| F-26 | Extensión PRF de WebAuthn: soporte parcial en Firefox y defectos en Safari. | [Corbado](https://www.corbado.com/blog/passkeys-prf-webauthn) · [WebKit 311099](https://bugs.webkit.org/show_bug.cgi?id=311099) |
| F-27 | Iroh 1.0 (junio de 2026); en el navegador, solo por relevos. | [Iroh 1.0](https://iroh.computer/blog/v1) · [Iroh en WebAssembly](https://docs.iroh.computer/languages/wasm-browser) |
| F-35 | ArchiveWeb.page 0.17.1 (2026-09-04): archiva mientras se navega y exporta WACZ. | [Webrecorder](https://webrecorder.net/archivewebpage/) |
| F-36 | Firefox permite distribución propia con firma de Mozilla; Chrome solo por tienda, política de empresa o modo desarrollador. | [Extension Workshop](https://extensionworkshop.com/documentation/publish/install-self-distributed/) · [Chrome Docs](https://developer.chrome.com/docs/extensions/mv2/hosting-changes) |
| F-37 | Cierres de Omnivore (2024-11) y Pocket (2025). Fuente secundaria. | [Yaps](https://www.yaps.ai/blog/omnivore-alternative.md) |

Las fuentes F-28 a F-34 (estado de protocolos y marcos) están en `propuestas.md`, donde se usan.

### Hechos que quedaron sin verificar

- Límites de Neocities y cierre del alojamiento de Glitch (A03).
- CORS y autenticación de la búsqueda de Mastodon, Hacker News, arXiv y Wikipedia (A04).
- Si la plataforma de extensiones de Safari sigue exigiendo una cuenta de desarrollador de pago.

El plan los convierte en una tarea: la **matriz de fuentes**, una prueba que pide cada fuente desde el navegador y desde el recolector y anota el resultado.
