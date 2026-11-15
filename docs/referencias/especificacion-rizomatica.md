# Red social rizomática — Especificación de diseño y software

Oct 13, 2026 · @Alejandro

## Propósito y alcance

Esta especificación funde tres propuestas en una sola red social construida a partir del rizoma de Deleuze y Guattari (*Mil mesetas*, «Introducción: Rizoma»). La pregunta fundadora: cómo lograr que personas, ideas y contenidos se conecten, se transformen y creen relaciones nuevas sin un centro que decida todas las conexiones posibles.

Las tres propuestas de origen:

- **Pragmática.** Un MVP viable: relaciones tipificadas, PostgreSQL, monolito modular, varios modos de descubrimiento y moderación explícita.
- **Radical.** Los principios llevados al extremo: hipergrafo sin esquema, identidades efímeras, P2P puro, interfaz sin feed y moderación solo local.
- **Intermedia.** El enlace como objeto de primera clase, las facetas, el descubrimiento por deriva y mecanismos activos contra la re-arborización.

Cada requisito se marca con uno de dos horizontes:

| Horizonte | Qué es | Cuándo |
| --- | --- | --- |
| H1 · MVP | Experiencia rizomática sobre infraestructura convencional (un servidor, PostgreSQL) | Primera versión |
| H2 · Distribuido | Federación o P2P, identidad criptográfica, contenido direccionado por hash | Solo cuando H1 demuestre que el modelo de interacción funciona |

Donde las propuestas chocan, la decisión y su razón están en el «Registro de decisiones», al final.

## Del árbol al rizoma

Toda red social ya es un grafo. Lo que la hace rizomática es que ninguna raíz, categoría, métrica o algoritmo ordene todo lo demás.

En una estructura arbórea primero se decide dónde pertenece algo; en una rizomática, algo adquiere sentido por las conexiones que establece. En un árbol, para cruzar a Deleuze con la música hay que bajar por Filosofía › Contemporánea › Deleuze. En un rizoma, una publicación sobre Deleuze se conecta directamente con música electrónica, arquitectura, IA o literatura, y ninguna de esas conexiones es «la correcta».

Las redes actuales son árboles disfrazados:

| Pieza de la red convencional | Función arborescente | Qué la reemplaza aquí |
| --- | --- | --- |
| Perfil | Raíz de la identidad | Facetas |
| Feed | Tronco único por donde pasa todo | Umbral con varias entradas |
| Hilo de respuestas | Ramas subordinadas a un post original | Conversación como grafo: respuestas con varios padres |
| Algoritmo de engagement | Centro que decide qué se ve | Lentes de exploración elegibles y transparentes |
| Contadores de seguidores y likes | Jerarquía visible | Densidad y diversidad del entorno |

Dos aclaraciones que guían todo el documento:

1. **Rizomático no es descentralizado.** Lo primero describe cómo se conectan y transforman los elementos; lo segundo, cómo se reparte el control técnico. Cabe una experiencia rizomática en un solo servidor, y una red P2P puede reproducir jerarquías.
2. **No se elimina toda estructura.** Categorías, reglas y tipos pueden existir siempre que ninguno se vuelva la única vía de acceso al conocimiento o a los demás.

## Principios convertidos en requisitos

Cada principio del rizoma se traduce en algo que el software debe hacer y en algo que nunca debe hacer.

