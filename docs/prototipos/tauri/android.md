# Android: el APK de hoy (X18a)

Primer peldaño de la app móvil (`../../plan/11-movil.md`, decisión D122). La pregunta: **¿corre en un teléfono real la app que ya existe?** Este archivo dice cómo se construye el APK, cómo instalarlo en el teléfono del usuario (un Redmi, según dijo; falta confirmar el modelo exacto) y deja la tabla de lo que funciona y lo que falla. Lo que no se ha probado dice «sin probar»: nada aquí se ha corrido todavía en un teléfono.

## Qué es este APK

- **APK** es el archivo que instala una app en Android, como el `.exe` en Windows.
- Este es de **depuración**: se firma con una llave de depuración que cualquiera puede generar y permite tráfico sin cifrar (`usesCleartextTraffic` en `src-tauri/gen/android/app/build.gradle.kts`). Sirve para probar en tu teléfono. **No se le pasa a nadie más.** La versión de salida lo apagará.
- Solo trae la versión **arm64**, que es la de casi todos los teléfonos de hoy. No corre en el emulador de un PC con procesador Intel o AMD (ese pide x86_64); si hace falta, se añade.
- El nombre en pantalla es «Feed rizomático (prototipo)» y el identificador, `app.feedrizomatico.prototipo.debug` (la terminación `.debug` es de la versión de depuración).
- Es **la misma app web** (Svelte) dentro de Tauri, con dos adaptadores nativos que ya existían: el transporte HTTP (`src/collector/tauri-transport.ts`) y el guardado en la carpeta de datos de la app (`src/app/tauri-autosave.ts`). X18a no añade código nativo.

## Cómo se construye

Un trabajo manual de la integración continua (CI, la comprobación automática de GitHub), `android-apk` en `.github/workflows/ci.yml`:

1. En GitHub: pestaña **Actions** → **ci** → **Run workflow** → elige la rama → marca **android** → **Run workflow**.
2. Tarda unos diez minutos la primera vez (la segunda corrida tardó unos nueve). Al terminar, el APK queda como archivo descargable (`feed-rizomatico-android-debug`) al final de la página de esa corrida.
3. Internamente: prepara Java 21, Rust con el destino `aarch64-linux-android` y construye con `pnpm tauri android build --debug --apk --target aarch64`. El runner de GitHub ya trae el SDK y el NDK de Android (las herramientas para compilar para Android). Hasta tres intentos, porque Gradle baja muchos paquetes de repositorios públicos y uno puede negarse a contestar.

### Resultado de las corridas del CI

