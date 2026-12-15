# Decisiones

Única fuente del estado de cada decisión. Los estados se definen en `README.md`. Las decisiones D01–D57 salen de las sesiones de diseño del 13 de octubre al 11 de noviembre de 2026. Las decisiones D58–D83 salen de la evaluación de Fable (`evaluacion.md`, `propuestas.md`) y de las rondas de preguntas del 11 de noviembre de 2026. Las decisiones D84–D101 salen de la consolidación (`consolidacion.md`) y de las rondas del 12 de noviembre de 2026. Las decisiones D102–D111 salen del giro del territorio (`territorio.md`) y de las respuestas del usuario del 16 de noviembre de 2026. Las decisiones D112 a D119 salen de la construcción. Las decisiones D120 y D121 salen del encargo del usuario del 12 de diciembre de 2026 de revisar la estética. La decisión D123 sale del encargo del usuario del 15 de diciembre de 2026 de que la extensión llegue a la app de escritorio.

Cuando una decisión posterior precisa una anterior, la anterior lo dice con "→ D__". Vale la más reciente.

## Alcance y equipo

| ID | Decisión | Estado |
|---|---|---|
| D01 | La herramienta es para todo el mundo y se abre por etapas; el usuario es el primero en usarla. → D84 | Decidido |
| D02 | La construyen el usuario y Claude. El usuario aprende construyendo. | Decidido |
| D03 | Se adoptan el modelo de datos y los principios de `referencias/especificacion-rizomatica.md`: grafo con el enlace como nodo, facetas, lentes, procedencia y ninguna métrica pública. No se adoptan su servidor PostgreSQL ni sus cuentas. La escala multiusuario y la moderación multicapa quedan para la fase de red. | Decidido |
| D04 | No hay monolito ni cuentas centrales. La red surge de las piezas de cada perfil, y la sostienen sus usuarios. | Decidido |
| D05 | Solo herramientas gratuitas, para que cualquiera pueda replicar su espacio. Criterio rector: gratis y sin un centro que pueda censurar o cobrar. | Decidido |
| D06 | Alcance de la v1: un perfil que reúne el feed de distintas plataformas y aloja el mundo propio. | Decidido |
| D07 | Corte de la v1 en hitos. El corte original M1–M4 queda reemplazado por M0–M4. → D67 | Decidido |

## Marco y filosofía

| ID | Decisión | Estado |
|---|---|---|
| D08 | El marco del producto es el ritornelo: el mundo es territorio; el feed, el ritornelo que lo sostiene y lo abre; la red, inter-agenciamientos; internet, el cosmos. Orientación cósmica, no romántica (`vision.md`). | Aceptado por ahora |
| D09 | Filosofía de `principios.md`, con sus cuatro partes confirmadas: el lenguaje doble (concepto, explicación llana, prueba y página), las tres salvaguardas, el método aplicado a todo cambio y su gobierno. | Decidido |
| D10 | Los valores por defecto se definen paso a paso, viendo las consecuencias de cada opción con la vista previa (D39). | Decidido |
| D11 | Sobriedad: un núcleo con pocas materias bien elegidas. La profundidad ilimitada llega vía código y plugins. | Aceptado por ahora |
| D12 | Consolidar como método de construcción del mundo y del código: intercalación, intervalos y superposición (armadura, no árbol). La IA propone intercalaciones, no plantillas que reemplacen lo existente. | Aceptado por ahora |

## Plataforma y ejecución

| ID | Decisión | Estado |
|---|---|---|
| D13 | Navegador primero. Web y móvil se diseñan a la par; otras superficies, como unas gafas, quedan previstas. → D90 | Decidido |
| D14 | La v1 es una PWA más una extensión de navegador. TypeScript en todo. La app de escritorio se explora con un prototipo (X06 de `propuestas.md`). La forma de recolectar → D58. La extensión → D66. | Decidido |
| D15 | Todo debe poder funcionar en local, sin nube. | Decidido |
| D16 | Idioma. La interfaz es multilingüe: los textos van separados del código desde el inicio. Se construye en español y se traduce al inglés al cerrar cada hito. La documentación va en español. Los identificadores de código y las claves de los archivos de datos van en inglés, reutilizando vocabularios existentes; un glosario une los términos del proyecto con sus nombres en código. | Decidido |

## Datos e identidad

| ID | Decisión | Estado |
|---|---|---|
| D17 | Los datos son privados y local-first, y se sincronizan según lo necesite la app. → D62 | Decidido |
| D18 | El primer almacén sincronizado es un repositorio Git privado. Otros almacenes (Drive, Telegram, S3…) llegan como adaptadores. → D59 | Decidido |
| D19 | GitHub es el **primer adaptador, no la arquitectura**. Sirve de espejo, de recolector programado y de hosting del mundo público, con estas condiciones: el recolector también corre en el equipo del usuario (D58); recolección cada hora como máximo; el mundo público se puede servir desde cualquier hosting estático; GitHub nunca tiene la llave (D62). | Decidido |
| D20 | Formato de los archivos: una regla única. Si el nodo tiene cuerpo de texto, es Markdown con metadatos; si es pura estructura, es JSON. La forma es compatible con JSON-LD, pero el vocabulario viaja dentro del perfil y nunca se descarga. Cada archivo dice su versión de esquema. Los medios van aparte. El índice local se reconstruye a partir de los archivos. Las dos capas → D60. | Decidido |
| D21 | Modelo de datos:<br>• Grafo donde el enlace también es nodo.<br>• Cualquier URI es un nodo, sin necesidad de copiarlo; la copia local es opcional y guarda su procedencia.<br>• Anclas con W3C Web Annotation.<br>• Vocabulario base de tipos de enlace más etiqueta libre (el vocabulario es un dato editable → D71).<br>• Hash y firma desde el primer día (cuándo y cómo → D61); todo exportable. | Decidido |
| D22 | El almacenamiento es de una persona, y ella asume sus riesgos. | Decidido |
| D23 | Identidad:<br>• La persona es responsable de su clave.<br>• La llave viaja cifrada dentro del perfil (D62); ningún almacén guarda una clave privada sin cifrar.<br>• Esquema de la v1 → D65.<br>• La recuperación social llega con la red. | Decidido |
| D24 | La persona puede unir sus datos a la plataforma y desensamblarlos. | Decidido |
| D25 | Identidad por facetas: una persona puede tener varias identidades públicas (D03). | Decidido |

## Publicación y red

| ID | Decisión | Estado |
|---|---|---|
| D26 | Lo público es una carpeta estática autocontenida (HTML, CSS, JS y JSON) generada desde los datos. Se sirve desde un hosting gratuito o un servidor propio de prueba, y admite espejos. Incluye los datos de la red cero (D68). | Decidido |
| D27 | La capa de red se aplaza a la fase de red, que no bloquea la v1. El modelo de datos queda neutral, y llegado el momento se prueba un prototipo por opción. Preferencia: **sin centro obligatorio**, con relevos intercambiables que cada persona elige. Orden: la red cero va primero (D68); al abrir la fase de red se prototipa Nostr y se reevalúan Willow e Iroh. | Decidido |
| D28 | Los visitantes solo ven. | Decidido |
| D29 | Tres niveles de vínculo, configurables:<br>• **Multitud:** solo ve.<br>• **Huéspedes reconocidos en el mundo:** dejan marcas solo ahí.<br>• **Vínculos que viajan con la persona:** mensajes y presencia en el feed. | Aceptado por ahora |

## Feed y recomendaciones

| ID | Decisión | Estado |
|---|---|---|
| D30 | Fuentes:<br>• Las agrega el usuario, o llegan por tema desde APIs abiertas y por bola de nieve (siguiendo los enlaces de lo guardado). La bola de nieve es un eje central.<br>• El metabuscador queda por evaluar.<br>• Cada perfil trabaja sus propias fuentes. | Decidido |
| D31 | Lentes combinables en recetas visibles: indagación, intereses, deriva y novedades. La cartográfica empieza con las convergencias de la red cero (D68). No hay receta por defecto: se elige al empezar, entre ejemplos en orden aleatorio (D71). | Decidido |
| D32 | El aprendizaje lo modula el usuario, que ve qué aspectos influyen en sus recomendaciones. | Decidido |
| D33 | El usuario marca "quiero ver más / menos" sobre un aspecto concreto de una publicación, ligado a sus etiquetas o palabras clave (D72). | Decidido |
| D34 | Praxis por potencia, no por carencia: "para desarrollar esto, te sirve esto otro". Lo que la persona hace lo define ella, y ella dirige la relación entre lo que ve y su hacer. Es modulable y puede apoyarse en la red. | Decidido |
| D35 | Hay una indagación explícita, más otra inferida que aparece como sugerencia. Cada resultado muestra por qué aparece. Límites de lo inferido → D82. | Decidido |
| D36 | La selección puede hacerla un algoritmo sin IA. La IA es opcional en todo el sistema. | Decidido |
| D37 | Ritmo continuo o acotado, a elección del usuario. La opción preferida son ediciones acotadas más un mapa abierto. La pantalla de inicio es el flujo continuo → D109. | Decidido |
| D37b | Las ediciones se componen de bloques heterogéneos con intervalos. | Aceptado por ahora |
| D38 | Contra la hipnosis: sin reproducción automática de audio ni video; sin notificaciones por defecto; el flujo continuo pide un gesto para cargar más, en vez de desplazamiento infinito. Todo ajustable por la persona. El modo sin fin existe como ajuste, apagado de fábrica → D109. | Decidido |
| D39 | Los contrapesos hacen visible la modulación. En la v1, una vista previa muestra las consecuencias de cualquier ajuste antes de aplicarlo (cómo se calcula → D69). Gobernanza: algoritmos abiertos y locales, sin parámetros remotos, cambios versionados, recetas compartibles y bifurcables. | Decidido |
| D40 | Feed y mapa conviven como vistas intercambiables. Todo lo que se ve en el mapa existe también como lista navegable con teclado y lector de pantalla. | Decidido |
| D56 | Los nodos de interés caducan si no se tocan (memoria corta). Se extiende a todo lo guardado → D74. | Decidido |
| D57 | Nodos "hacer" con dos modos, preguntar y construir, que orientan la praxis. El modo taller → D80. | Decidido |

## Mundo

| ID | Decisión | Estado |
|---|---|---|
| D41 | El mundo es HTML, CSS, JavaScript y datos. Corre en una caja aislada y accede solo a los datos aprobados, a través de un puente. Sus barreras → D64. | Decidido |
| D42 | Se edita con plantillas, con la IA y con un editor de código dentro de la app. En la 1.0 el mundo se hace fuera de la app; el editor y las plantillas dentro de ella quedan para después → D102. | Decidido |
| D43 | Bitácora: los diseños se versionan con su antes y después, y cualquier versión se puede bifurcar como plantilla. Un cambio de personalización puede publicarse en el feed. Dónde viven las versiones → D81. | Decidido |
| D44 | Marca antes que perfil: el mundo empieza con una materia de expresión, no con un formulario. La marca genera el primer diseño → D77. Desde D102 la marca es la primera pregunta del kit; el color sigue sirviendo al mundo mínimo de fábrica. | Aceptado por ahora |
| D45 | La republicación se muestra como cita del original. Las citas se guardan en una zona del mundo que define el usuario, pública o privada. En lo público la cita es **por referencia**: fragmento, atribución y enlace al original; los medios ajenos no se copian a la carpeta pública y la copia completa se queda en el perfil privado. El mundo publicado ofrece una forma de contacto para pedir retiros. | Decidido |

## IA

| ID | Decisión | Estado |
|---|---|---|
| D46 | Cada persona usa su propia IA: su cuenta, un modelo local o varios modelos. En la 1.0, fuera de la app y con el kit (D86); dentro de la app, desde la 1.1 (D101). | Decidido |
| D47 | La autonomía de la IA la define cada usuario. Valor inicial: **la IA propone y la persona acepta**. La IA solo crea sugerencias en una zona aparte. Recetas, fuentes, llaves y código del mundo siempre piden aprobación. La persona puede abrir más autonomía por zonas. | Decidido |
| D48 | IA cartógrafa: propone conexiones y ayuda a construir. No clasifica ni interpreta personas. | Decidido |

## Plugins y captura

| ID | Decisión | Estado |
|---|---|---|
| D49 | Plugins en dos niveles:<br>• **En sandbox:** vistas, lentes, mundos y plantillas.<br>• **Privilegiados, con manifiesto de permisos:** fuentes, almacenes, red e IA.<br>La API es interna hasta que existan dos plugins reales (D67). | Decidido |
| D50 | La captura de plataformas cerradas (Instagram, X, TikTok) es un plugin fuera del núcleo. Funciona con captura pasiva y exportaciones oficiales. El agente activo queda para una fase posterior. El riesgo vive en el plugin. Organización de la extensión → D66. **Precisado por D124:** la lectura activa del inicio de una plataforma se admite solo con el gesto de la persona. | Decidido |

## Interacción, moderación y licencia

