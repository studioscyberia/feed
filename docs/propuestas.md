# Propuestas para fortalecer y extender el diseño

Escritas por Fable el 11 de noviembre de 2026 (paso 3 de `prompt-plan-fable.md`). Parten de los hallazgos de `evaluacion.md` (E01–E27) y de sus fortalezas (F1–F11).

- **Ninguna propuesta está en el diseño todavía.** Entra cuando el usuario la aprueba y se registra en `decisiones.md`.
- Tres veredictos: **Recomendar** (P), **Explorar con un prototipo** (X) y **Descartar** (Z).
- Cada propuesta dice sus efectos, su costo, las líneas de `principios.md` que fortalece y el peligro que arriesga.
- Las fuentes nuevas se citan como **[F-28]…[F-34]** y están al final. Las demás están en `evaluacion.md`.

## Resumen

| Veredicto | Propuestas |
|---|---|
| Recomendar: mejores bases | P01 a P12, y P27 (perfil portátil, ya aprobada como D62) |
| Recomendar: fortalecer | P13 a P19 |
| Recomendar: extensiones | P20 a P26 |
| Explorar con un prototipo | X01 a X14 |
| Descartar | Z01 a Z11 |

La idea que atraviesa las recomendadas: **fijar tres contratos antes que cualquier código** (datos, almacén y transporte) y **abrir el mundo antes de que exista la red**, usando estratos que ya existen: archivos, feeds y páginas estáticas.

---

## 1. Recomendadas: mejores bases

### P01 · Dos capas de datos: sedimento y territorio

- **Qué es.** Lo recolectado es **sedimento**: archivos compactos por fuente y día, sin firma, que caducan. Lo que la persona guarda, cita, enlaza o marca pasa al **territorio**: nodos durables, uno por archivo.
- **Efectos.** El almacén crece con lo que la persona hace, no con lo que internet produce. La sincronización es rápida. La memoria corta queda en el modelo de datos. Resuelve E04.
- **Costo.** Bajo. Hay que definir el paso de sedimento a territorio (una operación: "retener").
- **Líneas.** 4 (memoria corta; sedimentar y plegar), 2 (sobriedad), 6 (curar es hacer territorio).
- **Peligro.** Abolición: olvidar demasiado. Se vigila con una caducidad visible y ajustable, y con P17.
- **Veredicto.** Recomendar.

### P02 · El almacén es un árbol de archivos con capacidades

- **Qué es.** El contrato de almacén no dice "Git". Dice: leer, escribir, listar y borrar archivos, más capacidades opcionales que cada adaptador declara (versiones, escritura por lotes, observación de cambios). Tres adaptadores en la v1: almacenamiento del navegador (OPFS), carpeta local del equipo y API de GitHub.
- **Efectos.** Ningún proxy. La app funciona el primer minuto sin ninguna cuenta. Cambiar de proveedor es cambiar de adaptador. Con una carpeta local, cualquier herramienta de sincronización que la persona ya tenga sirve de espejo sin escribir código. Resuelve E02, E03 y E16.
- **Costo.** Medio. La sincronización entre dos almacenes (copia de trabajo y remoto) hay que escribirla y probarla bien: es donde se pierden datos.
- **Líneas.** 3 (refugio y éxodo), 1 (no exige un contenedor previo), 2 (ningún proveedor es centro).
- **Peligro.** Canceroso: demasiados adaptadores. Regla: tres en la v1, y el cuarto solo cuando alguien lo necesite.
- **Veredicto.** Recomendar.

### P03 · Recolector portátil y contrato de transporte

- **Qué es.** Un solo paquete recolector que corre en tres sitios: las tareas programadas del repositorio, el equipo del usuario (una orden de terminal que el programador de tareas del sistema lanza) y la extensión. Un contrato `Transporte` decide quién hace cada petición: directa, por el recolector o por la extensión. Una **matriz de fuentes** probada automáticamente dice qué transporte sirve para cada fuente.
- **Efectos.** D15 se cumple de verdad. GitHub deja de ser imprescindible para recolectar. Reddit y otras fuentes que bloquean centros de datos se leen desde el equipo o la extensión. Resuelve E01 y parte de E07.
- **Costo.** Medio. El núcleo debe correr igual en el navegador y fuera de él; eso obliga a no usar funciones exclusivas de uno u otro en el paquete compartido.
- **Líneas.** 3 (si se corta un transporte, queda otro), 2 (ningún nodo obligado).
- **Peligro.** Ninguno relevante. Vigilar el presupuesto de minutos gratuitos: una ejecución por hora como máximo.
- **Veredicto.** Recomendar.

### P04 · Identificadores estables, hash canónico y firma en sobre