| Principio | Idea (paráfrasis) | El software debe | El software no debe | Horizonte |
| --- | --- | --- | --- | --- |
| Conexión | Cualquier punto puede conectarse con cualquier otro | Permitir enlaces entre cualquier par de nodos, incluso entre enlaces; respuestas con varios padres | Exigir un canal o contenedor previo para conectar | H1 |
| Heterogeneidad | Se unen eslabones de naturaleza muy distinta | Tratar texto, audio, imagen, lugar, concepto, obra, persona y colectivo como nodos del mismo grafo; anclar a fragmentos | Limitar las relaciones a «amigo», «seguidor» o «miembro» | H1; anclas en audio y vídeo, H2 |
| Multiplicidad (n−1) | No hay sujeto ni objeto unificados; se escribe restando el Uno | Identidad por facetas; autoría plural; un contenido en muchos contextos sin duplicarse | Perfil soberano, contadores públicos, categorías excluyentes | H1 |
| Ruptura asignificante | Se rompe en cualquier punto y rebrota por otras líneas | Que cortar un enlace o cerrar un espacio no destruya lo demás; ramificar; exportar | Que todo dependa de una sola cadena de relaciones o de un único servidor | H1; resiliencia de red, H2 |
| Cartografía | El mapa es abierto, conectable, desmontable y modificable | Navegar como mapa con varias entradas; mapas propios y colectivos; trazas | Una página de inicio universal igual para todos | H1 |
| Calcomanía | El calco reproduce lo ya establecido | Recomendar desviando y diversificando | Devolver solo versiones de lo que ya consumiste | H1 |
| Meseta | Intensidad continua sin orientarse a un clímax | Sostener conversaciones sin picos; amplificación con techo | Trending, viralidad como objetivo, métricas de pico | H1 |
| Medio | El rizoma no empieza ni acaba: siempre está en el medio | Entrar desde cualquier nodo, enlace o mapa compartido | Obligar a pasar por un inicio para llegar a algo | H1 |
| Líneas de fuga | Trayectorias por donde una multiplicidad cambia de dirección | Bifurcar, recontextualizar, salir de la trayectoria dominante | Encerrar a la persona en su burbuja | H1 |

Las citas textuales y la paginación de *Mil mesetas* cambian según la edición; antes de citarlas en materiales públicos, verificarlas contra la edición que se use.

## Identidad: cuenta y facetas

No hay perfil soberano. La identidad se separa en una cuenta privada, que solo existe para la seguridad, y una o más facetas públicas, que son las que actúan en la red.

- **Cuenta (privada).** Credenciales, recuperación, límites anti-abuso y obligaciones legales. Nunca es visible ni enlazable.
- **Faceta (pública).** Es un nodo más del grafo, con nombre, entorno de conexiones y, en H2, clave propia. Una persona puede tener varias (lectora, investigadora, artista) y decide si las vincula en público, en privado o nunca.
- **Autoría plural.** Un contenido puede firmarse por varias facetas o por un agenciamiento.
- **Sin contadores públicos.** No se muestran seguidores, likes ni visualizaciones. La faceta muestra su entorno: qué toca y con qué tipos de nodos se cruza.
- **Seguir es un enlace más.** Se puede seguir a una faceta, pero también un concepto, un lugar o un mapa. No es la estructura central.
- **Límites por cuenta, no por faceta.** La multiplicidad no debe habilitar granjas de cuentas falsas.
- **H2.** Un par de claves Ed25519 por faceta, derivadas de una semilla de la cuenta; identificadores descentralizados (DID); facetas efímeras ligadas a un contexto.

Claves separadas no vuelven «no rastreables» a las facetas: la IP, los horarios y el estilo de escritura permiten correlacionarlas. La interfaz promete separación de contextos, nunca anonimato.

## Modelo de datos

El núcleo es un grafo en el que el enlace es un objeto de primera clase. Tiene autor, tipo, contexto y procedencia, y a su vez puede ser enlazado, comentado o cortado. Lo esencial es este modelo, no la marca de la base de datos.

| Entidad | Qué representa |
| --- | --- |
| Cuenta | Credenciales y seguridad; privada |
| Faceta | Identidad pública; es un nodo |
| Fragmento | Cualquier contenido: texto, imagen, audio, vídeo, enlace externo, código |
| Entidad | Concepto, lugar, obra o acontecimiento (lo que otras redes llaman «tema») |
| Enlace | Conexión entre dos nodos o enlaces, con tipo y procedencia; también es un nodo |
| Agenciamiento | Colectivo o comunidad; puede emerger de una zona densa del grafo y la gente decide si lo habita |
| Mapa | Selección de nodos y enlaces hecha por una faceta o un colectivo; una traza es un mapa generado al recorrer |
| Evento de moderación | Reporte, restricción, corte, retiro o apelación |

