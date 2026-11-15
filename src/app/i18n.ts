/**
 * Textos de la interfaz (D16, ADR 0015). Ningún texto visible va escrito en un componente:
 * todo pasa por `t(clave)`. Español primero; el inglés llega al cerrar el hito.
 * La interfaz usa la palabra llana; el término del proyecto va como segunda capa.
 */
import es from './es.json';

type Catalog = Record<string, string>;
const catalog: Catalog = es;

export function t(key: string, args: Record<string, string | number> = {}): string {
  const raw = catalog[key];
  if (raw === undefined) return key; // se nota a simple vista y lo atrapa la prueba de claves
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(args[name] ?? `{${name}}`));
}

export function hasKey(key: string): boolean {
  return key in catalog;
}
