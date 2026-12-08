# ADR 0028: Lectura de páginas sin feed

- **Estado:** Propuesto (2026-12-01). Amplía el ADR 0007; no lo reemplaza. El alcance (capas 1 a 3) lo decidió el usuario; el diseño interno lo propone Claude.
- **Decisiones:** D115, D116. Se apoya en D112 (plazo de 5 s en un hilo aparte) y D113.
- **Contrato:** ninguno cambia. Un conector nuevo (`page-auto`), un campo opcional del resultado (`discoveredKind`) y un campo en `extra` de los ítems (`via`).

## Contexto

El usuario quiere pasarle un sitio a la app y que traiga su contenido sin más. Muchos sitios no publican un feed. Para ellos el proyecto tenía solo las recetas (D112): JSON con selectores CSS que una persona escribe a mano, una por sitio. Eso sirve a quien sabe escribirlas, no al gesto «pega la dirección».

## Las capas

Una propuesta previa ordenaba la lectura en capas, de la más fiable y barata a la más frágil. Este ADR cubre las tres primeras:

| Capa | Qué hace | Dónde |
|---|---|---|
| 1. Feeds nativos | Busca un feed RSS, Atom o JSON Feed: el que la página anuncia en `<link rel="alternate">`, la API de WordPress y rutas típicas (`/feed`, `/rss`…), estas últimas solo si robots.txt lo permite. **Ya existía.** | `feed-xml.ts`, `wp-json.ts` |
| 2. Datos estructurados | Lee lo que la página ya trae escrito para las máquinas. | `page-structured.ts` |
| 3. Lectura genérica | Detecta un listado de entradas por su forma o, si la página es un solo artículo, extrae su texto. | `page-listing.ts`, `page-article.ts` |

Quedan fuera (capas 4 en adelante): recetas por sitio generadas, IA y navegador sin interfaz. (La primera de ellas, la receta generada al señalar una entrada, es el ADR 0030.)

### Conceptos nuevos, con su efecto práctico

- **JSON-LD.** Un bloque `<script type="application/ld+json">` con un objeto de schema.org: «esto es un `NewsArticle`, con este `headline`, esta `datePublished` y este `author`». *Efecto:* cuando existe es la fuente más fiable de título, fecha, autor e imagen, y no depende del diseño de la página.
- **Microdatos.** Lo mismo, pero escrito como atributos (`itemscope`, `itemtype`, `itemprop`) dentro del HTML visible. Es lo que usaban los temas viejos de Blogger o Drupal. *Efecto:* cubre sitios antiguos que no tienen JSON-LD.
- **Open Graph.** Etiquetas `<meta property="og:…">` que las redes sociales leen para mostrar una vista previa. Describen *la página misma*, no una lista. *Efecto:* sirve para saber si una página es un artículo y con qué título, fecha e imagen, y para ponerle nombre al sitio; no crea entradas si la página dice ser un «website».
- **Heurística.** Una regla práctica que suele acertar pero no lo garantiza. La capa 3 lo es: puede equivocarse. *Efecto:* por eso cada ítem dice de qué capa salió y la lista de fuentes avisa de que no hay feed.
- **Estilo Readability.** Readability es la herramienta de Firefox que deja solo el texto de un artículo. Aquí se reimplementa su idea (el contenedor con más párrafos de verdad, sin menús ni comentarios) en unas 150 líneas, porque la biblioteca original necesita un documento completo del navegador y esto corre en un hilo aparte.

## Decisión

**Orden.** Al agregar una dirección corre la capa 1. Si no encuentra ningún feed, `feed-xml` lanza `NoFeedFoundError` con el HTML que ya descargó, y `page-auto` lo lee con las capas 2 y 3 sin pedirlo otra vez. Si lo logra, la fuente cambia de conector a `page-auto` y de tipo a `page`, y se guarda la dirección final y limpia (dos direcciones que acaban en la misma página son una sola fuente). En cada actualización siguiente, `page-auto` descarga la página y la lee de nuevo.

**Cómo cooperan las capas 2 y 3.** `extractPage` lee las dos:

1. Si la página se declara un artículo (JSON-LD o Open Graph), da **una** entrada con su texto. Los enlaces a «otros artículos» no son su lista.
2. Si no, hay lista cuando los datos estructurados traen al menos dos entradas o el listado detectado al menos tres.
3. Si ambas hay, `pickLayer` elige (pieza del usuario) y el ganador completa con la otra capa lo que le falta (fecha, autor, imagen) por dirección.
4. Si no hay lista, se prueba la lectura de artículo; si tampoco, error con motivo.

