# ADR 0004: Formato de archivos, vocabulario local y migraciones

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D20, D16, D71. Hallazgos E17 y E27.
- **Contrato:** `Codec`, `Stored`, `Migration`, `Vocabulary` en `contratos/datos.ts`; `LAYOUT` en `contratos/perfil.ts`

## Contexto

Estaba propuesto "Markdown para publicaciones y JSON-LD para nodos" sin regla. Un procesador JSON-LD estándar descarga el vocabulario de un servidor: una dependencia de red y una fuga.

## Opciones

1. JSON-LD completo con vocabularios remotos.
2. Forma compatible con JSON-LD, vocabulario local.
3. JSON propio sin relación con JSON-LD.

## Decisión

Opción 2, con estas reglas:

- **Una regla de formato.** Si el nodo tiene `body`, el archivo es Markdown con metadatos YAML arriba. Si no, es JSON con sangría de dos espacios y claves en un orden fijo.
- **Vocabulario local.** `@context` vale siempre `"rz:v1"`, un nombre. Su definición vive en `vocabulary/context.json`, dentro del perfil. La app nunca descarga un contexto.
- **Claves en inglés**, reutilizando ActivityStreams, schema.org y W3C Web Annotation donde existen. Los nombres de carpetas también van en inglés. La extensión de la maleta es `.mundo` (D83).
- **Campos desconocidos.** Leer devuelve el nodo y una bolsa con lo que no se reconoce; escribir la devuelve intacta.
- **Validación.** Cada tipo tiene un esquema Zod, del que se genera un JSON Schema publicado para otros lenguajes y para agentes.
- **Versión de esquema** en cada archivo. Una migración es una función pura de una versión a la siguiente. La app migra al leer y escribe la versión vigente. Ante una versión más nueva, no escribe.
- **Lo de fábrica es dato:** tipos de enlace, recetas de ejemplo, plantillas y paquetes de fuentes son archivos del perfil.

## Efectos

- La persona lee sus archivos con cualquier editor; un agente externo también (`AGENTS.md`).
- Exportar a JSON-LD completo es añadir el contexto: no hay que transformar los datos.
- Cambiar el formato cuesta una migración y sus archivos dorados: es deliberadamente incómodo.
- Punto abierto: si el usuario prefiere los nombres de carpeta en español, se cambia antes de M0.

## Pruebas de principios.md

- **Abre o cierra:** abre; otros programas entienden los datos.
- **Salvaguarda 2:** sin parámetros remotos.
- **Líneas:** 1 (margen de descodificación) y 3. **Peligro que vigila:** Intérprete universal (el vocabulario es editable) y Poder (lo de fábrica como canon).