| ID | Decisión | Estado |
|---|---|---|
| D51 | Sin "me gusta" contable. Las respuestas son relacionales: enlaces con tipo, como "me ayudó a comprender". | Decidido |
| D52 | Habrá respuestas entre publicaciones y mensajes entre perfiles. Cada perfil configura qué respuestas recibe, si sus cambios llegan a sus conexiones y si los mensajes de desconocidos van a una bandeja de solicitudes. | Decidido |
| D53 | Moderación en la fase de red: cada persona y cada grupo definen su sistema. Base: filtros personales, listas compartidas, etiquetadores elegidos desde la red de confianza, umbral de denuncias en esa red y asambleas rotativas con reglas publicadas. | Decidido |
| D54 | Piso legal de moderación antes de abrir la red. | Abierto |
| D55 | Licencia: AGPL-3.0 para el núcleo; MIT para el SDK de plugins y las plantillas. | Decidido |

## Decisiones tras la evaluación

Cada una cita el hallazgo de `evaluacion.md` (E) y la propuesta de `propuestas.md` (P) de donde viene. El detalle técnico se fija en su ADR (`arquitectura/adr/`).

### Contratos de base

| ID | Decisión | Estado |
|---|---|---|
| D58 | Recolección con un **recolector portátil** y un contrato de transporte. El mismo recolector corre en las tareas programadas, en el equipo del usuario y en la extensión. La pieza de núcleo de la extensión se adelanta a M1. Una matriz de fuentes, probada automáticamente, dice qué transporte sirve para cada fuente. Precisa D14 (E01, P03). | Decidido |
| D59 | El almacén es un **árbol de archivos con capacidades**, no "Git". Adaptadores de la v1: almacenamiento del navegador como copia de trabajo, carpeta local del equipo y API de GitHub, sin servidor intermedio. Un indicador muestra siempre qué no está resguardado. Precisa D18 (E02, E03, P02). | Decidido |
| D60 | **Dos capas de datos.** Sedimento: lo recolectado, en archivos compactos por fuente y día, que caducan. Territorio: un archivo por nodo, solo para lo que la persona guarda, cita, enlaza o marca. Precisa D20 y D21 (E04, P01). El plazo de caducidad lo modula la persona → D110. | Decidido |
| D61 | **Identificador estable y firma al salir.** El identificador de un nodo es aleatorio y no nombra al proveedor. Cada versión tiene su hash. La firma va en un sobre aparte que admite varios algoritmos; es obligatoria al publicar, exportar o enviar, y opcional en lo privado. Precisa D21 (E05, P04). | Decidido |
| D62 | **Perfil portátil.** El perfil (el mundo, el territorio, la configuración y la llave) es un objeto que la persona lleva consigo, por ejemplo en una USB. La app es solo la puerta: sin el perfil abierto no hay nada que mostrar ni desde dónde actuar.<br>• **Forma:** una carpeta de archivos legibles. Para moverla o abrirla en navegadores que no abren carpetas, se empaca en un solo archivo, la **maleta**, con el mismo contenido.<br>• **Llave:** viaja dentro del perfil, cifrada con una frase que solo la persona sabe. Entrar es abrir el perfil y escribir la frase. La semilla en palabras, anotada aparte, sirve para recuperar.<br>• **Red:** los servidores y espejos solo guardan copias. Ningún servidor ni tarea programada tiene la llave: el recolector trae material, pero publicar, firmar o enviar exige que la persona entre.<br>• **Rastro:** al entrar se elige "equipo propio" (queda copia de trabajo) o "equipo ajeno" (al cerrar se borra todo).<br>Precisa D17, D22, D23 y D59 (P27). | Decidido |
| D63 | **Tu instancia es tuya.** Cada persona despliega la app desde su propia copia del repositorio, con la versión fijada. Actualizar es un acto de la persona, con vista previa de qué cambia y cómo se revierte. La app no carga nada de servidores de terceros. No hay instancia central. La instancia propia es una de varias puertas → D85 (E06, P07). | Decidido |
| D64 | **El mundo con cuatro barreras.** (1) El código del mundo solo recibe lo que la persona ya decidió mostrar; lo privado lo pinta la app. (2) Caja aislada sin red. (3) El mundo publicado vive en una dirección distinta de la de la app. (4) Refuerzo del navegador donde exista. Precisa D41 (E08, P08). La barrera 2 como límite que el kit declara → D105. | Decidido |
| D65 | **Identidad mínima.** Una semilla en palabras que la persona anota aparte. De ella se derivan las llaves de cada faceta, sin que puedan relacionarse desde fuera. Cada faceta se nombra por su propia llave pública, sin registro central. El mundo publica un archivo con las llaves vigentes y las revocadas. Precisa D23 y D25 (E10, P05). | Decidido |
| D66 | **La extensión en dos piezas.** Núcleo: guardar la página actual, citar una selección y servir de transporte para las fuentes; solo actúa cuando la persona lo pide. Aparte: el plugin de plataformas cerradas, con aviso del riesgo. Antes de escribirlo se prueba importar archivos de una herramienta de archivado existente (X05), y las exportaciones oficiales van primero. Precisa D50 (E11, P11). | Decidido |

### Producto y hitos

| ID | Decisión | Estado |
|---|---|---|
| D67 | **M0, gradientes y recorte.** Se añade M0, el esqueleto andante: abrir un perfil, una fuente, una lente, retener, guardar en la carpeta y publicar una página. La app se usa desde el minuto uno sin cuentas; cada conexión es opcional. Una lista dice qué no hace la v1. La API de plugins es interna hasta tener dos plugins reales. M1–M4 se reordenan sobre esa base; el detalle está en `plan/`. Reemplaza el corte de D07 (E13, E14, P13, P15). | Decidido |
| D68 | **Red cero y convergencias.** El mundo publica, junto al HTML, sus datos públicos firmados y sus feeds. Seguir otro mundo es añadirlo como fuente. La app señala lo que citan varios de los mundos seguidos, con la ruta visible, sin contadores y con peso en contra de lo muy citado. Sin avisos a quien no sigue ni mensajes privados: eso llega con la red (P10, P23). | Decidido |
| D73 | **Importadores.** Se arranca con el pasado propio: lista de suscripciones, marcadores del navegador y exportaciones de servicios de lectura. Lo importado entra como sedimento (P14). | Decidido |
| D74 | **Reencuentro y humus.** Lo guardado vuelve por una lente de reencuentro, sin rachas. Lo que no se toca en un tiempo pasa al humus: un archivo frío, fuera del índice, del que se puede sacar. Nada se borra sin que la persona lo pida. Extiende D56 (E21, P17). | Decidido |
| D75 | **Fuentes del afuera.** Un paquete de datos reemplazable con puertas a la web que no es plataforma (P24). | Decidido |
| D77 | **La marca genera el diseño.** La marca inicial se convierte en paleta, tipografía y título del primer mundo, como punto de partida editable. Precisa D44 (P20). | Decidido |
| D78 | **"Cómo me ven".** Vista previa del mundo tal como lo ve un visitante, antes de publicar (P21). | Decidido |
| D79 | **La edición es un objeto.** Cada edición del feed es un nodo que se puede guardar, anotar y publicar. No se cuentan ediciones (P22). | Decidido |
| D80 | **Modo taller.** La persona declara que va a hacer algo y el feed calla. Al cerrar, una pregunta ("¿qué te sirvió?") crea enlaces. Sin cronómetro ni rachas. Se apoya en D57 (P25). | Decidido |

### Feed, datos y calidad

| ID | Decisión | Estado |
|---|---|---|
| D69 | **Las lentes son funciones puras.** Mismos datos, receta, estado y semilla de azar dan la misma edición. La vista previa de consecuencias es la diferencia entre dos resultados. Resuelve A08 (E15, P06). | Decidido |
| D70 | **Tres pruebas de principios como puertas de calidad.** Éxodo (exportar, importar en limpio y comparar), refugio (funciona sin conexión) y n−1 (se quita una pieza opcional y el núcleo sigue) (E22, P16). | Decidido |
| D71 | **Lo de fábrica es dato.** El vocabulario de tipos de enlace, las recetas de ejemplo, las plantillas y los paquetes de fuentes son archivos del perfil, editables y reemplazables. Los ejemplos se muestran en orden aleatorio, cada uno con su vista previa (E19, E21, P18). | Decidido |
| D72 | **Palabras clave e indagación sin IA.** Extracción estadística de palabras clave (YAKE) y orden por relevancia (BM25), más las etiquetas de la fuente. Resuelve A09 (P19). | Decidido |
| D76 | **Bitácora de aprendizaje y "cómo está hecho".** Cada pieza que escribe el usuario queda en `docs/aprendizaje/`, un archivo por tarea. En la app, cada lente y pantalla enlaza a su código y a su decisión (P26). | Decidido |
| D81 | **Versiones como dato.** Cada versión del mundo es una instantánea dentro del perfil, más un nodo "cambio de diseño" que une el antes y el después. Bitácora, bifurcar y deshacer funcionan en cualquier soporte. Si hay Git, su historial es un extra. Precisa D43 (E16). | Decidido |
| D82 | **Límites de lo inferido.** La indagación inferida solo usa actos explícitos, aparece como sugerencia con su ruta, caduca y nunca se guarda como rasgo de la persona. Precisa D35 (E20). | Decidido |
| D83 | **Nombre en clave `rz`.** Los paquetes de código se llaman `@rz/…` hasta elegir el nombre. Lo duradero (la extensión del archivo maleta, el vocabulario de datos) usa palabras del dominio y no el nombre del proyecto. El nombre definitivo sigue abierto (A07). | Decidido |

## Decisiones de la consolidación

Salen de `consolidacion.md` (puntos C01–C15, propuestas Q01–Q20) y de las respuestas del usuario del 12 de noviembre de 2026. El detalle técnico está en los ADR 0021 a 0026.

| ID | Decisión | Estado |
|---|---|---|
| D84 | **Para todos, por etapas.** La herramienta se diseña para quien no programa. Cada tarea responde a la prueba de la persona que no programa: ¿puede usarlo alguien que nunca abrió una terminal, desde el aparato que ya tiene, sin pagar y sin pedir ayuda? Se abre por etapas: alfa del constructor (M1), alfa invitada (M2), beta pública (M3, tras una revisión externa de seguridad) y 1.0 (M4). Precisa D01 (C01, Q19). | Decidido |
| D85 | **Varias puertas, un perfil.** Un archivo único que se guarda junto al perfil; una app instalable; la instancia web propia; y puertas comunitarias que muestran la huella de su versión. Ninguna guarda nada de la persona ni se actualiza sola. Las dos primeras empiezan como prototipos. Precisa D63 (C02, Q01; ADR 0021). | Decidido |
| D86 | **El formato es el producto.** La persona crea su espacio, con o sin la IA que ya usa, siguiendo un kit público. El núcleo del perfil es el mundo; el feed, los pasos y el resguardo son módulos que se añaden al unirse. Todo perfil que no creó la puerta pasa una revisión de entrada. La llave nunca la crea una IA. Unirse son tres gestos separados: abrir, publicar y aparecer en un anillo o posada. Idea del usuario (ADR 0022). Pasa a ser el camino principal → D102, D103. | Decidido |
| D87 | **Posadas comunitarias, por etapas.** Una posada es un anillo cuyo cuidador además aloja los mundos. Con la v1 son manuales: se entra enviando el mundo público en un sobre. Las que reciben solas llegan con la fase de red y con el piso legal resuelto (D54). Hay muchas, ninguna es obligatoria y el proyecto no abre una oficial (ADR 0023). | Decidido |
| D88 | **Sobres y huéspedes.** Una respuesta, una cita o una marca firmada viaja como archivo o enlace por cualquier canal. Quien la recibe la abre, la app verifica la firma, y solo entra si la persona acepta. Los huéspedes de D29 dejan su marca por sobre y el dueño decide si la publica. Precisa D29 y D52 (C07, Q02; ADR 0023). | Decidido |
| D89 | **Anillos y vecindarios.** Cada mundo puede publicar, si quiere, a quién sigue. La app ofrece los mundos que siguen los vecinos, con su ruta y con peso en contra de los muy seguidos. Un anillo es una lista compartida de mundos con reglas publicadas. Sin números de seguidores (C08, Q03; ADR 0023). | Decidido |
| D90 | **Superficies.** Web y móvil se diseñan a la par. El núcleo no depende de ninguna pantalla: ofrece intenciones (capturar, escribir, leer, retener, responder) y una forma breve de cada cosa, que sirve a un lector de pantalla, a una voz y a un vistazo. Las gafas quedan previstas, con dos advertencias: hipnosis y captura de terceros. Precisa D13 (C04; ADR 0025). | Decidido |
| D91 | **Escribir con comodidad.** Un editor en el que se escribe como en una app de notas y que guarda Markdown (C03, Q05). | Decidido |
| D92 | **Plantillas con perillas.** Cada plantilla declara lo que se puede ajustar y la app genera los controles: un mundo propio sin código y sin IA de pago (C11, Q06). Aplazada: no forma parte de la 1.0 → D102. | Decidido |
| D93 | **Publicar sin Git.** "Descargar mi mundo" como carpeta lista para arrastrar a un hosting gratuito, con guías (Q12). | Decidido |
| D94 | **Seguridad como método.** Recorrido por elemento de ataques (STRIDE) y de privacidad (LINDDUN), regla de dos para toda función de IA, casos de abuso por tarea, lista de control estándar, pruebas con entradas hostiles, cadena de suministro con espera de una semana, canal de divulgación y revisión externa antes de la beta. Añade las amenazas 21 a 27 (C13, Q14; ADR 0026). | Decidido |
| D95 | **Cifrado con un formato estándar.** El llavero y la maleta sellada usan el formato age: se pueden abrir con herramientas ajenas a esta app. Precisa D62 (C15, Q15; ADR 0024). | Decidido |
| D96 | **Registro de salidas.** La app anota en el equipo cada petición que hace a la red y la muestra. No guarda direcciones completas ni contenido, no viaja y se borra en "equipo ajeno" (Q08; ADR 0026). | Decidido |
| D97 | **Hoja de rescate.** Al crear la llave, una página para imprimir con las 24 palabras, su código y las instrucciones (C10, Q04; ADR 0024). | Decidido |
| D98 | **Maleta en dos.** Una parte pequeña con lo que cambia y paquetes de medios que solo se añaden. Las imágenes se reducen al entrar. Precisa D62 (C05, Q09; ADR 0024). | Decidido |
| D99 | **Carril de experiencia.** Componentes accesibles, palabras llanas con el término del proyecto como segunda capa, guías con capturas, y pruebas con cinco personas que no programan antes de cerrar cada hito (C09, C12, Q13). | Decidido |
| D100 | **Puentes documentados.** No se construyen: se explica cómo un servicio externo permite seguir un mundo desde el fediverso o Bluesky, porque el mundo ya publica un feed (Q11). | Decidido |
| D101 | **Aplazado a la versión 1.1:** la IA dentro de la app (adaptadores, cartógrafa y bandeja de sugerencias) y la pantalla de plugins. En la 1.0 la persona usa su IA fuera de la app, con el kit. D47, D48 y D49 siguen vigentes para cuando lleguen. | Decidido |

