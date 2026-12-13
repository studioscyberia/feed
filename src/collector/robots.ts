import type { FetchResponse, Transport } from '../contracts';
import { feedRequest, publicFeedUrl } from './feed-common';
import { RequestBudgetFailure, TransportFailure, type FetchRequestWithRedirect } from './transport';

const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTIONS = 5;
const decoder = new TextDecoder();
const encoder = new TextEncoder();

interface Rule {
  pattern: string;
  allow: boolean;
}

export interface Group {
  agents: string[];
  rules: Rule[];
}

function groupsOf(robotsTxt: string): Group[] {
  const groups: Group[] = [];
  let group: Group | undefined;
  let startedRules = false;
  for (const line of robotsTxt.split(/\r\n|\n|\r/)) {
    // Sin expresiones con retroceso: una línea hostil de 500 KB se recorre una sola vez.
    const content = line.split('#', 1)[0] ?? '';
    const colon = content.indexOf(':');
    if (colon < 0) continue;
    const name = content.slice(0, colon).trim().toLowerCase();
    if (!name || /\s/.test(name)) continue;
    const value = content.slice(colon + 1).trim();
    if (name === 'user-agent') {
      if (!group || startedRules) {
        group = { agents: [], rules: [] };
        groups.push(group);
        startedRules = false;
      }
      // RFC 9309: cuenta el producto («Googlebot» en «Googlebot/2.1»). Uno inválido abre su grupo
      // igual, sin agente que coincida, para que sus reglas no se peguen al grupo anterior.
      const product = value.split(/[\s/]/, 1)[0] ?? '';
      group.agents.push(/^(?:[a-z_-]+|\*)$/i.test(product) ? product.toLowerCase() : '');
    } else if (group && (name === 'allow' || name === 'disallow')) {
      startedRules = true;
      if (value.startsWith('/')) group.rules.push({ pattern: normalizePath(value), allow: name === 'allow' });
    }
  }
  return groups;
}

function normalizePath(path: string): string {
  return path.replace(/%[0-9a-f]{2}|[^\x00-\x7f]/giu, (part) => {
    if (part.startsWith('%')) {
      const char = String.fromCharCode(Number.parseInt(part.slice(1), 16));
      return /[a-z0-9._~-]/i.test(char) ? char : part.toUpperCase();
    }
    return Array.from(encoder.encode(part), (byte) => '%' + byte.toString(16).toUpperCase()).join('');
  });
}

function matches(path: string, pattern: string): boolean {
  // Busca tramos literales en orden para que los comodines no provoquen retroceso.
  const anchored = pattern.endsWith('$');
  const [first = '', ...rest] = (anchored ? pattern.slice(0, -1) : pattern).split('*');
  if (!path.startsWith(first)) return false;
  if (rest.length === 0) return !anchored || path === first;

  const tail = anchored ? rest.pop()! : '';
  if (!path.endsWith(tail)) return false;
  const end = path.length - tail.length;
  let cursor = first.length;
  for (const part of rest) {
    const start = path.indexOf(part, cursor);
    if (start < 0) return false;
    cursor = start + part.length;
    if (cursor > end) return false;
  }
  return cursor <= end;
}

export function robotsAllows(robotsTxt: string, path: string, agent: string): boolean {
  return groupsAllow(groupsOf(robotsTxt), path, agent);
}

function groupsAllow(groups: Group[], path: string, agent: string): boolean {
  const product = agent.toLowerCase();
  const specific = groups.filter(({ agents }) => agents.includes(product));
  const selected = specific.length ? specific : groups.filter(({ agents }) => agents.includes('*'));
  const normalizedPath = normalizePath(path);
  let best: Rule | undefined;
  for (const { rules } of selected) {
    for (const rule of rules) {
      if (!matches(normalizedPath, rule.pattern)) continue;
      if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) best = rule;
    }
  }
  return best?.allow ?? true;
}

/** El nombre con el que la app se presenta en robots.txt y en la cabecera User-Agent. */
export const ROBOTS_AGENT = 'feed-rizomatico';

/** Lo que dice robots.txt de un origen, ya descargado: se evalúa una vez por ruta sin volver a pedirlo. */
export type RobotsPolicy = { kind: 'rules'; groups: Group[] } | { kind: 'allow-all' } | { kind: 'deny' };

export function robotsPolicyAllows(policy: RobotsPolicy, url: URL, agent: string): boolean {
  if (policy.kind === 'rules') return groupsAllow(policy.groups, url.pathname + url.search, agent);
  return policy.kind === 'allow-all';
}

export async function checkRobots(transport: Transport, pageUrl: string | URL, agent: string): Promise<boolean> {
  const page = new URL(pageUrl);
  return robotsPolicyAllows(await fetchRobots(transport, page, agent), page, agent);
}

export async function fetchRobots(transport: Transport, origin: string | URL, agent: string): Promise<RobotsPolicy> {
  const request: FetchRequestWithRedirect = {
    ...feedRequest(new URL('/robots.txt', origin).href),
    maxBytes: MAX_BYTES,
    headers: { 'User-Agent': agent },
    redirect: 'manual',
  };
  let response: FetchResponse | undefined;
  try {
    let url = request.url;
    for (let redirects = 0; ; redirects += 1) {
      response = await transport.fetch({ ...request, url });
      if (response.status < 300 || response.status >= 400) break;

      const location = response.headers.location?.trim();
      response = undefined;
      const next = location && redirects < MAX_REDIRECTIONS ? publicFeedUrl(location, url) : undefined;
      if (!next) break;
      url = next.href;
    }
  } catch (error) {
    if (error instanceof RequestBudgetFailure || (error instanceof TransportFailure && error.error.code === 'blocked')) throw error;
  }
  // TODO(human): Si robots.txt responde 5xx, se agota el tiempo o falla la red, rechazar la lectura
  // respeta al sitio, pero deja la fuente sin actualizar durante una caída.
  // Permitir la lectura haría la fuente más robusta y podría leer una ruta prohibida.
  if (!response || response.status >= 500) return { kind: 'deny' };
  if (response.status >= 400) return { kind: 'allow-all' };
  if (response.status < 200 || response.status >= 300 || response.body.byteLength > MAX_BYTES) return { kind: 'deny' };
  // Se analiza una vez; cada ruta candidata solo evalúa los grupos ya leídos.
  return { kind: 'rules', groups: groupsOf(decoder.decode(response.body)) };
}
