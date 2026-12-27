/**
 * Cuándo deja la app móvil actualizar el feed (X18a, `docs/plan/11-movil.md`; regla 5 de
 * `docs/movil.md`, sección 7). Es una función pura: no mira la red ni la batería. Quien la llame
 * (el complemento nativo, en X18c) le pasa lo que el aparato dice, y ella solo decide.
 *
 * Por qué importa en el teléfono y no en el escritorio: cada actualización gasta datos y batería, y
 * leer una página con el lector sin pantalla (capa 6) carga el sitio entero, con sus anuncios. Nada
 * de esto corre solo: el teléfono actualiza cuando la persona abre la app o lo pide (D38, D109).
 */

/** Cómo está conectado el aparato. `unknown` es «no lo sé» (por ejemplo, en el navegador de escritorio). */
export type NetworkKind = 'wifi' | 'cellular' | 'none' | 'unknown';

/** Por qué la respuesta no es «adelante». La interfaz lo dice con palabras; aquí solo viaja el motivo. */
export type UpdateReason = 'offline' | 'cellular' | 'battery-saver';

/**
 * - `go`: actualiza.
 * - `ask`: la interfaz le pregunta a la persona («Estás con datos móviles. ¿Actualizar igual?»).
 * - `skip`: no se puede ahora; no tiene sentido preguntar.
 */
export type UpdateVerdict = { action: 'go' } | { action: 'ask' | 'skip'; reason: UpdateReason };

/**
 * TODO(human): cuándo deja la app actualizar. Es tuya porque es una cuestión de cuánto te importan
 * tus datos y tu batería frente a tener lo nuevo ya.
 *
 * Lo que decides aquí:
 * - ¿Solo con Wi-Fi, o también con datos móviles? Con datos móviles puede preguntar (`ask`) o ir
 *   directo (`go`). Una página leída con el navegador pesa mucho más que un feed.
 * - ¿Con el ahorro de batería encendido? Lo normal es respetarlo, pero tú puedes preferir lo contrario.
 * - ¿Y si no se sabe cómo está conectado (`unknown`)? Bloquear ahí dejaría sin actualizar al escritorio.
 *
 * Esta versión: sin conexión, no (`skip`); con datos móviles o con el ahorro encendido, pregunta (`ask`);
 * si no, adelante. Cambiarla no afecta al formato de nada guardado: es solo una regla.
 */
export function canUpdateNow(network: NetworkKind, batterySaver: boolean): UpdateVerdict {
  if (network === 'none') return { action: 'skip', reason: 'offline' };
  if (network === 'cellular') return { action: 'ask', reason: 'cellular' };
  if (batterySaver) return { action: 'ask', reason: 'battery-saver' };
  return { action: 'go' };
}