## Decisiones del giro del territorio

Salen de `territorio.md` y de las respuestas del usuario del 16 de noviembre de 2026. El encargo original pedía un constructor dentro de la app; el usuario lo cambió: el territorio se hace fuera y lo que se construye es recibirlo, conectarlo y el feed.

| ID | Decisión | Estado |
|---|---|---|
| D102 | **El territorio se trae hecho.** La persona construye su página o su espacio fuera de la app, con la IA que ya usa, tan libre como quiera, y lo conecta al sistema. Lo que el proyecto construye es recibir ese mundo, conectarlo con los demás y el feed. La app no trae constructor en la 1.0: el editor de código (D42), las plantillas de fábrica y las perillas (D92) quedan para después, como un «montaje» que la plataforma quizá ofrezca algún día. La marca (D44) pasa a ser la primera pregunta del kit. Precisa D86 y D42; aplaza D92. | Decidido |
| D103 | **Un mundo trae tres cosas.** Su código, que dice cómo se ve y se comporta; los datos que la persona quiere compartir en público, que se firman al publicar y son lo que leen los feeds de los demás; y los datos que quiere mantener privados, que se quedan en el perfil y que el código del mundo nunca recibe (D64, barrera 1). Precisa D86 y D41. | Decidido |
| D104 | **Conectar sin centro, por ahora.** «Subir el mundo al sistema» es abrirlo en una puerta, pasar la revisión de entrada y publicarlo en un hosting que la persona elige; conectarse es seguir direcciones y anillos (D26, D68, D89). Las posadas llegan después (D87). Un servidor del proyecto solo se consideraría si llegara a ser del todo necesario, y entonces como decisión nueva frente a D04, D05 y la salvaguarda 2. | Decidido |
| D106 | **Lo que un mundo comparte usa un vocabulario pequeño.** Texto, foto, video, audio y enlace son `Fragment`; la cita es `Quote`; el libro, el disco o la película son `Entity` de clase `work`, con autoría y medio opcionales. Solo se añaden dos cosas: el tipo `Offer`, para un servicio o un producto, y la clase `collection` de `Map`, para agrupar en galería, biblioteca, portafolio o catálogo. Un mundo puede traer tipos propios: se conservan y el feed los muestra con su título y su enlace. El cambio es aditivo: el esquema sigue en la versión 1 y las maletas guardadas siguen valiendo. | Decidido |
| D107 | **Medios.** Las imágenes viajan dentro del mundo y se reducen al entrar, a JPEG; a la carpeta pública solo llegan esas copias, sin metadatos de ubicación, y la app lo dice. El texto alternativo se pide al traer cada imagen. Video y audio van como archivo hasta 25 MB; por encima, como enlace. No se transcodifica video en la primera versión. La persona declara si un medio es suyo; la app no lo adivina, y lo ajeno no sale a lo público (D45). Precisa D98 y D45. | Decidido |
| D108 | **Servicios y productos: mostrar y dar un contacto.** Una oferta muestra qué es, su precio como texto libre y cómo contactar o un enlace externo. La app no tiene carrito, no procesa pagos, no cobra comisión y no guarda datos de compradores. Los pedidos por sobre firmado (D88) quedan para después. | Decidido |
| D109 | **El inicio es el flujo, por tramos o sin fin.** La pantalla de inicio muestra el flujo continuo de publicaciones de la receta que la persona eligió. Tiene dos modos y la persona escoge: **por tramos** (al final de cada tramo, un intervalo y un gesto para seguir) y **sin fin** (el tramo siguiente carga solo al acercarse al final). De fábrica viene por tramos, como fija D38. El modo sin fin es un ajuste de la persona, guardado en su perfil y no en la receta: una receta tomada de otro no puede activarlo. En los dos modos cada entrada lleva su porqué, cada tramo es una edición que se puede guardar (D79), nada se reproduce solo, hay un control visible para detener la carga, y el flujo termina cuando se acaba lo que eligió la receta y lo dice, salvo que la persona active una continuación → D111. Las ediciones acotadas siguen como modo de la receta. Precisa D37 y D38. | Decidido |
| D110 | **La caducidad de lo que llega la modula la persona.** El plazo tras el cual el sedimento caduca es un ajuste suyo: un número de días o «no caduca». Treinta días es solo el valor con que nace un perfil. Antes de cambiarlo, la app muestra la consecuencia: cuánto ocupa lo guardado y cuánto se iría o se quedaría (D10, D39). Precisa D60. | Decidido |
| D111 | **Qué pasa cuando se acaba lo que eligió la receta.** Lo modula la persona, en su perfil y no en la receta, con dos interruptores apagados de fábrica: **deriva**, que sigue con entradas al azar de lo que llegó y la receta no eligió, cada una con su porqué («al azar, de tal fuente»), y **pedir más**, que pide entradas más antiguas a las fuentes que lo permiten. Con los dos apagados el flujo se detiene y lo dice. El azar usa semilla, como toda lente (D69). Pedir más a una red social cerrada queda abierto (A12). Precisa D109. | Decidido |
| D105 | **El código del mundo corre sin red, y el kit lo dice.** En la primera versión el código del mundo no hace peticiones a la red, ni dentro de la app ni publicado: todo lo que usa viaja con él. Es un límite que la persona y su IA conocen antes de construir. Queda abierto si un mundo publicado puede declarar a qué servidores se conecta (ver A10). Precisa D64. | Aceptado por ahora |

## Decisiones de la construcción

Decisiones del usuario tomadas mientras se construye, fuera de las rondas de diseño. Las elecciones del constructor que no son del usuario van en `decisiones-provisionales.md`.

