/**
 * HTML de la página pública. Todo texto que viene de fuera se escapa; el Markdown admitido es
 * deliberadamente mínimo (párrafos, citas, saltos de línea) y nunca deja pasar marcado.
 */
import type { DesignTokens, PublicNode } from '../contracts';

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Solo se enlazan direcciones http y https. Cualquier otra cosa queda como texto. */
export function safeHref(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

export function markdownToSafeHtml(md: string): string {
  const blocks = md.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return blocks
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const lines = b.split('\n');
      if (lines.every((l) => l.startsWith('>'))) {
        return `<blockquote><p>${lines.map((l) => esc(l.replace(/^>\s?/, ''))).join('<br>')}</p></blockquote>`;
      }
      return `<p>${lines.map(esc).join('<br>')}</p>`;
    })
    .join('\n');
}

function cssVars(t: DesignTokens): string {
  const safe = (v: string) => v.replace(/[^#\w\s,"'.%()-]/g, '');
  return `--ground:${safe(t.colors.ground)};--ink:${safe(t.colors.ink)};--accent:${safe(t.colors.accent)};--muted:${safe(t.colors.muted)};--body:${safe(t.font.body)};--display:${safe(t.font.display)};--space:${Number(t.space) || 8}px`;
}

function card(n: PublicNode): string {
  const d = n.data as Record<string, unknown>;
  const title = typeof d.title === 'string' ? d.title : typeof d.excerpt === 'string' ? d.excerpt.slice(0, 80) : n.type;
  const href = safeHref(d.url) ?? safeHref((d.attribution as { url?: unknown } | undefined)?.url);
  const head = href ? `<a href="${esc(href)}" rel="noopener noreferrer">${esc(title)}</a>` : esc(title);
  const excerpt = n.html ?? (typeof d.excerpt === 'string' ? `<p>${esc(d.excerpt)}</p>` : '');
  return `<article id="n-${esc(n.id.slice(-12))}"><h2>${head}</h2>${excerpt}<p class="meta"><time datetime="${esc(n.created)}">${esc(n.created.slice(0, 10))}</time> · <a href="data/nodes/${esc(n.id.replace('urn:uuid:', ''))}.json">datos firmados</a></p></article>`;
}

export function renderPage(opts: { title: string; tokens: DesignTokens; nodes: PublicNode[]; now: string }): string {
  const body = opts.nodes.length ? opts.nodes.map(card).join('\n') : '<p class="meta">Todavía no hay nada público.</p>';
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; base-uri 'none'; form-action 'none'">
<title>${esc(opts.title)}</title>
<link rel="alternate" type="application/atom+xml" href="feed.atom">
<link rel="alternate" type="application/feed+json" href="feed.json">
<style>
:root{${cssVars(opts.tokens)}}
*{box-sizing:border-box}
body{margin:0;background:var(--ground);color:var(--ink);font:1.0625rem/1.6 var(--body)}
main{max-width:40rem;margin:0 auto;padding:calc(var(--space)*3) calc(var(--space)*2)}
h1{font:700 2rem/1.2 var(--display);color:var(--accent);margin:0 0 calc(var(--space)*3)}
h2{font:600 1.25rem/1.3 var(--display);margin:0 0 var(--space)}
a{color:var(--accent)}
a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
article{padding:calc(var(--space)*2) 0;border-top:1px solid var(--muted)}
blockquote{margin:0;padding-left:calc(var(--space)*2);border-left:4px solid var(--accent)}
.meta{color:var(--muted);font:0.875rem/1.4 var(--display)}
footer{margin-top:calc(var(--space)*4)}
</style>
</head>
<body>
<main>
<h1>${esc(opts.title)}</h1>
${body}
<footer class="meta">Generado ${esc(opts.now.slice(0, 10))} · <a href="mundo.json">mundo.json</a> · <a href="feed.atom">feed</a></footer>
</main>
</body>
</html>
`;
}
