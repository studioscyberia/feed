# Arquitectura

Fuente única de la arquitectura del sistema: la v1, la fase de red y lo posterior. Reemplaza a `arquitectura-v1.md`. La escribió Fable el 11 de noviembre de 2026 (paso 5 de `prompt-plan-fable.md`) a partir de las decisiones D01–D83.

El estado de cada decisión está en `../decisiones.md`. Si este documento choca con una decisión, vale la decisión y el choque se lleva al usuario.

## Cómo leer

| Orden | Documento | Qué contiene |
|---|---|---|
| 1 | Este archivo | La idea en una página, el glosario, la carpeta del perfil y el stack |
| 2 | `01-contexto-y-componentes.md` | Contexto, contenedores y componentes del núcleo (modelo C4), con responsabilidad, datos, interfaces y modos de falla de cada uno |
| 3 | `contratos/*.ts` | Los contratos como tipos TypeScript: nueve archivos. Compilan en modo estricto |
| 4 | `02-flujos.md` | Los flujos clave como diagramas de secuencia |
| 5 | `03-amenazas.md` | Modelo de amenazas |
| 6 | `04-evolucion.md` | Cómo llega cada pieza a la fase de red sin reescritura, y lo posterior |
| 7 | `adr/` | Un registro por cada elección significativa: opciones, decisión, efectos y pruebas de `principios.md` que pasó |

**Modelo C4.** Es una forma de dibujar un sistema en niveles de detalle: el *contexto* (el sistema y lo que lo rodea), los *contenedores* (los programas que lo forman) y los *componentes* (las piezas dentro de un programa).

**ADR.** Registro de decisión de arquitectura: una nota corta que dice qué se eligió, entre qué opciones y por qué.

## La arquitectura en una página

1. **El perfil es un objeto que la persona lleva** (D62). Es una carpeta de archivos legibles: su territorio, su feed, su mundo y su llave cifrada. Empacada en un archivo se llama *maleta*.
2. **La app es una puerta.** Una instancia de la app no guarda nada de nadie. La persona abre su perfil, trabaja y cierra. Cada persona despliega su propia instancia (D63).
3. **Tres contratos sostienen todo lo demás:**
   - **Datos** (`contratos/datos.ts`): nodos, enlaces, anclas, procedencia y pruebas. Dos capas: sedimento que caduca y territorio que dura (D60).
   - **Almacén** (`contratos/perfil.ts`): un árbol de archivos con capacidades. Cualquier cosa que guarde archivos puede ser un almacén (D59).
   - **Transporte** (`contratos/recoleccion.ts`): quién hace cada petición a la red. Así la misma recolección corre en la app, en el equipo y en una tarea programada (D58).
4. **El núcleo es puro.** Plegar el feed, planificar una sincronización, derivar el diseño de una marca, calcular el aprendizaje: son funciones sin efectos, iguales en el navegador y fuera de él. Los efectos viven en los adaptadores.
5. **Solo la persona actúa.** Firmar, publicar o enviar exige haber entrado al perfil con la frase. El recolector, la IA, los plugins y los espejos nunca tienen la llave (D62, D47).
6. **Lo público es una carpeta estática** (D26) que además lleva los datos firmados: con eso los mundos se leen entre sí sin servidor (red cero, D68).

```mermaid
flowchart LR
  P[(Perfil portátil<br>carpeta o maleta)]
  A[App: la puerta]
  R[Recolector]
  W[(Web: fuentes y otros mundos)]
  H[(Hosting estático)]
  E[(Espejos)]
  P <-->|abrir, guardar| A
  A -->|publica firmado| H
  A <-->|sincroniza| E
  R -->|deja sedimento| E
  W --> R
  W --> A
  H -->|red cero| W
```

## Lo que añadió la consolidación

El 12 de noviembre de 2026 el proyecto pasó a ser para todo el mundo (D84). Seis cosas cambian en la arquitectura; cada una tiene su ADR.

| Qué | En una línea | ADR |
|---|---|---|
| Varias puertas | El mismo perfil se abre con un archivo, una app, una instancia propia o una puerta comunitaria. Ninguna guarda nada | 0021 |
| El formato es el producto | La persona crea su mundo, con o sin su IA, siguiendo un kit público. El perfil es modular: el núcleo es el mundo. Todo lo que viene de fuera pasa una revisión de entrada | 0022 |
| Sobres, anillos y posadas | Nodos firmados que viajan por cualquier canal; mundos que se descubren por sus vecinos; lugares comunes cuidados por alguien | 0023 |
| Cifrado estándar y maleta en dos | Lo sellado se abre con herramientas ajenas; guardar es rápido aunque haya muchas fotos | 0024 |
| Superficies e intenciones | El núcleo no sabe de pantallas: web, móvil y lo que venga piden lo mismo | 0025 |
| Seguridad como método | Recorridos, pruebas hostiles, cadena de suministro, registro de salidas y revisión externa | 0026 |