| ID | Decisión | Estado |
|---|---|---|
| D112 | **Plazo fijo de 5 s para extraer una receta.** La extracción de una página sin feed corre en un hilo aparte (un Web Worker) y se corta a los 5 s, sea cual sea el tamaño de la página. El reloj cuenta desde antes de que arranque el hilo. Si vence, esa fuente muestra un error y las demás siguen. Código: `src/collector/recipe-runner.ts`. | Decidido |
| D113 | **Tope de tiempo de la corrida y códigos de error de las recetas.** «Actualizar» respeta `budget.maxMs` (60 s): antes de empezar cada fuente se mira el reloj, y si el tiempo se acabó las que faltan se informan como `skipped: 'budget'` y la app avisa cuántas quedaron. No se corta la fuente que ya está en marcha, así que la corrida puede pasarse lo que tarde una sola fuente. Las fuentes que llevan más tiempo sin correr van primero, para que el tope no deje siempre a las mismas sin actualizar. Además, el plazo agotado de una receta se guarda como `timeout`, el fallo del hilo (incluida una respuesta ilegible, `onmessageerror`) como `unavailable`, y «sin entradas» sigue siendo `parse`. Código: `src/collector/collector.ts`, `src/collector/recipe.ts`, `src/collector/recipe-runner.ts`. | Propuesto |
| D114 | **El feed se guarda solo en el navegador (OPFS), con una sola pestaña que guarda.** Sin Tauri, el perfil (`perfil.mundo`, la misma maleta) se guarda solo en la carpeta privada que el navegador le da a la página (OPFS), un segundo después de cada cambio y al ocultar o cerrar la pestaña; al abrir se lee de ahí. Solo guarda una pestaña (un candado de Web Locks); las demás abren sin guardado y lo dicen. Si el navegador no tiene OPFS con `createWritable` (Safari anterior a la 26), todo queda como antes: sin guardado, con el aviso de siempre. Se pide al navegador almacenamiento persistente una vez. Reemplaza a P23. Código: `src/app/opfs-autosave.ts`. | Propuesto |
| D115 | **Una dirección sin feed se lee por su propia página (capas 2 y 3).** Al agregar una dirección, primero se busca un feed (anunciado o en rutas típicas: capa 1, ya existente). Si no hay ninguno, la app lee la página: primero los datos estructurados que ya trae (JSON-LD, microdatos, Open Graph: capa 2) y, si no bastan, una lectura genérica que detecta el listado de entradas o el texto del artículo (capa 3). La fuente pasa a usar el conector `page-auto` y en cada actualización vuelve a leer la página; cada entrada guarda de qué capa salió (`extra.via`) y la lista de fuentes lo dice («Sin feed: la app lee la propia página»). Respeta robots.txt, comparte con las recetas la descarga y el hilo con plazo de 5 s (D112), y no añade dependencias. Una receta (D112) sigue mandando donde la hay. Quedan fuera las recetas por sitio generadas, la IA y el navegador sin interfaz (capas 4 en adelante). Código: `src/collector/page-*.ts`. ADR 0028. | Decidido el alcance (capas 1 a 3, el usuario, 2026-12-01); Propuesto el diseño interno |
| D116 | **El recolector web deja que la app decida qué hacer con una redirección.** El proxy local acepta `redirect=manual`: devuelve la primera respuesta y su destino sin seguirlo, y la app lo sigue o no tras comprobar que es público y del mismo sitio. Antes, el transporte web rechazaba esas peticiones y, con él, no se podían leer recetas ni consultar robots.txt, así que en `pnpm start` tampoco se probaban rutas adivinadas de feeds. Revierte la prueba «el proxy web informa que no puede garantizar el control de redirecciones». | Propuesto |
| D117 | **La extensión de navegador lee la página que la persona está viendo y se la ofrece a la app.** Al pulsar el icono, la extensión toma una foto del documento tal como está (con lo que escribió el JavaScript de la página), la lee con las mismas capas 1 a 3 que la app y muestra lo que encontró. «Mandar a mi Feed» la lleva a la pestaña de la app que ya está abierta (una sola pestaña guarda, D114): la app pone la dirección en el formulario y avisa; la persona decide si agrega, y la primera lectura usa esa foto en lugar de descargar la página. Permisos mínimos (`activeTab`, solo `localhost` como sitio), sin proceso en segundo plano, sin observar la navegación. Concreta un gesto de D66 y no lo reemplaza. Código: `extension/` y `src/bridge/`; pieza del usuario: `isInstanceOrigin`. | Propuesto |
| D118 | **Una segunda extensión de navegador genera la receta de un sitio al señalar una entrada.** Al pulsar el icono se abre una réplica de la página (con lo que escribió su JavaScript, sin sus scripts); la persona pulsa una entrada y la extensión deduce la receta (D112) que recoge todas las parecidas: el selector de la entrada y el de cada campo (título, enlace, fecha, resumen, imagen). La receta se prueba con la misma validación y el mismo código que usará la app, y se compara con lo que la app descargaría (la página sin JavaScript): avisa si ahí saldría vacía. «Mandar la receta a mi Feed» la lleva a la pestaña de la app abierta, que solo la muestra en el formulario de recetas; la persona decide si la agrega. Es otra extensión (otro id, los mismos permisos mínimos), no una ampliación de la de D117. Queda fuera la IA y la lectura con un navegador real. Código: `extension-recetas/`, `src/picker/`, `src/collector/recipe-infer*.ts`; pieza del usuario: `isStableClass`. ADR 0030. | Propuesto |
| D119 | **La app le pide a la extensión de recetas que lea una página con el navegador de la persona (capa 6).** Para las páginas que se pintan con JavaScript, también al actualizar: la persona autoriza el sitio en la extensión (permiso opcional por sitio) y activa «Leer con mi navegador» en la fuente; la receta lleva `lectura: navegador`. Al actualizar, la app le pide a la extensión la página; esta la abre en una pestaña en segundo plano (con la sesión de la persona), espera a que se pinte, la devuelve y **cierra la pestaña**. La extensión comprueba el origen de la app, que el sitio tenga permiso, que la dirección sea pública y que no acabe en otro sitio; hace una lectura a la vez, con un respiro entre lecturas del mismo sitio. `robots.txt` se sigue respetando y cada lectura cuenta contra el presupuesto de peticiones. Sin la extensión no hay vuelta silenciosa a la descarga normal: la fuente falla con un mensaje y la persona lo apaga. Cambia «solo actúa cuando pulsas» (D66, D117, D118) por «actúa cuando la app se lo pide, en los sitios que la persona autorizó». Sin IA. Código: `src/bridge/render-service.ts`, `src/bridge/extension-renderer.ts`, `src/collector/rendered-transport.ts`, `extension-recetas/entrypoints/background.ts`; pieza del usuario: `renderGapMs`. ADR 0031. | Propuesto |
| D120 | **La piel de fábrica de la app es «Micelio»: una placa de circuito atravesada por micelio.** La interfaz de la app se viste con una piel oscura y viva que une tres materias: la **placa** (pistas paralelas con quiebres a 45°, vías, chips y rótulos tipo «U01»), el **micelio** (una vena que recorre la lista y brota hacia cada tarjeta por una vía, y un abanico en la cabecera) y lo **fisiológico** (células con núcleo rojo en las pausas). Los colores son vivos: el violeta eléctrico de la referencia del usuario como color de fábrica, un azul que sale de él y el rojo de las células. La piel se **deriva del color de la persona** con contraste garantizado, igual que la página publicada (D44, D77). Las tipografías (Bricolage Grotesque, IBM Plex Sans e IBM Plex Mono, licencia OFL) viajan en el repositorio: la app no carga nada de terceros. Un **modo sobrio** quita placas, venas, células y brillos; arranca activado si el sistema pide menos movimiento o más contraste, y la persona lo cambia con un botón, sin guardarlo (D63). La piel solo viste la app: la **página publicada no cambia**. Concreta la dirección de `territorio.md`, sección 6; no cambia D44, D77 ni D38. | Decidido |
| D121 | **La piel es modulable: cuatro mandos y tres estilos de tarjeta.** La persona cambia desde un panel «Piel», sin tocar sus datos: el **estilo** de las tarjetas (**Soplado**, vidrio soplado de formas blandas y desiguales; **Bordado**, papel vegetal con grano y un hilo cosido en el borde; **Facetado**, el panel de consola de esquinas cortadas), la **transparencia** (sólida, media o clara), la **textura** (viva o tenue; el modo sobrio sigue aparte y lo quita todo) y la **organización** (carril lateral o columna). Los mandos son atributos de `<html>` y el CSS decide qué hacen; el modo sobrio no pinta ningún estilo. La legibilidad se garantiza en el peor caso: `deriveSkin` mide el texto atenuado y la segunda luz contra el vidrio más claro sobre el resplandor más fuerte. Como el modo sobrio (D63), los mandos solo valen mientras la pestaña está abierta; guardarlos en el perfil sería una decisión nueva. Desarrolla D120; no cambia la página publicada. El estilo por defecto es **Soplado**, elegido por el usuario el 13 de diciembre de 2026; Bordado y Facetado siguen disponibles en el panel. | Decidido |
| D123 | **La app de escritorio recibe lo que la extensión ofrece por una puerta local.** Al arrancar, la app abre un servidor pequeño solo en `127.0.0.1` (el primer puerto libre de 47319 a 47323); la extensión pregunta «¿quién eres?» a esos puertos y le manda la oferta a quien se presenta como la app. La ventana la valida con el mismo `parseOffer` que una pestaña, la muestra como propuesta y contesta; la app se pone al frente y la persona sigue confirmando con «Agregar». La extensión prueba primero el escritorio y, si no hay, la pestaña de la web como siempre. El servidor solo atiende POST de una extensión (`Origin`) a `127.0.0.1:<puerto>` (`Host`), con topes de tamaño y de tiempo. Sin dependencias nuevas. Completa D117 y D118; la capa 6 (D119, la app le pide a la extensión) sigue sin llegar al escritorio. Detalle en `arquitectura/adr/0032-la-app-de-escritorio-recibe-ofertas-por-una-puerta-local.md`. | Propuesto |
| D124 | **Fuentes efímeras: el inicio de una plataforma se lee como una foto que se olvida.** Una fuente puede marcarse efímera (`SourceNode.ephemeral`, ajuste de la persona, fuente por fuente). (1) Se lee solo cuando la persona lo pide (un programa la salta) y con un freno de 30 min entre lecturas buenas; 0 lo quita. (2) Cada entrada se reconoce por una dirección sin ruido de seguimiento: lo que sigue en el inicio no vuelve como nuevo, ni lo ya retenido; la lista de vistas sobrevive al olvido. (3) Lo que sus palabras dejan fuera («dejar fuera» y, opcional, «solo estas») no se guarda ni se anota como visto, y cada lectura cuenta cuántas dejó fuera cada palabra. (4) Lo que no se retiene se olvida a las 24 h (de 1 h a 30 días) o, si la persona lo pide, al llegar una lectura nueva; se oculta al instante y se borra en la lectura siguiente o al guardar los ajustes; lo retenido no se toca. (5) Antes de guardar, la vista previa dice cuántas entradas se irían (D110). El orden de la plataforma no se conserva, no hay cifras, cuenta regresiva ni insignias. Una fuente que no es efímera no cambia. Sirve sobre cualquier transporte; leer plataformas pintadas con JavaScript depende de D119. **Precisa D50: el usuario eligió el 15 de diciembre de 2026 la lectura activa solo con su gesto («Actualizar»), sin lectura programada.** Código: `src/collector/ephemeral.ts`, `collector.ts`, `src/profile/operations.ts`, `src/app/Feed.svelte`; pieza del usuario: `isForgotten`. ADR 0033. | Propuesto |

## Abiertos: hechos por verificar y elecciones técnicas

| ID | Tema | Qué falta |
|---|---|---|
| A01 | Capa de red (fase de red) | La dirección está en D27. Estado verificado de cada candidato en `propuestas.md`. Falta prototipar (X01, X02) al abrir la fase de red y verificar libp2p y p2panda. |
| A02 | Piso legal (D54) | Asesoría antes de abrir la red. Alcance en E12 y E24 de `evaluacion.md`: quién responde cuando un mundo aloja marcas de huéspedes; Ley 1581 de 2012 y RGPD al publicar datos de terceros. |
| A03 | Límites gratuitos | Verificados GitHub, Codeberg, Cloudflare Pages y Netlify (`evaluacion.md`, Fuentes). Faltan Neocities y otros hostings estáticos. |
| A04 | APIs por fuente | Se resuelve con la matriz de fuentes (D58): una prueba automática por fuente y por transporte. |
| A05 | Stack de la v1 | Resuelto: el usuario aprobó el stack el 2026-11-11. Está en `arquitectura/README.md` y en los ADR. Queda por elegir la biblioteca de dibujo del mapa, en la tarea M4-M2. |
| A06 | Interfaz de IA | Resuelto con el stack: dos adaptadores sin SDK, la API de Anthropic y la interfaz compatible con OpenAI, que cubre modelos locales (ADR 0013). |
| A07 | Nombre del proyecto | Nombre en clave `rz` (D83). El nombre definitivo sigue sin decidir. |
| A08 | Vista previa de consecuencias (D39) | Resuelto por D69. |
| A09 | Palabras clave sin IA (D33) | Resuelto por D72. |
| A10 | Red para el código de un mundo publicado (D105) | El usuario señaló que un mundo alojado en un servidor podría aprovechar la red. Falta decidir entre «sin red siempre» y «conexiones declaradas»: el mundo dice a qué servidores se conecta, la cáscara solo permite esos y quien visita lo ve. Antes hace falta el recorrido de privacidad (M2-SG3). Opciones en `territorio.md`, sección 6. |
| A11 | Qué se comparte, medios y comercio | Resuelto por D106, D107 y D108 (2026-11-16). |
| A12 | Que el flujo siga alimentándose de una red social cerrada (D111) | Resuelto por aclaración del usuario (2026-11-16): no pedía que algo recorra la red por su cuenta. Pedía que el lugar donde se arma el feed pueda recibir lo que capture un plugin o una extensión, de redes sociales o de otras páginas. Eso ya es el diseño: todo capturador entrega al sedimento como conector, importador o transporte (D49, D58, D66; `PluginExports` en `plugins.ts`). D50 y D66 quedan como están: la captura de plataformas cerradas es un plugin aparte y pasivo, y el agente activo sigue para una fase posterior. La deriva de D111 usa lo ya capturado. |

## Registro de cambios

Cada decisión nueva o modificada se anota aquí, con el paso 5 del método de `principios.md`:

```
### AAAA-MM-DD: título
- Decisión (ID):
- Estado:
- Líneas que fortalece / pruebas que pasó / peligro que vigila:
```

### 2026-11-11: documentos de traspaso
- Decisión: se crean `docs/` y `CLAUDE.md` como fuente de verdad, para que Fable planifique y Opus construya.
- Estado: Decidido.
- Líneas que fortalece: 3 (salida: todo queda en archivos legibles del repositorio) y 7 (prudencia: plan por segmentos antes de construir).

### 2026-11-11: encargo ampliado para Fable
- Decisión: Fable reanaliza y evalúa la propuesta con un premortem, diseña la arquitectura y la ingeniería del sistema completo, y escribe un plan para construir con varios agentes de Opus 5.5 en paralelo (`prompt-plan-fable.md`).
- Estado: Decidido.
- Líneas que fortalece: 4 (mapa: se revisa antes de calcar el diseño) y 7 (prudencia: contratos primero, segmentos verificables). Peligro que vigila: Poder (un agente coordinador que se vuelva centro).
- Ampliación: Fable también propone mejores tecnologías o bases, puntos para fortalecer y extensiones creativas en `docs/propuestas.md`. Una propuesta entra al diseño solo cuando el usuario la aprueba.

### 2026-11-11: evaluación y propuestas de Fable
- Decisión: se añaden `evaluacion.md` (hallazgos E01–E27) y `propuestas.md` (P01–P27, X01–X14, Z01–Z11). Ninguna propuesta entra al diseño sin aprobación del usuario.
- Estado: Decidido (los documentos).
- Líneas que fortalece: 4 (mapa: se revisa antes de construir) y 7 (prudencia). Peligro que vigila: Poder (que el planificador decida por el usuario).

### 2026-11-11: ronda 1, los cinco bloqueantes
- Decisión (D58): recolector portátil más extensión como transportes. Responde a E01.
  - Líneas: 3 (si se corta un transporte, queda otro) y 2 (ningún nodo obligado). Pruebas: tres cuerpos (lleno: las fuentes pasan), abre o cierra (abre). Peligro que vigila: Poder (GitHub como único camino).
- Decisión (D59): almacén como árbol de archivos con tres adaptadores. Responde a E02 y E03.
  - Líneas: 3 (refugio y éxodo), 1 (no exige un contenedor previo) y 2. Pruebas: cuatro desvíos (evita el nodo obligado de un servidor intermedio). Peligro que vigila: cuerpo canceroso (demasiados adaptadores: tres en la v1).
- Decisión (D60): dos capas, sedimento y territorio. Responde a E04.
  - Líneas: 4 (memoria corta; sedimentar y plegar), 2 (sobriedad) y 6 (curar es hacer territorio). Peligro que vigila: Abolición (olvidar demasiado; la caducidad es visible y ajustable).
- Decisión (D61): identificador estable, hash por versión y firma al salir. Responde a E05.
  - Líneas: 3 (territorio transportable), 1 (margen de descodificación) y 7 (se intercala una prueba, no se rehace el nodo). Peligro que vigila: Intérprete universal (un vocabulario único).
- Estado de las cuatro: Decidido. El usuario eligió la opción recomendada en cada una.

### 2026-11-11: perfil portátil
- Decisión (D62): el perfil es un objeto portátil (carpeta legible más maleta), con la llave cifrada dentro; la red solo guarda copias y nadie actúa sin entrar al perfil. La propuso el usuario durante la ronda 2 y eligió sus cuatro partes.
- Estado: Decidido.
- Líneas: 3 (territorio transportable; refugio y éxodo), 2 (ningún servidor es centro) y 6 (la casa y su membrana). Pruebas: tres cuerpos (lleno: el perfil circula entre equipos y almacenes), abre o cierra (abre: cualquier instancia sirve de puerta), cuatro desvíos (evita el nodo obligado de una cuenta).
- Peligro que vigila: Abolición (perder el único soporte) y Poder (que una tarea programada o un servidor acumule llaves: queda excluido).

### 2026-11-11: ronda 2, centros y seguridad
- Decisión (D63): tu instancia es tuya. Responde a E06.
  - Líneas: 2 (ningún centro), 3 (bifurcar como derecho) y 4 (el cambio se ve antes de aplicarse). Salvaguarda 2. Peligro que vigila: Poder (mantenedores como centro) y versiones viejas sin parches.
