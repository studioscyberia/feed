import { t } from './i18n';

const unitSeconds = {
  second: 1,
  minute: 60,
  hour: 3600,
  day: 86_400,
  week: 7 * 86_400,
  month: 30 * 86_400,
  year: 365 * 86_400,
};

function relativeUnit(seconds: number): Intl.RelativeTimeFormatUnit {
  /* TODO(human): Con cortes por calendario, «mes» coincide con fechas del almanaque y varía de longitud.
   * Con múltiplos fijos de 30 y 365 días, como aquí, el cambio de unidad ocurre tras el mismo lapso.
   * Si muestras siempre días, se comparan de un vistazo, pero las cifras viejas ocupan más. */
  if (seconds >= unitSeconds.year) return 'year';
  if (seconds >= unitSeconds.month) return 'month';
  if (seconds >= unitSeconds.week) return 'week';
  if (seconds >= unitSeconds.day) return 'day';
  if (seconds >= unitSeconds.hour) return 'hour';
  return 'minute';
}

export function timeAgo(iso: string, now: Date, lang = 'es'): string {
  const seconds = (now.getTime() - Date.parse(iso)) / 1000;
  if (!Number.isFinite(seconds)) return '';
  if (seconds < -5 * unitSeconds.minute) return '';
  if (seconds < unitSeconds.minute) {
    const formatter = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
    return formatter.resolvedOptions().locale.split('-')[0] === 'es'
      ? t('feed.entry.now')
      : formatter.format(0, 'second');
  }

  const unit = relativeUnit(seconds) as keyof typeof unitSeconds;
  // «Ayer» conserva su forma natural; en semanas, meses y años se muestra la cantidad.
  const numeric = seconds >= unitSeconds.week ? 'always' : 'auto';
  return new Intl.RelativeTimeFormat(lang, { numeric }).format(-Math.floor(seconds / unitSeconds[unit]), unit);
}

export function formatDuration(seconds: number): string {
  if (!Number.isInteger(seconds) || seconds <= 0) return '';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = String(seconds % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
