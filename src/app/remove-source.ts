import type { t as translate } from './i18n';

/**
 * TODO(human): decide cuánto decir en el aviso. Puedes mostrar solo el nombre,
 * explicar que las entradas no retenidas desaparecen de la vista y caducan solas,
 * o recordar que lo retenido se conserva, como hace el texto de es.json hoy.
 */
export function removalWarning(title: string, t: typeof translate): string {
  return t('feed.sources.remove.warning', { source: title });
}
