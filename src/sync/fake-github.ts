/**
 * Un GitHub de mentira para las pruebas: la parte de la API de Git que usa `GithubStore`
 * (referencias, commits, árboles, objetos y contenidos), con los mismos códigos de error que
 * la API real en los casos que importan (permiso, rama inexistente, repositorio vacío, avance
 * que no es lineal). Está escrito a partir de la documentación y de respuestas reales de lectura;
 * **no sustituye una prueba contra GitHub de verdad**, que hace la persona con su propio permiso.
 */
import { sha1 } from '@noble/hashes/legacy.js';
import { gitBlobEtag, type HttpRequest, type HttpResponse } from './github-store';

const enc = new TextEncoder();
const dec = new TextDecoder();
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

interface TreeEntry {
  sha: string;
  size: number;
}
interface Commit {
  tree: string;
  parents: string[];
  message: string;
}

export class FakeGithub {
  readonly requests: { method: string; path: string }[] = [];
  private blobs = new Map<string, Uint8Array>();
  private trees = new Map<string, Map<string, TreeEntry>>();
  private commits = new Map<string, Commit>();
  private refs = new Map<string, string>();
  /** Una función que, si devuelve una respuesta, reemplaza a la de verdad (para probar fallos). */
  intercept?: (req: HttpRequest) => HttpResponse | undefined;
  private readonly isPrivate: boolean;
  private readonly defaultBranch: string;

  constructor(
    readonly token = 'github_pat_de_prueba',
    opts: { empty?: boolean; branch?: string; private?: boolean } = {},
  ) {
    this.isPrivate = opts.private ?? true;
    this.defaultBranch = opts.branch ?? 'main';
    if (!opts.empty) {
      const tree = this.putTree(new Map());
      const sha = this.putCommit({ tree, parents: [], message: 'inicio' });
      this.refs.set(opts.branch ?? 'main', sha);
    }
  }

  private put(kind: string, material: string): string {
    return hex(sha1(enc.encode(`${kind}\0${material}`)));
  }
  private putBlob(data: Uint8Array): string {
    const sha = gitBlobEtag(data).slice('git-blob:'.length);
    this.blobs.set(sha, data.slice());
    return sha;
  }
  private putTree(entries: Map<string, TreeEntry>): string {
    const sha = this.put('tree', JSON.stringify([...entries].sort()));
    this.trees.set(sha, entries);
    return sha;
  }
  private putCommit(c: Commit): string {
    const sha = this.put('commit', JSON.stringify([c, this.commits.size]));
    this.commits.set(sha, c);
    return sha;
  }

  /** Lo que hay ahora en la rama, para que las pruebas lo vean tal como lo vería GitHub. */
  files(branch = 'main'): Map<string, Uint8Array> {
    const head = this.refs.get(branch);
    const out = new Map<string, Uint8Array>();
    if (!head) return out;
    for (const [path, e] of this.trees.get(this.commits.get(head)!.tree)!) out.set(path, this.blobs.get(e.sha)!);
    return out;
  }
  commitCount(branch = 'main'): number {
    let n = 0;
    for (let sha: string | undefined = this.refs.get(branch); sha; sha = this.commits.get(sha)?.parents[0]) n += 1;
    return n;
  }
  /** Otro aparato empuja un commit con estos archivos, sin pasar por `GithubStore`. */
  pushFrom(otherDevice: Record<string, string>, branch = 'main'): void {
    const head = this.refs.get(branch)!;
    const entries = new Map(this.trees.get(this.commits.get(head)!.tree)!);
    for (const [path, text] of Object.entries(otherDevice)) entries.set(path, { sha: this.putBlob(enc.encode(text)), size: text.length });
    this.refs.set(branch, this.putCommit({ tree: this.putTree(entries), parents: [head], message: 'otro aparato' }));
  }

  private isAncestor(maybe: string, of: string): boolean {
    for (let sha: string | undefined = of; sha; sha = this.commits.get(sha)?.parents[0]) if (sha === maybe) return true;
    return false;
  }