**Tipos de enlace: vocabulario base más etiqueta libre.** El vocabulario base: responde a, cita, contradice, se inspira en, expresa, me recuerda a, me ayudó a comprender, colabora con, ocurre en, incluye, deriva de, sigue. Cualquier enlace puede llevar además una etiqueta libre; las más usadas pueden proponerse al vocabulario base, una folksonomía que se sedimenta sin imponerse.

**Anclas finas.** Un enlace puede apuntar a una parte de un nodo: una frase, un rango de caracteres, un segundo de audio o una región de imagen. Se modelan con los selectores del estándar W3C Web Annotation (por ejemplo `TextQuoteSelector`, `TextPositionSelector` y `FragmentSelector`).

**Procedencia.** Recontextualizar no copia: crea un enlace «deriva de» al original. Si el original se retira, el derivado sigue y muestra «origen retirado».

**Contenido semiestructurado.** El contenido de cada nodo va en un campo JSON validado según su tipo. Es el término medio entre entidades rígidas y un hipergrafo sin esquema.

Esquema propuesto para PostgreSQL (H1):

```sql
-- Todo lo que existe en la red es un nodo, incluidos facetas y enlaces.
CREATE TABLE nodo (
  id          uuid PRIMARY KEY,
  tipo        text NOT NULL,   -- fragmento, faceta, entidad, enlace, agenciamiento, mapa
  contenido   jsonb NOT NULL DEFAULT '{}',   -- validado según el tipo
  hash        bytea,           -- hash del contenido: puente hacia IPFS/IPLD en H2
  visibilidad text NOT NULL DEFAULT 'publica',  -- publica, agenciamiento, privada
  estado      text NOT NULL DEFAULT 'activo',   -- activo, retirado, restringido
  firma       bytea,           -- H2: firma de la faceta autora
  creado      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cuenta (            -- privada: nunca se expone ni se enlaza
  id     uuid PRIMARY KEY,
  email  text UNIQUE NOT NULL,
  creado timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE faceta (
  id            uuid PRIMARY KEY REFERENCES nodo(id),
  cuenta_id     uuid NOT NULL REFERENCES cuenta(id),
  nombre        text NOT NULL,
  clave_publica bytea            -- H2
);

CREATE TABLE autoria (           -- autoría plural
  nodo_id   uuid REFERENCES nodo(id),
  faceta_id uuid REFERENCES faceta(id),
  PRIMARY KEY (nodo_id, faceta_id)
);

-- Un enlace también es un nodo: se puede enlazar, comentar o cortar.
CREATE TABLE enlace (
  id             uuid PRIMARY KEY REFERENCES nodo(id),
  origen         uuid NOT NULL REFERENCES nodo(id),
  destino        uuid NOT NULL REFERENCES nodo(id),
  tipo           text NOT NULL,          -- vocabulario base o 'libre'
  etiqueta_libre text,
  ancla_origen   jsonb,                  -- selector W3C Web Annotation
  ancla_destino  jsonb,
  contexto       uuid REFERENCES nodo(id),  -- agenciamiento o mapa donde nació
  consentimiento text NOT NULL DEFAULT 'no_requerido',  -- pendiente, aceptado, rechazado
  cortado        timestamptz             -- cortar no borra el nodo enlace
);
CREATE INDEX enlace_origen  ON enlace (origen)  WHERE cortado IS NULL;
CREATE INDEX enlace_destino ON enlace (destino) WHERE cortado IS NULL;

CREATE TABLE evento_moderacion (
  id       uuid PRIMARY KEY,
  objetivo uuid NOT NULL REFERENCES nodo(id),
  capa     text NOT NULL,   -- personal, agenciamiento, etiquetador, legal
  accion   text NOT NULL,   -- reporte, ocultar, restringir, retirar, apelacion
  motivo   text,
  actor    uuid,
  creado   timestamptz NOT NULL DEFAULT now()
);
```

