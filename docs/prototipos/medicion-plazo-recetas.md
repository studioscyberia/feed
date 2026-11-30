# Medir el plazo de las recetas en un teléfono

D112 fijó en 5 s el plazo para extraer una receta, pero lo midió en un PC. Esta guía deja **cómo** medir en un teléfono y **qué hacer con el resultado**. La medición en el teléfono la haces tú: aquí no hay ninguno.

## Qué se mide

Una receta aplica selectores CSS (por ejemplo `li + li`) a una página ya descargada. Esa extracción cuesta CPU, no red, así que depende de la velocidad del aparato. El plazo de 5 s corta la extracción si se pasa (el hilo se mata y la fuente muestra el error); lo que importa saber es **cuánta holgura** queda entre lo que tarda el peor caso razonable y esos 5 s.

`src/collector/recipe-medicion.test.ts` mide cinco páginas de ejemplo y calcula esa holgura. Está apagada en el día a día: solo corre si pones la variable `MEDIR_RECETAS=1`.

```
MEDIR_RECETAS=1 pnpm exec vitest run src/collector/recipe-medicion.test.ts
```

Imprime una tabla con el tamaño de cada página, la mediana y el peor de cinco corridas, y la holgura (`5000 / peor`).

## Referencia: el contenedor de desarrollo (2026-11-30, Node 22)

| Caso | KB | Mediana ms | Peor ms | Holgura |
|---|---|---|---|---|
| 100 KB de artículos (página normal) | 100 | 13 | 35 | 145× |
| 500 KB de artículos | 500 | 26 | 37 | 134× |
| 2 MB de artículos (tope de descarga) | 2000 | 91 | 115 | 43× |
| 10 000 `li` con `li + li` | 486 | 195 | 205 | 24× |
| 19 000 `li` con `li + li` (peor caso probado) | 943 | 764 | 856 | 5,8× |
| 25 000 `li` (el tope de 20 000 elementos corta antes) | 1248 | 28 | 40 | 126× |

Lectura: lo normal sobra por dos órdenes de magnitud. El único caso que se acerca es el peor probado: una lista de ~19 000 elementos con un selector de hermanos (`li + li`), que tarda cerca de 1 s en el PC. **Un aparato unas 6 veces más lento que este contenedor ya agotaría el plazo con ese caso.** Un teléfono de gama baja puede estar en ese rango; por eso hay que medirlo en vez de suponerlo.

## Cómo medir en el teléfono

**Vía A: Termux con Node (la más directa).** Termux es una terminal para Android. Node usa el mismo motor (V8) que el WebView de Android, así que mide la misma CPU, aunque no el coste del WebView.
1. Instala Termux (desde F-Droid) y, dentro, `pkg install nodejs git`.
2. Clona el repositorio, entra en la rama y ejecuta `corepack enable && pnpm install`. No he probado que todas las dependencias de construcción instalen en Android; si falla `pnpm install`, usa la vía B.
3. Ejecuta el comando de arriba y copia la tabla.

**Vía B: dentro de la app.** Prueba la app Android de Tauri con una receta sobre una página con listas muy largas. Si el plazo se agota, la fuente muestra «La receta tardó más de 5 s…», con el código `timeout` (ver D113). Sirve para comprobar el caso real, no para medir con precisión.

## Qué decidir con el resultado

Mira la holgura del peor caso en el teléfono:

- **Más de 3×:** el plazo fijo de 5 s se queda. Anota las cifras en el registro de D112 y cierra el pendiente.
- **Entre 1× y 3×:** el peor caso ya roza el plazo. Opciones: subir el plazo (una receta legítima lenta deja de fallar, y una fuente hostil hace esperar más) o bajar `MAX_ELEMENTS` (se rechazan antes las páginas enormes). Es una decisión tuya: se registra como una D nueva.
- **Menos de 1×:** el peor caso falla en ese teléfono. Es la señal para revisar D112 antes de publicar la app para Android.

Cualquiera de las tres se anota en `decisiones.md` con las cifras y el aparato (modelo y versión de Android).
