# Decisiones

Única fuente del estado de cada decisión. Los estados se definen en `README.md`. Las decisiones D01–D57 salen de las sesiones de diseño del 13 de octubre al 11 de noviembre de 2026. Las decisiones D58–D83 salen de la evaluación de Fable (`evaluacion.md`, `propuestas.md`) y de las rondas de preguntas del 11 de noviembre de 2026. Las decisiones D84–D101 salen de la consolidación (`consolidacion.md`) y de las rondas del 12 de noviembre de 2026. Las decisiones D102 y D103 salen de la construcción.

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
| D37 | Ritmo continuo o acotado, a elección del usuario. La opción preferida son ediciones acotadas más un mapa abierto. | Decidido |
| D37b | Las ediciones se componen de bloques heterogéneos con intervalos. | Aceptado por ahora |
| D38 | Contra la hipnosis: sin reproducción automática de audio ni video; sin notificaciones por defecto; el flujo continuo pide un gesto para cargar más, en vez de desplazamiento infinito. Todo ajustable por la persona. | Decidido |
| D39 | Los contrapesos hacen visible la modulación. En la v1, una vista previa muestra las consecuencias de cualquier ajuste antes de aplicarlo (cómo se calcula → D69). Gobernanza: algoritmos abiertos y locales, sin parámetros remotos, cambios versionados, recetas compartibles y bifurcables. | Decidido |
| D40 | Feed y mapa conviven como vistas intercambiables. Todo lo que se ve en el mapa existe también como lista navegable con teclado y lector de pantalla. | Decidido |
| D56 | Los nodos de interés caducan si no se tocan (memoria corta). Se extiende a todo lo guardado → D74. | Decidido |
| D57 | Nodos "hacer" con dos modos, preguntar y construir, que orientan la praxis. El modo taller → D80. | Decidido |

## Mundo