Las consultas de vecindario se acotan a *k* saltos con CTE recursivas. Si se vuelven pesadas, se evalúa Apache AGE (Cypher sobre PostgreSQL) o una base de grafos dedicada como Neo4j o Memgraph.

## Navegación e interfaz

No hay feed ni página de inicio universal. Se entra por un umbral que ofrece varias puertas, o directamente por cualquier nodo, enlace o mapa compartido.

Cuatro modos de recorrer la red:

1. **Explorar el mapa.** Lienzo con zoom: seleccionar un nodo y recorrer sus relaciones.
2. **Seguir una línea.** Partir de una idea y encadenar conexiones aunque cada una cambie de tema; por ejemplo, de «¿qué es el deseo?» a una pieza musical, luego a una discusión de urbanismo y luego a un proyecto artístico.
3. **Buscar por relaciones.** No solo por palabra, también por vínculo: qué contradice esto, qué se inspiró en esto.
4. **Crear un mapa.** Seleccionar nodos propios y ajenos, conectarlos y publicar la cartografía, personal o colectiva.

| Pantalla | Pregunta que responde | Qué muestra |
| --- | --- | --- |
| Umbral | ¿Por dónde puedo comenzar? | Varias puertas: lo que tocaste la última vez, un nodo al azar, mapas recientes de otras facetas, agenciamientos activos. Nunca una lista infinita única |
| Mapa | ¿Qué relaciones hay aquí? | Grafo interactivo del vecindario a *k* saltos, con zoom y filtros por tipo de nodo y de enlace |
| Nodo | ¿Con qué puedo conectar esto? | El contenido y sus enlaces agrupados por tipo (respuestas, citas, contradicciones, derivados), con sus anclas |
| Taller de mapas | ¿Qué conexiones nuevas puedo producir? | Lienzo para componer cartografías personales o colectivas |
| Traza | ¿Por dónde pasé? | El recorrido de una sesión, guardado como mapa |

**Doble vista obligatoria.** Todo lo que se ve en el mapa existe también como lista navegable con teclado y lector de pantalla. En el móvil la lista es la vista por defecto y el mapa se abre por zonas pequeñas. El lienzo continuo («espacio liso») es la referencia estética, pero un grafo grande sin lista es inusable e inaccesible.

**Trazas.** El recorrido se registra solo en el dispositivo y la faceta decide si lo publica. Es la forma de publicación más propia del rizoma: no un enunciado, sino un camino.

## Descubrimiento y relevancia

El algoritmo es la pieza que más fácilmente re-centraliza una red: puede haber millones de caminos y seguir habiendo un centro si una sola regla decide cuáles se recorren. Por eso el descubrimiento se organiza en lentes que cada faceta elige, ve y ajusta, y ninguna optimiza el engagement global.

| Lente | Qué muestra | Activa por defecto |
| --- | --- | --- |
| Deriva | Paseos aleatorios con reinicio desde el nodo donde estás, con peso en contra de los hubs | Sí |
| Por conexiones | El vecindario de lo que estás explorando | Sí |
| Por diversidad | Nodos de otros tipos y de agenciamientos lejanos | No |
| Por afinidad | Lo cercano a intereses que la faceta declaró de forma explícita | No |
| Por mapas | Cartografías de otras facetas que pasan por aquí | No |
| Cronológico | Lo más reciente de lo que sigues, sin reordenar | No; nunca es la portada |
| Azar | Cualquier nodo de la red | No |

**Algoritmo de deriva (H1).**

1. Partir del nodo actual, no del perfil.
2. Saltar a un vecino con una probabilidad que crece con el peso del enlace y decrece con el grado del vecino (fórmula abajo); el exponente α castiga a los hubs.
3. Con probabilidad *r*, volver al punto de partida: controla qué tan lejos se va.
4. Bonificar los saltos que cambian de tipo de nodo o de agenciamiento.
5. Descartar lo que la faceta ya vio o silenció.

```latex
P(v \to u) = \frac{w(v,u)\,\deg(u)^{-\alpha}}{\sum_{x \in N(v)} w(v,x)\,\deg(x)^{-\alpha}}
```

