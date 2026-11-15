# ADR 0020: Palabras clave y relevancia sin IA

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D72, D33, D35, D36. Abierto A09.
- **Contrato:** `TextTools`, `Aspect` en `contratos/feed.ts` y `contratos/datos.ts`

## Contexto

"Más / menos" sobre un aspecto (D33) y las indagaciones (D35) necesitan saber de qué trata un texto, y la selección debe poder hacerse sin IA (D36).

## Opciones

1. TF-IDF sobre todo lo recolectado. Simple; necesita un corpus y cambia cuando el corpus cambia.
2. TextRank. Sin corpus; más lento y menos estable en textos cortos.
3. YAKE. Sin corpus ni entrenamiento; usa estadísticas del propio texto.
4. Vectores con un modelo local. Capta cercanías de sentido; pesa decenas de megas y no explica su resultado.

## Decisión

- **Palabras clave:** YAKE, implementado en el proyecto y fijado con archivos dorados contra la implementación de referencia. Listas de palabras vacías para español e inglés, como datos.
- **Aspectos:** las palabras clave se suman a las etiquetas que trae la fuente, a la fuente misma y al autor. Cada aspecto tiene una clave normalizada (`kw:`, `tag:`, `src:`, `author:`).
- **Relevancia:** BM25, la fórmula clásica para ordenar textos frente a una consulta, con la biblioteca de búsqueda del índice (ADR 0010).
- **Indagación inferida:** los aspectos con más peso en los actos recientes forman una consulta que se muestra como sugerencia, con su ruta. No se guarda (D82).
- **El porqué** de cada resultado cita los términos que coincidieron.
- **Vectores:** fuera de la v1; prototipo X08.

## Efectos

- Todo se explica con palabras que la persona puede leer.
- YAKE funciona peor en textos muy cortos (un título): ahí pesan más las etiquetas y la fuente.
- Otro idioma necesita su lista de palabras vacías: es un archivo.

## Pruebas de principios.md

- **Dos preguntas:** qué prejuzga: que las palabras de un texto dicen de qué trata. Es una hipótesis visible y corregible con "más / menos".
- **Líneas:** 4 (ni algoritmos ni IA interpretan a las personas; se describen textos). **Peligro que vigila:** Intérprete universal.
