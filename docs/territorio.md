# Territorio: construir el mundo desde el primer minuto

> **EN REVISIÓN (2026-11-20).** El usuario rechazó este enfoque (constructor de secciones) y pidió rehacer el diseño paso a paso desde la entrada: primero subir un territorio ya hecho (HTML, CSS, JavaScript), y un feed independiente que funciona como un RSS. Nada de este documento es decisión. Se conserva como exploración.

Estado: **Propuesto** (2026-11-20). Pendiente de aprobación del usuario: el conjunto de bloques (sección 4) y el camino de migración (sección 15). Lo marcado **Resuelto** lo eligió el usuario en la sesión del 2026-11-19 y 2026-11-20; está listo para registrarse en `decisiones.md` cuando apruebe el documento.

Reemplaza el punto de partida de `vision.md` (experiencia 1: «empezar con una marca») y reordena M3 de `plan/04-m3-mundo.md`. No reemplaza ninguna decisión sin decirlo: los choques están en la sección 14.

## 1. El giro

Hasta ahora el mundo nacía de un color y el centro era el feed. Ahora el **territorio** es lo primero: una interfaz donde la persona construye, arrastrando, colocando y escribiendo, el lugar donde muestra lo que quiere mostrar a otros. Ese lugar sirve a la vez de herramienta de trabajo, artística y personal. Lo que construye puede ser muy distinto según quién sea: obra, servicios, productos, una biblioteca de lo leído, gustos de música y de cine, o solo un espacio íntimo. El feed sigue, y retener sigue siendo hacer territorio.

**Resuelto:** la libertad es un valor central. La persona decide dónde va cada cosa, qué se ve y qué se esconde, incluso dentro de un juego o un mundo.

## 2. El primer minuto

**Resuelto** (aceptado por no haber sido corregido). La app abre vacía, sin cuentas y sin la frase de 24 palabras.

```
┌──────────────────────────────────────────────┐
│  Territorio · Feed                           │
│                                              │
│            Pon aquí lo primero               │
│                                              │
│   [ una foto ]  [ una frase ]                │
│   [ un enlace ] [ un color ]                 │
│        o arrastra un archivo                 │
└──────────────────────────────────────────────┘
```

- Lo primero que coloca es su **marca** (D44): la materia con la que nace la página. El color deja de ser el inicio y pasa a ser una materia más junto a la foto, la frase y el enlace. D44 sigue en su espíritu («materia antes que formulario»); cambia su letra (ver 14).
- Al soltarla, la página nace alrededor: título, una primera sección y la piel de fábrica (sección 6).
- La frase de 24 palabras se pide **al publicar o al sellar**, no al crear. Hasta entonces el trabajo vive en el navegador, y por eso la persistencia local es requisito (sección 15).
- Dos pestañas desde el primer momento, **Territorio** y **Feed**, al mismo nivel (sección 7). Se abre en Territorio porque es donde se empieza a construir.

## 3. Tres enfoques de construcción

| Enfoque | Qué es | A favor | En contra |
|---|---|---|---|
| **A. Secciones con tipo** | Una página de secciones (galería, video, biblioteca, servicios…) que se activan, se llenan y se reordenan | Datos estructurados y firmables; accesible con teclado; portable; sirve a cualquier oficio; publica HTML estático | Sin más, parece un menú de tipos |
| B. Página que crece | Un documento que se escribe y donde `/` inserta bloques | Muy simple; el orden de lectura es el del documento | Todas las páginas se parecen; la biblioteca o los productos quedan como texto, no como datos |
| C. Lienzo libre | Bloques arrastrados a cualquier punto | Máxima expresión | Accesibilidad y teléfono difíciles (alternativa a arrastrar, WCAG 2.5.7); guarda coordenadas poco portables; riesgo de cuerpo canceroso (un editor de diseño entero) |

