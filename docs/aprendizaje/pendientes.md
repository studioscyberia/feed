# Piezas tuyas por reescribir

Cada una es una función o componente **que ya funciona** (escrita por el constructor para no detener el trabajo) y que `CLAUDE.md` reserva para que la escribas tú. Están marcadas en el código con `TODO(human)`. Corre `pnpm check:pending` para ver la lista viva; cuando reescribas una, borra su marca.

Orden sugerido: de lo que más te enseña del proyecto a lo menos.

| # | Dónde | Qué decides | Qué hace hoy la versión provisional |
|---|---|---|---|
| 1 | `src/publisher/publish.ts` · `isPublic(node, zones)` | Qué cruza la membrana hacia lo público. **Es la más importante: es tu privacidad.** | Público si `visibility` es `public` o es una zona que existe en el mundo. Piensa qué pasa con una zona borrada. |
| 2 | `src/app/Territory.svelte` · `toggle` | El interruptor público/privado y el aviso previo. | Pedir confirmación (con un aviso) al hacer público; volver a privado es inmediato. ¿El aviso se repite siempre o solo la primera vez? |
| 3 | `src/core/territory.ts` · `makeRetain` | Qué campos del ítem pasan al nodo retenido y cuáles quedan en la procedencia. | Pasan título, dirección y un extracto de 400 caracteres; la fuente y la fecha de recolección quedan en `provenance`. No se copia el texto completo. |
| 4 | `src/feed/lenses/novelties.ts` · `order` | El orden de la lente de novedades y su desempate. | Más reciente primero; sin fecha cuenta como recolectada ahora; empate por clave. ¿Y si una fuente publica veinte cosas de golpe? |
| 5 | `src/app/WhyLine.svelte` | Cómo se pinta el porqué de una entrada. | Una línea: «Aparece porque …» con los pasos separados por «·». |
| 6 | `src/collector/feed-xml.ts` · `fromRss` | Qué campo de un `<item>` va a qué campo del sedimento. | Título, enlace (o guid), `content:encoded` → texto, `description` → resumen, autor de `dc:creator`, fecha de `pubDate`. |
| 7 | `src/core/codec.ts` · `pathOf` | En qué carpeta y con qué nombre vive cada nodo. | `territory/nodes/<últimos 2 del uuid>/<uuid>.md\|json`; fuentes y recetas en `feed/`. Cambiarlo tras M0 exige migración. |
| 8 | `src/identity/keys.ts` · `verifier.verify` | Cómo se reparte cada prueba entre válida, inválida y desconocida. | Tipo desconocido → desconocida; llave ilegible, huella que no coincide o firma mala → inválida. |
| 9 | `src/identity/keyring.ts` · `passphraseStrength` | La estimación de fuerza de la frase y el umbral del aviso. | Largo y variedad de caracteres, de 0 a 4; avisa por debajo de 2 (no bloquea). |
| 10 | `src/stores/bundle.ts` · `entersBundle` | El filtro de qué rutas entran en la maleta. | Todo menos `.rz/`, la cabecera y archivos ocultos del sistema. |
| 11 | `src/stores/bundle.ts` · `DEFAULT_LIMITS` | Los tres límites de la revisión de entrada. | 20 000 archivos, 200 MB en total, 50 MB por archivo. |
| 13 | `src/contracts/datos.ts` · `OfferContact` | Cómo se contacta a quien ofrece un servicio o un producto. Es lo único que une mirar con tratar (D108), y todo lo que lleve es público. | Solo una dirección web con un texto opcional. ¿Caben el correo, la mensajería, un enlace de pago de la persona? |
| 12 | `src/contracts/perfil.ts` · `LAYOUT` | Los nombres de las carpetas del perfil (ya existía como `TODO(human)` del diseño). | En inglés, como pediste. Cambiarlos tras M0 exige migración. |
| 13 | `src/collector/feed-xml.ts` · `pickDiscoveredFeed` | Qué feed seguir cuando una página anuncia varios. | Elige el primero en el orden del documento. Puedes probar preferencias por formato o por título. |
| 14 | `src/app/autosave.ts` · `onCorruptProfile` | Cómo recuperar el arranque si el perfil local no se puede abrir. | Renombra la maleta con la fecha, avisa y abre un feed vacío. La copia original queda disponible. |
| 15 | `src/app/time.ts` · `relativeUnit` | Cuándo cambiar de días a semanas, meses y años. | Semana desde 7 días, mes desde 30 y año desde 365. Prueba qué se lee mejor con fechas de calendario o dejando todo en días. |
| 16 | `src/collector/backfill.ts` · `backfillFields` | Qué campos de una entrada guardada pueden completarse con lo que acaba de llegar. | Rellena miniatura, duración y fecha de publicación solo cuando faltan. Conserva los valores guardados y los demás campos de `extra`. |
| 17 | `src/collector/url-policy.ts` · `allowFeedUrl` | Cómo manejar nombres que resuelven a direcciones privadas. | Filtra nombres locales e IP privadas escritas en la dirección. La resolución DNS queda pendiente. |
| 18 | `src/collector/probe-candidates.ts` · `probeCandidates` | Cuántas rutas conocidas pruebas y en qué orden. | Prueba hasta seis rutas en el origen final. Menos rutas ahorran peticiones y pueden perder feeds. Puedes variar las rutas según el sitio o priorizar WordPress si la portada lo anuncia. |
| 19 | `src/collector/feed-common.ts` · `isUsableImage` | Qué imágenes del contenido valen como portada. | Elige la primera que pasa el filtro: descarta dimensiones declaradas de hasta 16 px, clases de emoji o avatar y URL típicas de rastreo, publicidad o marcadores. |
| 20 | `src/feed/list.ts` · `sortKey` | Qué fecha da lugar a una entrada en la lista cronológica. | Usa la publicación o, si falta o es inválida, la recolección. Si la fecha adelanta más de cinco minutos, la limita al momento actual. |
| 21 | `src/app/opfs-autosave.ts` · `keepStorage` | Si pedir al navegador que no borre el perfil guardado cuando le falte espacio. | Pide almacenamiento persistente una vez, sin interfaz propia. Chrome decide solo, Firefox muestra un aviso y Safari borra a los siete días sin uso si no se pide. No pedirlo evita el aviso pero expone el perfil. |
| 22 | `src/collector/page-extract.ts` · `pickLayer` | Cuando los datos estructurados y el listado detectado encuentran cada uno una lista de la misma página, cuál manda. | Manda la capa 2 (datos estructurados) salvo que el listado tenga más del doble de entradas. Una portada suele declarar tres o cuatro destacadas y mostrar treinta; el ganador completa fecha, autor e imagen con lo que sabe el otro. |
| 23 | `src/bridge/protocol.ts` · `isInstanceOrigin` | De quién acepta mensajes la extensión, y a qué pestañas les manda los suyos: el origen exacto de la instancia, cualquier puerto de `localhost`, o `localhost` y `127.0.0.1` como la misma máquina. | Solo el origen exacto (esquema, servidor y puerto). Es lo más estricto: otro programa tuyo en otro puerto no recibe lo que ofreces. Cambiar de puerto obliga a decírselo a la extensión. |

No hay notas en `docs/aprendizaje/<tarea>.md` todavía: las crearás al reescribir cada pieza.
