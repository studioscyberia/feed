/**
 * El publicador (D26, D45, D68; ADR 0012): arma la carpeta pública, que es solo archivos
 * estáticos. Lo que cruza la membrana se firma: la persona firma la vista pública de cada nodo
 * (no el nodo con su procedencia interna). Sin firmante no se publica (D62).
 *
 * El HTML se genera aquí con todo el texto ajeno escapado: ningún marcado de afuera llega a la
 * página (regla de seguridad 1), y la página no lleva JavaScript.
 */
import type {
  Did, IdentityDocument, IsoDateTime, NodeBase, PublicIndex, PublicManifest, PublicNode, PublishIssue, PublishPlan, Signer, Store, WorldManifest, Zone,
} from '../contracts';
import { SCHEMA_VERSION } from '../contracts';
import { codec } from '../core/codec';
import { uuidOf } from '../core/ids';
import { signValue, facetDid, verifyValue } from '../identity/keys';
import { listPaths } from '../stores/memory';
import { signerSecretFor } from './signing';
import { atomFeed, jsonFeed } from './feeds';
import { esc, markdownToSafeHtml, renderPage } from './html';

export const GENERATOR = { name: 'feed-rizomatico', version: '0.0.1' } as const;
const encoder = new TextEncoder();

/**
 * TODO(human): `isPublic(node, zones)` decide qué cruza la membrana. Esta versión: es público lo
 * marcado `public`, y lo marcado con una zona que existe en el mundo. Lo demás nunca sale.
 * Piensa qué pasa con una zona que borraste: ¿su contenido debe volverse privado o quedar fuera?
 */
export function isPublic(node: NodeBase, zones: readonly Zone[]): boolean {
  const v = node.visibility;
  if (v === 'public') return true;
  if (typeof v === 'object' && v !== null && 'zone' in v) return zones.some((z) => z.id === v.zone);
  return false;
}

/** La vista pública de un nodo: solo los campos que la persona ya decidió mostrar. */
export function publicView(node: NodeBase, facet: Did): Omit<PublicNode, 'proofs'> {
  const n = node as unknown as Record<string, unknown>;
  const data: Record<string, unknown> = {};
  let html: string | undefined;
  switch (node.type) {
    case 'Fragment': {
      for (const k of ['kind', 'title', 'url']) if (n[k] !== undefined) data[k] = n[k];
      const media = ((n.media as { src: string; mediaType: string; alt?: string; thirdParty?: boolean }[] | undefined) ?? []).filter((m) => !m.thirdParty);
      if (media.length) data.media = media;
      if (typeof n.body === 'string') html = markdownToSafeHtml(n.body);
      break;
    }
    case 'Quote': {
      for (const k of ['target', 'excerpt', 'attribution']) if (n[k] !== undefined) data[k] = n[k];
      if (typeof n.body === 'string') html = markdownToSafeHtml(n.body);
      break;
    }
    default:
      if (typeof n.title === 'string') data.title = n.title;
      if (typeof n.body === 'string') html = markdownToSafeHtml(n.body);
  }
  return {
    id: node.id,
    type: node.type,
    created: node.created,
    updated: node.updated,
    author: [facet],
    ...(node.lang ? { lang: node.lang } : {}),
    ...(node.license ? { license: node.license } : {}),
    data,
    ...(html ? { html } : {}),
  };
}

export async function readNodes(store: Store): Promise<{ node: NodeBase; path: string }[]> {
  const out: { node: NodeBase; path: string }[] = [];
  for (const path of await listPaths(store, 'territory/nodes/')) {
    const bytes = await store.read(path);
    if (!bytes) continue;
    try {
      out.push({ node: codec.parse(path, bytes).node, path });
    } catch {
      /* un archivo dañado no se publica ni detiene a los demás */
    }
  }
  return out;
}

function referencesOf(node: NodeBase): string[] {
  const n = node as unknown as Record<string, unknown>;
  const refs: string[] = [];
  const add = (r: unknown) => {
    const id = (r as { id?: unknown } | undefined)?.id;
    if (typeof id === 'string') refs.push(id);
  };
  add(n.from);
  add(n.to);
  add(n.target);
  for (const m of (n.members as unknown[] | undefined) ?? []) add(m);
  return refs;
}

