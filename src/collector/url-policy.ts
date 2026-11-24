import { isBlockedIp } from './private-ranges.mjs';

export class InvalidUrlError extends Error {}

/** Acepta solo direcciones http y https. Devuelve la dirección normalizada. */
export function normalizeFeedUrl(input: string): string {
  const raw = input.trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw;
  let u: URL;
  try {
    u = new URL(withScheme);
  } catch {
    throw new InvalidUrlError('Esa dirección no parece válida.');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new InvalidUrlError('Solo se aceptan direcciones que empiecen con http o https.');
  if (!u.hostname.includes('.') && u.hostname !== 'localhost') throw new InvalidUrlError('Esa dirección no parece válida.');
  return u.href;
}

export function allowFeedUrl(url: URL): boolean {
  // TODO(human): Resolver DNS y bloquear IP privadas mitiga SSRF, pero deja una carrera si la respuesta cambia;
  // aceptar nombres sin resolver es simple, pero permite DNS rebinding hacia la red local;
  // fijar la IP en un proxy Rust evita esa carrera, pero puede bloquear feeds legítimos con balanceo o redirecciones.
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password && !isLocalHostname(host) && !isBlockedIp(host);
}

function isLocalHostname(host: string): boolean {
  return host === 'localhost' || host.endsWith('.localhost') || host === 'local' || host.endsWith('.local') || host.endsWith('.lan') || host.endsWith('.home.arpa') || host.endsWith('.internal');
}

export function sameFeedAddress(a: string, b: string): boolean {
  let left: URL;
  let right: URL;
  try {
    left = new URL(a);
    right = new URL(b);
  } catch {
    return false;
  }

  if (![left, right].every(({ protocol }) => protocol === 'http:' || protocol === 'https:')) return false;

  // TODO(human): Decide si www.x.org y x.org deben contar como la misma fuente.
  // Casi siempre son el mismo sitio, pero no está garantizado.
  // Unificarlos podría fusionar dos fuentes distintas.
  return left.host === right.host
    && left.username === right.username && left.password === right.password
    && left.pathname.replace(/\/$/, '') === right.pathname.replace(/\/$/, '')
    && left.search === right.search;
}
