# ADR 0003: Identificadores, hash canónico y sobre de pruebas

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D61, D21. Hallazgo E05.
- **Contrato:** `NodeId`, `Sha256`, `Proof`, `Codec.canonicalize` en `contratos/datos.ts`

## Contexto

D21 pedía "hash y firma desde el primer día" sin decir qué identifica a un nodo ni qué se firma. Cuatro trampas: un nodo que cambia no puede llamarse por el hash de su contenido; un identificador con el nombre del proveedor rompe los enlaces al mudarse; firmar archivos que se editan a mano rompe las firmas; y la curva de la firma ata a una red futura.

## Opciones

1. El identificador es el hash del contenido.
2. Identificador estable y aleatorio, más un hash por versión y la firma aparte.
3. Identificador dentro del espacio de nombres de una faceta.

## Decisión

Opción 2.

- **Identificador:** `urn:uuid:` con UUID versión 7 (RFC 9562), que incluye la fecha y por eso se ordena. Una URI externa es su propio identificador.
- **Hash:** SHA-256 del nodo en forma canónica JCS (RFC 8785), sin el campo `proofs`. Para un nodo en Markdown, el cuerpo entra como el campo `body`. Se escribe `sha256-` más el valor en base64url.
- **Prueba:** un objeto en la lista `proofs` con su tipo (`ed25519-jcs-2026`), la llave (`did:key`), la fecha, el hash que cubre y la firma. La lista admite varias pruebas y tipos que esta versión no conoce, que se conservan.
- **Cuándo:** el publicador, la exportación y cualquier envío exigen una prueba vigente. En lo privado es opcional y la v1 no firma lo privado.

## Efectos

- Mudarse de almacén no rompe ningún enlace.
- Editar un archivo a mano no invalida nada en lo privado; al publicar se vuelve a firmar.
- Una red que use otra curva añade una prueba más al mismo nodo.
- Dos copias del mismo nodo con el mismo contenido tienen el mismo hash aunque el archivo tenga otro orden de claves.
- Se depende de una implementación de JCS: se fija con archivos dorados, incluidos números y caracteres especiales.

## Pruebas de principios.md

- **Dos preguntas:** no prejuzga la red futura.
- **Líneas:** 3 (territorio transportable), 1 (margen de descodificación) y 7 (se intercala una prueba). **Peligro que vigila:** Intérprete universal.
