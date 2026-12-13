/** @type {[string, number][]} */
const ipv4Ranges = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

const ipv4Masks = ipv4Ranges.map(([address, prefix]) => {
  const mask = -1 << (32 - prefix);
  return { network: ipv4Number(address) & mask, mask };
});
const ipv6BlockedPrefixes = ['2001:db8:', '2002:'];

/** @param {string} address */
function ipv4Number(address) {
  return address.split('.').reduce((value, octet) => value * 256 + Number(octet), 0);
}

/** @param {string} host Nombre normalizado por URL, sin corchetes. */
export function isBlockedIp(host) {
  if (host.includes(':')) {
    // Fuera de 2000::/3 también quedan las direcciones IPv4 mapeadas a IPv6.
    const firstGroup = Number.parseInt(host.split(':', 1)[0], 16);
    const globalUnicast = firstGroup >= 0x2000 && firstGroup <= 0x3fff;
    return !globalUnicast || ipv6BlockedPrefixes.some((prefix) => host.startsWith(prefix));
  }

  if (!/^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
  const address = ipv4Number(host);
  return ipv4Masks.some(({ network, mask }) => (address & mask) === network);
}