- Decisión (D19): GitHub como primer adaptador, con condiciones. Responde a E07.
  - Líneas: 3 (si GitHub cambia, se corta una pieza y no todo). Peligro que vigila: Poder (un proveedor como centro).
- Decisión (D64): el mundo con cuatro barreras. Responde a E08.
  - Líneas: 6 (membrana: el círculo se abre por donde la persona decide). Salvaguarda 3. Peligro que vigila: cuerpo vacío (un mundo que no puede hacer nada).
- Decisión (D47, D48): la IA propone y la persona acepta; IA cartógrafa confirmada. Responde a E09.
  - Líneas: 4 (ni algoritmos ni IA interpretan; toda sugerencia con su ruta) y 7 (la IA intercala). Peligro que vigila: Intérprete universal.
- Estado de todas: Decidido.

### 2026-11-11: ronda 3, identidad, captura, citas e hitos
- Decisión (D65): identidad mínima. Responde a E10.
  - Líneas: 2 (la persona como multiplicidad de facetas), 3 (recuperación sin proveedor) y 6 (la firma forma un dominio). Peligro que vigila: Miedo (copiar la "cuenta" de las plataformas).
- Decisión (D66): la extensión en dos piezas. Responde a E11.
  - Líneas: 7 (prudencia). Salvaguarda 3. Peligro que vigila: Miedo (renunciar a hacer huir los ritornelos de las plataformas: van primero exportaciones e importación de archivos).
- Decisión (D45): cita por referencia en lo público. Responde a E12.
  - Líneas: 1 (cualquier URI es un nodo sin copiarlo). Salvaguarda 3.
- Decisión (D67, reemplaza el corte de D07): M0, gradientes y recorte. Responde a E13 y E14.
  - Líneas: 7 (segmentos pequeños y reversibles), 2 (se avanza quitando) y 6 (se abre por donde la persona decide). Pruebas: tres cuerpos (contra el canceroso de la configurabilidad y el vacío del primer día). Peligro que vigila: Miedo (recortar por comodidad).
- Estado de todas: Decidido.

### 2026-11-11: ronda 4, propuestas recomendadas
- Decisión (D68): red cero y convergencias.
  - Líneas: 1 (se conecta con feeds y páginas que ya existen), 2 y 6. Pruebas: abre o cierra (abre: la v1 deja de ser un pinzón aislado). Peligro que vigila: Poder (un mundo muy seguido como nodo obligado; no hay contadores).
- Decisión (D69, D70, D71, D72): lentes puras, tres pruebas de principios, lo de fábrica es dato, palabras clave sin IA.
  - Líneas: 4 (orden local, visible y revisable), 3 (la salida se comprueba), 1 y 2 (el proyecto no decide las relaciones). Peligro que vigila: Poder (el vocabulario de fábrica como canon).
- Decisión (D73, D74, D75, D76): importadores, reencuentro y humus, fuentes del afuera, bitácora de aprendizaje.
  - Líneas: 3 (éxodo desde servicios cerrados), 4 (el olvido forma parte del proceso), 1 (heterogeneidad) y 7 (artesano). Pruebas: cuatro desvíos (el guardado deja de ser agujero negro). Peligro que vigila: Abolición (olvidar lo valioso).
- Decisión (D77, D78, D79, D80): la marca genera el diseño, "cómo me ven", la edición es un objeto, modo taller.
  - Líneas: 6 (lo expresivo precede a lo posesivo; privacidad como distancia) y 5 (meseta; el sistema fabrica tiempo). Peligro que vigila: cifra e ideal (no se cuentan ediciones ni tiempo de taller; la paleta es punto de partida).
- Estado de todas: Decidido. El usuario aprobó todas las recomendadas.

### 2026-11-11: ronda 5, decisiones propuestas
- Decisión (D09): filosofía confirmada en sus cuatro partes.
- Decisión (D16): interfaz multilingüe; código y claves de datos en inglés. Nota: el usuario dijo "la interfaz tendrá varios idiomas, el código puede estar en inglés"; que las claves de datos sigan al código es interpretación de Fable, por confirmar si molesta en la práctica.
  - Líneas: 1 (otros programas entienden los datos) y prueba 3 (abre a otros idiomas).
- Decisión (D20): regla única de formato y vocabulario local. Responde a E17.
  - Líneas: 3 (sin dependencia de red para leer los datos propios) y salvaguarda 2 (sin parámetros remotos).
- Decisión (D27): preferencia de red reformulada: sin centro obligatorio. Responde a E23.
  - Líneas: 2. Peligro que vigila: Poder (relevos dominantes).
- Estado de todas: Decidido.

### 2026-11-11: ronda 6, confirmaciones
- Decisión (D42, D57): editor de código y nodos "hacer", confirmados.
- Decisión (D38): ampliada contra notificaciones y desplazamiento infinito. Peligro que vigila: Hipnosis.
- Decisión (D82): límites de lo inferido. Responde a E20. Línea 4. Peligro que vigila: Intérprete universal.
- Decisión (D81): versiones como dato. Responde a E16. Línea 3 (funciona en cualquier soporte).
- Decisión (D83): nombre en clave `rz`. Responde a E27.
- Decisión (D37, D37b): se separan las dos partes de D37, que mezclaban estados. Responde a E18.
- Estado de todas: Decidido, salvo D37b (Aceptado por ahora).

### 2026-11-11: arquitectura, ingeniería y plan
- Decisión: se añaden `arquitectura/` (con contratos en TypeScript y veinte ADR), `ingenieria.md` y `plan/`. `arquitectura-v1.md` queda integrada en `arquitectura/` y se retira.
- Decisión (A05): el usuario aprobó el stack: Svelte 5, índice en memoria, perfil legible con sellado opcional y el paquete estándar de herramientas. El detalle está en `arquitectura/README.md` y en los ADR 0010, 0015 y 0018.
- Decisión (D76, precisión): la bitácora de aprendizaje es una carpeta con un archivo por tarea, para que dos tareas en paralelo no editen el mismo archivo.
- Estado: Decidido.
- Líneas que fortalece: 7 (contratos primero; segmentos verificables) y 2 (ningún agente coordinador). Pruebas: las cuatro, aplicadas al plan en `plan/00-indice.md`. Peligro que vigila: Poder (un General que concentre las decisiones) e Hipnosis (medir el avance con una cifra).

### 2026-11-12: consolidación, ronda 1
- Decisión (D84, precisa D01): para todos, por etapas, con la prueba de la persona que no programa.
  - Líneas: 6 (el círculo se abre sin formulario ni pericia) y prueba 3 (abre). Peligro que vigila: Miedo (lanzar pronto por ansiedad o no lanzar nunca: las etapas tienen criterio).
- Decisión (D85, precisa D63): varias puertas, un perfil.
  - Líneas: 2 (muchas puertas, ninguna obligatoria) y 3. Peligro que vigila: Poder (quién publica las versiones; una puerta comunitaria dominante).
- Decisión (D86): el formato es el producto; kit para tu IA, perfil modular y revisión de entrada. Idea del usuario.
  - Líneas: 1 (margen de descodificación), 2 (ninguna IA es centro), 6 (el territorio lo hace la persona) y 7 (artesano con sus herramientas). Pruebas: dos preguntas (está hecho de archivos descritos en público). Peligro que vigila: Intérprete universal (el kit pregunta, no deduce).
- Decisión (D88, D89, D100): sobres y huéspedes, anillos y vecindarios, puentes documentados.
  - Líneas: 1 (se conecta por cualquier canal) y 2. Pruebas: abre o cierra (abre); cuatro desvíos (nada entra solo: no hay agujero negro). Peligro que vigila: Claridad (correo no deseado) y Poder (mundos muy seguidos).
- Decisión (D90, precisa D13): superficies; web y móvil a la par; gafas previstas. Respuesta del usuario.
  - Líneas: 1 (heterogeneidad de aparatos) y 5. Peligro que vigila: Hipnosis.
- Decisión (D91, D92, D93): escribir cómodo, plantillas con perillas, publicar sin Git.
  - Líneas: 6 (hacer territorio propio; plantillas como punto de partida) y 3. Peligro que vigila: cuerpo canceroso (un procesador de textos entero) y Poder (plantillas de fábrica como canon).
- Estado de todas: Decidido.

### 2026-11-12: consolidación, ronda 2
- Decisión (D87): posadas comunitarias por etapas. El usuario preguntó si podían convivir el kit y las posadas: sí.
  - Líneas: 2 (muchas posadas, ninguna obligatoria) y 3 (salir es llevarse el mundo). Peligro que vigila: Poder (una posada dominante) y Claridad (cuidadores como jueces). El piso legal (D54) es condición de las posadas que reciben solas.
- Decisión (D94, D95, D96, D97): seguridad como método, cifrado estándar, registro de salidas, hoja de rescate.
  - Líneas: 3 (éxodo también para lo sellado) y 4 (se ve lo que sale). Salvaguarda 3. Peligro que vigila: Claridad (la seguridad como policía) y Abolición (confiar en un papel).
- Decisión (D98): maleta en dos.
  - Líneas: 3. Peligro que vigila: Abolición (perder una parte).
- Decisión (D99): carril de experiencia con pruebas con cinco personas.
  - Pruebas: dos preguntas ("¿qué pasa de verdad?"). Peligro que vigila: Miedo (copiar patrones de plataforma) e Intérprete universal (interpretar a quien prueba en vez de mirar lo que hace).
- Estado de todas: Decidido.

### 2026-11-12: consolidación, ronda 3
- Decisión (D101): la IA dentro de la app y la pantalla de plugins pasan a la versión 1.1.
  - Líneas: 2 (se avanza quitando). Pruebas: tres cuerpos (contra el canceroso: el plan había crecido a 105 tareas). Peligro que vigila: Abolición (quitar lo distintivo: la cartógrafa sigue en el diseño, y el kit cubre la 1.0).
- Estado: Decidido.

### 2026-11-16: giro del territorio, ronda 1
- Contexto: el encargo `prompt-fable-territorio.md` pedía un constructor de territorio dentro de la app. Al ver las opciones, el usuario lo cambió: «la idea es que la persona construya su página o su espacio afuera y lo pueda conectar al sistema».
- Decisión (D102): el territorio se trae hecho; la app no trae constructor en la 1.0.
  - Líneas: 2 (se avanza quitando: sale un editor entero), 6 (el territorio lo hace la persona, sin molde) y 7 (artesano con sus herramientas). Pruebas: tres cuerpos (contra el canceroso de un constructor de sitios), dos preguntas (no prejuzga cómo es una página), abre o cierra (abre a cualquier herramienta presente o futura). Peligro que vigila: Poder (un proveedor de IA como paso obligado; el kit sirve a cualquiera y también a quien escribe a mano) y cuerpo vacío (quien no usa IA se queda sin camino: queda el mundo mínimo de fábrica).
- Decisión (D103): un mundo trae su código, lo que comparte y lo privado.
  - Líneas: 6 (membrana) y 1 (lo que viaja entre mundos son datos que cualquiera lee). Peligro que vigila: Claridad (que la app juzgue el código: solo lo aísla).
- Decisión (D104): conectar sin centro; posadas después; servidor del proyecto solo como decisión nueva.
  - Líneas: 2 y 3. Salvaguarda 2. Peligro que vigila: Miedo (copiar la plataforma porque es cómoda) y Poder.
- Decisión (D105): el código del mundo corre sin red y el kit lo declara.
  - Línea 6 y salvaguarda 3. Peligro que vigila: cuerpo vacío (un mundo que no puede hacer nada). Queda abierto A10.
- Estado: D102, D103 y D104, Decidido. D105, Aceptado por ahora.
- Choques señalados: D44 y D77 (el color como inicio) y D42 y D92 (editor y plantillas en la app). No se reescriben: cada una remite a D102.

### 2026-11-16: giro del territorio, ronda 2
- Decisión (D106): vocabulario pequeño de lo que se comparte; se añaden solo `Offer` y la clase `collection`.
  - Líneas: 2 (sobriedad: dos piezas nuevas, el resto se compone) y 1 (margen de descodificación: los tipos propios se conservan). Pruebas: dos preguntas (no prejuzga qué muestra una persona), cuatro desvíos (no hay lista cerrada de tipos). Peligro que vigila: Poder (el vocabulario de fábrica como canon) e Intérprete universal (clasificar lo que alguien muestra).
- Decisión (D107): medios dentro del mundo, reducidos y sin ubicación; video hasta 25 MB o por enlace; la persona declara lo propio.
  - Líneas: 3 (el mundo cabe en un hosting gratuito y en la maleta) y 6 (membrana: la foto no delata más de lo que la persona quiso). Salvaguarda 3. Peligro que vigila: Claridad (vigilar de quién es cada obra: no se hace) e Hipnosis (video sin reproducción automática, D38).
