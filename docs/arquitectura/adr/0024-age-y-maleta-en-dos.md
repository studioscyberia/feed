# ADR 0024: Cifrado con age y maleta en dos

- **Estado:** Aceptado (2026-11-12). Revisa los ADR 0005 y 0006 en dos puntos; el resto de ambos sigue vigente.
- **Decisiones:** D95, D97, D98, D62. Puntos de mejora C05, C10 y C15.
- **Contrato:** `SealedBox`, `BundleHeader`, `BundlePart`, `Bundler`, `RescueSheet` en `contratos/perfil.ts`

## Contexto

Dos cosas del diseño anterior no aguantan el uso de una persona corriente:

- El sellado usaba un contenedor propio. Si la app desaparece, nadie más sabe abrirlo.
- La maleta era un solo archivo que se reescribía entero. Con fotos, cada guardado tarda más, y en los navegadores que no escriben en el sitio es una descarga completa cada vez.

## Opciones

- **Sellado:** contenedor propio, o **age**, un formato público de cifrado de archivos con implementación en TypeScript para navegadores.
- **Maleta:** un archivo; dos partes; o medir antes de decidir.

## Decisión

**Cifrado con age.** Las cajas del llavero y la maleta sellada son archivos age cifrados con la frase.

- Se implementa con `typage` (paquete `age-encryption`), fijado a una versión exacta y probado con vectores conocidos del formato.
- La semilla, las 24 palabras, la derivación de facetas y las firmas no cambian (ADR 0005).
- La persona puede abrir su maleta sellada con cualquier herramienta age.

**Maleta en dos.**

- **Parte principal:** un ZIP pequeño con lo que cambia: textos, enlaces, configuración, el mundo. Lleva la lista de todas las partes con su hash.
- **Paquetes de medios:** archivos que solo se añaden. Un paquete escrito no se vuelve a escribir. Cuando llega a un tamaño, se abre el siguiente.
- Las imágenes se reducen al entrar; el original se guarda solo si la persona lo pide.
- Al abrir, la app comprueba que estén todas las partes y dice cuál falta.
- Sellar cifra cada parte por separado.

**Hoja de rescate.** Al crear la llave, la app genera una página para imprimir con las 24 palabras, el mismo contenido como código y las instrucciones para recuperar. Dice en grande que quien la tenga tiene la llave.

## Efectos

- Éxodo también para lo sellado: no depende de esta app.
- Menos criptografía propia que revisar.
- Guardar es rápido aunque el perfil tenga muchas fotos.
- La maleta ya no es un solo archivo: son varios que hay que llevar juntos. En una carpeta o en una USB no se nota; al enviarla por un canal, sí.
- `typage` es joven (versión 0.3) y tiene poca actividad. Si deja de mantenerse, el formato sigue siendo público y hay otras implementaciones.
- Borrar un medio no libera espacio hasta compactar los paquetes, que es un acto de la persona.

## Pruebas de principios.md

- **Dos preguntas:** cómo está hecho: con un formato que otros ya leen.
- **Líneas:** 3 (refugio y éxodo) y 2 (sobriedad: se quita código propio). **Peligro que vigila:** Abolición (perder una parte; confiar en un papel).