**Resuelto: A, con libertad por capas.** Las secciones son el contenido; la disposición se libera encima, y el código propio es el último escalón. Cada capa es opcional y la anterior siempre funciona sin la siguiente.

| Capa | Qué decide la persona | Cómo se guarda | Quién la pinta |
|---|---|---|---|
| 1. Contenido | Qué secciones hay y qué lleva cada una | Nodos firmables (sección 4) | El publicador, en HTML estático |
| 2. Disposición | Dónde va cada sección: `stack` (columna o cuadrícula ordenada) o `free` (cada sección con posición y ancho sobre una rejilla), qué se ve y qué se esconde | `world/layout.json` | El publicador. En pantalla estrecha, `free` cae a `stack` por orden |
| 3. Mundo | Un juego, un mapa, un objeto que esconde el menú o las ofertas | Código en `world/` (D41) | La caja aislada, leyendo solo la vista pública (D64) |

Regla que hace posible la libertad sin cerrar a nadie: la **posición es una pista visual; el orden de lectura es el dato**. Cada sección lleva `order`. Un lector de pantalla, un navegador sin JavaScript y los feeds siguen ese orden, sin importar dónde la persona la haya colocado.

## 4. Secciones y bloques

**Propuesto: siete tipos de sección.** El conjunto es pequeño y extensible (línea 2 de `principios.md`: se avanza quitando). Todos los contenidos son nodos, y cada uno se firma al publicar (D61).

| Tipo | Para qué | Datos | Cómo se ve | Se publica y se verifica |
|---|---|---|---|---|
| `text` | Presentación, notas, manifiesto | Markdown, idioma | Texto con cita y énfasis | Un nodo por texto, firmado |
| `gallery` | Fotos y obra gráfica | Medios con `alt` obligatorio, título, licencia, propia o ajena | Rejilla o fila; ampliar con teclado | Cada imagen como medio firmado por su hash |
| `video` | Video propio o ajeno | Enlace o archivo corto propio, portada, `alt`, transcripción opcional | Portada con un clic para cargar; sin reproducción automática (D38) | Enlace: nodo firmado. Archivo propio: medio firmado |
| `links` | Enlaces con sentido | Dirección, etiqueta, tipo de enlace (D21), nota | Lista | Nodos `Link` firmados |
| `collection` | Biblioteca, música, cine, lo que recomiendo | `kind` (libro, disco, película, otro), título, creador, año, nota propia, enlace, estado (leído, quiero, recomiendo) | Lista o estantería | Un nodo por elemento. Puede nacer de retener algo del feed |
| `work` | Portafolio: creaciones con su ficha | Título, año, técnica, imágenes, descripción, licencia | Tarjetas con ficha | Nodo firmado |
| `offer` | Servicios y productos | `kind` (servicio, producto), título, descripción, precio (texto libre y moneda), imágenes, **contacto o enlace externo**, disponibilidad | Tarjetas o carta | Nodo firmado. Nunca procesa pagos (sección 9) |

Dos tipos que casi entran y se **dejan para la 1.1**: `place` (un mapa) y `agenda` (eventos). Y uno que **se descarta**: reseñas o testimonios de terceros, porque son datos de otras personas sin canal para pedir su retiro.

**Casos de uso reales, para comprobar el conjunto:**

| Quién | Qué arma | Tipos |
|---|---|---|
| Artista | Obra, video, texto sobre el proceso, ficha de venta | `work`, `gallery`, `video`, `text`, `offer` |
| Consultora | Presentación, servicios con su contacto, lecturas que la forman | `text`, `offer`, `collection`, `links` |
| Artesano | Productos con foto, cómo comprar, taller en video | `offer`, `gallery`, `video`, `text` |
| Lector | Biblioteca, gustos de música y de cine, citas | `collection`, `text`, `links` |
| Espacio personal | Notas, fotos, lo que estoy haciendo | `text`, `gallery`, `links` |

