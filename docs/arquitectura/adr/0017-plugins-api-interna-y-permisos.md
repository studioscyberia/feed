# ADR 0017: Plugins: API interna y manifiesto de permisos

- **Estado:** Aceptado (2026-11-11)
- **La pantalla de permisos pasa a la versión 1.1 (D101).** Los módulos de fábrica siguen separados por estos contratos.
- **Decisiones:** D49, D67, D11. Hallazgo E14.
- **Contrato:** `PluginManifest`, `Permission`, `PluginHost`, `PluginContext` en `contratos/plugins.ts`

## Contexto

D49 pide plugins en dos niveles. Diseñar un SDK público antes de tener plugins reales es la forma más segura de diseñarlo mal y de gastar meses en ello.

## Opciones

1. SDK público desde la v1.
2. Sin plugins: todo dentro del núcleo.
3. API interna con manifiesto, usada por los módulos de fábrica.

## Decisión

Opción 3.

- **Los módulos de fábrica son plugins.** Cada conector, lente, almacén, adaptador de IA y adaptador de red se registra por la misma API y declara su manifiesto.
- **Manifiesto:** identificador, versión, licencia, nivel, lo que aporta y los permisos que pide.
- **Permisos:** servidores a los que puede pedir, prefijos del perfil que puede leer o escribir, uso de la IA, lugares de la interfaz. No existe un permiso para firmar.
- **Contexto recortado.** Un módulo privilegiado recibe un transporte que solo llega a sus servidores y un almacén que solo ve sus prefijos.
- **Concesión.** Lo concedido vive en `plugins/grants.json`. Los módulos de fábrica vienen concedidos y la persona puede retirarlos.
- **Regla para abrir el SDK:** cuando existan dos plugins reales escritos fuera del núcleo (X09 es el primer candidato).
- **Nivel aislado.** Las lentes son funciones puras y las plantillas son datos. Ejecutar lentes de terceros de forma aislada se diseña al abrir el SDK.

## Efectos

- El contrato se ejercita desde el primer día con usuarios reales: los módulos propios.
- Quitar un módulo opcional no rompe el núcleo: es la prueba n−1.
- No hay tienda ni registro de plugins.

## Pruebas de principios.md

- **Tres cuerpos:** se vigila el canceroso (proliferación de extensiones) retrasando el SDK.
- **Líneas:** 2 (sobriedad; se avanza quitando) y 1 (el contrato conserva margen para lo imprevisto). **Peligro que vigila:** Poder (un registro o una tienda de plugins).