- **Qué es.**
  - **Identificador:** `urn:uuid:` versión 7 para los nodos propios. Es aleatorio, se ordena por fecha y no contiene al proveedor. Una URI externa es su propio identificador.
  - **Hash:** SHA-256 del contenido en **forma canónica** (JCS, RFC 8785: una manera única de escribir un JSON para que dos copias iguales den el mismo hash).
  - **Firma:** en un sobre separado, `pruebas[]`, donde cada prueba dice su algoritmo y su clave. Admite varias firmas y varios algoritmos.
  - **Cuándo se firma:** siempre al cruzar la membrana (publicar, exportar, enviar). En lo privado es opcional.
  - **Formato:** JSON con forma JSON-LD y un contexto **local y versionado**, nunca descargado de la red. Una regla: Markdown con metadatos si el nodo tiene cuerpo de texto; JSON si es pura estructura. Cada archivo lleva su versión de esquema.
- **Efectos.** El éxodo no rompe enlaces. Editar a mano no rompe firmas. La curva de la red futura no ata a la v1: se añade una prueba más. Resuelve E05 y E17.
- **Costo.** Bajo. Hay bibliotecas pequeñas para JCS y UUID v7; SHA-256 y Ed25519 vienen en el navegador.
- **Líneas.** 1 (campos desconocidos que se conservan), 3 (territorio transportable), 7 (se intercala una prueba, no se rehace el nodo).
- **Peligro.** Intérprete universal: un vocabulario único. Se vigila con P18.
- **Veredicto.** Recomendar. Matiza D21 sin contradecirla; se lleva al usuario.

### P05 · Identidad mínima: semilla, facetas derivadas e `identidad.json`

- **Qué es.**
  - Una **semilla raíz** que se muestra una vez como lista de palabras para anotar fuera del equipo.
  - De ella se **derivan** las claves de cada faceta (Ed25519). Derivar es de un solo sentido: dos facetas no se pueden relacionar desde fuera.
  - Cada dispositivo tiene una **clave de dispositivo** que el navegador guarda sin permitir extraerla; la faceta la autoriza con una firma.
  - Cada faceta se nombra con un `did:key`: un identificador que es la propia clave pública, sin registro central.
  - El mundo publicado incluye `identidad.json`: claves vigentes, dispositivos autorizados y revocaciones.
- **Efectos.** Ningún almacén guarda una clave privada sin cifrar. Perder un dispositivo no pierde la identidad. La revocación tiene dónde publicarse antes de que exista la red. Resuelve E10.
- **Costo.** Medio. La derivación y el documento de identidad son pocos cientos de líneas, pero exigen pruebas cuidadosas.
- **Líneas.** 2 (la persona como multiplicidad de facetas), 3 (recuperación sin proveedor), 6 (la firma forma un dominio).
- **Peligro.** Miedo: copiar la "cuenta" de las plataformas. Se evita: no hay cuenta, hay claves.
- **Veredicto.** Recomendar. Cumple D23 y D25 en su forma más pequeña; la recuperación social sigue para la red.

### P06 · Las lentes son funciones puras

- **Qué es.** Plegar es una función: recibe el sedimento, el territorio, la receta, el estado de aprendizaje y una semilla de azar, y devuelve una edición con el porqué de cada ítem. Sin reloj oculto ni azar sin semilla.
- **Efectos.** La vista previa de consecuencias es la diferencia entre dos plegados: resuelve A08 y E15. Las lentes se prueban con archivos dorados (una entrada fija y su salida esperada). Una receta compartida produce lo mismo en otra máquina.
- **Costo.** Bajo si se decide ahora; alto si se corrige después.
- **Líneas.** 4 (orden local, visible y revisable).
- **Peligro.** Ninguno.
- **Veredicto.** Recomendar.

### P07 · Tu instancia es tuya

- **Qué es.** Cada persona despliega la app desde su propio repositorio (una copia del proyecto). La versión queda fijada por su hash. Actualizar es un acto de la persona, con vista previa: qué cambia, qué permisos nuevos pide y cómo se revierte. Las tareas programadas fijan la versión del recolector de la misma manera. La app no carga nada de servidores de terceros.
- **Efectos.** Nadie puede cambiar el código de todos a la vez. Se cumple "sin parámetros remotos". Resuelve E06.
- **Costo.** Medio. Hay que hacer la construcción reproducible y escribir el flujo de actualización. Para quien no programa, añade un paso al empezar (se atenúa con P13).
- **Líneas.** 2 (ningún centro), 3 (bifurcar como derecho), 4 (el cambio se ve antes de aplicarse).
- **Peligro.** Poder, si se abandona; versiones viejas sin parches de seguridad, si la persona nunca actualiza. Se vigila con un aviso local de versión disponible, comparando con un archivo estático del repositorio de origen.
- **Veredicto.** Recomendar.

### P08 · El mundo con cuatro barreras