**Relevancia local e intensiva.** No hay PageRank global ni ningún puntaje universal. La relevancia de un nodo siempre es relativa a una posición:

- **Resonancia local:** actividad reciente dentro de *k* saltos del punto donde estás.
- **Capacidad de transformación:** cuántos enlaces nuevos, de tipos distintos, ha generado. Un nodo que hace conectar cosas heterogéneas pesa más que uno que solo acumula reacciones.
- **Circulación:** cuántos recorridos distintos pasan por él, no cuántas veces se vio.

**Transparencia y control.** Cada sugerencia muestra por qué aparece: la ruta que llevó a ella. Hay tres perillas (cerca ↔ lejos, afinidad ↔ azar, peso contra hubs) y un control para apagar toda personalización.

## Líneas de fuga

Toda trayectoria debe poder cambiar de dirección sin destruir lo que deja atrás. La idea no es obligar a nadie a abandonar sus intereses, sino que esos intereses no se vuelvan límites rígidos.

| Capacidad | Qué hace | Detalle |
| --- | --- | --- |
| Ramificar | Abre una conversación nueva desde cualquier nodo o anclada a una frase | El original no cambia; queda un enlace en ambos sentidos |
| Recontextualizar | Lleva un contenido a otro contexto | Enlace «deriva de» con procedencia; el nuevo contexto tiene autonomía |
| Salir de la trayectoria | Salta a zonas lejanas de la red | Lentes de diversidad y azar; el sistema no te devuelve a tu burbuja |
| Bifurcar un espacio | Copia la estructura de un agenciamiento o mapa y sigue por otro lado | La salida natural cuando un espacio se vuelve jerárquico |
| Irse con lo propio | Exporta el subgrafo de una faceta | Formato abierto (JSON-LD); firmado en H2 |

Irse con lo propio no incluye contenido ajeno que fue retirado ni enlaces que otra persona cortó.

## Contra la re-arborización

Ninguna red se mantiene rizomática por sí sola. Las redes crecen por apego preferencial (quien tiene más conexiones recibe más), forman hubs y terminan comportándose como árboles; hay que contrarrestarlo de forma permanente.

- **Techo de amplificación.** La visibilidad que un nodo recibe por unidad de tiempo tiene un límite; pasado ese techo, sus apariciones en las lentes decaen.
- **Peso contra hubs.** El exponente α de la deriva.
- **Decaimiento temporal.** La visibilidad acumulada pierde peso con el tiempo.
- **Sin métricas públicas de popularidad.** Lo que no se ve no se persigue.
- **Detección de concentración.** Se mide la desigualdad del grado y del alcance (coeficiente de Gini) y la intermediación (*betweenness*) de los nodos que controlan el paso entre zonas.
- **Respuesta a la concentración.** Cuando un agenciamiento o una faceta se vuelve paso obligado, el sistema lo señala y facilita la bifurcación; no castiga.
- **Zonas poco visibles.** La lente de diversidad las favorece de forma explícita.

No se busca que todo tenga la misma visibilidad. Se evita que la visibilidad se vuelva, en silencio, el único criterio que decide qué relaciones son posibles.

## Moderación, seguridad y poder

La apertura del rizoma no puede convertirse en licencia para dominar a otros. El propio texto advierte que los rizomas también producen jerarquías, déspotas y microfascismos. Por eso la moderación funciona en cuatro capas, de la más local a la más general, y solo la última es central.

| Capa | Quién decide | Herramientas | Horizonte |
| --- | --- | --- | --- |
| Personal | La faceta | Silenciar, filtrar, bloquear (cortar toda arista hacia ti), salir de un espacio | H1 |
| Agenciamiento | El colectivo, con reglas propias publicadas | Normas, moderación con roles rotativos, expulsión del espacio (no de la red) | H1 |
| Etiquetadores | Servicios de etiquetado que cada faceta elige suscribir | Etiquetas (spam, contenido sensible, desinformación); cada quien decide si ocultan, avisan o no hacen nada | H2; en H1, un etiquetador propio |
| Piso legal | Quien opera el servicio | Retiro de contenido ilegal (abuso sexual infantil, amenazas, órdenes judiciales) y atención a requerimientos de autoridades | H1, no negociable |

