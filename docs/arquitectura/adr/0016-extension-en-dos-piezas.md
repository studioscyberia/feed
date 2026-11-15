# ADR 0016: Extensión en dos piezas con WXT

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D66, D50, D58. Hallazgo E11.
- **Contrato:** `ExtensionRequest`, `ExtensionResponse` en `contratos/recoleccion.ts`

## Contexto

La captura pasiva de plataformas cerradas ocurre con la sesión de la persona iniciada, que es donde sus términos obligan. Arriesga su cuenta y que una tienda retire la extensión. Pero la extensión también es un transporte necesario para leer fuentes que niegan CORS.

## Opciones

1. Una extensión con todo.
2. Dos piezas: núcleo y plugin aparte.
3. Ninguna captura de plataformas cerradas.

## Decisión

Opción 2.

**Pieza de núcleo** (en este repositorio):

- *Guardar esta página* y *citar esta selección*, cuando la persona lo pide. Produce un ítem de sedimento y, si hay selección, su ancla.
- *Transporte:* hace peticiones a pedido de la app.
- Solo acepta mensajes de la dirección de la instancia de la persona, que ella configura al instalar.
- Sus permisos de red se piden por sitio, al agregar cada fuente.
- No observa la navegación ni lee páginas por su cuenta.
- Se construye con WXT para Chromium y Firefox.

**Plugin de plataformas cerradas** (otro repositorio, fuera de la v1):

- Antes de escribirlo se prueba X05: importar archivos de ArchiveWeb.page, una herramienta de archivado general y mantenida.
- Las exportaciones oficiales van primero, como importadores.
- Si llega a existir, lleva un aviso explícito del riesgo para la cuenta.

**Distribución:** tiendas de Chrome y Firefox; además, firma de Mozilla para distribución propia y carga en modo desarrollador en Chromium. Safari queda fuera de la v1.

## Efectos

- El núcleo queda fuera del terreno de los términos de servicio.
- Sin extensión, la app sigue funcionando con los otros transportes.
- La extensión no tiene la llave ni toca el perfil: entrega datos a la app.

## Pruebas de principios.md

- **Cuatro desvíos:** no convierte una fuga (hacer huir los contenidos de las plataformas) en destrucción (perder la cuenta).
- **Líneas:** 7 (prudencia) y 3 (un transporte más). Salvaguarda 3. **Peligro que vigila:** Miedo y Poder (las tiendas como centro: por eso la distribución propia).