- **Qué es.** (1) **Regla de datos:** el código del mundo solo recibe lo que la persona ya decidió mostrar; las zonas privadas las pinta la app. (2) Sandbox sin acceso al origen de la app y CSP que niega toda red. (3) El mundo publicado vive en un origen distinto del de la app. (4) `Connection-Allowlist` como refuerzo donde el navegador lo ofrezca [F-13].
- **Efectos.** Una fuga no revela nada que no fuera ya público. El código generado por IA o copiado de otra persona deja de ser un riesgo para las llaves. Resuelve E08.
- **Costo.** Bajo. La regla de datos simplifica el puente.
- **Líneas.** 6 (membrana: el círculo se abre por donde la persona decide), salvaguarda 3.
- **Peligro.** Vacío: un mundo que no puede hacer nada. El puente ofrece lectura de datos aprobados, navegación entre nodos y eventos hacia la app.
- **Veredicto.** Recomendar.

### P09 · La IA propone, y los archivos son su puerta

- **Qué es.**
  - La IA nunca escribe directamente: crea **sugerencias** (nodos y enlaces en estado "sugerido") en una zona aparte. La persona acepta, edita o descarta.
  - Recetas, fuentes, llaves y código del mundo exigen siempre aprobación.
  - Dos adaptadores cubren A06: la API de Anthropic y la interfaz compatible con OpenAI, que incluye modelos locales (Ollama y similares).
  - Como los datos son archivos legibles, cualquier agente externo puede trabajar sobre el almacén. El almacén incluye un `AGENTS.md` que explica su formato y sus reglas.
- **Efectos.** La inyección de instrucciones pierde su efecto persistente: lo peor que logra es una sugerencia mala. La IA de la app puede ser pequeña, porque la IA potente entra por los archivos. Resuelve E09.
- **Costo.** Bajo.
- **Líneas.** 4 (ni algoritmos ni IA interpretan; toda sugerencia muestra su ruta), 7 (la IA intercala, no reemplaza).
- **Peligro.** Intérprete universal. Lo vigila la regla "sugiere conexiones entre cosas, nunca rasgos de personas".
- **Veredicto.** Recomendar. Confirma D48 y matiza D47.

### P10 · Red cero: mundos que se leen entre sí por su carpeta estática

- **Qué es.** El publicador genera, además del HTML: un manifiesto `mundo.json` (facetas públicas, feeds, recetas compartidas), los nodos públicos firmados, un feed Atom y un JSON Feed, y páginas marcadas con **microformatos** (anotaciones en el HTML que usa la IndieWeb). **Seguir un mundo es añadirlo como fuente.** Responder es crear en tu mundo un enlace hacia un nodo del otro.
- **Efectos.** Hay inter-agenciamiento desde la v1, sin capa de red, sin servidor y sin protocolo nuevo. Cualquier lector de feeds puede seguir un mundo, y un mundo puede seguir cualquier blog. El formato público se vuelve el primer contrato de la red, probado con uso real. Atiende E13 y prepara E23.
- **Costo.** Bajo: es el mismo dato exportado. Hay que verificar que cada hosting autorice CORS para leer `mundo.json` desde otra app.
- **Límites.** No hay avisos a quien no te sigue ni mensajes privados. Eso llega con la red.
- **Líneas.** 1 (se conecta con lo que ya existe), 2 (ningún centro), 6 (la apertura la traza la persona). Prueba 3: abre.
- **Peligro.** Poder: que un mundo muy seguido se vuelva nodo obligado. Sin contadores públicos no hay cómo saberlo desde fuera.
- **Veredicto.** Recomendar.

### P11 · La extensión en dos piezas

- **Qué es.** **Pieza de núcleo:** guardar la página actual, citar una selección con su ancla y servir de transporte para feeds. Solo actúa cuando la persona lo pide o sobre fuentes que ella agregó. **Plugin aparte:** captura pasiva de plataformas cerradas, en otro repositorio, con aviso explícito del riesgo para la cuenta. Antes de escribirlo se prueba X05.
- **Efectos.** El núcleo queda fuera del terreno de los términos de servicio. La extensión se puede publicar en tiendas sin ese riesgo. Resuelve E11.
- **Costo.** Bajo: es un corte, no un trabajo nuevo. La pieza de núcleo se adelanta a M1.
- **Líneas.** Salvaguarda 3; 7 (prudencia).
- **Peligro.** Miedo: renunciar a hacer huir los ritornelos de las plataformas. No se renuncia: van primero las exportaciones oficiales y X05.
- **Veredicto.** Recomendar.

### P12 · Cita por referencia

- **Qué es.** En lo público, una cita es: el fragmento, la atribución y el enlace al original con su ancla. Los medios ajenos no se copian a la carpeta pública. Las copias completas se quedan en lo privado. Cada nodo puede llevar un campo de licencia. El mundo publicado ofrece una forma de contacto para pedir retiros.
- **Efectos.** La zona pública queda dentro del derecho de cita y reduce los datos personales de terceros que se publican. Resuelve E12.
- **Costo.** Bajo.
- **Líneas.** 1 (cualquier URI es un nodo sin copiarlo), salvaguarda 3.
- **Peligro.** Ninguno.
- **Veredicto.** Recomendar. Precisa D45.

### P27 · Perfil portátil (idea del usuario, aprobada como D62)

