# ADR 0021: Varias puertas, un perfil

- **Estado:** Aceptado (2026-11-12). Amplía el ADR 0014, que sigue vigente para la instancia web propia.
- **Decisiones:** D85, D63, D84. Punto de mejora C02 de `consolidacion.md`.
- **Contrato:** `Door`, `Surface` en `contratos/perfil.ts` y `contratos/superficies.ts`

## Contexto

"Tu instancia es tuya" protege de un centro, pero exige copiar un repositorio y desplegarlo. Eso deja fuera a casi todo el mundo, y el proyecto ahora es para todos (D84). Como la app no guarda nada de la persona (D62), nada obliga a que haya una sola forma de tenerla.

## Opciones

1. Solo la instancia web propia.
2. Una app instalable como camino principal.
3. Varias puertas que abren el mismo perfil.

## Decisión

Opción 3. Cuatro puertas, con las mismas reglas: **ninguna guarda nada de la persona y ninguna se actualiza sola.**

| Puerta | Qué es | Para quién | Estado |
|---|---|---|---|
| Archivo único | Una sola página HTML con toda la app, que se guarda junto al perfil y se abre con doble clic | Quien quiere llevarlo todo en una USB | Prototipo X15 |
| App instalable | La misma app empaquetada para escritorio, con acceso a disco y peticiones sin CORS | Quien quiere lo más cómodo | Prototipo X06 |
| Instancia web propia | La del ADR 0014 | Quien sabe desplegar un sitio | En el plan (M1-D2) |
| Puerta comunitaria | Una instancia web que alguien aloja para otros | Quien no quiere instalar nada | Permitida, con huella |

- **Huella.** Cada construcción tiene un hash. Toda puerta lo muestra, y la persona puede compararlo con el que publican varios firmantes independientes. Una puerta comunitaria cuya huella no coincide con ninguna versión publicada lo dice en pantalla.
- **Varios firmantes.** Publicar una versión no depende de una sola persona ni de una sola cuenta.
- **La misma app.** Las cuatro puertas son la misma construcción con distinto envoltorio. Lo que cambia entre ellas son dos adaptadores: el almacén y el transporte.

## Efectos

- Cualquiera puede empezar sin desplegar nada.
- Hay más variantes que mantener. Por eso el archivo único y la app instalable entran como prototipos con criterio, y no como compromisos.
- Una puerta comunitaria es un pequeño centro local: quien la aloja puede servir código alterado. La huella lo hace visible; no lo impide. La interfaz recomienda una puerta propia a quien guarde algo que le importe.
- Firmar instaladores tiene condiciones y a veces costo (ver `consolidacion.md`, sección 3).

## Pruebas de principios.md

- **Abre o cierra:** abre; es la prueba de la persona que no programa.
- **Tres cuerpos:** se vigila el canceroso (variantes) con prototipos y criterio.
- **Líneas:** 2 (ningún centro: muchas puertas, ninguna obligatoria), 3 y 6. **Peligro que vigila:** Poder (quién publica las versiones; una puerta comunitaria dominante).
