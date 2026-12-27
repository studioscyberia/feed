/**
 * La dirección del repositorio que la persona escribe al conectar GitHub.
 *
 * TODO(human): decide qué formas aceptas y cómo avisas del resto. Esta versión acepta
 * `dueño/repositorio`, la dirección web completa (`https://github.com/dueño/repositorio`, con o sin
 * `.git` o barra al final) y nada más. ¿Quieres aceptar también `git@github.com:dueño/repo.git`?
 * ¿Una dirección de otra rama (`/tree/mi-rama`)? ¿Distinguir en el aviso «tiene espacios» de
 * «no parece una dirección»? Devuelve `null` si no la entiendes: la pantalla dice que no se entendió.
 */
export interface RepoAddress {
  owner: string;
  repo: string;
}

// Los nombres que GitHub permite: dueño con letras, números y guiones; repositorio además con puntos y guiones bajos.
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;

export function parseRepoAddress(input: string): RepoAddress | null {
  let text = input.trim();
  const web = text.match(/^https:\/\/github\.com\/(.+)$/i);
  if (web) text = web[1]!;
  text = text.replace(/\/+$/, '').replace(/\.git$/i, '');
  const parts = text.split('/');
  if (parts.length !== 2) return null;
  const [owner, repo] = parts as [string, string];
  if (!OWNER.test(owner) || !REPO.test(repo) || repo === '.' || repo === '..') return null;
  return { owner, repo };
}
