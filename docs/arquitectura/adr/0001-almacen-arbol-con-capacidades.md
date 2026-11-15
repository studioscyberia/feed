# ADR 0001: El almacén es un árbol de archivos con capacidades

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D59, D62. Hallazgos E02 y E03.
- **Contrato:** `Store`, `StoreCapabilities` en `contratos/perfil.ts`

## Contexto

D18 decía "el primer almacén es un repositorio Git privado". Desde una página web, GitHub no deja hablar Git sin un servidor intermedio que vería la llave. El navegador puede borrar su almacenamiento local. Y con el perfil portátil (D62) el perfil debe poder vivir en una USB.

## Opciones

1. **Git como contrato**, con `isomorphic-git` y un servidor intermedio. Neutral entre proveedores Git; añade un servidor que ve el token.
2. **Solo la API de GitHub.** Sin intermediario; ata la v1 a un proveedor.
3. **Un árbol de archivos con capacidades.** El contrato es leer, escribir, listar y borrar archivos. Cada adaptador declara qué más sabe hacer: lotes atómicos, escritura condicional, historial, aviso de cambios.

## Decisión

Opción 3. Seis adaptadores en la v1: `memory` (pruebas), `opfs` (copia de trabajo), `folder` (carpeta local, solo navegadores Chromium), `node-fs` (recolector y terminal), `github` (API de datos de Git, que escribe varios archivos en un solo commit) y `bundle` (la maleta). La huella de cada archivo es el hash de su contenido en todos los adaptadores.

## Efectos

- Ningún servidor intermedio. La app funciona sin ninguna cuenta.
- Cambiar de proveedor es escribir un adaptador.
- Ninguna función del núcleo puede suponer que hay historial: la bitácora vive en los datos (ADR 0019).
- La sincronización entre dos almacenes es código propio y es donde se pueden perder datos: ver ADR 0008.
- Regla: tres adaptadores de espejo en la v1 (carpeta, GitHub, maleta). El cuarto llega cuando alguien lo necesite.

## Pruebas de principios.md

- **Tres cuerpos:** lleno; los archivos circulan entre soportes. Se vigila el canceroso con el límite de adaptadores.
- **Dos preguntas:** está hecho de archivos; no prejuzga proveedor, navegador ni cuenta.
- **Abre o cierra:** abre; cualquier herramienta que lea archivos trabaja con el perfil.
- **Cuatro desvíos:** evita el nodo obligado del servidor intermedio.
- **Líneas:** 1, 2 y 3. **Peligro que vigila:** Poder.
