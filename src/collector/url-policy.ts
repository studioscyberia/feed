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

function isBlockedIp(host: string): boolean {
  if (host.includes(':')) {
    const firstGroup = Number.parseInt(host.split(':')[0] || '0', 16);
    const globalUnicast = firstGroup >= 0x2000 && firstGroup <= 0x3fff;
    return !globalUnicast || host.startsWith('2002:') || host.startsWith('2001:db8:');
  }

  const parts = host.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d+$/.test(part))) return false;
  const [a = 0, b = 0, c = 0] = parts.map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 168)) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}