- **Qué es.** El perfil es un objeto que la persona lleva consigo: una carpeta de archivos legibles con su mundo, su territorio, su configuración y su llave cifrada. Para moverlo o abrirlo en cualquier navegador se empaca en un solo archivo, la **maleta**. La app es una puerta vacía hasta que se abre un perfil. La red solo guarda copias; nadie actúa como ese mundo sin haber entrado a su archivo con su frase.
- **Efectos.**
  - Cambia P05: la llave de la faceta no vive en el navegador de cada equipo, viaja en el perfil, cifrada con una frase. La clave de dispositivo deja de ser necesaria en la v1.
  - Cambia P02: la carpeta del perfil es lo principal; el almacenamiento del navegador es una mesa de trabajo que se puede borrar al cerrar.
  - Refuerza P07: cualquier instancia de la app sirve para entrar, porque la instancia no guarda nada propio de la persona.
  - Las tareas programadas no tienen llave: recolectan, pero no publican ni firman.
- **Costo.** Medio. Hay que cifrar bien la llave (una función lenta de derivación desde la frase), escribir el empaque y desempaque de la maleta, y el modo "equipo ajeno" que borra al cerrar.
- **Líneas.** 3 (territorio transportable: es el éxodo hecho objeto), 2 (ningún servidor es centro), 6 (la casa es de quien la lleva).
- **Peligro.** Abolición: perder la USB sin copia. Se vigila con el indicador de resguardo (D59) y con espejos que guardan copias.
- **Veredicto.** Aprobada por el usuario (D62).

---

## 2. Recomendadas: fortalecer lo que ya es bueno

| ID | Propuesta | Efectos | Costo | Líneas | Peligro | Veredicto |
|---|---|---|---|---|---|---|
| P13 | **Entrada en gradientes.** Minuto uno: abrir la app y usarla, todo local, sin cuenta. Después, cada paso es opcional: conectar una carpeta o un almacén, programar la recolección, publicar, conectar una IA. | Cualquiera puede probarla. La persona entiende cada pieza cuando la conecta. Atiende E13. | Bajo: lo permite P02. | 6 (se abre por donde la persona decide), 5 (sin formulario ni ideal). | Vacío, si el minuto uno no muestra nada: se atiende con P14 y P24. | Recomendar |
| P14 | **Importadores: arrancar con el pasado propio.** Lista de suscripciones (OPML), marcadores del navegador, exportaciones de Pocket, Omnivore e Instapaper, suscripciones de YouTube y archivos oficiales de las plataformas. | El primer día ya hay territorio. Hace huir hacia el mundo lo que quedó atrapado en servicios cerrados. | Medio: cada formato es pequeño, pero son varios. Empezar por OPML y marcadores. | 3 (éxodo), 6 (curar es hacer territorio). `vision.md`: hacer huir los ritornelos. | Canceroso: importar todo. Lo importado entra como sedimento, no como territorio. | Recomendar |
| P15 | **M0, esqueleto andante, y lista de lo que la v1 no hace.** M0 recorre todo el camino en su forma más delgada: una fuente, una lente, retener, sincronizar y publicar una página. La API de plugins es interna hasta que existan dos plugins reales. | Hay algo usable en semanas. Los contratos se prueban de extremo a extremo antes de abrir carriles paralelos. Atiende E14. | Bajo: es reordenar. | 7 (segmentos pequeños y reversibles), 2 (se avanza quitando). | Miedo: recortar por comodidad. La lista de "no hace" se revisa en cada hito. | Recomendar |
| P16 | **Tres pruebas de principios como puertas de calidad.** *Éxodo:* exportar, importar en una instancia limpia y comparar. *Refugio:* la app funciona sin red. *n−1:* se quita cualquier pieza opcional (IA, extensión, GitHub) y el núcleo sigue funcionando. | La línea 3 deja de ser una promesa y pasa a ser una comprobación que corre en cada cambio. Atiende E22. | Bajo: tres pruebas automáticas. | 3, 2. | Ninguno. | Recomendar |
| P17 | **Reencuentro y humus.** Lo guardado vuelve por una lente de reencuentro, sin rachas ni recordatorios. Lo que no se toca en un tiempo pasa al **humus**: un archivo frío y compacto, fuera del índice, del que se puede exhumar. Nada se borra sin que la persona lo pida. | El guardado deja de ser un agujero negro. Extiende D56 de los intereses a todo el territorio. | Bajo. | 4 (el olvido forma parte del proceso), 5 (sin carencia). Cuarto desvío. | Abolición: olvidar lo valioso. El plazo es visible y ajustable. | Recomendar |
| P18 | **Lo que viene de fábrica es dato, no código.** El vocabulario de tipos de enlace, las recetas de ejemplo, las plantillas y los paquetes de fuentes son archivos del almacén que la persona edita, reemplaza o borra. Las recetas de ejemplo se muestran en orden aleatorio, cada una con su vista previa. | El proyecto deja de decidir por todos qué relaciones existen. Atiende E21 y E19. | Bajo. | 1 (margen de descodificación), 2 (ningún centro), 6 (las plantillas son puntos de partida). | Ninguno. | Recomendar |
| P19 | **Palabras clave e indagación sin IA.** **YAKE** extrae palabras clave de un texto con estadística, sin entrenamiento ni corpus. **BM25** es la fórmula clásica para ordenar textos por relevancia frente a una consulta. Se suman las etiquetas que traiga la fuente. | Resuelve A09 y sostiene D36. | Bajo: hay bibliotecas pequeñas; hacen falta listas de palabras vacías en español e inglés. | 4 (la razón de cada resultado es legible). | Ninguno. | Recomendar |