`collection` unifica libros, música y cine en un solo tipo con `kind`, para no multiplicar tipos (n−1). Cada persona puede añadir etiquetas propias: el vocabulario es dato editable (D71).

**Contacto** no es un tipo: es el campo `contact` del mundo, que ya existe y que D45 exige para pedir retiros.

## 5. Libertad, y lo que cuesta

La libertad de la capa 3 tiene un precio: un menú escondido en un juego no lo alcanza quien usa teclado o lector de pantalla.

- **Siempre existe una versión llana.** El publicador genera la página de datos (`plano.html`, sin JavaScript) aunque el mundo tenga código. La cáscara del mundo lleva un enlace «Ver versión sin juego» como primer elemento enfocable. Es un enlace visible, no un truco: **mi decisión**, para que el juego pueda esconder el menú sin esconderlo de nadie.
- El editor avisa, sin bloquear, si una sección solo se alcanza dentro de la capa 3.
- La persona nunca está obligada a subir de capa. La capa 1 sola ya es una página completa.

## 6. Estética: cibernética y bioorgánica

**Resuelto** como dirección. Es la **piel de fábrica**, un dato reemplazable (D71), no un canon: quien quiera otra la cambia.

**Estado (2026-12-13):** la piel de fábrica de la **app** es «Micelio» (D120, `src/world/skin.ts`, `src/app/app.css` y `src/app/skin.css`): una placa de circuito atravesada por micelio y con células, oscura y viva, derivada del color de la persona, con tipografías empaquetadas y modo sobrio. La **página publicada** todavía no la usa; llevarla allí sería una decisión nueva (ver «Abierto» en el registro de D120).

- **Materiales:** fondos oscuros, luz bioluminiscente (verdes, violetas, cianes), etiquetas en monoespaciada, trazos de circuito en los bordes, membranas y formas orgánicas hechas con SVG, y hilos de **micelio** que unen las secciones (un rizoma literal).
- **Límites no negociables:** contraste 4,5 a 1 en el texto (`deriveTokens` ya lo garantiza y se amplía a pieles), nada animado que arranque solo (D38), respeto de `prefers-reduced-motion`, y un modo sobrio sin brillos. El brillo y el pulso son decoración que se apaga; el texto nunca depende de ellos.
- `DesignTokens` crece con una `skin` opcional (formas, trazos, brillo). La marca (color, foto o frase) sigue derivando la luz del tema, como D77.

## 7. El feed y el territorio

**Resuelto:** el feed es una **pestaña igual de central**, al lado de Territorio desde el primer minuto.

- **Compatible con D86.** El perfil sigue siendo modular: sin el módulo `feed` el territorio funciona igual y el formato no lo exige. Lo que cambia es la interfaz: con el módulo activo, el feed es una pestaña de primer nivel y no un añadido.
- **El puente es retener.** Retener algo del feed lo convierte, a elección, en un elemento de una `collection` (un libro, un disco), una cita o un enlace de una sección. Hoy `retainItem` crea un `Fragment` privado; la interfaz nueva añade «¿a qué sección va?».
- **El territorio le devuelve al feed:** las ediciones pueden incluir lo que la persona misma guardó (ya lo hacen las lentes) y sus secciones públicas alimentan su propio feed Atom y JSON.
- Costo asumido: dos mitades al mismo nivel recargan la pantalla vacía. Se mitiga abriendo en Territorio y dejando en el Feed una invitación a añadir la primera fuente.

## 8. Medios

Impacta la maleta, el rendimiento, los presupuestos de `ingenieria.md` y el hosting gratuito.