- Decisión (D108): servicios y productos se muestran con un contacto; sin carrito, pagos ni datos de compradores.
  - Líneas: 2 (ningún centro) y salvaguarda 2. Pruebas: tres cuerpos (contra el canceroso de una plataforma de comercio), abre o cierra (abre: el trato ocurre por el canal que la persona ya usa). Peligro que vigila: Poder (volverse intermediario) y Miedo (copiar la tienda de las plataformas).
- Estado de las tres: Decidido. El usuario eligió lo recomendado.
- Hechos en que descansan, con su fecha: `territorio.md`, Fuentes. La lectura de la ley colombiana es por fuentes secundarias y no es asesoría legal (A02 sigue abierto).

### 2026-11-16: el inicio como flujo
- Contexto: el usuario pidió que el inicio sea un scroll con el flujo continuo de lo organizado en las recomendaciones del perfil, y eligió que existan los dos modos: «que haya la opción de que sea tanto por tramos como sin fin».
- Decisión (D109): el inicio es el flujo de la receta, por tramos o sin fin; de fábrica, por tramos; el modo sin fin se guarda en el perfil y no en la receta.
  - Líneas: 4 (el orden es local, visible y revisable: cada entrada con su porqué) y 2 (ninguna receta ajena decide por la persona). Pruebas: tres cuerpos (lleno: lo que llega pasa sin pedir un gesto por cada edición), dos preguntas (el modo sin fin prejuzga más tiempo de pantalla; por eso viene apagado), cuatro desvíos (no crea agujero negro: el flujo se acaba cuando se acaba lo que llegó).
  - Peligro que vigila: Hipnosis. Lo vigilan el valor de fábrica, el control para detener, la ausencia de reproducción automática y que el flujo tenga final.
- Estado: Decidido. Que el valor de fábrica sea «por tramos» viene de D38; el usuario no lo cambió.

### 2026-11-16: caducidad modulable y continuación del flujo
- Contexto: el usuario corrigió dos cosas que Fable había dado por fijas: que el sedimento caduque a los 30 días y que el flujo termine sin rellenar. «Que no caduque necesariamente a los 30 días, sino que se pueda modular a partir del usuario»; y al acabarse la receta «puede haber un factor aleatorio», y el flujo puede seguir alimentándose de las redes sociales, «pero esto solo si se modula de acuerdo a lo que quiere el usuario».
- Decisión (D110): la caducidad de lo que llega es un ajuste de la persona: días o «no caduca».
  - Líneas: 4 (el olvido forma parte del proceso, y es visible y revisable) y 3 (el perfil sigue cabiendo en una maleta: la app muestra cuánto ocupa). Pruebas: dos preguntas (30 días prejuzgaba cuánto quiere recordar cada quien). Peligro que vigila: agujero negro (un sedimento que nunca caduca y donde todo cae: la consecuencia se muestra antes de aplicar).
- Decisión (D111): al acabarse la receta, la persona decide si el flujo se detiene, sigue con deriva o pide más a las fuentes.
  - Líneas: 4 (el azar tiene semilla y cada entrada dice que vino al azar) y 6 (el círculo se abre por donde la persona decide, no por donde empuja la fuente). Pruebas: tres cuerpos (riesgo canceroso: un feed que invade el tiempo; por eso los dos interruptores nacen apagados y viven en el perfil), abre o cierra (la deriva abre a lo que la receta dejaba fuera).
  - Peligro que vigila: Hipnosis. Es el punto del diseño que más se acerca al scroll de plataforma; lo sostienen el apagado de fábrica, el control para detener y el porqué de cada entrada.
- Choque señalado (A12): pedir más a una red social cerrada es el «agente activo» que D50 dejó para después y que D66 puso en un plugin aparte. No se reescribió. El usuario aclaró después que no pedía eso, sino que un plugin o una extensión pueda entregar lo que captura al lugar donde se arma el feed; A12 quedó resuelto sin cambiar ninguna decisión.
- Estado: D110 y D111, Decidido.

### 2026-11-26: plazo fijo para extraer recetas (anotada el 2026-11-30)
- Decisión (D112): la extracción de una receta corre en un hilo aparte y se corta a los 5 s, fijo. Es predecible: una fuente hostil nunca hace esperar más, y lo legítimo sobra (100 KB se extraen en unos 50 ms). La decisión constaba solo en el comentario de `src/collector/recipe-runner.ts` y en el commit `3f7484c`; aquí se registra.
  - Líneas: 1 (se conectan páginas que no ofrecen feed) y 3 (si una fuente se cuelga, se corta y las demás siguen). Pruebas: tres cuerpos (lleno: acota el peor caso sin desmontar la extracción); dos preguntas (medido en un PC con Node, no en teléfonos: 100 KB tardan 10–26 ms y el peor caso probado, 19 000 `li` con el selector `li + li`, 1,2–1,4 s); abre o cierra (abre: sin extracción, las páginas sin feed quedarían fuera); cuatro desvíos (es una regla fija que puede bloquear una página legítima muy lenta, y por eso el fallo se muestra con su motivo en vez de tragarse). Peligro que vigila: ninguno directo.
  - Pendiente: no hay tope global para toda la actualización (`maxMs` se pasa al recolector, pero este no lo lee), así que N recetas lentas suman hasta N × 5 s. Tampoco se ha medido en teléfonos ni en Android. → El tope global quedó resuelto en D113 (2026-11-30); falta medir en teléfonos y Android: método y criterio en `prototipos/medicion-plazo-recetas.md`.
- Estado: Decidido.

### 2026-11-30: tope de tiempo de la corrida y códigos de error de las recetas
- Decisión (D113): el recolector lee `maxMs`. Antes de empezar cada fuente compara el reloj con el tope; las fuentes que no caben quedan `skipped: 'budget'` y «Actualizar todas» dice cuántas. Se ordenan de la que lleva más tiempo sin correr a la que menos (las que nunca corrieron, primero). Separa además tres fallos de una receta que antes salían todos como `parse`: plazo agotado → `timeout`, fallo o respuesta ilegible del hilo → `unavailable`, página sin entradas → `parse`. El hilo ahora escucha `onmessageerror`: sin eso, una respuesta ilegible esperaba los 5 s enteros y se contaba como plazo agotado.
  - Líneas: 3 (una fuente lenta no impide que las demás se actualicen, y lo que quedó fuera se dice).
  - Pruebas: tres cuerpos (lleno: el peor caso de una corrida pasa de N × 5 s sin límite a 60 s más una fuente; no se desmonta nada); dos preguntas (el reloj solo se mira entre fuentes, no dentro de una, porque cortar a media extracción obligaría a descartar trabajo ya hecho; sin el orden por antigüedad, el tope dejaría siempre a las últimas fuentes sin actualizar, que es lo que realmente pasaría); abre o cierra (abre: ninguna fuente queda fuera para siempre, solo para esa corrida); cuatro desvíos (el tope es una regla fija que corta fuentes, y por eso se informa en pantalla y la siguiente corrida empieza por ellas; no hay agujero negro porque nada se descarta). Peligro que vigila: Claridad leve (que el aviso de «quedaron fuentes sin actualizar» se lea como fallo de la fuente; el texto habla del tope de la corrida, no de la fuente).
  - Límite conocido: la corrida puede pasarse del tope lo que tarde la última fuente en marcha (una petición hasta 15 s más una receta hasta 5 s). No se recorta el plazo de una receta según el tiempo que queda, para que D112 siga siendo predecible.
  - Interpretación a confirmar: el pendiente decía que el plazo agotado, «sin entradas» y el fallo del worker «compartían el código `parse`»; lo entendí como algo a corregir (que cada uno tenga el suyo). Si prefieres un único `parse`, es un cambio de tres líneas en `src/collector/recipe.ts`.
- Estado: Propuesto (lo escribió Claude trabajando sin ti; queda para tu revisión).

### 2026-11-30: guardado del feed en el navegador
- Decisión (D114): sin Tauri, el perfil se guarda solo en OPFS (la carpeta privada que el navegador da a la página), con la misma interfaz `ProfileFiles` que el guardado de Tauri. Escribe con `createWritable`, que cambia el archivo entero al cerrar: un corte a medias no deja el perfil roto. Una sola pestaña guarda (Web Locks): con dos abiertas, cada una escribiría su copia entera y la última pisaría a la otra. Se guarda también al ocultar o cerrar la pestaña (esfuerzo: el navegador puede cortarlo). Resuelve P23 (lo no guardado se perdía al recargar).
  - Líneas: 3 (la maleta sigue siendo el formato; OPFS es un sitio donde vive, y exportar sigue igual) y 6 (la persona abre el feed y sigue donde lo dejó, sin formulario ni cuenta).
  - Pruebas: tres cuerpos (lleno: lo que había en memoria ahora circula entre sesiones, sin desmontar la maleta); dos preguntas (cómo está hecho: OPFS no es visible en el sistema de archivos de la persona y se borra con «borrar datos del sitio» o por presión de espacio; por eso el aviso lo dice con esas palabras y se pide almacenamiento persistente; qué pasa de verdad: verificado en Chromium real: se guarda, sobrevive a recargar y la segunda pestaña no guarda); abre o cierra (abre: no añade cuenta ni servidor; sigue sin haber nada fuera del equipo); cuatro desvíos (la regla de una pestaña es fija y bloquea guardar desde la segunda, y por eso se avisa en pantalla y se puede cerrar la primera; no hay agujero negro: la maleta se exporta igual). Peligro que vigila: Abolición (perder lo hecho por la persona).
  - Límite conocido: P23 decía que «equipo propio / ajeno» no existe porque no queda nada en el navegador. Ahora queda: en un equipo ajeno o compartido, el perfil queda en ese navegador hasta que se borren los datos del sitio. Falta una salida explícita («borrar de este navegador»); se propone como tarea de M1.
  - Pieza tuya: `keepStorage` en `src/app/opfs-autosave.ts` (pedir o no almacenamiento persistente).
- Estado: Propuesto (lo escribió Claude trabajando sin ti; queda para tu revisión).

### 2026-12-01: leer por su propia página una dirección sin feed
- Contexto: el usuario pidió que la app, al darle un sitio, traiga su contenido en vivo, «hasta la capa 3» de la propuesta de extractor (1: feeds nativos; 2: datos estructurados; 3: lectura genérica). Las recetas por sitio, la IA y el navegador sin interfaz (capas 4 en adelante) quedan fuera.
- Decisión (D115): la capa 1 ya existía (`feed-xml.ts`: enlaces `rel="alternate"`, la API de WordPress, rutas típicas con robots.txt). Se añaden la capa 2 (`page-structured.ts`) y la capa 3 (`page-listing.ts` para listados, `page-article.ts` para un artículo suelto), orquestadas por `page-extract.ts`, y el conector `page-auto` (`page-auto.ts`) que las engancha cuando la capa 1 no encuentra nada. Las dos capas se leen siempre y la 2 manda salvo que el listado tenga más del doble de entradas (`pickLayer`, pieza del usuario); quien pierde presta fecha, autor e imagen por dirección. Una página que se declara artículo (JSON-LD, Open Graph) da una sola entrada con su texto: los enlaces a «otros artículos» no cuentan como su lista.
  - Líneas: 1 (cualquier página se conecta, tenga o no un feed) y 3 (si no hay feed queda la página; si la página no se deja leer, queda el error con su motivo). También 2: no añade ninguna dependencia (se descartó Readability de Mozilla porque exige un documento completo del navegador y aquí corre en un hilo aparte) y reutiliza la descarga y el hilo de las recetas en vez de duplicarlos.
  - Pruebas: tres cuerpos (lleno: las páginas sin feed pasan a circular sin quitar nada: lo que ya funcionaba, feeds y recetas, no cambia; no es canceroso: una página rinde como mucho 50 entradas y una sola petición por actualización); dos preguntas (cómo está hecho: es una heurística, prejuzga marcados comunes como WordPress, Ghost o Jekyll y puede equivocarse; qué pasa de verdad: probado con 44 documentos de ejemplo escritos a mano y en Chromium real con un sitio de mentira, **no** contra sitios reales, porque el entorno de construcción no tenía salida a internet); abre o cierra (abre: sitios que antes eran inalcanzables); cuatro desvíos (el umbral para aceptar un listado es una regla fija que puede dejar fuera una página legítima, y por eso el fallo dice «no se encontraron entradas» y no se traga). Peligro que vigila: Intérprete universal (una heurística decide qué es una «entrada»): por eso cada ítem declara su capa, la lista de fuentes avisa de que no hay feed y nada de lo leído se puntúa ni se ordena por gusto.
  - Límites conocidos: solo la primera página del sitio (no sigue «página 2»); no lee fechas relativas («hace 3 horas»); una página hecha solo con JavaScript queda vacía (eso sería la capa 4); una fuente que ya pasó a `page-auto` no vuelve a buscar feeds, aunque el sitio publique uno después; una página que es un solo artículo da una entrada única que no cambia. Las entradas sin fecha llegan todas «ahora», en el orden de la clave, no en el de la página.
  - Pieza tuya: `pickLayer` en `src/collector/page-extract.ts`.
