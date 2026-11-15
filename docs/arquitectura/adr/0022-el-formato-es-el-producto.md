# ADR 0022: El formato es el producto: kit para tu IA, perfil modular y revisión de entrada

- **Estado:** Aceptado (2026-11-12)
- **Decisiones:** D86, D84, D101. Idea del usuario en la ronda de consolidación.
- **Contrato:** `ModuleId`, `ProfileManifest.modules`, `EntryReview`, `Door.review`, `ProfileSource` (`text-bundle`) en `contratos/perfil.ts`

## Contexto

El usuario lo dijo así: la persona crea su espacio, su ritornelo, con la IA con la que ya trabaja; lo demás se agrega cuando se une al sistema. Hasta ahora la IA vivía dentro de la app y exigía una clave de pago.

## Opciones

1. La IA dentro de la app como único camino.
2. Publicar el formato y dejar que cualquier IA lo escriba.
3. Las dos, con la segunda primero.

## Decisión

Opción 3, y la IA dentro de la app pasa a la versión 1.1 (D101).

**El perfil es modular.** El núcleo es el módulo `world`: la marca, el mundo y lo que la persona escribe. Lo crea ella. Los demás módulos se añaden al unirse y se pueden quitar sin romper el perfil:

| Módulo | Qué añade |
|---|---|
| `world` | Marca, mundo, zonas, lo escrito. **El núcleo** |
| `feed` | Fuentes, sedimento, lentes y recetas |
| `steps` | Publicar, seguir, sobres, anillos |
| `backup` | Espejos y maleta sellada |
| `cartographer` | La IA dentro de la app (versión 1.1) |

**El kit para tu IA** es una carpeta pública y versionada del proyecto:

- la descripción del formato en lenguaje llano y su JSON Schema;
- un texto listo para pegar en cualquier IA, que entrevista a la persona (su marca, lo que hace, lo que quiere mostrar) y produce su mundo;
- dos formas de salida: una maleta, si la IA puede entregar archivos, o un **mundo en un texto**, un solo documento que la persona copia y la puerta desempaca;
- ejemplos que pasan la revisión.

**La revisión de entrada** se aplica a todo perfil que no creó esta puerta, venga de una IA o de otra persona. No ejecuta nada. Comprueba tamaños, número de archivos, rutas y esquemas; deja fuera el llavero, los permisos de plugins y los espejos que traiga; e informa de si el mundo trae código, que correrá solo en la caja aislada. La persona ve el resultado antes de entrar.

**La llave nunca la crea una IA.** La semilla y la frase nacen en la puerta, después de la revisión.

**Unirse** son tres gestos separados y opcionales: abrir el perfil en una puerta, publicarlo y aparecer en un anillo o una posada (ADR 0023).

## Efectos

- Cualquiera puede hacer su mundo con la herramienta de IA que ya usa y paga, o con ninguna.
- El formato y su validador pasan a ser lo primero que el proyecto publica. Un mundo puede existir antes de que la app tenga editor.
- Lo que una IA produce es contenido no confiable: por eso la revisión y la caja aislada.
- El proyecto no controla qué IA usa la gente ni cómo. El kit recomienda no dar a la IA datos privados que no hagan falta.

## Pruebas de principios.md

- **Dos preguntas:** cómo está hecho: de archivos descritos en público. No prejuzga herramienta, proveedor ni pericia.
- **Abre o cierra:** abre a quien no programa y a cualquier IA presente o futura.
- **Líneas:** 1 (margen de descodificación), 2 (ninguna IA ni proveedor es centro), 6 (el territorio lo hace la persona) y 7 (artesano con sus herramientas). **Peligro que vigila:** Intérprete universal (que la IA decida cómo es la persona: el kit pregunta, no deduce) y Poder (un proveedor de IA como paso obligado).