La composición completa (los diez elementos de un ritornelo y la escalera de pasos entre mundos) está en `../consolidacion.md`, sección 4.

## Glosario: términos del proyecto y nombres en código

Los documentos y la interfaz usan el término en español. El código y los archivos de datos usan el nombre en inglés (D16).

| Término | En código | Qué es |
|---|---|---|
| Perfil | `Profile` | La carpeta que contiene todo lo de una persona |
| Maleta | `Bundle` | El perfil empacado en un archivo `.mundo` |
| Maleta sellada | sealed `Bundle` | La maleta cifrada con la frase |
| Llavero | `Keyring` | El archivo con la semilla y los secretos cifrados |
| Semilla | seed | El secreto raíz; también existe como 24 palabras |
| Frase | `Passphrase` | Lo que la persona escribe para abrir el llavero |
| Faceta | `Facet` | Una identidad pública de la persona |
| Firmante | `Signer` | Lo que puede firmar; solo existe con el perfil abierto y la frase |
| Prueba | `Proof` | Una firma, con su algoritmo y su llave |
| Almacén | `Store` | Cualquier cosa que guarde el árbol de archivos |
| Espejo | mirror | Un almacén que guarda una copia del perfil |
| Copia de trabajo | working copy | El perfil dentro del navegador mientras se usa |
| Territorio | territory | Los nodos durables |
| Sedimento | sediment | Lo recolectado, que caduca |
| Humus | humus | Archivo frío de lo que caducó |
| Retener | retain | Pasar un ítem del sedimento al territorio |
| Nodo, enlace, ancla | `Node`, `Link`, `Selector` | Las piezas del grafo |
| Procedencia | `Provenance` | Por dónde llegó algo |
| Fuente | `Source` | De dónde se recolecta |
| Conector | `Connector` | Lo que convierte una fuente en ítems |
| Transporte | `Transport` | Quién hace la petición |
| Recolector | `Collector` | El programa que recorre las fuentes |
| Lente | `Lens` | Una función que propone entradas con su porqué |
| Receta | `Recipe` | Una combinación visible de lentes |
| Plegar | `fold` | Ordenar: producir una edición |
| Edición | `Edition` | El resultado de plegar; un objeto que se puede retener |
| Acto | `Act` | Un gesto explícito de la persona |
| Aspecto | `Aspect` | Aquello sobre lo que se dice "más / menos" |
| Vista previa de consecuencias | `Preview` | La diferencia entre dos ediciones |
| Mundo | world | El sitio propio: HTML, CSS, JS y datos |
| Marca | `Mark` | La materia con la que nace el mundo |
| Puente | bridge, `WorldApi` | Lo único que el código del mundo ve de la app |
| Cáscara | shell | La página pública que envuelve al mundo en una caja aislada |
| Publicador | `Publisher` | Lo que genera la carpeta pública |
| Sugerencia | `Suggestion` | Lo que propone la IA |
| Hacer, taller | `Make`, `Workshop` | Lo que la persona hace; el modo en que el feed calla |
| Red cero | `static` network | Mundos que se leen por su carpeta estática |
| Convergencia | `Convergence` | Lo que citan varios mundos seguidos |
| Puerta | `Door` | El programa con que se entra: un archivo, una app o una página. No guarda nada |
| Huella | build hash | El hash de una versión de la app, para comprobar que una puerta es la que dice ser |
| Módulo | `ModuleId` | Una parte del perfil que se añade al unirse: feed, pasos, resguardo |
| Kit | `kit/` | El formato explicado y el texto con que cualquier IA ayuda a crear un mundo |
| Mundo en un texto | `text-bundle` | Un mundo entero en un solo documento, para copiar y pegar |
| Revisión de entrada | `EntryReview` | Lo que la puerta comprueba de un perfil que no creó |
| Sobre | `Envelope` | Nodos firmados que viajan por cualquier canal |
| Huésped | guest mark | Quien deja una marca en un mundo ajeno, por sobre |
| Anillo | `Ring` | Una lista compartida de mundos |
| Posada | `Ring` con `hosts` | Un anillo cuyo cuidador además aloja los mundos |
| Vecindario | `Neighbor` | Los mundos que siguen tus vecinos |
| Perilla | `Knob` | Lo que una plantilla deja ajustar sin código |
| Superficie | `Surface` | Un aparato con su forma de mostrar y de recibir |
| Intención | `Intent` | Lo que una persona pide, sin decir cómo se muestra |
| Forma breve | `Brief` | Título, una línea y un porqué |
| Hoja de rescate | `RescueSheet` | La página impresa con las 24 palabras |
| Registro de salidas | `OutboundEntry` | Lo que la app pidió a la red |