| ID | Decisión | Estado |
|---|---|---|
| D41 | El mundo es HTML, CSS, JavaScript y datos. Corre en una caja aislada y accede solo a los datos aprobados, a través de un puente. Sus barreras → D64. | Decidido |
| D42 | Se edita con plantillas, con la IA y con un editor de código dentro de la app. | Decidido |
| D43 | Bitácora: los diseños se versionan con su antes y después, y cualquier versión se puede bifurcar como plantilla. Un cambio de personalización puede publicarse en el feed. Dónde viven las versiones → D81. | Decidido |
| D44 | Marca antes que perfil: el mundo empieza con una materia de expresión, no con un formulario. La marca genera el primer diseño → D77. | Aceptado por ahora |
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
| D50 | La captura de plataformas cerradas (Instagram, X, TikTok) es un plugin fuera del núcleo. Funciona con captura pasiva y exportaciones oficiales. El agente activo queda para una fase posterior. El riesgo vive en el plugin. Organización de la extensión → D66. | Decidido |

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
| D60 | **Dos capas de datos.** Sedimento: lo recolectado, en archivos compactos por fuente y día, que caducan. Territorio: un archivo por nodo, solo para lo que la persona guarda, cita, enlaza o marca. Precisa D20 y D21 (E04, P01). | Decidido |
| D61 | **Identificador estable y firma al salir.** El identificador de un nodo es aleatorio y no nombra al proveedor. Cada versión tiene su hash. La firma va en un sobre aparte que admite varios algoritmos; es obligatoria al publicar, exportar o enviar, y opcional en lo privado. Precisa D21 (E05, P04). | Decidido |
| D62 | **Perfil portátil.** El perfil (el mundo, el territorio, la configuración y la llave) es un objeto que la persona lleva consigo, por ejemplo en una USB. La app es solo la puerta: sin el perfil abierto no hay nada que mostrar ni desde dónde actuar.<br>• **Forma:** una carpeta de archivos legibles. Para moverla o abrirla en navegadores que no abren carpetas, se empaca en un solo archivo, la **maleta**, con el mismo contenido.<br>• **Llave:** viaja dentro del perfil, cifrada con una frase que solo la persona sabe. Entrar es abrir el perfil y escribir la frase. La semilla en palabras, anotada aparte, sirve para recuperar.<br>• **Red:** los servidores y espejos solo guardan copias. Ningún servidor ni tarea programada tiene la llave: el recolector trae material, pero publicar, firmar o enviar exige que la persona entre.<br>• **Rastro:** al entrar se elige "equipo propio" (queda copia de trabajo) o "equipo ajeno" (al cerrar se borra todo).<br>Precisa D17, D22, D23 y D59 (P27). | Decidido |
| D63 | **Tu instancia es tuya.** Cada persona despliega la app desde su propia copia del repositorio, con la versión fijada. Actualizar es un acto de la persona, con vista previa de qué cambia y cómo se revierte. La app no carga nada de servidores de terceros. No hay instancia central. La instancia propia es una de varias puertas → D85 (E06, P07). | Decidido |
| D64 | **El mundo con cuatro barreras.** (1) El código del mundo solo recibe lo que la persona ya decidió mostrar; lo privado lo pinta la app. (2) Caja aislada sin red. (3) El mundo publicado vive en una dirección distinta de la de la app. (4) Refuerzo del navegador donde exista. Precisa D41 (E08, P08). | Decidido |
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
| D86 | **El formato es el producto.** La persona crea su espacio, con o sin la IA que ya usa, siguiendo un kit público. El núcleo del perfil es el mundo; el feed, los pasos y el resguardo son módulos que se añaden al unirse. Todo perfil que no creó la puerta pasa una revisión de entrada. La llave nunca la crea una IA. Unirse son tres gestos separados: abrir, publicar y aparecer en un anillo o posada. Idea del usuario (ADR 0022). | Decidido |
| D87 | **Posadas comunitarias, por etapas.** Una posada es un anillo cuyo cuidador además aloja los mundos. Con la v1 son manuales: se entra enviando el mundo público en un sobre. Las que reciben solas llegan con la fase de red y con el piso legal resuelto (D54). Hay muchas, ninguna es obligatoria y el proyecto no abre una oficial (ADR 0023). | Decidido |
| D88 | **Sobres y huéspedes.** Una respuesta, una cita o una marca firmada viaja como archivo o enlace por cualquier canal. Quien la recibe la abre, la app verifica la firma, y solo entra si la persona acepta. Los huéspedes de D29 dejan su marca por sobre y el dueño decide si la publica. Precisa D29 y D52 (C07, Q02; ADR 0023). | Decidido |
| D89 | **Anillos y vecindarios.** Cada mundo puede publicar, si quiere, a quién sigue. La app ofrece los mundos que siguen los vecinos, con su ruta y con peso en contra de los muy seguidos. Un anillo es una lista compartida de mundos con reglas publicadas. Sin números de seguidores (C08, Q03; ADR 0023). | Decidido |
| D90 | **Superficies.** Web y móvil se diseñan a la par. El núcleo no depende de ninguna pantalla: ofrece intenciones (capturar, escribir, leer, retener, responder) y una forma breve de cada cosa, que sirve a un lector de pantalla, a una voz y a un vistazo. Las gafas quedan previstas, con dos advertencias: hipnosis y captura de terceros. Precisa D13 (C04; ADR 0025). | Decidido |
| D91 | **Escribir con comodidad.** Un editor en el que se escribe como en una app de notas y que guarda Markdown (C03, Q05). | Decidido |
| D92 | **Plantillas con perillas.** Cada plantilla declara lo que se puede ajustar y la app genera los controles: un mundo propio sin código y sin IA de pago (C11, Q06). | Decidido |
| D93 | **Publicar sin Git.** "Descargar mi mundo" como carpeta lista para arrastrar a un hosting gratuito, con guías (Q12). | Decidido |
| D94 | **Seguridad como método.** Recorrido por elemento de ataques (STRIDE) y de privacidad (LINDDUN), regla de dos para toda función de IA, casos de abuso por tarea, lista de control estándar, pruebas con entradas hostiles, cadena de suministro con espera de una semana, canal de divulgación y revisión externa antes de la beta. Añade las amenazas 21 a 27 (C13, Q14; ADR 0026). | Decidido |
| D95 | **Cifrado con un formato estándar.** El llavero y la maleta sellada usan el formato age: se pueden abrir con herramientas ajenas a esta app. Precisa D62 (C15, Q15; ADR 0024). | Decidido |
| D96 | **Registro de salidas.** La app anota en el equipo cada petición que hace a la red y la muestra. No guarda direcciones completas ni contenido, no viaja y se borra en "equipo ajeno" (Q08; ADR 0026). | Decidido |
| D97 | **Hoja de rescate.** Al crear la llave, una página para imprimir con las 24 palabras, su código y las instrucciones (C10, Q04; ADR 0024). | Decidido |
| D98 | **Maleta en dos.** Una parte pequeña con lo que cambia y paquetes de medios que solo se añaden. Las imágenes se reducen al entrar. Precisa D62 (C05, Q09; ADR 0024). | Decidido |
| D99 | **Carril de experiencia.** Componentes accesibles, palabras llanas con el término del proyecto como segunda capa, guías con capturas, y pruebas con cinco personas que no programan antes de cerrar cada hito (C09, C12, Q13). | Decidido |
| D100 | **Puentes documentados.** No se construyen: se explica cómo un servicio externo permite seguir un mundo desde el fediverso o Bluesky, porque el mundo ya publica un feed (Q11). | Decidido |
| D101 | **Aplazado a la versión 1.1:** la IA dentro de la app (adaptadores, cartógrafa y bandeja de sugerencias) y la pantalla de plugins. En la 1.0 la persona usa su IA fuera de la app, con el kit. D47, D48 y D49 siguen vigentes para cuando lleguen. | Decidido |

## Decisiones de la construcción

Decisiones del usuario tomadas mientras se construye, fuera de las rondas de diseño. Las elecciones del constructor que no son del usuario van en `decisiones-provisionales.md`.

