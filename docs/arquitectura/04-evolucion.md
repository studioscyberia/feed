# Evolución: de la v1 a la red y a lo posterior

Cómo llega cada pieza a la fase de red sin reescritura. La regla general: **la red se añade como adaptadores y capacidades nuevas sobre contratos que ya existen**.

## Las fases

| Fase | Qué es | Estado |
|---|---|---|
| v1 | Herramienta personal con perfil portátil, feed, mundo publicado y red cero. Hitos M0 a M4 | Planificada en `../plan/` |
| Fase de red | Avisos, respuestas que llegan, mensajes, tres niveles de vínculo, grupos y moderación | Planificada hasta sus prototipos y sus criterios de decisión |
| Lo posterior | App de escritorio y móvil, SDK público de plugins, taller de mapas, metabuscador, agente activo de captura, recuperación social | Enumerado; se planifica al llegar |

## Qué cambia y qué no, pieza por pieza

| Pieza | En la v1 | En la fase de red | Qué lo hace posible sin reescribir |
|---|---|---|---|
| **Modelo de datos** | Nodos y enlaces en archivos; un escritor | Los mismos nodos viajan por la red | El identificador no nombra al proveedor. El hash y las pruebas ya existen. Los campos desconocidos se conservan: una versión vieja no destruye lo que escribe una nueva |
| **Firma** | Ed25519, al cruzar la membrana | Se añaden pruebas de otros algoritmos si la red elegida los pide (Nostr usa otra curva) | `proofs` es una lista con el algoritmo declarado en cada prueba (ADR 0003) |
| **Identidad** | Semilla, facetas derivadas, documento de identidad publicado | Recuperación social; llaves por dispositivo si hacen falta; retiro de facetas que la red propaga | La derivación desde la semilla admite más ramas. El documento de identidad ya tiene retiro y sucesión |
| **Almacén** | Árbol de archivos; un escritor por perfil | Varios dispositivos a la vez; quizá un almacén que sincroniza solo (Willow, X02) | Es un adaptador más. `PlanSync` ya une líneas y conserva versiones en conflicto |
| **Edición simultánea** | No existe | Mapas y espacios de grupo editados por varias personas (X04) | Un mapa colectivo será un tipo de nodo nuevo con su propio formato; no cambia los demás |
| **Visibilidad** | Privado, público o zona | Niveles de vínculo: multitud, huéspedes, vínculos (D29) | `Visibility` ya admite zonas con nombre. Los niveles serán zonas con una lista de quién entra. Hará falta cifrar para un grupo: es trabajo nuevo, no reescritura |
| **Recolección** | Fuentes y transportes | Lo que llega de la red es una fuente más | `NetworkAdapter.read` produce nodos verificados que entran como sedimento, igual que hoy la red cero |
| **Feed y lentes** | Lentes puras sobre sedimento y territorio | Lente cartográfica completa; lentes que usan la red de confianza | Una lente nueva es una función más. Las convergencias ya son la primera |
| **Respuestas** | Un enlace en mi mundo hacia un nodo ajeno; el otro lo ve si me sigue | El otro recibe un aviso; puede aceptar o rechazar enlaces que lo tocan (D52) | El enlace ya es un nodo firmado con estado. `NetworkAdapter.send` e `inbox` están en el contrato como capacidades |
| **Mensajes** | No existen | Mensajes entre perfiles con bandeja de solicitudes (D52) | Capacidad `direct` del adaptador de red. Exige cifrado entre personas: se decide con el prototipo |
| **Moderación** | Silenciar aspectos y fuentes | Filtros, listas compartidas, etiquetadores elegidos, asambleas (D53) | Una etiqueta de moderación es un enlace firmado de un etiquetador hacia un nodo. Una lista compartida es un mapa. El modelo ya lo expresa |
| **Mundo** | Carpeta estática con cáscara | Huéspedes que dejan marcas (D29) | Las marcas de huéspedes serán nodos firmados por ellos que el dueño decide publicar. El publicador ya trabaja con nodos firmados por varias facetas |
| **Publicación** | Carpeta estática en un hosting | La misma, más un canal de red | El publicador no cambia. El adaptador de red publica los mismos nodos firmados |
| **IA** | Sugerencias | Igual. La IA no gana permisos con la red | — |
| **Plugins** | API interna con manifiesto | SDK público tras dos plugins reales (D67) | Los módulos de fábrica ya usan la misma API y declaran manifiesto |
| **Instancia** | Web, desplegada por cada persona | Además, app de escritorio si el prototipo X06 pasa | El núcleo no depende del navegador: ya corre en Node para el recolector |

## Lo que la fase de red sí obliga a diseñar de nuevo

No es reescritura, pero es trabajo que hoy no existe. Cada punto entra al plan como prototipo.

1. **Cifrado para grupos.** Compartir algo con "mis vínculos" exige una llave de grupo y qué pasa cuando alguien sale. Candidatos: el esquema de mensajes cifrados del adaptador elegido, o MLS. Depende de X01 y X02.
2. **Borrado en la red.** En un sistema distribuido no se garantiza que una copia desaparezca. La interfaz lo advertirá antes de enviar; Willow ofrece borrado real entre quienes cooperan (X02).
3. **Contra el abuso.** Sin cuentas no hay límite por cuenta. Bandeja de solicitudes, red de confianza y trabajo de moderación (D53).
4. **Piso legal** (D54, A02). Quién responde cuando un mundo aloja marcas de huéspedes.
5. **Gobierno de la filosofía** (D09): proceso público y versionado.

## Orden de los prototipos de red

Según D27: sin centro obligatorio, relevos intercambiables.

| Orden | Prototipo | Pregunta que responde | Criterio para seguir |
|---|---|---|---|
| 0 | Red cero (D68, en la v1) | ¿Sirve el formato público para que dos mundos se lean? | Dos mundos reales se siguen durante un mes sin tocar el formato |
| 1 | Nostr (X01) | ¿Se pueden enviar avisos y mensajes desde la app web sin servidor propio? | Una respuesta llega a quien no te sigue, por dos relevos, y el nodo se traduce sin pérdida |
| 2 | Willow e Iroh (X02) | ¿Se puede sincronizar lo privado entre dispositivos y vínculos sin proveedor? | Existe una implementación para navegador mantenida, y un territorio se sincroniza entre dos equipos |
| 3 | AT Protocol (X03) | ¿Sirve como fuente y como espejo de lo público? | Leer y publicar desde la app; nunca como base |
| 4 | Automerge (X04) | ¿Hace falta edición simultánea para los mapas colectivos? | Dos personas editan un mapa y el resultado se guarda como archivos legibles |

Puede ganar más de uno: el contrato admite varios adaptadores de red a la vez, cada uno con sus capacidades.

## Migraciones

Toda evolución del formato pasa por el mismo camino (ADR 0004):

1. Sube la versión de esquema.
2. Se escribe una migración pura de la versión anterior a la nueva, con sus archivos dorados.
3. La app lee versiones anteriores migrando al vuelo y escribe siempre la vigente.
4. Una app vieja que encuentra una versión más nueva **no escribe**: abre en solo lectura y lo dice.
5. "Migrar el perfil" es un acto de la persona, con resguardo previo.
