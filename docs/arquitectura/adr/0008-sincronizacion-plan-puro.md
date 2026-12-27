# ADR 0008: Sincronización como plan puro que nunca pierde una versión

- **Estado:** Aceptado (2026-11-11)
- **Revisado en parte por el ADR 0034:** la copia de un choque va en `conflicts/<aparato>-<huella>/<ruta original>`, no junto al original con un sufijo. Lo demás sigue vigente.
- **Decisiones:** D59, D62. Premortem, causa 3.
- **Contrato:** `PlanSync`, `SyncPlan`, `SyncOp`, `SyncBase`, `BackupStatus` en `contratos/perfil.ts`

## Contexto

Sin Git en el navegador, unir la copia de trabajo con un espejo es código propio. Es el lugar donde una herramienta así pierde datos, y una sola pérdida basta para perder la confianza.

## Opciones

1. "Gana el último que escribió." Simple; pierde trabajo en silencio.
2. Un CRDT (una estructura que varias copias editan y siempre converge). Potente; sustituye los archivos legibles por un formato propio.
3. Comparación de tres lados por archivo, con reglas por tipo de archivo.

## Decisión

Opción 3.

- **Tres lados:** la lista local, la lista remota y la **base**, que es lo que había en ambos lados tras la última sincronización. Con las huellas de cada archivo se sabe quién cambió qué.
- **Reglas:**
  - Cambió un solo lado: se copia al otro.
  - Cambiaron los dos igual: nada.
  - Cambiaron los dos distinto, en un archivo de líneas (sedimento, actos, humus): se unen las líneas por su clave.
  - Cambiaron los dos distinto, en un nodo: se conservan ambos. La versión local queda en su sitio, la remota junto a ella con el sufijo `.conflict-<equipo>`, y la app avisa.
  - Borrado en un lado y cambio en el otro: gana el cambio.
- **Planificar es una función pura.** Aplicar el plan es aparte y se puede repetir sin daño.
- **Indicador de resguardo.** Siempre visible: qué no está guardado, en qué espejo y desde cuándo.

## Efectos

- Propiedad que se prueba con datos generados al azar: *ninguna versión que estuviera en alguno de los dos lados desaparece tras sincronizar*.
- Los conflictos de nodos se resuelven a mano. Con un solo escritor por perfil serán raros.
- Si la fase de red trae edición simultánea, se añade un tipo de archivo con su propia regla; el resto no cambia.

## Pruebas de principios.md

- **Cuatro desvíos:** no convierte una fuga (trabajar en dos sitios) en destrucción.
- **Líneas:** 3 (lo que se corta rebrota) y 7 (con lima: nunca un gesto brutal sobre los datos). **Peligro que vigila:** Abolición.
