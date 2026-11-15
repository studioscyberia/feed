# ADR 0006: La maleta: ZIP legible y sellado opcional

- **Estado:** Aceptado (2026-11-11)
- **Revisado en parte por el ADR 0024:** la maleta tiene una parte principal y paquetes de medios, y el sellado usa el formato age. Lo demás sigue vigente.
- **Decisiones:** D62 y la respuesta del usuario sobre cifrado ("legible, con sellado opcional").
- **Contrato:** `Bundler`, `BundleHeader`, `MirrorConfig.sealed` en `contratos/perfil.ts`

## Contexto

Una página web solo abre carpetas del equipo en navegadores Chromium. Un archivo único se abre y se guarda en cualquiera. Además, la persona quiere poder cerrar su perfil cuando lo deja en un soporte en el que no confía, sin perder los archivos legibles el resto del tiempo.

## Opciones

1. Siempre una carpeta.
2. Siempre un archivo cifrado.
3. Carpeta legible, con una maleta que la empaca, y sellado opcional.

## Decisión

Opción 3.

- **Maleta:** un archivo ZIP con extensión `.mundo` que contiene la carpeta del perfil tal cual, sin `.rz/`. Cualquier sistema operativo lo abre. Se escribe con la biblioteca `fflate`.
- **Abrir:** en cualquier navegador, con el selector de archivos. La app desempaca a la copia de trabajo.
- **Guardar:** en Chromium, sobre el mismo archivo. En los demás, como descarga con el mismo nombre; la app avisa de que hay que reemplazar el archivo anterior.
- **Maleta sellada:** el ZIP cifrado por bloques con AES-256-GCM y una llave derivada de la frase con scrypt. Lleva una cabecera en claro con el formato, la versión y los parámetros de derivación. Extensión `.mundo-sellada`.
- **Espejos:** cada espejo declara si recibe archivos legibles o una maleta sellada.

## Efectos

- El perfil funciona en todo navegador.
- Guardar una maleta reescribe el archivo entero: es lento si el perfil crece mucho. Lo vigila un presupuesto de rendimiento; el territorio es pequeño por diseño (ADR 0002).
- Sellar protege lo privado en la USB; sin sellar, quien la encuentre lee todo salvo la llave. La app lo dice al crear el perfil.
- Una maleta sellada no sirve como espejo para el recolector, que necesita leer las fuentes: ese espejo usa el alcance `sediment-and-feed` sin sellar.

## Pruebas de principios.md

- **Tres cuerpos:** lleno; el perfil circula entre navegadores y soportes.
- **Abre o cierra:** la maleta abierta abre; la sellada es el refugio (línea 3).
- **Líneas:** 3 (refugio y éxodo) y 6 (membrana). **Peligro que vigila:** Abolición (una maleta sellada con la frase olvidada se abre solo con las 24 palabras).