| Corrida | Qué pasó |
|---|---|
| Primera | Falló sin llegar a compilar nada de Android: Maven Central contestó `429 Too Many Requests` al resolver `kotlin-gradle-plugin`. Era la red, no el código. Se añadió caché de Gradle y de Cargo y hasta tres intentos. |
| Segunda (13-dic-2026) | **Construyó el APK**, a la primera, sin usar los reintentos. El APK pesa 177 404 123 bytes (unos 169 MiB) y el archivo descargable, comprimido, 48 961 000 bytes (unos 47 MiB). Es de depuración: «unoptimized + debuginfo» en el registro. La versión de salida será mucho más chica, pero no se midió. |
| Tercera (14-dic-2026), **con la piel Micelio** | Construyó el APK (corrida `49405832947`, rama con `main` ya unido al PR #8). Pesa 177 597 259 bytes, unos 193 KB más que el primero, que cuadra con las cuatro tipografías (153 KB) y los dibujos de la piel; es un indicio, no una prueba de que esté dentro. Archivo descargable de 49 146 596 bytes (unos 47 MiB). **Este es el que hay que instalar.** |

## Instalarlo en un Redmi

Los pasos exactos cambian entre versiones de HyperOS (la capa de Xiaomi). Lo que sigue es lo habitual; si tu pantalla dice otra cosa, cuéntalo y se ajusta esta guía.

1. **Bajar el APK.** Descargar el archivo desde la página de la corrida en GitHub (pide iniciar sesión) llega como un `.zip`: hay que descomprimirlo. Lo más cómodo es bajarlo en el PC y pasarlo al teléfono por cable USB o por tu nube, y abrirlo desde el administrador de archivos.
2. **Permitir instalar desde fuera de la tienda.** Al abrir el APK, Android pregunta si dejas que **esa app** (Archivos, Chrome o la nube que usaste) instale aplicaciones desconocidas. Se permite solo a esa app. Suele estar en *Ajustes → Privacidad → Permisos especiales → Instalar aplicaciones desconocidas*.
3. **Avisos de seguridad de Xiaomi o de Google.** Es normal que salga un aviso de «app no verificada» o que el escáner de seguridad de Xiaomi la revise: es una app de depuración sin firma de tienda. Se instala con «Instalar de todos modos».
4. **Abrirla.** Debería mostrar la pantalla «Feed» con «Agregar una fuente».

Cuántos pasos tomó y dónde te atascaste es el dato más útil de esta ficha (prueba de la persona que no programa, D84): apúntalo en la tabla de abajo.

## El recorrido que hay que probar

En el teléfono, en este orden. Cada paso termina con «funcionó» o con lo que viste.

1. Agregar una fuente por su dirección (un blog con feed RSS; suele terminar en `/feed`, `/rss` o `/atom.xml`). **No uses «Probar con una fuente de ejemplo»**: ese botón pide el archivo de ejemplo a la dirección de la propia app, que en Tauri termina en `.localhost`, y el guardián de direcciones (`allowFeedUrl` en `src/collector/url-policy.ts`) rechaza esos nombres. Es lo que se ve leyendo el código, no algo probado en el teléfono; si el botón funciona, anótalo, y si falla con «La app bloqueó esta dirección por seguridad», es lo esperado y se arregla después (por ejemplo, llevando el ejemplo dentro de la app en vez de pedirlo por red).
2. Ver las entradas y, de una, **Retener** una.
3. **Guardar maleta** (el archivo `.mundo`). Anotar dónde la dejó.
4. **Cerrar la app del todo** (deslizarla fuera de las recientes) y volver a abrirla.
5. Comprobar que lo guardado sigue ahí: la fuente, las entradas, lo retenido.
6. Girar el teléfono y abrir el teclado al escribir una dirección.
7. Usar el botón o gesto de **atrás** en varias pantallas.

## Qué funciona y qué falla

Se llena en el teléfono. Hoy todo está **sin probar** salvo la primera fila: el APK existe, pero nadie lo ha abierto todavía en un teléfono.

| Qué | Resultado | Notas |
|---|---|---|
| El CI construye el APK | **Funciona** (segunda corrida) | 169 MiB sin comprimir, 47 MiB descargando. De depuración, no de salida |
| Se instala en el teléfono | Sin probar | Pasos que tomó y dónde se atascó |
| Abre y dibuja la pantalla «Feed» | Sin probar | |
| Agregar una fuente por su dirección (red nativa, sin CORS) | Sin probar | Es lo que la web instalada **no** podía hacer (`../../movil.md`, sección 2) |
| Retener, guardar la maleta, cerrar y reabrir sin perder lo guardado | Sin probar | La prueba que más importa (peligro de Abolición) |
| Teclado: no tapa el campo de la dirección | Sin probar | |
| Botón o gesto de atrás | Sin probar | La app es de una sola página: puede cerrarla en vez de volver |
| Pantalla de 360 px | Sin probar | Hay reglas hasta 420 px (D90) |
| Arranque en frío (segundos hasta ver la pantalla) | Sin probar | Mide con la app cerrada del todo |
| Plazo de las recetas (D112) | Sin probar | Ver abajo |

**Qué teléfono es.** Dijiste «Redmi 16»; confírmame el modelo exacto y la versión de Android (*Ajustes → Acerca del teléfono*). El plazo de las recetas se anota con ese dato.

## La piel «Micelio» en el teléfono

**El primer APK (corrida 49175790374) no la trae**: se construyó antes de que se uniera el PR #8 y muestra la interfaz clara y neutra de antes. El PR #8 (D120 y D121) se unió a `main` el 14 de diciembre de 2026 y esta rama ya lo incluye, así que **el APK nuevo sí la trae** (el número de su corrida está en el PR #12). Usa el nuevo: prueba lo mismo de X18a y además el aspecto.

Lo que pide medirse entonces, con el vidrio «Soplado» (el estilo de fábrica):

| Qué | Resultado | Cómo se mira |
|---|---|---|
| El desplazamiento no se traba | Sin probar | Baja y sube por una edición de unas 20 tarjetas. Luego pulsa «Modo sobrio» y repite: si solo se traba con la piel, el culpable es el desenfoque del vidrio |
| La batería no se come | Sin probar | Cinco minutos de uso con la pantalla encendida; compara el porcentaje con y sin «Modo sobrio». Es una pista, no una medición |
| Se lee a pleno sol | Sin probar | Sal a una ventana o al exterior: el violeta sobre negro se ve distinto con la pantalla al máximo |
| «Modo sobrio» se enciende solo con «Quitar animaciones» de Android | Sin probar | D120 dice que sí (menos movimiento). Está por comprobar que el WebView del Redmi lo pasa a la página |
| Los mandos del panel «Piel» sobreviven a cerrar la app | Sin probar | D121 dice que **no** se guardan. Android cierra apps con frecuencia, así que en el teléfono se pierde más a menudo que en una pestaña |

**Qué sé del costo (leído en el código del PR #8, no medido).** `skin.css` usa `backdrop-filter` en 8 sitios y `blur()` en 5: el desenfoque de lo que hay detrás de cada tarjeta es lo más caro de dibujar en un teléfono de gama media. En cambio no tiene animaciones propias, así que no mueve nada por su cuenta (importa por el peligro de Hipnosis y por la batería). Las cuatro tipografías pesan unos 150 KB en total.

## El plazo de las recetas en el teléfono (D112)

D112 fijó 5 s para extraer una receta, medido en un PC. La guía para medirlo en un teléfono está en `docs/prototipos/medicion-plazo-recetas.md` del PR #7 (todavía sin unir a `main`). Hacen falta dos cosas que hoy no están aquí: esa guía y una receta sobre una página con listas enormes. **Queda pendiente** para cuando se una el PR #7 o cuando el usuario pida otra vía. No se cierra el pendiente de D112 con X18a hasta entonces.

## Para el siguiente peldaño: cosas del Redmi

Nada de esto hace falta para X18a (la app solo corre con la pantalla encendida y delante), pero conviene saberlo antes de X18b y X18c:

- **Ahorro de batería de Xiaomi.** HyperOS limita las apps en segundo plano por app (*Ajustes → Apps → Administrar apps → la app → Ahorro de batería*). El plan ya dice que el teléfono actualiza **solo en primer plano** (`../../movil.md`, regla 4); aun así, si más adelante algo debe seguir con la pantalla apagada, hará falta «Sin restricciones» en esa app.
- **Recibir lo compartido (X18b).** El menú «Compartir» de Xiaomi puede ordenar o esconder apps; hay que probar que el Feed aparece y en qué lugar.
- **WebView.** El lector sin pantalla (X18c) usa el WebView del sistema, que en Xiaomi se actualiza por Google Play. Se anotará su versión al probar.

## Cómo se abusa de esto

- Un APK de depuración que se reparte: lleva una llave que no protege nada y acepta tráfico sin cifrar. Por eso no se reparte.
- Un APK falso con el mismo nombre. Al instalar, el único origen de confianza es esta corrida de CI de este repositorio: se baja desde ahí y de ningún otro sitio.
- Permisos: el APK pide solo `INTERNET`. Si algún día aparece otro permiso en esta guía, es un cambio que revisar.

## Lo que no pude comprobar

El entorno donde trabajo no deja bajar el archivo del CI (el servidor de GitHub que lo guarda está bloqueado), así que **no abrí el APK por dentro**: no sé de primera mano qué permisos pide en el manifiesto ni qué archivos trae. Lo único comprobado es que Gradle terminó (`Finished 1 APK`) y el tamaño que dice el registro. La revisión de permisos se hace al instalarlo: Android los lista en *Ajustes → Apps → la app → Permisos*.