  readonly http = async (req: HttpRequest): Promise<HttpResponse> => {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    this.requests.push({ method: req.method, path });
    const intercepted = this.intercept?.(req);
    if (intercepted) return intercepted;
    const json = (status: number, body: unknown): HttpResponse => ({ status, headers: {}, body: enc.encode(JSON.stringify(body)) });
    if (url.host !== 'api.github.com') return json(404, { message: 'Not Found' });
    if (req.headers.Authorization !== `Bearer ${this.token}`) return json(401, { message: 'Bad credentials' });
    const body = req.body ? (JSON.parse(req.body) as Record<string, any>) : {};

    let m: RegExpMatchArray | null;
    if (path === '' && req.method === 'GET') return json(200, { private: this.isPrivate, default_branch: this.defaultBranch });
    if ((m = path.match(/^\/git\/ref\/heads\/(.+)$/)) && req.method === 'GET') {
      if (this.refs.size === 0) return json(409, { message: 'Git Repository is empty.' });
      const sha = this.refs.get(decodeURIComponent(m[1]!));
      return sha ? json(200, { ref: `refs/heads/${m[1]}`, object: { sha, type: 'commit' } }) : json(404, { message: 'Not Found' });
    }
    if ((m = path.match(/^\/git\/commits\/(\w+)$/)) && req.method === 'GET') {
      const c = this.commits.get(m[1]!);
      return c ? json(200, { sha: m[1], tree: { sha: c.tree }, parents: c.parents.map((sha) => ({ sha })) }) : json(404, { message: 'Not Found' });
    }
    if ((m = path.match(/^\/git\/trees\/([^/]+)$/)) && req.method === 'GET') {
      const id = decodeURIComponent(m[1]!);
      if (this.refs.size === 0) return json(409, { message: 'Git Repository is empty.' });
      const treeSha = this.trees.has(id) ? id : this.commits.get(this.refs.get(id) ?? '')?.tree;
      const tree = treeSha ? this.trees.get(treeSha) : undefined;
      if (!tree) return json(404, { message: 'Not Found' });
      return json(200, { sha: treeSha, truncated: false, tree: [...tree].sort().map(([p, e]) => ({ path: p, mode: '100644', type: 'blob', sha: e.sha, size: e.size })) });
    }
    if (path === '/git/blobs' && req.method === 'POST') {
      const data = body.encoding === 'base64' ? Uint8Array.from(atob(body.content), (c) => c.charCodeAt(0)) : enc.encode(body.content);
      return json(201, { sha: this.putBlob(data) });
    }
    if (path === '/git/trees' && req.method === 'POST') {
      const base = this.trees.get(body.base_tree);
      if (!base) return json(422, { message: 'The tree base_tree does not exist' });
      const next = new Map(base);
      for (const e of body.tree as { path: string; sha?: string | null; content?: string }[]) {
        if (!e.path || e.path.startsWith('/') || e.path.includes('..')) return json(422, { message: 'tree.path is invalid' });
        if (e.sha === null) {
          if (!next.has(e.path)) return json(422, { message: `tree.sha ${e.path} does not exist` });
          next.delete(e.path);
        } else if (typeof e.content === 'string') {
          const data = enc.encode(e.content);
          next.set(e.path, { sha: this.putBlob(data), size: data.length });
        } else if (e.sha) {
          const data = this.blobs.get(e.sha);
          if (!data) return json(422, { message: 'tree.sha does not exist' });
          next.set(e.path, { sha: e.sha, size: data.length });
        }
      }
      return json(201, { sha: this.putTree(next) });
    }
    if (path === '/git/commits' && req.method === 'POST') {
      if (!this.trees.has(body.tree)) return json(422, { message: 'Tree SHA does not exist' });
      return json(201, { sha: this.putCommit({ tree: body.tree, parents: body.parents, message: body.message }) });
    }
    if ((m = path.match(/^\/git\/refs\/heads\/(.+)$/)) && req.method === 'PATCH') {
      const branch = decodeURIComponent(m[1]!);
      const current = this.refs.get(branch);
      if (!current) return json(422, { message: 'Reference does not exist' });
      if (!this.commits.has(body.sha)) return json(422, { message: 'Object does not exist' });
      if (!body.force && !this.isAncestor(current, body.sha)) return json(422, { message: 'Update is not a fast forward' });
      this.refs.set(branch, body.sha);
      return json(200, { ref: `refs/heads/${branch}`, object: { sha: body.sha } });
    }
    if ((m = path.match(/^\/contents\/(.+)$/)) && req.method === 'GET') {
      const file = decodeURIComponent(m[1]!);
      const branch = url.searchParams.get('ref') ?? 'main';
      const head = this.refs.get(branch);
      if (!head) return json(404, { message: 'No commit found for the ref' });
      const tree = this.trees.get(this.commits.get(head)!.tree)!;
      const e = tree.get(file);
      if (!e) {
        const dir = [...tree.keys()].filter((p) => p.startsWith(`${file}/`));
        return dir.length ? json(200, dir.map((p) => ({ type: 'file', path: p }))) : json(404, { message: 'Not Found' });
      }
      const data = this.blobs.get(e.sha)!;
      if ((req.headers.Accept ?? '').includes('raw')) return { status: 200, headers: {}, body: data };
      return json(200, { type: 'file', path: file, sha: e.sha, size: e.size, content: btoa(String.fromCharCode(...data)), encoding: 'base64' });
    }
    return json(404, { message: `Sin ruta en el GitHub de mentira: ${req.method} ${path}` });
  };
}

export const textOf = (b: Uint8Array | undefined) => (b ? dec.decode(b) : undefined);
