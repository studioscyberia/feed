# Registros de decisión de arquitectura (ADR)

Un registro por cada elección significativa. Todos siguen la misma forma: contexto, opciones, decisión, efectos y pruebas de `principios.md` que pasó.

Un ADR no se edita cuando la decisión cambia: se escribe uno nuevo que lo reemplaza y el viejo lo dice en su estado.

| ADR | Título | Decisiones |
|---|---|---|
| 0001 | El almacén es un árbol de archivos con capacidades | D59, D62 |
| 0002 | Dos capas de datos: sedimento y territorio | D60, D74 |
| 0003 | Identificadores, hash canónico y sobre de pruebas | D61 |
| 0004 | Formato de archivos, vocabulario local y migraciones | D20, D16, D71 |
| 0005 | Identidad mínima y llavero cifrado | D65, D62 |
| 0006 | La maleta: ZIP legible y sellado opcional | D62 |
| 0007 | Recolector portátil, transportes y matriz de fuentes | D58, D19, D73 |
| 0008 | Sincronización como plan puro que nunca pierde una versión | D59 |
| 0009 | Lentes puras, composición de la edición y vista previa | D69, D31, D39 |
| 0010 | Índice en memoria con búsqueda ligera | A05 |
| 0011 | El mundo: puente, caja aislada y cáscara | D64, D41, D42 |
| 0012 | Publicador y red cero | D26, D68, D45 |
| 0013 | IA: adaptadores sin SDK y sugerencias | D47, D48, A06 |
| 0014 | Instancia propia y actualización como acto visible | D63 |
| 0015 | Interfaz con Svelte 5, una sola página y textos por idioma | D16, A05 |
| 0016 | Extensión en dos piezas con WXT | D66 |
| 0017 | Plugins: API interna y manifiesto de permisos | D49, D67 |
| 0018 | Repositorio, pruebas y herramientas | A05, D70 |
| 0019 | Versiones del mundo como dato | D81, D43 |
| 0020 | Palabras clave y relevancia sin IA | D72 |
| 0021 | Varias puertas, un perfil (amplía 0014) | D85 |
| 0022 | El formato es el producto: kit para tu IA, perfil modular y revisión de entrada | D86, D101 |
| 0023 | Sobres, huéspedes, anillos y posadas (extiende 0012) | D87, D88, D89 |
| 0024 | Cifrado con age y maleta en dos (revisa 0005 y 0006) | D95, D97, D98 |
| 0025 | Superficies e intenciones | D90 |
| 0026 | Seguridad como método | D94, D96 |
| 0027 | El territorio se trae hecho (extiende 0011 y 0022) | D102, D103, D104, D105 |
| 0028 | Lectura de páginas sin feed: datos estructurados y lectura genérica (amplía 0007) | D115, D116 |
| 0029 | La extensión ofrece a la app el sitio que la persona está viendo (concreta 0016) | D117 |
| 0030 | Una segunda extensión genera la receta al señalar una entrada (continúa 0028) | D118 |
| 0031 | La app le pide a la extensión que lea una página con el navegador de la persona (realiza 0016, continúa 0030) | D119 |
| 0032 | La app de escritorio recibe lo que la extensión ofrece por una puerta local (completa 0029) | D123 |
| 0033 | Fuentes efímeras: el inicio de una plataforma se lee como una foto que se olvida (sobre 0031, extiende D60 y D110) | D124 |
