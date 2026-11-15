/** Feeds públicos (D26): Atom y JSON Feed del mundo. Todo texto escapado. */
import type { PublicNode } from '../contracts';
import { esc, safeHref } from './html';

function titleOf(n: PublicNode): string {
  const d = n.data as Record<string, unknown>;
  return typeof d.title === 'string' ? d.title : typeof d.excerpt === 'string' ? d.excerpt.slice(0, 80) : n.type;
}

function linkOf(n: PublicNode): string | null {
  const d = n.data as Record<string, unknown>;
  return safeHref(d.url) ?? safeHref((d.attribution as { url?: unknown } | undefined)?.url);
}

export function atomFeed(o: { title: string; id: string; updated: string; author: string; nodes: PublicNode[] }): string {
  const entries = o.nodes
    .map((n) => {
      const link = linkOf(n);
      return `  <entry>
    <id>${esc(n.id)}</id>
    <title>${esc(titleOf(n))}</title>
    <updated>${esc(n.updated)}</updated>
    <published>${esc(n.created)}</published>${link ? `\n    <link rel="alternate" href="${esc(link)}"/>` : ''}
    <content type="html">${esc(n.html ?? '')}</content>
  </entry>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${esc(o.id)}</id>
  <title>${esc(o.title)}</title>
  <updated>${esc(o.updated)}</updated>
  <author><name>${esc(o.author)}</name></author>
${entries}
</feed>
`;
}

export function jsonFeed(o: { title: string; nodes: PublicNode[] }): string {
  return `${JSON.stringify(
    {
      version: 'https://jsonfeed.org/version/1.1',
      title: o.title,
      items: o.nodes.map((n) => ({
        id: n.id,
        title: titleOf(n),
        ...(linkOf(n) ? { url: linkOf(n) } : {}),
        content_html: n.html ?? '',
        date_published: n.created,
        date_modified: n.updated,
      })),
    },
    null,
    2,
  )}\n`;
}
