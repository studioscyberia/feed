# ADR 0002: Dos capas de datos: sedimento y territorio

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D60, D74, D56. Hallazgo E04.
- **Contrato:** `SedimentItem`, `HumusEntry`, `Retain`, `Decay` en `contratos/datos.ts`

## Contexto

Guardar cada ítem recolectado como un nodo con su archivo daría unos 73.000 archivos al año, casi todos de cosas que la persona nunca tocó, y versionaría para siempre lo que debía olvidarse.

## Opciones

1. Todo es nodo durable.
2. Dos capas: sedimento que caduca y territorio que dura.
3. No sincronizar el sedimento.

## Decisión

Opción 2, con tres estados para lo que entra:

- **Sedimento:** una línea JSON por ítem en `sediment/<fuente>/<AAAA-MM-DD>.jsonl`. Sin firma. El recolector borra los archivos más viejos que `decay.sedimentDays` (valor inicial: 30).
- **Territorio:** un archivo por nodo. Un ítem pasa aquí con la operación **retener**, que copia sus datos y anota su procedencia. Citar, enlazar o marcar un ítem lo retiene.
- **Humus:** lo que la persona no toca en `decay.territoryDays` sale del índice y pasa a `humus/<AAAA>.jsonl`, entero, para poder devolverlo. El valor inicial es `null`: nada caduca hasta que la persona elija un plazo. Nada se borra sin que ella lo pida.

En el espejo de GitHub el sedimento vive en una rama aparte que se reinicia cada cierto tiempo, para que el historial no crezca sin fin.

## Efectos

- El perfil crece con lo que la persona hace.
- El sedimento se une entre copias uniendo líneas: no hay conflictos.
- Un enlace no puede apuntar a un ítem de sedimento: primero se retiene. Así ningún enlace queda colgando cuando el sedimento caduca.
- "Tocar" un nodo actualiza `decay.touched`: es una escritura pequeña y frecuente. Se agrupa y se escribe al cerrar o cada pocos minutos.

## Pruebas de principios.md

- **Tres cuerpos:** evita el canceroso (acumular) sin caer en el vacío (el humus conserva).
- **Cuatro desvíos:** el guardado deja de ser agujero negro, junto con la lente de reencuentro.
- **Líneas:** 4 (memoria corta; sedimentar y plegar), 2 (sobriedad) y 6 (curar es hacer territorio). **Peligro que vigila:** Abolición.