**Cómo se detecta un listado** (`page-listing.ts`): se agrupan los elementos que ocupan el mismo lugar del árbol; se descartan `nav`, `footer`, `aside`, `role="navigation"`, etc.; cada grupo se puntúa por el número de enlaces distintos con título de largo razonable, encabezados, fechas, imágenes y extractos, y se penaliza lo que vive en «related», «sidebar», «comments». Se descartan enlaces a etiquetas, categorías y paginación.

**Lo que comparte con las recetas** (para no duplicar): la descarga respetuosa (`page-fetch.ts`: lee robots.txt antes de pedir la página, mira cada redirección y solo acepta seguir las del mismo sitio, tope de 2 MB, solo direcciones públicas), el hilo con plazo de 5 s (`runInWorker` ahora es genérico) y las piezas de extracción (`boundedText`, `countElements`, `publicationDate`). Las recetas siguen sin seguir redirecciones; la lectura automática sigue hasta tres dentro del mismo sitio.

**Seguridad.** El HTML ajeno se analiza solo en el hilo con plazo y con el mismo tope de 20 000 elementos. Todo lo leído se convierte en texto llano; las direcciones deben ser públicas; las imágenes solo `https`; se quitan las marcas de rastreo (`utm_*`, `fbclid`…) y el fragmento para que la misma entrada no parezca nueva en cada lectura; el JSON-LD tiene tope de tamaño, de profundidad y de nodos.

**Transporte web (D116).** Para leer robots.txt y seguir redirecciones con control, el proxy local acepta `redirect=manual`. Sin esto, en `pnpm start` toda la lectura sin feed (y las recetas) fallaba.

## Opciones descartadas

- **Readability de Mozilla o Trafilatura.** Necesitan un documento del navegador o Python. Añaden una dependencia pesada para una parte del problema.
- **Pedir también cada artículo del listado** para traer su texto completo. Multiplica las peticiones por sitio (el tope es de 50 por actualización) y la cortesía hacia el sitio ajeno.
- **Elegir una sola capa** (en vez de leerlas todas y completar). Tira datos fiables o entradas.
- **Que la lectura automática sea un paso aparte** que la persona activa. Contradice el gesto pedido: pegar la dirección y listo.

## Efectos

- Lo que ya funcionaba no cambia: un feed anunciado, la API de WordPress y las recetas siguen su camino. Una receta sobre la misma página es otra fuente y manda en la suya.
- El fallo de una página sin nada que leer ahora dice «no anuncia ningún feed y tampoco se encontraron entradas que leer en ella».
- Una petición más por actualización (la página) y otra a robots.txt; en la primera lectura no se repite robots.txt.

## Límites conocidos

- **No probado contra sitios reales.** Las pruebas usan documentos de ejemplo escritos a mano (WordPress, Ghost, Jekyll, tablas de agregador, tarjetas en cuadrícula, portadas de diario, blogs con microdatos) y un recorrido en Chromium real con un sitio de mentira. El entorno donde se construyó no tenía salida a internet. Conviene probar con dos o tres sitios tuyos y anotar qué falla.
- Solo la primera página del sitio; no sigue «página 2».
- No entiende fechas relativas («hace 3 horas») ni numéricas ambiguas (03/04/2026). Una entrada sin fecha llega «ahora».
- Una página hecha solo con JavaScript queda vacía: eso exigiría la capa 4 (navegador sin interfaz).
- Una fuente que ya pasó a `page-auto` no vuelve a buscar feeds si el sitio publica uno después.

## Pruebas de principios.md

- **Tres cuerpos:** lleno (más sitios circulan; nada se desmonta; máximo 50 entradas y una petición por página).
- **Dos preguntas:** prejuzga marcados comunes; lo que pasa de verdad solo se verificó en ejemplos (ver límites).
- **Abre o cierra:** abre (sitios sin feed).
- **Cuatro desvíos:** el umbral de aceptación es una regla fija que puede dejar fuera una página legítima, y por eso falla con motivo visible.
- **Líneas:** 1, 2 (sin dependencias) y 3. **Peligro que vigila:** Intérprete universal (una heurística que decide qué es una entrada): cada ítem declara su capa y nada se puntúa.