export async function planPublish(profile: Store, signer: Signer | null, now: IsoDateTime): Promise<PublishPlan> {
  const worldRaw = await profile.read('world/world.json');
  if (!worldRaw) throw new Error('El perfil no tiene world/world.json.');
  const world = JSON.parse(new TextDecoder().decode(worldRaw)) as WorldManifest & { title?: string };
  const title = world.tokens.title ?? world.title ?? 'Mi mundo';
  const all = await readNodes(profile);
  const visibilityOf = new Map(all.map((x) => [x.node.id as string, isPublic(x.node, world.zones)]));
  const issues: PublishIssue[] = [];
  const nodes: PublicNode[] = [];

  const selected = all.filter((x) => visibilityOf.get(x.node.id as string)).sort((a, b) => (a.node.created < b.node.created ? 1 : -1));
  for (const { node } of selected) {
    for (const ref of referencesOf(node)) {
      if (visibilityOf.get(ref) === false) issues.push({ level: 'block', code: 'private-reference', node: node.id, refersTo: ref as never });
    }
    for (const m of ((node as unknown as { media?: { src: string; thirdParty?: boolean }[] }).media ?? [])) {
      if (m.thirdParty && !/^https?:/.test(m.src)) issues.push({ level: 'block', code: 'third-party-media', node: node.id, path: m.src });
    }
    if (!node.license) issues.push({ level: 'warn', code: 'no-license', node: node.id });
    const view = publicView(node, world.facet);
    let proofs = [] as PublicNode['proofs'];
    if (signer) {
      const secret = signerSecretFor(signer, world.facet);
      if (!secret) throw new Error('El firmante no puede firmar con la faceta del mundo.');
      proofs = [await signer.sign(view as unknown as NodeBase, world.facet)];
    } else {
      issues.push({ level: 'block', code: 'unsigned', node: node.id });
    }
    nodes.push({ ...view, proofs });
  }
  if (!world.contact) issues.push({ level: 'warn', code: 'no-contact' });

  const files: Record<string, Uint8Array> = {};
  const put = (path: string, text: string) => {
    files[path] = encoder.encode(text);
  };
  const index: PublicIndex = {
    schema: SCHEMA_VERSION,
    nodes: nodes.map((n) => ({ id: n.id, type: n.type, updated: n.updated, path: `data/nodes/${uuidOf(n.id as never)}.json` })),
  };
  for (const n of nodes) put(`data/nodes/${uuidOf(n.id as never)}.json`, `${JSON.stringify(n, null, 2)}\n`);
  put('data/index.json', `${JSON.stringify(index, null, 2)}\n`);

  const manifest: PublicManifest = {
    schema: SCHEMA_VERSION,
    generator: GENERATOR,
    updated: now,
    title,
    tokens: world.tokens,
    facets: [world.facet],
    identity: 'identity.json',
    feeds: { atom: 'feed.atom', json: 'feed.json' },
    data: { index: 'data/index.json' },
    ...(world.contact ? { contact: world.contact } : {}),
  };
  put('mundo.json', `${JSON.stringify(manifest, null, 2)}\n`);

  const identity: IdentityDocument = { schema: SCHEMA_VERSION, updated: now, facets: [] };
  const keyringRaw = await profile.read('keyring.json');
  const facetEntry = keyringRaw ? (JSON.parse(new TextDecoder().decode(keyringRaw)) as { facets: { did: Did; name: string; created: IsoDateTime }[] }).facets.find((f) => f.did === world.facet) : undefined;
  const idEntry = { did: world.facet, name: facetEntry?.name ?? title, since: facetEntry?.created ?? now, proofs: [] as PublicNode['proofs'] };
  if (signer) idEntry.proofs = [await signer.sign({ did: idEntry.did, name: idEntry.name, since: idEntry.since } as unknown as NodeBase, world.facet)];
  identity.facets.push(idEntry);
  put('identity.json', `${JSON.stringify(identity, null, 2)}\n`);

  put('feed.atom', atomFeed({ title, id: `urn:rz:world:${world.facet}`, updated: now, author: facetEntry?.name ?? title, nodes }));
  put('feed.json', jsonFeed({ title, nodes }));
  put('index.html', renderPage({ title, tokens: world.tokens, nodes, now }));
  put('LEEME.txt', `Esta carpeta es tu mundo publicado: solo archivos estáticos.\nSúbela entera (arrastrándola) a cualquier hosting de páginas estáticas.\nNo contiene tu llave ni nada privado. Cada nodo público lleva su firma en data/nodes/.\nGenerada ${esc(now)} por ${GENERATOR.name} ${GENERATOR.version}.\n`);

  return { files, removed: [], issues, visible: { nodes: nodes.length, zones: {} } };
}

export async function publish(plan: PublishPlan, target: Store, signer: Signer | null): Promise<{ written: number; removed: number }> {
  if (!signer) throw new Error('Publicar exige haber entrado con la frase.');
  const blocking = plan.issues.filter((i) => i.level === 'block');
  if (blocking.length) throw new Error(`Hay ${blocking.length} problema(s) que bloquean la publicación.`);
  const ops = [
    ...Object.entries(plan.files).map(([path, data]) => ({ op: 'put' as const, path, data })),
    ...plan.removed.map((path) => ({ op: 'delete' as const, path })),
  ];
  const r = await target.apply(ops);
  if (r.failed) throw new Error(r.failed.message);
  return { written: Object.keys(plan.files).length, removed: plan.removed.length };
}

/** Comprueba que todo nodo publicado verifique con la llave de su faceta. Útil para pruebas y para "cómo me ven". */
export async function verifyPublished(files: Record<string, Uint8Array>): Promise<{ ok: number; bad: string[] }> {
  let ok = 0;
  const bad: string[] = [];
  for (const [path, data] of Object.entries(files)) {
    if (!path.startsWith('data/nodes/')) continue;
    const node = JSON.parse(new TextDecoder().decode(data)) as PublicNode;
    const r = await verifyValue(node);
    if (r.valid.length > 0 && r.invalid.length === 0) ok += 1;
    else bad.push(path);
  }
  return { ok, bad };
}

export { facetDid };
export { signValue };
