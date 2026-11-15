# ADR 0005: Identidad mínima y llavero cifrado

- **Estado:** Aceptado (2026-11-11)
- **Revisado en parte por el ADR 0024:** las cajas del llavero usan el formato age en vez de scrypt y AES-GCM propios, y se añade la hoja de rescate. Lo demás sigue vigente.
- **Decisiones:** D65, D62, D23, D25. Hallazgo E10.
- **Contrato:** `Keyring`, `SealedBox`, `Signer`, `Verifier`, `IdentityDocument` en `contratos/perfil.ts`

## Contexto

D23 pedía subclaves revocables y recuperación repartida entre almacenes. Para una persona sin red es maquinaria que no se usa. D62 fijó que la llave viaja cifrada dentro del perfil.

## Opciones

1. El esquema completo de D23.
2. Identidad mínima: semilla, facetas derivadas, documento de identidad.
3. Una sola llave sin facetas.

## Decisión

Opción 2.

- **Semilla:** 32 bytes aleatorios. Se muestra una vez como 24 palabras (BIP-39) para anotar fuera del equipo.
- **Facetas:** la llave Ed25519 de la faceta número *n* se deriva de la semilla con HKDF-SHA-256 y la etiqueta `rz/v1/facet/<n>`. Derivar es de un solo sentido: desde fuera no se pueden relacionar dos facetas.
- **Nombre de la faceta:** `did:key`, que es la propia llave pública codificada.
- **Llavero:** `keyring.json` guarda la semilla y los secretos (tokens, claves de IA) en cajas cifradas con AES-256-GCM. La llave de cifrado sale de la frase con scrypt; sus parámetros viajan con la caja para poder subirlos después.
- **Firmante:** existe solo en memoria, con el perfil abierto y la frase escrita.
- **Documento de identidad:** `identity.json` en el mundo publicado lista las facetas vigentes y las retiradas, cada entrada firmada por su faceta. Retirar una faceta puede nombrar a su sucesora.
- **Fuera de la v1:** llaves por dispositivo, semilla repartida y recuperación social.

## Efectos

- Perder la USB no entrega la llave: hace falta la frase.
- Olvidar la frase se resuelve con las 24 palabras. Perder ambas pierde la identidad, no los datos.
- Límite conocido: si alguien roba la semilla, puede firmar un retiro falso. En la red cero el desempate es la dirección del mundo. La fase de red lo mejora.
- La frase débil es el eslabón débil: la app mide su fuerza al crearla y lo dice.

## Pruebas de principios.md

- **Dos preguntas:** no prejuzga una cuenta ni un registro.
- **Líneas:** 2 (la persona como multiplicidad de facetas), 3 (recuperación sin proveedor) y 6 (la firma forma un dominio; no identifica a un sujeto). **Peligro que vigila:** Miedo (copiar la cuenta de las plataformas).
