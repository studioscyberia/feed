# ADR 0010: Índice en memoria con búsqueda ligera

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** A05; respuesta del usuario sobre el stack.
- **Contrato:** `Index`, `TerritoryView`, `Hit` en `contratos/feed.ts`

## Contexto

El índice es la caché que permite buscar y recorrer el grafo. Siempre se reconstruye desde los archivos. Tras el ADR 0002, el territorio tiene miles de nodos y el sedimento una ventana de días.

## Opciones

1. SQLite compilado para el navegador. Consultas potentes; añade un componente pesado y depende del almacenamiento privado del navegador.
2. IndexedDB. Sin dependencias; no existe igual fuera del navegador.
3. Estructuras en memoria con una biblioteca de búsqueda de texto.

## Decisión

Opción 3.

- **Grafo:** mapas en memoria: nodo por identificador, enlaces salientes y entrantes por nodo, nodos por tipo.
- **Texto:** MiniSearch, que ordena por BM25 y corre igual en el navegador y en Node.
- **Instantánea:** el índice se guarda en `.rz/` para abrir rápido. Si no coincide con los archivos, se descarta.
- **Actualización:** al escribir un archivo, se actualiza solo su entrada.

## Efectos

- Ninguna base de datos. El mismo código sirve en la app, en la terminal y en las pruebas.
- Todo el índice vive en memoria: hay un límite. Presupuesto en `../ingenieria.md`: reconstruir 5.000 nodos y 20.000 ítems de sedimento en menos de 2 segundos.
- **Cuándo cambiar:** si un perfil real supera el presupuesto, se escribe un ADR nuevo. El contrato `Index` no cambia: lo que cambia está detrás.
- En "equipo ajeno" no se guarda instantánea.

## Pruebas de principios.md

- **Tres cuerpos:** evita el canceroso de una base de datos que no se necesita.
- **Líneas:** 2 (sobriedad: se avanza quitando) y 3 (la caché se puede borrar siempre). **Peligro que vigila:** ninguno relevante.
