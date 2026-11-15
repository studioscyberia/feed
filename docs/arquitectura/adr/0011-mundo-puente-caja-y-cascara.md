# ADR 0011: El mundo: puente, caja aislada y cáscara

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D64, D41, D42, D77. Hallazgo E08.
- **Contrato:** `WorldApi`, `BridgeRequest`, `SandboxPolicy`, `PublicNode`, `DeriveTokens` en `contratos/mundo.ts`

## Contexto

El mundo es código que la persona, una plantilla o la IA escriben. La política de contenido del navegador no cubre todas las vías de salida de datos. Y un hosting gratuito suele servir la app y el mundo desde la misma dirección, con lo que el código del mundo publicado podría leer el almacenamiento de la app.

## Opciones

1. Solo caja aislada y política de contenido.
2. Mundo sin JavaScript.
3. Cuatro barreras.

## Decisión

Opción 3.

1. **Vista pública.** El código del mundo solo recibe `PublicNode`: nodos que la persona ya marcó como públicos, sin procedencia interna ni rutas del perfil. Lo privado lo pinta la app.
2. **Caja aislada.** Un iframe con `sandbox="allow-scripts"`, sin `allow-same-origin`. El documento se arma como dato y lleva una política que niega conexiones, formularios y cambio de base. Se permiten imágenes y medios por `https`, porque lo que el mundo conoce ya es público.
3. **Cáscara.** La carpeta pública no sirve el código del mundo como página. La página pública es una cáscara generada por el proyecto, que carga el código del mundo como dato y lo ejecuta en la misma caja aislada. Así el mundo no tiene acceso al origen aunque comparta dirección con la app. La cáscara lleva además el contenido público como HTML simple, para lectores sin JavaScript y para los microformatos.
4. **Refuerzo.** Donde el hosting permite cabeceras, se añade `Connection-Allowlist` y una política de contenido.

- **Una sola API.** El código del mundo habla con `window.mundo`. En la app, esa API envía mensajes a la app. En la carpeta pública, lee los archivos de `data/`. El mismo mundo corre en los dos sitios sin cambios.
- **Editor.** CodeMirror 6, cargado solo al abrir el editor.
- **Marca.** Una función pura convierte la marca en variables CSS.

## Efectos

- Una fuga desde el mundo no revela nada nuevo.
- El mundo no puede pedir datos a la red por su cuenta: lo que muestra viene del perfil. Es una limitación deliberada de la v1.
- Publicar en una dirección distinta de la app sigue siendo lo recomendado; el publicador avisa si coinciden.
- La cáscara es código del proyecto en cada mundo publicado: debe ser mínima y estar muy probada.

## Pruebas de principios.md

- **Tres cuerpos:** se vigila el vacío (un mundo que no puede hacer nada): el puente ofrece consultas, zonas, diseño y navegación.
- **Líneas:** 6 (membrana: el círculo se abre por donde la persona decide). Salvaguarda 3. **Peligro que vigila:** Poder (la cáscara como pieza obligada: es reemplazable por quien bifurque).