---

## 3. Recomendadas: extensiones creativas

| ID | Aspecto | Propuesta | Efectos | Costo | Líneas | Peligro | Veredicto |
|---|---|---|---|---|---|---|---|
| P20 | La marca y el mundo | **La marca genera el diseño.** Una función determinista convierte la marca inicial en valores de diseño: un color en una paleta, una imagen en sus colores dominantes, una frase en título y tipografía. La plantilla se deriva de la marca, no al revés. | El primer mundo ya es propio. D44 se vuelve mecanismo. | Bajo. | 6 (lo expresivo precede a lo posesivo). | Ideal trascendente, si la paleta se presenta como "la correcta": se muestra como punto de partida editable. | Recomendar |
| P21 | La casa y su membrana | **"Cómo me ven".** Vista previa del mundo tal como lo ve cada nivel de vínculo. En la v1, la multitud; con la red, huéspedes y vínculos. | La membrana se vuelve visible antes de publicar. | Bajo: es el publicador en modo ensayo. | 6 (privacidad como distancia crítica), 4 (ver antes de actuar). | Ninguno. | Recomendar |
| P22 | La apertura y el feed | **La edición es un objeto.** Cada edición es un nodo (un mapa) que se puede guardar, citar, anotar y publicar como página y como entrada del feed: un fanzine del propio recorrido. | El feed deja de ser un flujo que se pierde. Publicar una edición es abrir el círculo por una zona elegida. | Bajo, una vez existe P06. | 5 (meseta: intensidad sostenida), 6. | Hipnosis, ninguna; cifra: no se cuentan ediciones. | Recomendar |
| P23 | La red: lo natal está afuera | **Convergencias sin red.** Entre los mundos que sigues (P10) y tu territorio, la app señala las URI que varios citan: puntos donde convergen territorios lejanos. Siempre relativo a tu posición, con peso en contra de los nodos muy citados y la ruta visible. | Una primera lente cartográfica antes de la fase de red. | Bajo: un conteo local sobre datos ya leídos. Depende de P10. | 4 (toda recomendación con su ruta), `vision.md` (lo natal). | Poder: reforzar concentradores. Se vigila con el peso en contra. | Recomendar |
| P24 | El cosmos | **Paquete de fuentes del afuera.** Un paquete de datos (P18) con puertas a la web que no es plataforma: artículo al azar de Wikipedia, buscadores de la web pequeña, directorios de blogs, canales de Are.na, archivos de dominio público. | La deriva tiene materia desde el primer día, y no depende de ninguna red social. | Bajo: es una lista curada y verificada con la matriz de fuentes. | 1 (heterogeneidad). Prueba 3: abre. | Poder: que la lista de fábrica se vuelva canon. Es un dato reemplazable. | Recomendar |
| P25 | La praxis | **Modo taller.** La persona declara que va a hacer algo (un nodo "hacer", D57). Mientras tanto el feed calla. Al cerrar, una sola pregunta: "¿qué te sirvió?", que crea enlaces "me ayudó a…". Sin cronómetro, rachas ni estadísticas. | El sistema fabrica tiempo y aprende qué potencia el hacer a partir de un acto explícito. | Bajo. | 5 (fabrica tiempo), 6 (el territorio organiza los oficios). | Cifra: medir el tiempo de taller. No se mide. | Recomendar |
| P26 | Cómo aprende el usuario | **Bitácora de aprendizaje y "cómo está hecho".** Cada pieza que escribe el usuario queda en `docs/aprendizaje/` con el concepto, el archivo y lo que decidió. En la app, cada lente y cada pantalla enlazan a su código y a su decisión. | El aprendizaje deja traza. El sistema responde a la primera de las dos preguntas ("¿cómo está hecho?") desde dentro. | Bajo. | 4 (mapa abierto), 7 (artesano). | Ninguno. | Recomendar |

---

## 4. Explorar con un prototipo

Cada una entra al plan como tarea de prototipo, con su criterio de decisión.

