# ADR 0023: Sobres, huéspedes, anillos y posadas

- **Estado:** Aceptado (2026-11-12). Extiende el ADR 0012.
- **Decisiones:** D87, D88, D89, D29, D52. Puntos de mejora C07 y C08.
- **Contrato:** `Envelope`, `EnvelopeCodec`, `OpenedEnvelope`, `Ring`, `Neighbor`, `FindNeighbors` en `contratos/red.ts`; `PublicManifest.follows`, `rings`, `guests` en `contratos/mundo.ts`

## Contexto

La red cero deja leer y enlazar, pero no conversar ni descubrir. La fase de red, que lo resolverá con relevos, está lejos. Y el proyecto quiere que la gente interactúe desde el principio.

## Opciones

1. Esperar a la fase de red.
2. Adelantar un protocolo de red.
3. Montar la interacción sobre lo que ya existe: nodos firmados que viajan por cualquier canal.

## Decisión

Opción 3, con cuatro piezas.

**Sobres.** Un sobre es un archivo pequeño, o un enlace si cabe, con uno o más nodos firmados: una respuesta, una cita, una marca, una receta, una plantilla. Se envía por el canal que la persona ya usa. Quien lo recibe lo abre en su puerta, que verifica las pruebas y lo muestra. Si lo acepta, entra como sedimento.

- No hay bandeja automática: un sobre solo entra si la persona lo abre.
- Un sobre sin firma válida se muestra como anónimo, nunca con el nombre que dice traer.
- Pasa por el mismo saneado y los mismos límites que cualquier contenido ajeno.

**Huéspedes.** Los "huéspedes reconocidos" de D29 dejan su marca enviando un sobre. El dueño del mundo decide si la publica; lo publicado sale en `data/guests.json`, firmado por quien lo escribió.

**Anillos y vecindarios.** Cada mundo puede publicar a quién sigue; es opcional. La app calcula los mundos que siguen tus vecinos y tú no, con la ruta por la que llegó cada uno y con peso en contra de los que casi todos siguen. Un **anillo** es una lista compartida de mundos, con sus reglas publicadas.

**Posadas.** Una posada es un anillo cuyo cuidador además aloja los mundos.

| Etapa | Cómo funciona | Qué exige |
|---|---|---|
| Con la v1: posada manual | Quien quiere entrar envía su mundo público en un sobre. Quien cuida la posada verifica la firma y lo coloca en su hosting. Una orden de terminal arma la carpeta de la posada | Nada nuevo: hosting estático y sobres |
| Con la fase de red: posada que recibe sola | Un servicio acepta los mundos | Un servidor y el piso legal resuelto (D54), porque quien la abre aloja contenido de otros |

Hay muchas posadas y ninguna es obligatoria. El proyecto no abre una "oficial".

## Efectos

- Hay conversación y descubrimiento antes de la red, sin servidor y sin protocolo nuevo.
- El formato del sobre es el mismo nodo firmado de siempre: la fase de red podrá llevar sobres por relevos sin cambiar nada.
- Un sobre es una entrada nueva de contenido ajeno: amenaza 23 de `03-amenazas.md`.
- Una posada es un centro pequeño y local. Sus reglas son públicas, salir es llevarse el mundo a otro hosting, y un mundo puede estar en varias.

## Pruebas de principios.md

- **Abre o cierra:** abre sobre los canales que la gente ya usa.
- **Cuatro desvíos:** ninguna regla fija de canal; ningún agujero negro, porque nada entra solo.
- **Líneas:** 1 (se conecta por cualquier canal), 2, 3 y 6. **Peligro que vigila:** Poder (una posada dominante) y Claridad (cuidadores convertidos en jueces: reglas publicadas y salida siempre posible).