| Hecho técnico | Fuente (consultada 2026-11-20) |
|---|---|
| GitHub Pages: sitio publicado de hasta 1 GB, soft limit de 100 GB de ancho de banda al mes | [docs de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |
| Cloudflare Pages (plan gratis): hasta 25 MiB por archivo y 20.000 archivos por sitio | [límites de Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) |
| Neocities gratis: 1 GB y tipos de archivo restringidos (video y audio pasan al plan de pago); según reseñas, no la página oficial | [Wikipedia](https://en.wikipedia.org/wiki/Neocities), [freetier.co](https://freetier.co/directory/products/neocities) |
| Re-codificar con un canvas quita el EXIF (incluida la ubicación) pero también la orientación: hay que aplicarla antes a los píxeles | [Flavio Copes](https://flaviocopes.com/exif-metadata-privacy.md), [orthogonal.info](https://orthogonal.info/how-to-strip-exif-data-from-photos/) |
| WebP se puede codificar en los navegadores principales; AVIF no es seguro y `toBlob` devuelve PNG sin avisar si no puede | [dev.to](https://dev.to/dailytechid/canvastoblob-can-silently-hand-you-back-a-png-when-it-cant-encode-what-you-asked-for-4blo). **Sin verificar con MDN:** no se apoya ninguna decisión en AVIF |
| WebCodecs `VideoEncoder`: no existe en Firefox Android y llegó completo a Safari con la 26 | [caniuse](https://caniuse.com/webcodecs) |
| Safari borra el almacenamiento escribible por script tras 7 días sin uso; vale para OPFS | [WebKit 211775](https://bugs.webkit.org/show_bug.cgi?id=211775) |

**Qué se hace (propuesto, salvo lo marcado):**

| Medio | Al entrar | Qué se guarda | Límite que se dice a la persona |
|---|---|---|---|
| Foto | Se aplica la orientación, se **quita siempre el EXIF**, se reduce el lado largo (propuesta: 2400 px) y se codifica en WebP con respaldo a JPEG si `blob.type` no coincide. El original solo si la persona lo pide (ADR 0024) | `territory/media/<hash>.<ext>` | Peso total del mundo y de cada archivo, visibles al añadir |
| Video propio | **Resuelto:** sin transcodificar; se acepta el formato que el navegador ya trae, hasta un tamaño tope (propuesta: 25 MiB, para caber en Cloudflare Pages) | Medio en el paquete de medios | «Este clip pesa X; el máximo es Y. Para uno largo, enlázalo» |
| Video ajeno | Enlace con portada y clic para cargar. Nada se carga ni rastrea hasta el clic | Un nodo con la dirección | — |
| Audio | Sin reproducción automática (D38); mismo tope | Medio | Ídem |

- **Maleta (D98):** los medios van en paquetes que solo se añaden; guardar tras cambiar un texto no reescribe fotos.
- **Hosting:** la guía de publicar (D93) dice cuánto pesa el mundo y qué hosting lo admite. Con productos recomienda Cloudflare Pages o similar, porque GitHub Pages [prohíbe sitios cuyo fin principal sea comercial](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).
- **Presupuesto:** hay que fijar en `ingenieria.md` un presupuesto para el peso de un mundo publicado y para la subida de una foto en un teléfono de gama media. Queda como tarea (T-MEDIOS), no como número inventado.

## 9. Derechos: obra propia y ajena

**Resuelto:** la persona **declara al añadir** («es mía» o «es de otra persona»). Lo ajeno **nunca** se copia a la carpeta pública: va por referencia con atribución y enlace (D45). Lo propio lleva una licencia que elige; el valor por defecto es «todos los derechos reservados».

- `MediaRef.thirdParty` ya existe y el publicador ya bloquea medios ajenos copiados. Se añade una licencia por medio.
- La app **no analiza ni juzga** imágenes. Una declaración no es una verificación: se dice así en pantalla. El peligro Claridad (hacer de cada quien un policía) se evita porque nada se escanea; el contacto de retiro (D45) hace el resto.

## 10. Productos y servicios sin plataforma de comercio

**Resuelto:** el tipo `offer` **muestra** y da un **contacto o un enlace externo** (por ejemplo, la página de pago que la persona ya tenga). La app no procesa pagos, no cobra comisión y no guarda datos de compradores.

| Opción | Efecto | Datos de compradores | Peligro |
|---|---|---|---|
| **Solo mostrar y enlazar (elegida)** | La venta ocurre fuera, con el canal de la persona | Ninguno | Ninguno de centro |
| Formulario de pedido por correo o mensajería | Más cómodo para el comprador | Pasan por un canal ajeno a la app, pero la app los recoge | Poder (se parece a una plataforma) |
| Sobres firmados (D88) | Pedido firmado, sin servidor | Quedan en el sobre del vendedor | Claridad (correo no deseado) |

**Ley que alcanza (sin ser asesoría):** la responsabilidad de informar al consumidor y de tratar datos recae en quien vende, no en esta herramienta, al no recoger ni procesar nada. Quien vende en Colombia queda sujeto al [Estatuto del Consumidor, Ley 1480 de 2011, modificado por la Ley 2439 de 2024](https://www.perezllorca.com/es-co/actualidad/boletin/preparese-para-los-cambios-que-la-nueva-ley-2439-trae-al-comercio-electronico-en-colombia/); si recoge datos, a la Ley 1581 de 2012; y a normas equivalentes (RGPD) en otros países. **Sin verificar:** solo se leyeron resúmenes de la Ley 2439, no el articulado. Una consulta legal queda como tarea (A02 ya existe para la red).

Para después: formulario por correo, sobres para pedidos (D88), «lista de espera» sin datos.

## 11. Privacidad al exponerse

Recorrido LINDDUN (`M2-SG3`) de lo que cambia. Se confirma con la tarea de verificación de cada corte.

| Amenaza | Qué cambia con el giro | Mitigación |
|---|---|---|
| Vinculación (*Linking*) | Una persona con varias caras publica varios mundos | Cada faceta tiene su mundo, piel y llave; la app avisa si dos usan la misma plantilla, hora u hosting (amenaza 26) |
| Identificación | Foto con ubicación en el EXIF; nombres en el `alt`; la voz del texto | EXIF **siempre** fuera al entrar; el aviso de publicar lista lo que sale |
| Divulgación | Un nodo privado que queda enlazado desde uno público | `isPublic` y el bloqueo `private-reference` ya existen; los avisos pasan a mostrar «saldrá esto» por sección |
| Desconocimiento | La persona no sabe qué ve el visitante | «Cómo me ven» (D78) es obligatorio antes de la primera publicación |
| No repudio | Cada nodo público va firmado | Es una decisión de D61: se dice en pantalla antes de publicar |
| Detección | Alguien sabe que existe un mundo | El mundo es una carpeta estática sin índice central |

## 12. Código del mundo y seguridad: la frontera

- **Datos, no código, por defecto.** El territorio son datos; el publicador los pinta como HTML estático. Es más seguro (nada que ejecutar), portable y accesible. Esto reorienta a D41, que hablaba de «HTML, CSS, JavaScript y datos» como si el código fuera lo normal.
- **Código opcional en la caja aislada.** Para quien programe, o use el kit y su IA. **Lo definen ya D64 y ADR 0011 y no cambian:** el código solo recibe `PublicNode`, no tiene red, y la cáscara lo ejecuta publicado.
- **Todo lo ajeno pasa por la revisión de entrada (D86).** Un mundo con código la activa y se muestra lo que trae.
- **Nuevo en la frontera:** el juego necesita las URL de los medios. La cáscara las resuelve a direcciones absolutas y se las pasa en `PublicNode`, para que el código no necesite conocer la dirección del hosting.

## 13. Accesibilidad y «para todos»

- Editor y sitio generado cumplen WCAG 2.2 AA. Cada pantalla se diseña a 360 px y a escritorio.
- **Reordenar sin arrastrar:** botones subir y bajar (2.5.7). **Colocación libre con teclado:** flechas y números.
- **Texto alternativo al guardar:** obligatorio, con la opción «decorativa». Video con transcripción opcional.
- La persona que no programa publica sola, desde su teléfono, sin terminal (prueba de D84).
- Un mundo con código se revisa en «cómo me ven» y avisa si falla el análisis, sin bloquear.

## 14. Choques con decisiones vigentes

Ninguno se reescribe en silencio. Cada uno se propone como decisión nueva y se registra con fecha cuando el usuario aprueba.

| Choque | Qué dice hoy | Propuesta |
|---|---|---|
| D44, D77 | La marca es un color y de ahí sale el diseño | La marca puede ser foto, frase, enlace o color. `deriveTokens` solo entiende color: hay que ampliarla |
| D41, ADR 0011 | El mundo es HTML, CSS, JS y datos | El mundo es **datos pintados por el publicador**, y el código propio es el escalón avanzado. D64 no cambia |
| D86 | El núcleo es el mundo; el feed es un módulo | **Compatible.** La interfaz muestra el feed como pestaña de primer nivel cuando está activo |
| P14 (provisional) | La frase se pide al crear | Se pide al publicar o al sellar (ya lo decía D97) |
| Orden de M3 | Caja aislada, cáscara y plantillas primero | Sube lo de datos y plantillas; baja la caja aislada (ver 16) |
| D45 | Lo ajeno no sale a lo público | Sin choque. Se añade la declaración propia/ajena |
| D38 | Sin reproducción automática | Sin choque; limita la piel (sección 6) |
| D98 | Maleta en dos partes | Sin choque; ahora es requisito, no mejora |

## 15. Cómo cambia el formato, la migración y lo que se reutiliza

**El formato crece sin invalidar maletas guardadas** (línea 1: los campos desconocidos se conservan).

- La versión de esquema sigue en **1**: los tipos nuevos (`Section`, `Offer`, `Work`, `CollectionItem`) y los campos nuevos de `world.json` (`layout`, `skin`) son **aditivos**. El codec ya acepta tipos de nodo que no conoce y los reescribe intactos.
- **Una maleta de hoy abre sin tocar nada.** Sus fragmentos públicos aparecen en una sección automática «Lo que guardo»: la persona la acepta, la renombra o la borra.
- Una maleta nueva abierta con la app vieja: lee los nodos conocidos y conserva el resto. Para lo que la app no entiende (secciones, ofertas) no hay pérdida, solo no se ven.

| Del código actual | Destino |
|---|---|
| `src/core/codec.ts`, `stores/`, `identity/`, `collector/`, `feed/` | Se reutilizan sin cambios |
| `src/publisher/publish.ts` (`isPublic`, `publicView`, firma, `planPublish`) | Se reutiliza como núcleo; `publicView` crece a los tipos nuevos |
| `src/publisher/html.ts` (`renderPage`) | **Se reemplaza** por un renderizador de secciones y de capa de disposición; sigue sin JavaScript |
| `src/world/tokens.ts` | Se amplía (marca no solo color, `skin`) |
| `src/app/Territory.svelte` | **Se reemplaza** por el constructor |
| `src/profile/session.ts` | Cambia: frase al publicar (P14), copia de trabajo en OPFS (P23) |
| `src/app/Door.svelte` | **Se reemplaza** por el lienzo del primer minuto |

**El recorrido mínimo debe seguir pasando** (`pnpm verify`) en cada corte.

## 16. Plan: cortes verticales

Se detalla en `plan/10-territorio.md` cuando el usuario apruebe. La forma:

| Corte | Qué puede hacer la persona al cerrarlo |
|---|---|
| T1 | Abrir la app vacía, poner una foto, tener una sección `gallery`, y **publicarla**. Con persistencia local (OPFS) |
| T2 | Más secciones: `text`, `links`, `collection`, `work`; reordenar con botones; «cómo me ven» |
| T3 | `video`, `offer` y la piel cibernética y bioorgánica |
| T4 | Disposición libre (`free`) y plantillas con perillas |
| T5 | Mundo con código en la caja aislada y versión llana |

Prototipos antes de comprometerse: el principal es **la interacción del constructor** (T1 y T2 son su prototipo real). Criterio de decisión: cinco personas que no programan arman una sección y la publican en una tarde, sin ayuda.

**Flujo de construcción (propuesto, aún sin registrar):** agentes Codex (CLI, `codex exec`, en worktrees por tarea) escriben el código; Opus 5.5 revisa cada diff antes de unirlo. Cada tarea deja una pieza de 2 a 10 líneas marcada `TODO(human)` para el usuario. Dos tareas en paralelo nunca poseen el mismo archivo.

## 17. Referentes

Qué se puede instalar encima y qué se construye desde cero. Fechas de consulta: 2026-11-20. Los precios vienen de terceros salvo donde se indica.

| Referente | Qué es | Qué enseña | Qué no ser |
|---|---|---|---|
| [Are.na](https://www.are.na/) ([modelo de bloques y canales](https://en.wikipedia.org/wiki/Are.na)) | Bloques en canales conectables entre sí | Lo heterogéneo conectado, que es la línea 1 | Un servicio central con bloques en su servidor; tope de 200 bloques gratis |
| [Cargo](https://cargo.site/rates) | Constructor para creativos, de pago (~14 USD al mes según [Pixpa](https://www.pixpa.com/blog/best-carrd-alternatives), un competidor) | Libertad de layout para artistas | Suscripción y servidor ajeno |
| [Carrd](https://onepagelove.com/carrd-pricing) | Una sola página; planes de 9 a 49 USD al año | Mínimo para quien no programa | Plantilla cerrada, una página |
| [Neocities](https://en.wikipedia.org/wiki/Neocities) | Hosting estático; gratis hasta 1 GB | El espíritu de la web propia | Tipos de archivo restringidos; sin editor |
| Obsidian Publish | Publica notas; ~10 USD al mes por sitio según [agregadores](https://www.eesel.ai/blog/obsidian-pricing) | Markdown como fuente | Servicio de pago atado a una cuenta |
| [Silex](https://silex.me/) (AGPL-3.0) | Constructor visual libre con CMS y hosting | Prueba de que existe un camino libre | Es un servicio; no es portable ni firma datos |
| Decap CMS (MIT) | Edición de contenido sobre Git | Edición separada del sitio | No es un constructor visual |
| Bandcamp, Shopify | Plataformas de venta | **Qué no ser:** un comercio con comisión y datos de compradores | Sin verificar en esta sesión; se citan por contraste |

**Estrato a instalar:** Svelte (ya está) y el publicador estático que ya existe. **Editor de texto:** empezar con Markdown sencillo (D91); evaluar [Tiptap](https://tiptap.dev/docs/guides/accessibility) (MIT, accesibilidad a cargo del implementador). BlockNote queda fuera: [las fuentes se contradicen sobre su licencia](https://github.com/jkcs/BlockNote) (MPL 2.0 o GPL-3.0). **Desde cero:** el constructor de secciones, la disposición y la piel; ningún referente da datos firmados, portables y sin centro.

## 18. Las cuatro pruebas y el premortem

| Prueba | Resultado |
|---|---|
| Tres cuerpos | **Lleno**, si cada capa es opcional. Riesgo de **canceroso**: el constructor crece hasta ser un editor de diseño. Freno: siete tipos y tres capas, nada más hasta usarlo |
| Dos preguntas | Cómo está hecho: datos pintados por un publicador. Qué pasa de verdad: hay que ver si una persona que no programa llega a publicar |
| Abre o cierra | **Abre**, si el mundo publicado enlaza, cita y se sigue por feed; cierra si queda como una página solitaria (romántica) |
| Cuatro desvíos | Evitados: nada centraliza (sin cuentas ni pagos), nada es regla fija (tipos y piel son datos), no hay agujero negro (todo sale en carpeta) |

**Premortem: dentro de un año nadie lo usa para mostrarse al mundo. ¿Por qué?**

1. **Publicar sigue siendo difícil.** Arrastrar la carpeta a un hosting es un salto que mucha gente no da. *Mitigación:* guía con capturas (D93) y medir en T1 si cinco personas llegan a publicar.
2. **Es bonito pero vacío.** La piel gusta, pero no hay contenido que justificar una visita. *Mitigación:* el feed como pestaña central trae material para llenar el territorio.
3. **La libertad paraliza.** Tantas opciones que nadie decide por dónde empezar. *Mitigación:* el primer minuto da una sola acción («Pon aquí lo primero») y los tipos se descubren al usarlos.
4. **No hay descubrimiento.** Un mundo sin red no lo encuentra nadie. *Mitigación:* red cero (D68), anillos (D89) y feed Atom.
5. **Los tipos no sirven a quien vende.** Sin pagos propios, el comerciante se va a Linktree o a una tienda. *Mitigación:* el enlace de pago externo es el camino; si falla, se reevalúa con pedidos por correo.
6. **Pérdida de datos en el navegador.** Safari borra a los 7 días. *Mitigación:* OPFS más indicador de resguardo; guardar la maleta es el gesto normal.

## 19. Lo que queda para después

`place` y `agenda`; el formulario de pedido; sobres para pedidos; vecinos y anillos desde el territorio (fase de red); la IA dentro de la app (D101); transcodificación de video; editor visual avanzado.

## 20. Extensiones creativas (separadas de lo esencial)

| Idea | Encaja con | Veredicto |
|---|---|---|
| Hilos de micelio visibles entre secciones relacionadas | Rizoma, piel de fábrica | **Recomendar** (parte de la piel) |
| El mundo muestra su propia historia: la bitácora de versiones como línea visible (D81) | Líneas 3 y 4 | **Explorar con prototipo** |
| Caminos entre secciones: un recorrido propuesto por la persona | Línea 4 (mapa) | **Explorar con prototipo** |
| Plantillas de «mundo-juego» para esconder secciones (un mapa, un objeto) | Libertad de la capa 3 | **Explorar con prototipo** |
| Libro de huéspedes por sobre (D88) | Inter-agenciamientos | **Recomendar**, para el corte siguiente |
| Contador de visitas o «me gusta» | — | **Descartar**: cifra pública (línea 5, D51) |
| Piel que cambia con la hora y pulsa sola | Estética | **Descartar**: hipnosis (D38) |

## 21. Preguntas resueltas

| Fecha | Pregunta | Respuesta |
|---|---|---|
| 2026-11-19 | Forma de construir | Secciones con tipo, con libertad total de disposición y código propio opcional |
| 2026-11-19 | Estética | Cibernética y bioorgánica |
| 2026-11-19 | Flujo de construcción | Agentes Codex codifican; Opus 5.5 revisa cada diff |
| 2026-11-20 | Productos y servicios | Solo mostrar y enlazar a un pago externo |
| 2026-11-20 | Video | Enlace con portada y clip corto propio, sin transcodificar |
| 2026-11-20 | Papel del feed | Pestaña igual de central (compatible con D86) |
| 2026-11-20 | Obra propia y ajena | Se declara al añadir; lo ajeno va por enlace |
| — | Primer minuto | Aceptado por no corregirlo (sección 2) |

## 22. Pendiente de aprobación

1. El conjunto de **siete tipos** (sección 4) y el descarte de reseñas.
2. La **versión llana siempre visible** como enlace (sección 5).
3. El **camino de migración** (sección 15) y el orden de cortes (sección 16).
4. Los **valores propuestos**: 2400 px para fotos y 25 MiB para clips.