La ausencia de «baneo jerárquico» que pedía la propuesta radical se respeta en las tres primeras capas. La cuarta existe porque quien opera servidores o distribuye un cliente tiene obligaciones legales, también en P2P.

**Consentimiento.** Enlazar contenido es libre. Un enlace hacia una faceta (una persona) queda pendiente hasta que ella lo acepte, y mientras tanto solo lo ve quien lo creó. Cualquier faceta puede cortar cualquier enlace que la toque.

**Anti-abuso.** Límites de ritmo por cuenta, detección de enlazado masivo (spam de aristas) y de redes de facetas coordinadas.

**Borrado y privacidad.**

- H1: borrar es borrar, de la base de datos y de las copias de seguridad en un plazo publicado. Los enlaces ajenos hacia lo borrado quedan como «origen retirado».
- H2: en un sistema distribuido no se puede garantizar que desaparezcan todas las copias. La interfaz lo advierte antes de publicar y ofrece contenido efímero.
- Se cumple la normativa de datos personales aplicable: en Colombia, la Ley 1581 de 2012 (habeas data); el RGPD si hay usuarios en la Unión Europea.

**Contra los microfascismos.** Las reglas de cada agenciamiento son públicas, la salida y la bifurcación siempre son posibles, y las etiquetas y los algoritmos son auditables. Una arquitectura descentralizada no garantiza por sí sola un reparto justo del poder.

## Arquitectura en dos horizontes

El MVP es un monolito modular sobre PostgreSQL. Lo que hará posible el horizonte distribuido (identificadores, firmas, exportación) se decide desde el primer día.

&#91;embedded content: arquitectura · H1 y horizonte distribuido\]

El módulo de grafo es el corazón y no cambia entre horizontes; en H2 se reemplazan el almacenamiento, la red y la identidad.

**H1 · MVP.**

- Cliente web adaptable (PWA), con sigma.js o Cytoscape.js para el mapa.
- Backend: un monolito dividido en módulos (identidad, grafo, contenido, descubrimiento, moderación, exportación). Se separan en servicios solo si el crecimiento lo exige.
- PostgreSQL para nodos, enlaces y búsqueda de texto completo; Apache AGE si las consultas de grafo lo piden.
- Almacenamiento de objetos compatible con S3 para la multimedia.
- Cola de trabajos para la deriva precalculada y las métricas de concentración.

**Puentes desde el día uno.**

- Cada nodo guarda el hash de su contenido, para mapearlo después a direcciones IPFS/IPLD.
- Fragmentos y enlaces pueden firmarse con la clave de su faceta (columna `firma`).
- La exportación usa JSON-LD, compatible con ActivityStreams donde sea posible.
- El cliente no asume un único servidor: la dirección del backend es configurable.

**H2 · Opciones a evaluar.**

| Pieza | Opciones | Encaje con el rizoma |
| --- | --- | --- |
| Federación | ActivityPub | Ecosistema grande; modelo centrado en el actor y la instancia, más arborescente |
| Protocolo social | AT Protocol | Moderación componible por etiquetadores; identidad portable |
| Protocolo social | Nostr | Claves como identidad y relays intercambiables; encaja con las facetas |
| Red entre pares | libp2p | Comunicación sin servidor central |
| Almacenamiento | IPFS / IPLD | Direccionamiento por contenido: el mismo nodo vive en muchos lugares |
| Sincronización | CRDT (Automerge, Yjs); bases ya armadas como OrbitDB o GunDB | Fragmentos que se desconectan y se reencuentran sin un estado único |
| Identidad | DID y Ed25519 | Una clave por faceta |

Antes de elegir, revisar el estado de mantenimiento de cada proyecto: varias de estas herramientas cambian rápido y algunas tienen comunidades pequeñas.

