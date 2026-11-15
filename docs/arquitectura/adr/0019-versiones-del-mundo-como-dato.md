# ADR 0019: Versiones del mundo como dato

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D81, D43, D12. Hallazgo E16.
- **Contrato:** `WorldVersions`, `WorldSource`, `WorldPatch` en `contratos/mundo.ts`; `DesignChangeNode` en `contratos/datos.ts`

## Contexto

La bitácora del mundo y el deshacer dependían de los commits de Git. Con el perfil portátil, el perfil puede vivir en una USB sin Git.

## Opciones

1. Depender de Git.
2. Versiones como dato dentro del perfil.
3. Una capacidad opcional del almacén.

## Decisión

Opción 2; la 3 queda como extra.

- **Instantánea.** Guardar el mundo copia sus archivos a `world/versions/<hash>/`, donde el hash se calcula sobre la lista ordenada de rutas y hashes de archivo. Dos mundos iguales dan la misma instantánea.
- **Cambio de diseño.** Cada guardado crea un nodo `DesignChange` con la instantánea anterior, la nueva, una nota y quién lo hizo: la persona, la IA o una plantilla.
- **Deshacer** es restaurar una instantánea, y crea otro cambio de diseño.
- **Bifurcar** copia una instantánea a `world/templates/`.
- **Parches.** La IA y las plantillas proponen cambios como parches con el antes y el después de cada archivo. Un parche se aplica entero o no se aplica.
- **Publicar un cambio en el feed** (D43) es marcar como público su nodo `DesignChange`.
- **Limpieza.** Las instantáneas viejas siguen la misma caducidad que el territorio; nunca se borra la vigente ni las bifurcadas.

## Efectos

- Bitácora, bifurcar y deshacer funcionan en cualquier soporte.
- El perfil pesa más: cada versión es una copia completa. Un mundo son pocos archivos pequeños; si crece, se comparten los archivos iguales entre versiones.
- Si el almacén es Git, su historial es un extra, no la fuente.

## Pruebas de principios.md

- **Dos preguntas:** no prejuzga el soporte.
- **Líneas:** 3 (todo puede cortarse y rebrotar: cualquier versión se bifurca) y 7 (consolidar por intercalación: parches, no reemplazos). **Peligro que vigila:** ideal trascendente (ninguna versión es "la buena": todas quedan).