| ID | Propuesta | Efectos | Costo | Líneas | Peligro | Prototipo y criterio |
|---|---|---|---|---|---|---|
| X01 | **Nostr como primera capa de red.** Protocolo donde la identidad es una clave y los mensajes viajan por **relevos** (servidores simples e intercambiables) mediante WebSocket, que no sufre CORS. Tiene convenciones para citas destacadas (NIP-84), listas (NIP-51), textos largos (NIP-23), etiquetado (NIP-32), mensajes privados (NIP-17) y sincronización eficiente (NIP-77) [F-31]. | Red pública y mensajes desde una PWA, con relevos gratuitos y sin cuentas. | Medio. Firma con secp256k1 (P04 lo admite como prueba adicional). | 2, 3. | Poder: relevos dominantes. Ecosistema estancado en usuarios [F-31] y con sesgo cultural. Claridad: correo basura. | Publicar citas y seguir tres facetas por dos relevos. Pasa si funciona desde la PWA sin servidor propio y el modelo de datos se traduce sin pérdida. |
| X02 | **Willow, Earthstar e Iroh para lo privado.** Willow es un modelo de datos con permisos finos transferibles (Meadowcap) y borrado real. Iroh conecta dispositivos por clave. | Encaja con la membrana y con la memoria corta. Serviría para sincronizar dispositivos y vínculos sin proveedor. | Alto hoy: Willow sigue en construcción [F-30]; Iroh 1.0 es estable, pero en el navegador solo funciona por relevos [F-27]. | 3, 4, 6. | Abolición: apostar por piezas inmaduras. | Al abrir la fase de red: sincronizar un territorio entre dos dispositivos. Pasa si hay implementación para navegador mantenida. |
| X03 | **AT Protocol como puente.** La red de Bluesky. Todo es público por diseño; los datos no públicos ("Spaces") están en alfa y no van cifrados [F-28]. | Fuente rica y destino de publicación. | Medio. | 1. | Poder: una empresa y un directorio de identidades dominan de hecho. | Leer y publicar desde la PWA. Se usa como fuente y espejo, no como base. |
| X04 | **Automerge para mapas colectivos.** Un **CRDT** es una estructura de datos que varias personas editan a la vez sin servidor y que siempre converge. Automerge 3 (2025) redujo mucho su memoria; su control de acceso (Keyhive) sigue en pre-alfa [F-29]. | Edición simultánea de mapas y espacios de grupo. | Medio-alto. | 1, 3. | Canceroso: meter CRDT donde un archivo basta. La v1 tiene un solo escritor. | Con la fase de red: un mapa editado por dos personas. |
| X05 | **Importar archivos web (WACZ) en vez de escribir captura pasiva.** ArchiveWeb.page es una extensión mantenida que archiva lo que la persona ve y lo exporta en un formato abierto [F-35]. | El riesgo y el mantenimiento de la captura viven en una herramienta general ajena. Las copias traen procedencia. | Medio: leer WACZ y extraer publicaciones por plataforma. | 1, 3. Método: instalarse en un estrato. | Depender de un proyecto externo. | Importar una sesión archivada de una plataforma cerrada. Pasa si se extraen autor, texto, medio y fecha sin código frágil por sitio. Si pasa, P11 no escribe captura pasiva. |
| X06 | **App de escritorio ligera antes de la red.** Un envoltorio (Tauri) que da a la misma app acceso a disco, peticiones sin CORS, Git real y tareas en segundo plano. | Resuelve de raíz E01, E02 y E03 en escritorio. | Medio: otra plataforma que construir y firmar. | 3. | Canceroso: mantener dos apps. Cambia D14 ("se decide junto con la red"). | Empaquetar M0. Pasa si no exige código de interfaz distinto y el instalador se genera gratis en integración continua. |
| X07 | **Servidor MCP del almacén.** MCP es un protocolo para que una IA use herramientas. El almacén ofrecería "buscar nodos", "proponer enlace", "leer edición". | Cualquier asistente de IA trabaja con el mundo respetando P09. | Medio. | 4. | Intérprete universal, si las herramientas permiten escribir sin pasar por sugerencias. | Tras M2: tres herramientas de solo lectura y una de sugerencia. |
| X08 | **Vecindad semántica con modelos locales.** Un modelo pequeño en el navegador convierte textos en vectores para hallar cercanías que las palabras no muestran. | Una lente de cercanía sin enviar datos a nadie. | Medio: descarga de 30 a 120 MB; lenta en equipos modestos. | 1. | Intérprete universal: una cercanía que no se puede explicar. | Una lente opcional. Pasa si puede mostrar un porqué legible (los fragmentos que se parecen). |
| X09 | **Conectores de fuentes pequeños y aislados.** Cada fuente es un archivo corto de JavaScript que corre aislado, al estilo de Tapestry [F-34]. | Añadir una fuente no toca el núcleo. | Medio. | 1, 2. | Canceroso; cadena de suministro. | Tras M1: reescribir dos fuentes como conectores. Es la prueba real de la API de plugins. |
| X10 | **Rutas de la IA cartógrafa.** La IA propone itinerarios entre dos nodos lejanos del territorio, y fuentes que no se parecen a nada propio, siempre con la ruta visible. | La IA abre entradas en vez de calcar gustos. | Bajo, sobre P09. | 4, prueba 3. | Intérprete universal. | Tras M3: diez rutas evaluadas por el usuario. |
| X11 | **Espejo privado de salud del rizoma.** Las métricas de la especificación de origen (diversidad de tipos de enlace, saltos fuera de lo habitual, concentración), calculadas solo en local y solo para la propia persona. | Saber si la herramienta abre o cierra, sin métrica pública. Atiende el peligro Abolición. | Bajo. | 4. | Cifra e ideal: volverlo puntaje. Se muestra como descripción, sin números grandes ni metas. | Tras M2: una vista. Se retira si el usuario empieza a optimizarla. |
| X12 | **El mundo como sintetizador.** Piezas reutilizables (componentes web) que consumen el puente: "instrumentos" que cualquiera combina y comparte por la red cero. | Mundos ricos sin programar todo. | Medio. | 1, 6 (edad cósmica). | Poder: un catálogo dominante. | Tras M3: tres instrumentos. |
| X13 | **Webmention saliente.** Avisar a una página de que tu mundo la cita, según el estándar de la IndieWeb. | Una notificación entre sitios sin servidor propio para enviar. | Bajo. Recibir sí exige servidor (Z11). | 1. | Ninguno. | Tras P10: enviar desde el recolector. |
| X14 | **Sincronización sin proveedor sobre la carpeta local.** Con la carpeta local de P02, herramientas como Syncthing sincronizan dispositivos entre sí sin servidor. | Un espejo privado sin cuenta y sin código nuevo. | Bajo: documentar y probar conflictos. | 2, 3. | Ninguno. | Tras M1: dos equipos y una semana de uso. |