## Requisitos

Veintiún requisitos funcionales: diecinueve entran en H1 (RF-04 completa en H2 sus anclas de audio, vídeo e imagen), RF-18 arranca en H1 en versión reducida y RF-21 define el horizonte distribuido.

| ID | Requisito funcional | Horizonte |
| --- | --- | --- |
| RF-01 | Crear una cuenta privada y una o más facetas públicas; vincularlas o no | H1 |
| RF-02 | Publicar fragmentos de distintos tipos: texto, imagen, audio, vídeo, enlace externo, lugar, concepto | H1 |
| RF-03 | Enlazar cualquier nodo con cualquier otro, incluidos los enlaces, con tipo del vocabulario base o etiqueta libre | H1 |
| RF-04 | Anclar un enlace a una parte de un nodo: frase o rango de texto (H1); segmento de audio o vídeo, región de imagen (H2) | H1 / H2 |
| RF-05 | Responder a varios nodos a la vez: la conversación es un grafo | H1 |
| RF-06 | Hacer que un fragmento participe en varios agenciamientos y mapas sin duplicarse | H1 |
| RF-07 | Ramificar una conversación y recontextualizar un contenido conservando su procedencia | H1 |
| RF-08 | Crear, editar, publicar y bifurcar mapas personales o colectivos | H1 |
| RF-09 | Registrar la traza de un recorrido en el dispositivo y publicarla como mapa si la faceta lo decide | H1 |
| RF-10 | Entrar por el umbral o directamente por cualquier nodo, enlace o mapa compartido | H1 |
| RF-11 | Ver cualquier vecindario como mapa y como lista accesible equivalente | H1 |
| RF-12 | Elegir y combinar lentes; ajustar cercanía, azar y peso contra hubs; apagar la personalización | H1 |
| RF-13 | Ver por qué se sugiere cada nodo: la ruta que llevó a él | H1 |
| RF-14 | Buscar por texto y por tipo de relación | H1 |
| RF-15 | Silenciar, filtrar, bloquear, reportar y abandonar espacios | H1 |
| RF-16 | Aceptar o rechazar enlaces que apuntan a una faceta propia | H1 |
| RF-17 | Publicar las reglas de un agenciamiento y moderarlo con roles rotativos | H1 |
| RF-18 | Suscribirse a etiquetadores de moderación y decidir qué hace cada etiqueta | H2; en H1, un etiquetador propio |
| RF-19 | Exportar el subgrafo de una faceta en JSON-LD y eliminar los datos propios | H1 |
| RF-20 | Descubrir contenido de otros agenciamientos sin pertenecer a ellos | H1 |
| RF-21 | Federar o sincronizar en P2P, con identidad por claves y contenido direccionado por hash | H2 |

**Requisitos no funcionales.**

- **Seguridad y datos personales:** cifrado en tránsito y en reposo; cumplimiento de la normativa aplicable.
- **Rendimiento:** consultas de vecindario acotadas a *k* saltos y vecindarios frecuentes precalculados. Objetivo propuesto: vecindario a 2 saltos en menos de 300 ms en el percentil 95.
- **Accesibilidad:** WCAG 2.2 nivel AA; recorrido completo con teclado y lector de pantalla.
- **Adaptable:** móvil y escritorio, con la lista como vista primaria en pantallas pequeñas.
- **Continuidad:** copias de seguridad, recuperación ante fallos y plazos de borrado publicados.
- **Escalabilidad gradual:** sin complejidad técnica antes de necesitarla.
- **Anti-abuso:** límites por cuenta, detección de spam de aristas y de manipulación coordinada.

**Restricciones de diseño (lo que nunca se hace).**

- Ningún contador público de seguidores, likes o visualizaciones.
- Ningún feed único como portada.
- Ninguna optimización por engagement global.
- Ninguna publicidad basada en captar atención: exige centralizar la atención y contradice el diseño. Financiación coherente: cooperativa, suscripción o autohospedaje.

## Métricas de salud del rizoma

