# ADR 0014: Instancia propia y actualización como acto visible

- **Estado:** Aceptado (2026-11-11)
- **Ampliado por el ADR 0021:** la instancia propia es una de varias puertas. Sus reglas valen para todas.
- **Decisiones:** D63, D39. Hallazgo E06.
- **Contrato:** no tiene tipos propios; define el *service worker*, `version.json` y el flujo 10 de `02-flujos.md`

## Contexto

Una app web se actualiza sola desde el servidor que la aloja. Quien controle ese servidor puede cambiar el código que maneja la llave de todos. Es el mayor parámetro remoto posible.

## Opciones

1. Una instancia central.
2. Una instancia por persona, con versión fijada.
3. Las dos.

## Decisión

Opción 2. No hay instancia central.

- **Instancia:** cada persona tiene una copia del repositorio y la despliega en un hosting estático. El repositorio trae el flujo de despliegue listo.
- **Versión:** cada construcción escribe `version.json` con la versión, el commit, un hash de la construcción y la lista de permisos nuevos respecto de la anterior.
- **Service worker a mano.** Es el programa que guarda la app para que funcione sin conexión. Guarda cada construcción bajo su hash. **Nunca** activa una versión nueva por su cuenta.
- **Actualizar:** la persona trae los cambios a su copia y despliega. Al abrir, la app ve que su dirección sirve una versión distinta y lo dice, con los cambios, los permisos nuevos y cómo volver atrás. Si acepta, se activa; la anterior se conserva.
- **Volver atrás:** un botón reactiva la construcción conservada.
- **Origen.** Buscar versiones nuevas en el repositorio del proyecto es un botón. La app no consulta a nadie por su cuenta.
- **Nada de terceros.** Ni scripts, ni fuentes, ni estilos, ni analítica.
- **Construcción reproducible.** Versiones exactas de dependencias y archivo de bloqueo: dos personas que construyen el mismo commit obtienen el mismo hash.

## Efectos

- Nadie puede cambiar el código de todos a la vez.
- Empezar exige un paso más: tener una copia y desplegarla. La guía de inicio lo lleva de la mano.
- Una persona puede quedarse en una versión vieja con un fallo conocido. La app muestra su versión en ajustes; avisar de un fallo grave es tarea de quien publique el proyecto, por canales normales.
- Cualquier instancia sirve para abrir cualquier perfil del mismo esquema: una instancia ajena es como un equipo ajeno.

## Pruebas de principios.md

- **Salvaguarda 2:** ningún centro de captura; sin parámetros remotos.
- **Líneas:** 2 (ningún centro), 3 (bifurcar como derecho) y 4 (el cambio se ve antes de aplicarse). **Peligro que vigila:** Poder.
