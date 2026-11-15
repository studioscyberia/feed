# ADR 0015: Interfaz con Svelte 5, una sola página y textos por idioma

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D16, D13, D40, D38; respuesta del usuario sobre el stack.
- **Contrato:** `RouteStep.key` en `contratos/feed.ts` (el porqué viaja como clave de mensaje)

## Contexto

La interfaz es la pieza que el usuario más va a leer y tocar mientras aprende. Debe cargar rápido, ser accesible y hablar varios idiomas.

## Opciones

1. React: el ecosistema más grande; más conceptos propios y más peso.
2. Componentes web con Lit: muy cerca de la plataforma; más trabajo manual.
3. Svelte 5: componentes escritos casi como HTML, CSS y JavaScript; poco código generado.

## Decisión

Opción 3, con Vite para construir.

- **Una sola página**, sin servidor. Las rutas viven en la parte de la dirección que va tras `#`, para que funcione en cualquier hosting estático y sin conexión.
- **La interfaz no contiene lógica de dominio.** Llama a los paquetes del núcleo y pinta su resultado. Así casi todo se prueba sin navegador.
- **Textos.** Cada texto visible es una clave en un catálogo por idioma (`es.json`, `en.json`). Los plurales usan lo que trae el navegador. Una comprobación falla si hay un texto escrito directamente en un componente o una clave sin traducir al cerrar un hito.
- **Idiomas.** Se construye en español; al cerrar cada hito se traduce al inglés.
- **Doble vista.** Todo lo que se ve en el mapa existe como lista navegable con teclado y lector de pantalla (D40). En pantallas pequeñas la lista es la vista inicial.
- **Contra la hipnosis.** Nada se reproduce solo; no hay notificaciones por defecto; el flujo continuo carga más con un gesto (D38). Se respetan las preferencias del sistema de menos movimiento.
- **Estilos.** CSS propio con variables; sin biblioteca de componentes.

## Efectos

- Lo que el usuario aprende en la app le sirve para su mundo, que es HTML, CSS y JavaScript.
- Menos bibliotecas disponibles que en React: algunas piezas (el mapa, por ejemplo) se escriben o se adaptan.
- Añadir un idioma es añadir un archivo.

## Pruebas de principios.md

- **Tres cuerpos:** se vigila el canceroso de las dependencias de interfaz.
- **Abre o cierra:** abre a otros idiomas y a lectores de pantalla.
- **Líneas:** 2 (sobriedad) y 5 (sin picos ni cifras en la interfaz). **Peligro que vigila:** Hipnosis y Miedo (copiar la forma de las plataformas).
