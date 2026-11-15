# ADR 0018: Repositorio, pruebas y herramientas

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** A05, D70, D14, D55; respuesta del usuario sobre el stack.
- **Contrato:** no tiene tipos propios; se desarrolla en `../../ingenieria.md`

## Contexto

Varios agentes construirán en paralelo. Necesitan fronteras claras entre paquetes, pruebas que digan sin ambigüedad si algo está terminado y herramientas que no sean un centro.

## Opciones

- **Repositorio:** uno con paquetes, o varios. Uno permite cambiar un contrato y sus usos en un solo cambio.
- **Gestor de paquetes:** pnpm, npm o yarn. pnpm es estricto con dependencias no declaradas.
- **Pruebas:** Vitest o Jest; Playwright o Cypress.
- **Estilo:** ESLint con Prettier, o Biome. Biome es más rápido; su soporte de Svelte es menos maduro.

## Decisión

- **Un repositorio** con espacios de trabajo de pnpm. Cada componente de la arquitectura es un paquete con un dueño por tarea.
- **Fronteras comprobadas.** Una regla de estilo prohíbe que un paquete importe otro que no declare, y que los paquetes puros usen funciones del navegador o de Node.
- **TypeScript estricto**, con las mismas opciones con que se comprobaron los contratos.
- **Vitest** para pruebas unitarias, archivos dorados y pruebas de propiedades (con `fast-check`, que genera casos al azar).
- **Playwright** para pruebas de extremo a extremo y de accesibilidad (con `axe-core`).
- **ESLint y Prettier.**
- **Dependencias:** versiones exactas, archivo de bloqueo, instalación sin scripts, y una lista de licencias permitidas compatibles con la AGPL.
- **Integración continua:** GitHub Actions en el repositorio público. Todo lo que corre allí es un comando que también corre en local.
- **Licencias:** AGPL-3.0 en el núcleo; MIT en `contracts` (que será el SDK) y en las plantillas (D55). Contribuciones con DCO, sin CLA.

## Efectos

- Un cambio de contrato y sus consumidores viaja en un solo cambio revisable.
- Un agente sabe que terminó cuando un comando pasa.
- La integración continua no es un centro: es un espejo de lo que cualquiera corre en su equipo.

## Pruebas de principios.md

- **Dos preguntas:** las herramientas no prejuzgan proveedor: todo corre en local.
- **Líneas:** 2 (pocas dependencias) y 7 (segmentos verificables). **Peligro que vigila:** Poder (la integración continua o un gestor como nodo obligado).