- Decisión (D116): para que lo anterior funcione también con `pnpm start`, el proxy local acepta `redirect=manual` (devuelve el destino de la redirección sin seguirlo) y `LocalCollectorTransport` lo usa. El proxy sigue validando cada dirección que pide con `allowFeedUrl`; quien recibe el destino lo comprueba (pública y del mismo sitio) antes de pedirlo. Esto también habilita las recetas (D112) y las rutas adivinadas de feeds en la versión web, que antes se saltaban en silencio porque robots.txt no se podía leer.
  - Líneas: 1 y 3. Pruebas: tres cuerpos (lleno: se abre un camino que estaba cerrado sin tocar el resto); dos preguntas (cómo está hecho: un parámetro más en el proxy; qué pasa de verdad: verificado en Chromium real, con una redirección 301 que se sigue en la primera lectura); cuatro desvíos (la regla «solo el mismo sitio» bloquea una página que se mude a otro dominio: pide agregar la dirección final).
  - Esta decisión se puede revertir aparte: está en su propio commit.
- Estado: D115, alcance Decidido y diseño Propuesto. D116, Propuesto (lo escribió Claude trabajando sin ti; queda para tu revisión). D113 y D114, de las que esta rama depende por estar apilada sobre ellas, siguen en Propuesto.

### 2026-12-07: la extensión de navegador ofrece a la app el sitio que se está viendo
- Contexto: el usuario pidió que lo anterior (leer por su página una dirección sin feed) también fuera una extensión de navegador. La extensión de núcleo ya estaba decidida (D66, ADR 0016: WXT, Chromium y Firefox, solo actúa cuando la persona lo pide); aún no había código.
- Decisión (D117): se construye el primer gesto de esa pieza. Pulsar el icono lee la pestaña (`activeTab`), la ventana la lee con el mismo código de capas 1 a 3 (`src/bridge/read-site.ts`, que reutiliza `src/collector/`) y «Mandar a mi Feed» ofrece la dirección y la foto del HTML a la pestaña de la app que ya está abierta, por un script puente (`window.postMessage`, origen comprobado). La app solo lo muestra como propuesta (`feed.extension.offer`); al agregar, la primera lectura usa un transporte sembrado con esa foto (`src/bridge/seeded-transport.ts`) y el recolector no cambia. Detalle, opciones descartadas y límites en `arquitectura/adr/0029-la-extension-ofrece-el-sitio-que-estas-viendo.md`.
  - Líneas: 1, 3 y 6. Peligro que vigila: Poder (la tienda como centro; la extensión no observa nada).
  - Pruebas: tres cuerpos (lleno: un camino más de entrada, la app y la extensión funcionan cada una sin la otra; no canceroso: 2 MB por oferta y hilo con plazo); dos preguntas (cómo está hecho: el navegador de la persona hace de lector; qué pasa de verdad: verificado en Chromium con un sitio pintado con JavaScript que el servidor entrega vacío, un sitio con feed, otra página local en otro puerto que no recibió nada y sin app abierta, **no** con el icono pulsado a mano ni en Firefox); abre o cierra (abre: sitios dinámicos o con sesión que la app sola no veía); cuatro desvíos (el origen exacto es una regla fija que bloquea a quien cambie de puerto: la ventana dice dónde buscó y la dirección se cambia ahí).
  - Se eligió ofrecer la foto del HTML (la app la lee con su hilo con plazo y sus topes) y no las entradas ya leídas; y llevarla a la pestaña abierta, no abrir otra, porque una segunda pestaña abre sin guardado (D114).
  - Dependencia nueva: `wxt` (de desarrollo), la herramienta que ya fijó el ADR 0016. `pnpm verify` ahora también construye la extensión (`pnpm ext:build`).
  - Límites conocidos: solo una app en este equipo (`localhost`/`127.0.0.1`); las actualizaciones siguientes descargan la página sin JavaScript; los ítems de esa primera lectura quedan con `transport: 'collector'`; una pestaña de la app abierta antes de instalar la extensión pide recargarse; el `id` de Firefox y el icono son provisionales; faltan los otros gestos (guardar página, citar selección, transporte).
  - Pieza tuya: `isInstanceOrigin` en `src/bridge/protocol.ts` (de quién acepta mensajes la extensión).
- Estado: Propuesto (lo escribió Claude trabajando sin ti; queda para tu revisión). Depende de D115 y de D113 y D114, también en Propuesto.

### 2026-12-08: una segunda extensión genera la receta al señalar una entrada
- Contexto: el usuario pidió «otra extensión para las otras capas» (las que el ADR 0028 dejó fuera). Se le preguntó qué capas y si ampliar la primera; mientras contestaba se siguió con la opción recomendada (la capa 4, común a las demás).
- Decisión (D118): se numeran las capas que faltan: 4, receta por sitio generada al señalar; 5, IA; 6, navegador real. Se construye la 4 como extensión aparte (`extension-recetas/`): réplica de la página en un `<iframe sandbox>` sin scripts, deducción en un hilo con plazo (`src/collector/recipe-infer.ts`), comparación con lo que descarga la app (`src/picker/`) y oferta `{ type: 'recipe' }` por el mismo puente (`src/bridge/bridge-script.ts`, ahora compartido). Detalle, opciones descartadas y límites en `arquitectura/adr/0030-la-extension-de-recetas-senala-una-entrada.md`.
  - Líneas: 1, 3 y 4. Peligro que vigila: Intérprete universal (una heurística decide qué es la lista; la persona ve las entradas marcadas antes de mandar) y Poder.
  - Pruebas: tres cuerpos (lleno: un camino más para sitios sin feed, las recetas a mano siguen; no canceroso: 4 KB por receta, hilo con plazo); dos preguntas (cómo está hecho: heurística sin IA que se prueba con el código de la app; qué pasa de verdad: 51 pruebas nuevas sin navegador y Chromium con la extensión cargada: sitio servido completo —se señala, se manda, la app agrega la fuente—, sitio pintado con JavaScript —avisa que la app no lo leería—, señalar algo que no es lista, sin app abierta, y las dos extensiones a la vez, **no** con el icono pulsado a mano ni en Firefox ni contra sitios reales); abre o cierra (abre: sitios sin feed para quien no sabe selectores); cuatro desvíos (el umbral de tres entradas y 90 % de acuerdo es una regla fija: si falla, se dice y se puede señalar otra).
  - Se eligió que fuera otra extensión (lo pidió el usuario) y se separó lo común en vez de copiarlo: el script puente, el formulario de la dirección, la validación de recetas.
  - Capa 6 (navegador real) **no se construyó aquí**: exige que la extensión actúe cuando la app se lo pide (permiso por sitio, abrir páginas en segundo plano), un cambio de peso respecto a «solo actúa cuando pulsas». Se confirmó con el usuario el 12 de diciembre y se construyó después (D119, ADR 0031). La capa 5 (IA) no se ha pedido.
  - Pieza tuya: `isStableClass` en `src/collector/recipe-infer.ts` (qué nombres de clase fundan un selector que dure).
- Estado: Propuesto (lo escribió Claude trabajando sin ti; queda para tu revisión). Depende de D112, D115 y D117, y de D113 y D114 por la pila.

### 2026-12-12: la app le pide a la extensión que lea una página con el navegador de la persona
- Contexto: el ADR 0030 dejó la capa 6 (navegador real) fuera porque cambia el peso de la extensión (de «solo actúa cuando pulsas» a «actúa cuando la app se lo pide»). El usuario eligió «capas 4 y 6, sin IA» en una pregunta con opciones, así que la 6 se construye; la 5 (IA) no.
- Decisión (D119): la app le pide por el puente (`window.postMessage` → script puente → fondo de la extensión) que lea una página; la extensión la abre en una pestaña en segundo plano, espera a que se pinte (`MutationObserver`, con tope), devuelve el HTML y cierra la pestaña. Permisos opcionales por sitio (`optional_host_permissions`), concedidos desde la extensión de recetas al activar «Leer esta página con mi navegador al actualizar». Una lectura a la vez, 25 s de tope, respiro entre lecturas del mismo servidor. Por fuente: `transports: ['extension', 'collector']`; la receta gana el campo opcional `lectura: 'navegador'`. Detalle, opciones descartadas y límites en `arquitectura/adr/0031-leer-con-el-navegador-de-la-persona.md`.
  - Líneas: 1, 3 y 4. Peligro que vigila: Poder (la extensión abre páginas a petición de la app; se acota con permiso por sitio que la persona concede y revoca, origen comprobado dos veces y una lectura a la vez).
  - Pruebas: tres cuerpos (lleno: los sitios pintados con JavaScript pasan a actualizarse; no canceroso: una lectura a la vez, 25 s y 2 MB de tope, cola de 20, se enciende por fuente y se apaga con un clic); dos preguntas (cómo está hecho: la extensión comprueba y la app valida; qué pasa de verdad: la suite pasó de 913 a 993 pruebas y en Chromium con la extensión cargada se leyó un sitio pintado con JavaScript —la app sola leía 0 entradas y con el navegador 4—, se cerró la pestaña de lectura, falló con mensaje claro sin permiso y sin extensión, y una página rival que fingía ser la app no obtuvo respuesta; **no** con el icono pulsado a mano, **no** con la ventana real de permiso, ni en Firefox ni contra sitios reales); abre o cierra (abre: sitios que antes no se podían seguir; no cierra nada); cuatro desvíos (los tiempos de espera son reglas fijas: una lista pintada por tandas más lentas que la espera se lee incompleta, y se dice).
  - Efecto que la persona debe saber: la página se pide **con sus cookies y su sesión**; si el sitio lo tiene iniciado, lo que se lee es la versión que ella ve y entra a su sedimento como cualquier otra cosa (pasa por la membrana antes de poder publicarse).
  - Se descartó volver en silencio a la descarga normal cuando la extensión no responde (daría una fuente vacía sin decirlo), cargar la página en un documento fuera de pantalla o un marco (los sitios lo prohíben y las cookies se tratan como de terceros) y pedir todos los sitios de una vez.
  - Pieza tuya: `renderGapMs` en `src/bridge/render-service.ts` (cuánto espera la extensión entre dos lecturas del mismo sitio; hoy, 3 s siempre).
- Estado: Propuesto (lo escribió Claude trabajando sin ti; queda para tu revisión). Depende de D112, D115, D117 y D118, y de D113 y D114 por la pila.

### 2026-12-12: la estética de la app, piel «Micelio»
- Contexto: el usuario pidió revisar la estética: la dirección «tecnológica orgánica» de `territorio.md`, sección 6, existía solo en el prototipo y la app seguía en un diseño claro y genérico. Se compararon cinco direcciones sobre las pantallas reales: A Micelio, B Herbario, C Atlas, D Edición y E Zine. El usuario eligió **A · Micelio**. La primera versión aplicada (verde oscuro, sobria, con un hilo decorativo) **no le gustó**.
- Corrección del 2026-12-13: el usuario trajo una referencia (un collage de placas de circuito violetas, azules, blancas y negras, con trazas rojizas, atravesado por micelio y venas moradas, con texturas celulares) y pidió «unir esta estructura del hardware con esta estética rizomática del micelio y lo orgánico en términos fisiológicos», con «colores un poquito más vivos». Se rehízo la piel con esa referencia.
- Segunda corrección del 2026-12-13: el usuario eligió el nivel de textura **viva** y dijo que las tarjetas y la organización de la app le parecían «genéricas»; pidió algo más estilizado, quizá transparente, de aire futurista o de ciencia ficción. Se rehízo la tarjeta como un **panel de cristal** (esquinas cortadas en diagonal, desenfoque del fondo, rejilla de líneas finas y un tinte que sale del color de la persona; la miniatura lleva esquinas de mira y la línea «Aparece porque» una regla de color) y se prepararon dos organizaciones de la pantalla para elegir, controladas por `data-vista` en `<html>`: **Cristal** (una columna centrada) y **Consola** (en pantallas de 980 px o más, un carril fijo a la izquierda con fuentes y vistas, y el flujo a la derecha; en móvil se apila y es igual que Cristal). Es solo presentación: no cambia datos, pruebas de lógica ni la página publicada.
  - Peligro nuevo que vigila: la transparencia puede restar legibilidad. `deriveSkin` ahora comprueba el texto atenuado y la segunda luz también sobre el tinte del cristal (`mix(accent, 12 %, surf)`), el cristal pasa a casi opaco si el navegador no sabe desenfocar (`@supports`) o la persona pide menos transparencia (`prefers-reduced-transparency`), y el modo sobrio lo vuelve un panel liso.