| ID | Decisión | Estado |
|---|---|---|
| D102 | **Plazo fijo de 5 s para extraer una receta.** La extracción de una página sin feed corre en un hilo aparte (un Web Worker) y se corta a los 5 s, sea cual sea el tamaño de la página. El reloj cuenta desde antes de que arranque el hilo. Si vence, esa fuente muestra un error y las demás siguen. Código: `src/collector/recipe-runner.ts`. | Decidido |
| D103 | **Tope de tiempo de la corrida y códigos de error de las recetas.** «Actualizar» respeta `budget.maxMs` (60 s): antes de empezar cada fuente se mira el reloj, y si el tiempo se acabó las que faltan se informan como `skipped: 'budget'` y la app avisa cuántas quedaron. No se corta la fuente que ya está en marcha, así que la corrida puede pasarse lo que tarde una sola fuente. Las fuentes que llevan más tiempo sin correr van primero, para que el tope no deje siempre a las mismas sin actualizar. Además, el plazo agotado de una receta se guarda como `timeout`, el fallo del hilo (incluida una respuesta ilegible, `onmessageerror`) como `unavailable`, y «sin entradas» sigue siendo `parse`. Código: `src/collector/collector.ts`, `src/collector/recipe.ts`, `src/collector/recipe-runner.ts`. | Propuesto |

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

### 2026-11-26: plazo fijo para extraer recetas (anotada el 2026-11-30)
- Decisión (D102): la extracción de una receta corre en un hilo aparte y se corta a los 5 s, fijo. Es predecible: una fuente hostil nunca hace esperar más, y lo legítimo sobra (100 KB se extraen en unos 50 ms). La decisión constaba solo en el comentario de `src/collector/recipe-runner.ts` y en el commit `3f7484c`; aquí se registra.
  - Líneas: 1 (se conectan páginas que no ofrecen feed) y 3 (si una fuente se cuelga, se corta y las demás siguen). Pruebas: tres cuerpos (lleno: acota el peor caso sin desmontar la extracción); dos preguntas (medido en un PC con Node, no en teléfonos: 100 KB tardan 10–26 ms y el peor caso probado, 19 000 `li` con el selector `li + li`, 1,2–1,4 s); abre o cierra (abre: sin extracción, las páginas sin feed quedarían fuera); cuatro desvíos (es una regla fija que puede bloquear una página legítima muy lenta, y por eso el fallo se muestra con su motivo en vez de tragarse). Peligro que vigila: ninguno directo.
  - Pendiente: no hay tope global para toda la actualización (`maxMs` se pasa al recolector, pero este no lo lee), así que N recetas lentas suman hasta N × 5 s. Tampoco se ha medido en teléfonos ni en Android. → El tope global quedó resuelto en D103 (2026-11-30); falta medir en teléfonos y Android: método y criterio en `prototipos/medicion-plazo-recetas.md`.
- Estado: Decidido.

### 2026-11-30: tope de tiempo de la corrida y códigos de error de las recetas
- Decisión (D103): el recolector lee `maxMs`. Antes de empezar cada fuente compara el reloj con el tope; las fuentes que no caben quedan `skipped: 'budget'` y «Actualizar todas» dice cuántas. Se ordenan de la que lleva más tiempo sin correr a la que menos (las que nunca corrieron, primero). Separa además tres fallos de una receta que antes salían todos como `parse`: plazo agotado → `timeout`, fallo o respuesta ilegible del hilo → `unavailable`, página sin entradas → `parse`. El hilo ahora escucha `onmessageerror`: sin eso, una respuesta ilegible esperaba los 5 s enteros y se contaba como plazo agotado.
  - Líneas: 3 (una fuente lenta no impide que las demás se actualicen, y lo que quedó fuera se dice).
  - Pruebas: tres cuerpos (lleno: el peor caso de una corrida pasa de N × 5 s sin límite a 60 s más una fuente; no se desmonta nada); dos preguntas (el reloj solo se mira entre fuentes, no dentro de una, porque cortar a media extracción obligaría a descartar trabajo ya hecho; sin el orden por antigüedad, el tope dejaría siempre a las últimas fuentes sin actualizar, que es lo que realmente pasaría); abre o cierra (abre: ninguna fuente queda fuera para siempre, solo para esa corrida); cuatro desvíos (el tope es una regla fija que corta fuentes, y por eso se informa en pantalla y la siguiente corrida empieza por ellas; no hay agujero negro porque nada se descarta). Peligro que vigila: Claridad leve (que el aviso de «quedaron fuentes sin actualizar» se lea como fallo de la fuente; el texto habla del tope de la corrida, no de la fuente).
  - Límite conocido: la corrida puede pasarse del tope lo que tarde la última fuente en marcha (una petición hasta 15 s más una receta hasta 5 s). No se recorta el plazo de una receta según el tiempo que queda, para que D102 siga siendo predecible.
  - Interpretación a confirmar: el pendiente decía que el plazo agotado, «sin entradas» y el fallo del worker «compartían el código `parse`»; lo entendí como algo a corregir (que cada uno tenga el suyo). Si prefieres un único `parse`, es un cambio de tres líneas en `src/collector/recipe.ts`.
- Estado: Propuesto (lo escribió Claude trabajando sin ti; queda para tu revisión).
