# ADR 0007: Recolector portátil, transportes y matriz de fuentes

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D58, D19, D30, D73, D75. Hallazgos E01 y E07.
- **Contrato:** `Transport`, `Connector`, `Collector`, `SourceMatrixEntry`, `Importer` en `contratos/recoleccion.ts`

## Contexto

Una página web no puede leer la mayoría de feeds por CORS. Las tareas programadas de GitHub reciben bloqueos de algunas fuentes y sus términos no garantizan ese uso. "Todo debe poder funcionar en local" (D15).

## Opciones

1. Solo tareas programadas.
2. Solo la extensión.
3. Un servidor intermedio.
4. Un recolector portátil con un contrato de transporte.

## Decisión

Opción 4.

- **Un paquete, tres lugares.** El recolector y los conectores son código sin dependencias del navegador ni de Node. Corren en la app, en la orden de terminal y en la tarea programada.
- **Tres transportes.** `direct` (la página, si el sitio autoriza CORS), `collector` (fuera del navegador) y `extension` (la extensión hace la petición a pedido de la app). Cada fuente lista sus transportes en orden.
- **Matriz de fuentes.** Una prueba pide una dirección de ejemplo de cada conector con cada transporte y guarda el resultado. Es la fuente de verdad sobre qué funciona; resuelve A04 con hechos.
- **Tarea programada.** Un flujo de trabajo en el espejo de GitHub trae el recolector de la copia del repositorio de la persona, en un commit fijado por su hash, y corre como máximo cada hora. Usa el permiso propio del flujo; no tiene la llave ni secretos de la persona. Escribe el sedimento en una rama aparte.
- **En el equipo.** La misma orden, lanzada por el programador de tareas del sistema.
- **Cortesía.** Peticiones condicionales, una a la vez por servidor, tope de tamaño y de tiempo.
- **Texto legible.** Readability extrae el artículo; se convierte a Markdown; se recorta a un máximo.
- **Importadores.** Empiezan por la lista de suscripciones (OPML) y los marcadores del navegador.

## Efectos

- Ninguna pieza es imprescindible: sin extensión, sin GitHub o sin terminal, queda otro camino.
- El núcleo no puede usar funciones exclusivas del navegador ni de Node. Lo comprueba una regla de estilo.
- Presupuesto: 24 corridas al día de un minuto son unos 720 minutos al mes, dentro de los 2.000 gratuitos.
- El uso de Actions como recolector es tolerado, no garantizado: por eso existe el recolector local.

## Pruebas de principios.md

- **Cuatro desvíos:** evita el agujero negro de un servidor intermedio por donde pasa todo.
- **Líneas:** 3 (si se corta un transporte, queda otro) y 2 (ningún nodo obligado). **Peligro que vigila:** Poder.
