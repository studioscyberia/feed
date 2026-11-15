# ADR 0025: Superficies e intenciones

- **Estado:** Aceptado (2026-11-12)
- **Decisiones:** D90, D13, D38, D40. Punto de mejora C04.
- **Contrato:** `Surface`, `Intent`, `Brief`, `Intents` en `contratos/superficies.ts`

## Contexto

El usuario pidió pensar el proyecto para web y para móvil a la vez, y quizá en el futuro para gafas inteligentes. Hasta ahora la interfaz web era la única forma de usar el núcleo, y cada pantalla llamaba a los paquetes por su cuenta.

## Opciones

1. Una app web adaptable y nada más.
2. Una app distinta por aparato.
3. Una capa de intenciones que el núcleo implementa una vez, y superficies delgadas encima.

## Decisión

Opción 3.

- **Intención:** lo que una persona puede pedir, sin decir cómo se muestra: capturar, escribir, leer la edición, retener, responder, abrir un sobre, abrir o cerrar el taller, ver el resguardo.
- **Superficie:** un aparato con sus capacidades declaradas: qué pantalla tiene (completa, pequeña, de un vistazo o ninguna) y cómo recibe (teclas, tacto, voz, cámara, lo compartido desde otra app).
- **Forma breve:** todo lo que se muestra tiene un título, una línea y un porqué de una línea. Es lo que lee un lector de pantalla, lo que diría una voz y lo que cabe en un vistazo.
- La interfaz web, la del teléfono y la orden de terminal llaman a las mismas intenciones. Ninguna pantalla habla con los paquetes del núcleo por su cuenta.

**Web y móvil, a la par.** Cada pantalla se diseña a la vez para 360 píxeles de ancho y para escritorio. En Android, la app instalada recibe lo compartido desde otras apps. En iPhone eso no existe para apps web: queda como prototipo de app nativa (X18).

**Gafas, después.** No se construye nada ahora. Lo que este ADR deja listo: un núcleo sin pantalla, la forma breve y la captura por intención. Quedan dos advertencias escritas para cuando llegue:

- Una pantalla siempre delante de los ojos es el caso extremo del peligro de **hipnosis**: valen las mismas reglas de D38, y por defecto no muestra nada que la persona no pida.
- Una cámara que captura lo que se ve captura a otras personas: toca el piso legal (D54) y el peligro de **claridad**.

## Efectos

- El trabajo de accesibilidad y el de nuevas superficies son el mismo trabajo: lo que sirve a un lector de pantalla sirve a una voz y a un vistazo.
- Añadir una superficie es escribir una piel, no rehacer la lógica.
- M0 gana una tarea pequeña, la de las intenciones, antes de las pantallas.
- Las pruebas de extremo a extremo pueden correr sobre las intenciones, sin navegador.

## Pruebas de principios.md

- **Dos preguntas:** cómo está hecho: no prejuzga el aparato.
- **Abre o cierra:** abre a aparatos que aún no existen y a personas que no usan pantalla.
- **Líneas:** 1 (heterogeneidad de aparatos), 2 (sobriedad: una lógica) y 5 (sin pico ni captura de atención en ninguna superficie). **Peligro que vigila:** Hipnosis.