---

## 5. Descartadas

| ID | Propuesta | Por qué se descarta | Qué se rescata |
|---|---|---|---|
| Z01 | **Solid y sus pods como base.** | Exige un servidor de pod; los proveedores gratuitos son pocos e inciertos; trabaja en RDF, que es pesado; tras diez años la adopción sigue discutida [F-32]. Choca con D05. | La idea de que las apps van a los datos y no al revés. Ya está en F1. |
| Z02 | **ActivityPub como base.** | Necesita un servidor siempre encendido que reciba mensajes. Choca con D04 y D05. | Los perfiles del fediverso se leen por sus feeds. |
| Z03 | **Jazz, Evolu u otra base local-first como almacén.** | Sustituyen los archivos legibles por una base opaca: se pierde F1. Jazz está en reescritura alfa y depende de una empresa; la actividad de Evolu no se pudo confirmar [F-33]. | La sincronización cifrada por relevos, para X02. |
| Z04 | **IPFS como almacén.** | Mantener el contenido disponible exige un servicio de pago o un nodo siempre encendido. | El hash de contenido de P04 es compatible con direccionar por contenido más adelante. |
| Z05 | **Hypercore y Pear dentro de la PWA.** | Requieren su propio entorno de ejecución; no corren en un navegador. | Reevaluar si X06 prospera. |
| Z06 | **Un proxy CORS compartido.** | Es un centro que ve lo que lee cada persona y sus llaves. | Un proxy propio de cada persona queda como adaptador opcional. |
| Z07 | **isomorphic-git como vía principal.** | Depende de un proxy frente a GitHub [F-2]. | Prototipo para servidores Forgejo con CORS. |
| Z08 | **JSON-LD completo, con contexto remoto y canonicalización RDF.** | Descarga vocabularios de la red (dependencia y fuga) y su canonicalización es lenta y compleja. | La forma JSON-LD con contexto local (P04). |
| Z09 | **La passkey como única llave.** | El soporte para derivar llaves aún es desigual [F-26], y ata la identidad al proveedor de la passkey. | Mejora opcional sobre P05. |
| Z10 | **Una instancia central que se actualiza sola.** | Es el parámetro remoto de E06. | Una instancia de demostración, sin datos reales. |
| Z11 | **Recibir Webmention o cualquier cosa que exija un servidor encendido.** | Choca con D04 y D05. | El envío (X13). |

---

## Cobertura por pieza del diseño

| Pieza | Lo propuesto | Alternativas evaluadas | Resultado |
|---|---|---|---|
| Almacén y sincronización | Git privado (D18) | Árbol con capacidades (P02); bases local-first (Z03); IPFS (Z04); isomorphic-git (Z07); Syncthing (X14); Willow (X02) | P02 |
| Identidad y firmas | Subclaves, firma desde el día uno (D21, D23) | Sobre de pruebas (P04); identidad mínima con `did:key` (P05); passkey (Z09); claves de Nostr (X01) | P04 + P05 |
| Formato de datos | JSON-LD y Markdown (D20) | Dos capas (P01); contexto local y JCS (P04); JSON-LD completo (Z08) | P01 + P04 |
| Recolección | PWA y tareas programadas (D14) | Recolector portátil (P03); proxy compartido (Z06); conectores (X09); importadores (P14); WACZ (X05); escritorio (X06) | P03 + P11 + P14 |
| Mundo aislado | iframe con sandbox y CSP (D41) | Cuatro barreras (P08); instrumentos (X12) | P08 |
| Feed y lentes | Lentes en recetas (D31) | Funciones puras (P06); YAKE y BM25 (P19); reencuentro (P17); vecindad semántica (X08) | P06 + P19 + P17 |
| IA | Adaptador propio de cada persona (D46) | Sugerencias y puerta de archivos (P09); MCP (X07); rutas (X10) | P09 |
| Capa de red | P2P puro como preferencia (D27) | Red cero (P10); Nostr (X01); Willow e Iroh (X02); AT Protocol (X03); Automerge (X04); ActivityPub (Z02); Solid (Z01); Hypercore (Z05) | P10 ahora; X01 y X02 como prototipos |
| Publicación | Carpeta estática con espejos (D26) | Instancia propia (P07); cita por referencia (P12); "cómo me ven" (P21). No se halló una base mejor que la carpeta estática. | Se conserva D26 |
| Índice local | Sin decidir (A05) | SQLite en el navegador, IndexedDB, índice en memoria | Se decide con el stack, en el paso 5 |

