# Feed rizomático

Tu mundo (una página propia) y tu feed (tu línea de errancia por internet), en archivos tuyos. Marco y diseño: `CLAUDE.md` y `docs/`.

## Abrirlo

Necesitas Node 22 o más nuevo y pnpm.

```bash
pnpm install
```

```bash
pnpm start
```

Abre <http://localhost:4173/>. (`pnpm start` construye la app y la sirve junto con el recolector local, que es lo que permite leer fuentes RSS sin que el navegador las bloquee. Solo escucha en tu equipo.)

Para desarrollar con recarga en vivo: `pnpm dev`.

## El recorrido

1. **Crear mi mundo**: elige un color, una frase y anota las 24 palabras de rescate.
2. **Mi edición** → agrega la dirección de un sitio o de su feed RSS o Atom (o usa «Probar con una fuente de ejemplo», que no necesita internet). Si el sitio no tiene feed, la app lee la propia página: sus datos estructurados o su listado de entradas. Cada entrada dice por qué aparece.
3. **Retener** lo que quieras conservar: pasa a «Lo que retuve» y ya no caduca.
4. **Guardar maleta** (o **Cerrar** → *Guardar y cerrar*): se descarga un archivo `.mundo`. **Tu perfil vive solo en la pestaña hasta que lo guardes.**
5. **Abrir mi maleta** con ese archivo. Entras sin tu llave: puedes leer y retener.
6. En «Lo que retuve», **Hacer público**. En «Publicar», escribe tu frase y **Descargar mi mundo (.zip)**: es una carpeta de archivos estáticos con tu página; súbela donde quieras.

## Comprobar

```bash
pnpm verify
```

Corre los tipos, las pruebas y la construcción. `pnpm check:pending` lista las piezas que te tocan escribir (`docs/aprendizaje/pendientes.md`).
