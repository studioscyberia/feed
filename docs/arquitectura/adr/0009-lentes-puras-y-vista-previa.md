# ADR 0009: Lentes puras, composición de la edición y vista previa

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D69, D31–D40, D74, D79, D82. Hallazgo E15; abierto A08.
- **Contrato:** `Lens`, `Fold`, `Preview`, `Learn`, `RecipeNode`, `EditionNode`, `Why` en `contratos/feed.ts`

## Contexto

D39 exige una vista previa de las consecuencias de cualquier ajuste, y nadie había dicho cómo calcularla. Si una lente usa el reloj o el azar sin control, la vista previa miente.

## Opciones

1. Calcular la vista previa con un simulador aparte.
2. Hacer que plegar sea una función pura y comparar dos resultados.

## Decisión

Opción 2.

- **Una lente** recibe sedimento, vista del territorio, estado de aprendizaje, lo ya visto, una función de azar con semilla y la hora, y devuelve candidatos. Cada candidato trae su **porqué**: la lente y una ruta de pasos, cada uno una clave de mensaje con sus datos. El puntaje sirve para ordenar dentro de la lente y nunca se muestra.
- **Componer:** la receta lista bloques (tantas entradas de tal lente) e intervalos. El compositor toma de cada lente sin repetir y arma la edición. No hay un puntaje global que mezcle lentes.
- **Vista previa:** plegar con la configuración actual y con la propuesta, con la misma semilla, y mostrar qué entra, qué sale y cuánto aporta cada lente.
- **Aprendizaje:** se calcula desde el registro de actos con decaimiento. No se guarda ningún peso como rasgo: se recalcula.
- **Lentes de la v1:** novedades, intereses, indagación, deriva, reencuentro y convergencias.
- **Deriva:** paseo al azar con reinicio desde donde está la persona, con un exponente que castiga a los nodos muy enlazados.
- **Modo continuo:** plegar con la misma semilla y pedir la página siguiente; cada página exige un gesto (D38).

## Efectos

- Las lentes se prueban con archivos dorados: una entrada fija y su edición esperada.
- Una receta compartida produce lo mismo en otra máquina con los mismos datos.
- Plegar no puede leer del disco ni de la red: todo llega como argumento.
- El aprendizaje se puede auditar: cada peso dice de qué actos sale (D32).

## Pruebas de principios.md

- **Dos preguntas:** no prejuzga qué es relevante; cada lente es una hipótesis visible.
- **Líneas:** 4 (el plegado es local, visible y revisable; cada recomendación con su ruta) y 5 (sin cifra visible). **Peligro que vigila:** Intérprete universal y Poder (una receta dominante: no hay receta por defecto).