## La carpeta del perfil

```
<perfil>/
  profile.json           manifiesto: versión de esquema, espejos, caducidades
  keyring.json           llavero: semilla y secretos cifrados, facetas
  AGENTS.md              instrucciones para agentes externos que trabajen sobre el perfil
  vocabulary/            vocabulario local y tipos de enlace (dato editable, D71)
  territory/
    nodes/<aa>/<uuid>.md|.json   un archivo por nodo durable
    media/<hash>.<ext>           copias locales de medios
  sediment/<fuente>/<AAAA-MM-DD>.jsonl   lo recolectado; caduca
  humus/<AAAA>.jsonl     lo que caducó; fuera del índice
  feed/
    sources/  recipes/   fuentes y recetas (son nodos)
    acts/<AAAA-MM>.jsonl actos explícitos
    state/               estado volátil de cada fuente
  world/
    world.json           manifiesto del mundo: marca, diseño, zonas
    current/             el código vigente del mundo
    versions/<hash>/     instantáneas (bitácora, D81)
    templates/           plantillas (dato editable)
  suggestions/           lo que la IA propone; nunca entra solo al territorio
  plugins/grants.json    permisos concedidos
  .rz/                   estado local del equipo: índice, bases de sincronización. No viaja.
```

**JSONL** es un archivo de texto con un objeto JSON por línea. Se usa donde hay muchas entradas pequeñas que solo se añaden: unir dos copias es unir sus líneas.

Punto por confirmar con el uso: los nombres de carpetas van en inglés, como las claves de los datos; la extensión de la maleta es `.mundo` (D83). Cambiar los nombres de carpeta antes de M0 es barato; después exige una migración.

## Stack aprobado

Aprobado por el usuario el 2026-11-11. Cada fila tiene su ADR.

| Pieza | Elección | ADR |
|---|---|---|
| Lenguaje | TypeScript estricto en todo (D14) | 0018 |
| Repositorio | Un solo repositorio con paquetes, gestionado con pnpm 11, con una semana de espera para versiones nuevas | 0018, 0026 |
| Interfaz | Svelte 5 con Vite; aplicación de una sola página | 0015 |
| Funcionamiento sin conexión | *Service worker* escrito a mano, sin actualización automática | 0014 |
| Textos de interfaz | Catálogos por idioma; español primero, inglés al cerrar cada hito | 0015 |
| Índice local | En memoria, con búsqueda BM25 (MiniSearch) e instantánea | 0010 |
| Validación de datos | Zod, con exportación a JSON Schema | 0004 |
| Canonicalización y hash | JCS (RFC 8785) y SHA-256 | 0003 |
| Firmas | Ed25519 con WebCrypto; bibliotecas `noble` y `scure` para lo que el navegador no trae | 0003, 0005 |
| Cifrado del llavero y sellado | Formato age, con la biblioteca `typage` fijada a una versión | 0024 |
| Maleta | ZIP (biblioteca `fflate`), extensión `.mundo`, en una parte principal y paquetes de medios | 0006, 0024 |
| Almacenes | Memoria, OPFS, carpeta local, sistema de archivos de Node, API de GitHub, maleta | 0001 |
| Recolección | Paquete portátil; orden de terminal en Node; tarea programada por hora | 0007 |
| Feeds | Análisis de RSS, Atom y JSON Feed con un analizador XML ligero | 0007 |
| Texto legible | Readability para extraer; conversión a Markdown; saneado estricto de HTML | 0007 |
| Palabras clave y relevancia | YAKE y BM25 | 0020 |
| Extensión | WXT, para Chromium y Firefox | 0016 |
| Editor de código | CodeMirror 6 | 0011 |
| IA | En la 1.0, fuera de la app: el kit para tu IA. Dentro de la app, desde la 1.1: llamadas directas, sin SDK | 0022, 0013 |
| Pruebas | Vitest (unitarias, doradas, de propiedades) y Playwright (extremo a extremo y accesibilidad) | 0018 |
| Estilo | ESLint y Prettier | 0018 |
| Integración continua | GitHub Actions en el repositorio público; todo corre también en local | 0018 |

La primera tarea del plan verifica versiones vigentes y licencias antes de instalar nada.