El éxito no se mide por usuarios, tiempo en la app ni reacciones. Se mide si el diseño favorece la multiplicidad, la exploración y el reparto del poder.

| Métrica | Qué indica | Señal de alarma |
| --- | --- | --- |
| Enlaces creados por las personas, por fragmento | Conectividad producida, no consumida | Casi nadie enlaza; solo se lee |
| Diversidad de tipos en los enlaces nuevos | Heterogeneidad | Los enlaces nuevos se concentran en un solo tipo |
| Recorridos distintos desde un mismo nodo | Multiplicidad de entradas y salidas | Todos los recorridos convergen en los mismos nodos |
| Saltos fuera del agenciamiento habitual | Líneas de fuga | Las facetas no salen de su espacio |
| Mapas creados sin partir de una sugerencia | Cartografía autónoma | Los mapas solo replican recomendaciones |
| Gini del alcance y del grado | Concentración de visibilidad | Sube de forma sostenida |
| Intermediación máxima | Pasos obligados entre zonas | Un nodo controla el paso entre zonas grandes |
| Uso de lentes y controles de privacidad | Control real de las personas sobre sus recorridos | Casi todo el mundo usa la configuración por defecto |

Ninguna métrica prueba por sí sola que la red sea rizomática; juntas indican si las decisiones de diseño van en esa dirección.

## Hoja de ruta

Seis fases, cada una con una condición para pasar a la siguiente. La seguridad mínima no espera al final: nadie externo entra antes de la fase 2.

&#91;embedded content: hoja de ruta · 6 fases y su condición de paso\]

La columna derecha es la condición de paso de cada fase; la fase 2 está resaltada porque es la que abre la red a usuarios externos.

- **Desde el día uno**, el modelo de datos admite conexiones múltiples y guarda hash y firma, aunque H2 llegue mucho después.
- **Stack sugerido para H1:** aplicación web adaptable, backend modular, PostgreSQL para datos y relaciones, almacenamiento de objetos para la multimedia.
- **La fase 6 es opcional.** Se emprende solo si el uso real muestra que la dependencia de un servidor es un problema para la comunidad.

## Registro de decisiones

Donde la propuesta pragmática y la radical chocaban, esta especificación tomó una posición; la propuesta intermedia sirvió casi siempre de puente.

| Tema | Propuesta pragmática | Propuesta radical | Decisión |
| --- | --- | --- | --- |
| Infraestructura | Monolito modular y PostgreSQL | P2P puro, sin servidor ni autoridad raíz | H1 monolito; H2 distribuido, con puentes desde el día uno. Primero se prueba la interacción, luego se paga la complejidad |
| Esquema de datos | Entidades fijas, relaciones tipificadas | Hipergrafo sin esquema | Todo es nodo y el enlace es un nodo; contenido JSON validado por tipo; vocabulario base más etiquetas libres |
| Identidad | Perfil con varias formas de participar | Sin perfil; claves efímeras | Cuenta privada y facetas públicas; claves por faceta en H2; nunca se promete anonimato |
| Portada | Pantalla «Explorar» con varios recorridos | Sin inicio; entrada por cualquier coordenada | Umbral con varias puertas, nunca un feed único; entrada directa por cualquier nodo |
| Orden cronológico | Un modo más | Rechazado por ser un calco | Lente opcional; nunca la portada |
| Relevancia | Varios modos, transparencia | Intensiva, sin PageRank | Relativa a la posición; deriva con peso contra hubs; cada sugerencia explicada |
| Moderación | Herramientas explícitas de moderación | Sin baneo; solo filtros locales | Cuatro capas; solo el piso legal es central y no es negociable |
| Borrado | Respetar la eliminación | Resiliencia ante la censura | H1 borrado real; H2 advertencia explícita y contenido efímero |
| Interfaz | Mapa y lista | Lienzo liso, sin scroll | Lienzo como referencia; la lista es obligatoria por accesibilidad y móvil |
| Seguridad en la hoja de ruta | Al final (fase 5) | — | El bloqueo y el piso legal son condición para abrir a usuarios externos (fase 2) |