## Cobertura por aspecto del ritornelo

| Aspecto | Extensiones |
|---|---|
| La marca y el mundo | P20, P21, X12 |
| La apertura y el feed | P22, P17, X08 |
| La red | P10, P23, X01, X02, X13 |
| El cosmos | P24, X10 |
| La praxis | P25, X11 |
| La IA cartógrafa | P09, X07, X10 |
| Cómo aprende el usuario | P26, P15 |

## Estado de los candidatos de red (A01)

| Candidato | Estado verificado | ¿Corre en un navegador? | Lectura |
|---|---|---|---|
| Nostr | Activo; usuarios estancados [F-31] | Sí, por WebSocket | Prototipo X01 |
| AT Protocol | Activo; datos no públicos en alfa (agosto de 2026); grupo de trabajo en la IETF desde abril de 2026 [F-28] | Sí | Puente X03 |
| Iroh | 1.0 estable desde junio de 2026 [F-27] | Solo por relevos | Transporte para X02 |
| Willow y Earthstar | En construcción; desarrollo trasladado a Codeberg; financiación de NLnet [F-30] | Aún no hay base estable | Reevaluar al abrir la fase de red |
| p2panda | Proyecto de nodos de apoyo sobre Willow con inicio en agosto de 2026 [F-30]; sin versión reciente confirmada | Sin verificar | Reevaluar |
| Hypercore y Pear | Entorno propio; la reimplementación en Rust sigue incompleta [F-30] | No | Z05 |
| libp2p | Sin verificar en esta sesión | Sin verificar | Verificar al abrir la fase de red |
| Automerge | 3.0 desde julio de 2025; Keyhive en pre-alfa [F-29] | Sí | X04 |

Consecuencia para D27: la preferencia "P2P puro" se reformula como **"sin centro obligatorio: relevos intercambiables que la persona elige"** (E23).

## Fuentes

Consultadas el 2026-11-11.

| ID | Hecho | Fuente |
|---|---|---|
| F-28 | AT Protocol: hoja de ruta de primavera de 2026 y alfa de Spaces (datos no públicos con control de acceso, sin cifrado). | [Hoja de ruta, 2026-03-24](https://atproto.com/blog/2026-spring-roadmap) · [Spaces alfa](https://atproto.com/blog/atproto-spaces-alpha) |
| F-29 | Automerge 3.0 (2025-07-14); Keyhive y Beelay en pre-alfa. | [Automerge 3.0](https://automerge.org/blog/automerge-3/) · [Keyhive](https://www.inkandswitch.com/project/keyhive/) |
| F-30 | Willow: implementación trasladada a Codeberg; proyectos financiados por NLnet; estado de Hypercore en Rust. | [willow_rs](https://codeberg.org/worm-blossom/willow_rs) · [NLnet: WillowSync](https://nlnet.nl/project/WillowSync/) · [DWeb Camp 2026](https://talx.dod.ngo/dwebcamp-2026/talk/A9LMSV/) |
| F-31 | Nostr: lista de NIP vigentes; usuarios activos estancados. | [Repositorio de NIP](https://github.com/nostr-protocol/nips) · [Bitcoin Magazine](https://bitcoinmagazine.com/culture/beyond-the-feed-nostr-real-world) |
| F-32 | Solid: bajo custodia del Open Data Institute desde octubre de 2024; adopción discutida. | [ODI](https://theodi.org/news-and-events/blog/evolving-the-web-with-solid/) · [Wikipedia](https://en.wikipedia.org/wiki/Solid_(web_decentralization_project)) |
| F-33 | Jazz: reescritura con servidor propio en alfa, licencia MIT. Evolu: SQLite local con relevos; actividad reciente sin confirmar. | [Jazz](https://jazz.tools/) · [Evolu](https://evolu.vercel.app/docs/overview) |
| F-34 | Tapestry: línea de tiempo universal con conectores en JavaScript instalables por el usuario. | [Repositorio de Tapestry](https://github.com/TheIconfactory/Tapestry) |