- Decisión (D120): la app se viste con la piel Micelio de placa y micelio, derivada del color de la persona (`src/world/skin.ts`, función pura con contraste garantizado y probado con color aleatorio y extremos); los adornos son siluetas SVG generadas con semilla (`tools/skin/generar.mjs`, `src/app/skin/`) que el CSS pinta con `mask-image` y el color de la persona; tipografías empaquetadas (`src/app/fonts/`); modo sobrio; la página publicada no cambia. El número es D120 y no D112 porque `main` ya usaba D112 a D114.
  - Líneas: 6 (ritornelo: la casa de la persona se tiñe con su marca; el color de la piel sale del que ella elige), 1 (conexión y heterogeneidad: lo duro de la placa y lo blando del micelio se conectan en la misma figura: cada tarjeta se enchufa a la vena por una vía), 2 (sobriedad: un solo modo de quitar adornos, y los adornos nunca llevan información) y 5 (meseta: nada se anima solo, el brillo no pulsa, y el modo sobrio y `prefers-reduced-motion` lo apagan).
  - Pruebas: tres cuerpos (lleno: la piel es un dato derivado, no una pieza que prolifere; el texto nunca depende de un adorno), dos preguntas (prejuzga una app solo oscura, que puede cansar en lecturas largas; las placas quedan veladas bajo la columna de lectura y lo que pasa de verdad se probó con capturas de la lista y la edición en escritorio y móvil con tres colores), abre o cierra (abre: quien programe otra piel solo tiene que devolver los mismos once colores y otros dibujos; la derivación es una función reemplazable, D71), cuatro desvíos (no sustituye conexiones por reglas ni endurece: no toca datos; no crea agujero negro: la piel no guarda nada).
  - Peligro que vigila: Hipnosis (D38). Hay más textura que en la primera versión, así que importa: ninguna animación arranca sola, el brillo es estático, las placas se apagan bajo el texto y el modo sobrio lo quita todo. También vigila Poder: la piel no se decide por la persona ni se guarda fuera de la pestaña (D63).
- Guardas verificables: `src/world/skin.test.ts` comprueba contraste (tinta 7 a 1, también sobre una tarjeta tintada; texto atenuado, acento, luz y error 4,5 a 1; borde 3 a 1) para 500 colores aleatorios y los extremos; que los valores de fábrica de `app.css` coinciden con `DEFAULT_SKIN`; que `app.css` y `skin.css` no contienen direcciones externas y que sus fuentes y dibujos existen; y que todo adorno multiplica su opacidad por `--orn` o se oculta en modo sobrio; y que el texto atenuado y la segunda luz mantienen 4,5 a 1 sobre el tinte del cristal.
- Abierto, sin decidir: (a) cuánta textura por defecto: «viva» (como está) o «tenue» (la mitad); (b) una variante clara de la piel; (c) llevar la piel a la página publicada, lo que exigiría que `DesignTokens` la admita y que la política de la página (`default-src 'none'`) permita las fuentes, y sería una decisión nueva; (d) guardar el modo sobrio en el perfil, hoy solo vale en la sesión; (e) que la vena dibuje la ruta de «Aparece porque» (pieza 5 del usuario, `WhyLine.svelte`); hoy une las tarjetas y es decorativa. (f) cuál de las dos organizaciones queda por defecto, Cristal o Consola; D121 lo sustituye: ahora son el mando «Organización» (valores `columna` y `carril`) y no hace falta elegir. La relación entre la primera y la segunda luz queda en manos del usuario (`lightHue`, pieza 26).
- Estado: D120, Decidido.

### 2026-12-13: la piel modulable (D121)
- Contexto: el usuario vio las tarjetas de cristal y dijo que le gusta la transparencia. Pidió poder **modularlo** y que se propongan **distintos estilos**, con una orientación más **artesanal**: lo actual (esquinas cortadas, rejilla fina, miras) le suena a una estética de los noventa o de los años veinte, y quiere algo más renovado, sin dejar la estética de la imagen de referencia (placa de circuito y micelio).
- Lectura elegida (se puede corregir): «artesanal» como materiales hechos a mano (vidrio soplado, papel cosido) en lugar de interfaz de nave; «modulable» como mandos independientes que se cambian en pantalla; y la placa, la vena y las células se mantienen como fondo en los tres estilos.
- Decisión (D121): un panel «Piel» con cuatro mandos (estilo, transparencia, textura y organización) y tres estilos de tarjeta. Cada mando es un atributo de `<html>` (`data-estilo`, `data-vidrio`, `data-textura`, `data-vista`) que fija `App.svelte` a partir del estado de la sesión; el CSS (`src/app/skin.css`) pone la forma y el material. Los tres estilos comparten el mismo marcado: cambia solo el CSS. El modo sobrio fija `data-estilo='sobrio'`, que no coincide con ninguna regla de estilo.
  - Líneas: 1 (heterogeneidad: tres materiales conviven sobre el mismo marcado y los mandos se combinan), 2 (sobriedad: el modo sobrio sigue quitándolo todo; el vidrio vuelve a casi opaco sin desenfoque o con «menos transparencia» pedida) y 6 (ritornelo: el tinte del vidrio sale del color de la persona; lo artesanal está en la forma, no en un color nuevo).
  - Pruebas: tres cuerpos (lleno: son atributos y reglas de CSS, no piezas nuevas que proliferen; los datos no cambian), dos preguntas (prejuzga que lo artesanal se dice con papel y vidrio; lo que pasa de verdad se probó con capturas de los tres estilos y varios mandos en escritorio y móvil), abre o cierra (abre: quien programe un estilo nuevo solo añade un bloque `:root[data-estilo='…']` y una entrada en el panel; cierra poco, porque no se guardan elecciones), cuatro desvíos (no sustituye una conexión por una regla ni endurece; no crea agujero negro: la piel no guarda nada).
  - Peligro que vigila: Hipnosis (D38): sigue sin haber animaciones; el grano del papel es una textura fija. También Poder: la piel no decide por la persona ni se guarda fuera de la pestaña (D63).
- Guardas verificables: `src/world/skin.test.ts` ahora mide el texto atenuado y la luz (4,5 a 1) y la tinta (4,5 a 1) contra el peor fondo del vidrio más claro: 56 % de superficie sobre el resplandor más fuerte (acento al 40 % sobre el fondo), con el tinte de color (18 %) o el brillo de gota (15 %) encima. Es el caso límite: en el resto de fondos la tinta sigue en 7 a 1. Por eso el texto atenuado de fábrica pasó de `#a395bb` a `#b6abc9`. Otra prueba exige que cada opción del panel tenga su regla de CSS y que el vidrio vuelva a casi opaco sin desenfoque o con menos transparencia.
- Límite conocido: el abanico de micelio de la cabecera puede pasar bajo la esquina de la primera tarjeta, que es más brillante que el peor fondo medido; no cubre texto de la tarjeta en las capturas, pero la prueba no lo modela.
- Abierto, sin decidir: (a) si se retiran Bordado y Facetado (el usuario eligió Soplado por defecto, pero no pidió quitar los otros); (b) guardar los mandos en el perfil, hoy solo valen en la sesión (D63, mismo punto que el del modo sobrio); (c) más estilos o más mandos; (d) la relación con el punto (f) del registro anterior: la organización ya es un mando y no necesita elegirse.
- Elección del usuario (2026-12-13, tarjeta de decisión): arranca con **Soplado**; el panel «Piel» conserva los otros dos estilos.
- Estado: D121, Decidido.

### 2026-12-15: la extensión llega a la app de escritorio (D123)
- Contexto: el usuario probó la extensión y dijo «No encontré tu Feed abierto en http://localhost:4173»: la extensión solo hablaba con una pestaña del navegador (`pnpm start`), y él usa la app de escritorio. Pidió que lo que manda la extensión llegue directo a esa app.
- Lectura elegida (se puede corregir): «directo» como «sin pnpm start ni pestaña»: con la app de escritorio abierta, «Mandar a mi Feed» la alcanza. No se tocó la web.
- Opciones que se pusieron delante del usuario (tarjeta de decisión del hilo): servidor local dentro de la app (recomendada), enlace profundo `feed://` y mensajería nativa. Se siguió con la primera mientras él contestaba.
- Decisión (D123): servidor local en `127.0.0.1` dentro de la app de Tauri (`src-tauri/src/extension_server.rs` y `extension_bridge.rs`), solo con la biblioteca estándar. La extensión (`src/bridge/desktop.ts`, `send-offer.ts`) lo llama con `fetch`; la ventana (`src/app/desktop-offer.ts`) lo escucha por un evento de Tauri y contesta con un comando. Detalle, opciones descartadas y límites en el ADR 0032.
  - Líneas: 1 (la extensión se conecta con la app de escritorio y con la web), 3 (la app sigue sin la extensión y sin la puerta) y 6 (la persona pulsa en la extensión y confirma en la app).
  - Pruebas: tres cuerpos (lleno: un camino más de entrada, con topes; no guarda nada), dos preguntas (prejuzga que extensión y app están en el mismo equipo, como en D117; lo que pasa de verdad se probó con Chromium real y la extensión cargada contra el servidor real y contra la app de Tauri corriendo en Linux), abre o cierra (abre: quien usa solo escritorio recibe ofertas; no cierra la web), cuatro desvíos (la regla «solo extensiones» puede bloquear a otra herramienta, por eso la respuesta dice qué pasó y la regla es una pieza tuya; no hay agujero negro: no guarda nada).
  - Peligro que vigila: Poder (una puerta que acepte a cualquiera). Por eso solo `127.0.0.1`, `Host` y `Origin` comprobados, topes y entrada validada.
  - Pieza tuya: `is_extension_origin` en `src-tauri/src/extension_server.rs` (qué extensiones pueden ofrecer; hoy, cualquiera de Chrome o Firefox).
- Límites conocidos: no se probó en Windows, con el icono pulsado a mano ni en Firefox; la capa 6 (D119) sigue sin llegar al escritorio; sin un perfil abierto la extensión dice que la app no contestó.
- Estado: D123, Propuesto (lo escribió Claude trabajando con el usuario; queda para su revisión).

### 2026-12-15: fuentes efímeras (D124)
- Contexto: el usuario quiere usar como fuente el inicio de YouTube o de Instagram, que cambia en cada lectura: «en cada actualización que se tome, se filtre la información nueva de esa fuente […] mientras yo voy bajando, voy guardando lo que necesito y lo demás pues se va yendo en un olvido». Ya se le había advertido que Instagram cambia a menudo y bloquea las lecturas automáticas, que leerlo así va contra sus reglas de uso y que el inicio de YouTube lo arma el algoritmo.
- Lectura elegida (se puede corregir): «filtrar lo nuevo» como «reconocer lo ya visto entre lecturas y dejar fuera lo que sus palabras descartan»; «el olvido» como un plazo (24 h, ajustable) y, si lo pide, el reemplazo por la lectura siguiente; «mientras voy bajando» no como medir lo que sale en pantalla (vigilar la atención choca con las líneas 4 y 5), sino como el gesto de retener, que ya existe.
- Decisión (D124): una fuente puede ser efímera. Las cinco reglas están en la tabla y el detalle, con los frenos contra el efecto hipnótico y las opciones descartadas, en el ADR 0033. Código: `src/collector/ephemeral.ts` (reglas puras), `collector.ts` (identidad, filtros, freno y estado de la lectura), `src/profile/operations.ts` (`setSourceEphemeral`, `adoptStableIdentity`, `forgetEphemeral`, `previewEphemeral`, `livePool`) y el botón «Efímera…» de `Feed.svelte`.
  - Líneas: 4 (memoria corta; el olvido y los filtros son visibles y revisables), 5 (sin urgencia, sin cifras, sin recompensa variable), 3 (lo retenido es un nodo; la fuente es un archivo) y 2 (sobriedad: no hay perfil ni aprendizaje, un campo y una carpeta). Pruebas: ver el ADR.
  - Peligros que vigila: **Hipnosis** (el freno entre lecturas, que ningún programa la lee, una pantalla por lectura y «aquí termina», que el orden de la plataforma no se conserva y que no hay cifras ni cuenta regresiva); **Abolición** (olvidar lo valioso: retener siempre a mano, plazo largo de fábrica y vista previa antes de cambiarlo); **Intérprete universal** (los filtros no se guardan como rasgo de la persona).
- Choque con una decisión anterior, resuelto por el usuario: D50 (Decidido) dice que la captura de plataformas cerradas es un plugin pasivo y que el agente activo queda para después. Leer el inicio al pulsar «Actualizar» es lectura activa y depende de D119 (Propuesto). Se le puso delante en una tarjeta de decisión con tres caminos (activa con su gesto, pasiva, o solo suscripciones por RSS) y las reglas de uso de las plataformas, cuyo riesgo es de su cuenta. **Eligió «Activa, solo con tu gesto» el 2026-12-15.** Queda así: D50 se precisa (la lectura activa del inicio de una plataforma se admite solo con el gesto de la persona, nunca programada); D119 sigue Propuesto en lo demás. La lectura con el navegador sigue apagada de fábrica y se enciende fuente por fuente.
- Límites conocidos: no se probó contra YouTube ni Instagram (este entorno no llega y hace falta la sesión de la persona); la forma del inicio en las pruebas es de memoria. La capa 6 no llega a la app de escritorio (D123). Instagram probablemente exige una receta apoyada en la estructura, sin clases estables. La receta no tiene campo de autor: el canal se filtra poniéndolo en `resumen`.
- Un error real que solo salió en el navegador: hacer efímera una fuente que ya había leído duplicaba su sedimento (claves de antes frente a claves estables). Se corrigió con `adoptStableIdentity` y tiene sus pruebas.
- Pieza tuya: `isForgotten` en `src/collector/ephemeral.ts` (cuándo se olvida lo que no retuviste).
- Estado: D124, Propuesto (lo escribió Claude trabajando con el usuario; queda para su revisión).
