/**
 * Retener y tocar (D60, ADR 0002): el paso del sedimento (que caduca) al territorio (que dura).
 * Retener es curar: la persona hace territorio. Nunca ocurre solo.
 */
import type { FragmentNode, IsoDateTime, NodeBase, NodeId, QuoteNode, Retain, SedimentItem } from '../contracts';
import { SCHEMA_VERSION } from '../contracts';

const EXCERPT_CHARS = 400;

function excerptOf(item: SedimentItem): string {
  const raw = (item.summary ?? item.text ?? '').trim();
  return raw.length > EXCERPT_CHARS ? `${raw.slice(0, EXCERPT_CHARS).trimEnd()}…` : raw;
}

/**
 * TODO(human): decide qué campos del ítem pasan al nodo y cuáles quedan solo en la procedencia.
 * Ahora: el título, la dirección y un extracto breve pasan al nodo; la fuente, la fecha de
 * recolección y la dirección original quedan en `provenance`; el texto completo no se copia
 * (la cita es por referencia, D45).
 */
export function makeRetain(newId: () => NodeId): Retain {
  return (item: SedimentItem, as: 'Fragment' | 'Quote', now: IsoDateTime): FragmentNode | QuoteNode => {
    const base = {
      '@context': 'rz:v1' as const,
      schema: SCHEMA_VERSION,
      id: newId(),
      created: now,
      updated: now,
      visibility: 'private' as const,
      ...(item.lang ? { lang: item.lang } : {}),
      provenance: {
        via: 'collector' as const,
        source: item.source,
        ...(item.url ? { originalUrl: item.url } : {}),
        retrievedAt: item.retrieved,
      },
      decay: { touched: now, ttlDays: null },
    };
    const excerpt = excerptOf(item);
    if (as === 'Quote') {
      return {
        ...base,
        type: 'Quote',
        target: { id: item.url ?? `urn:rz:sediment:${item.key}` },
        excerpt,
        attribution: { ...(item.author ? { name: item.author } : {}), ...(item.url ? { url: item.url } : {}) },
      };
    }
    // Un fragmento con cuerpo es Markdown legible: el extracto va como cita y debajo escribe la persona.
    const credit = [item.author, item.url].filter(Boolean).join(' · ');
    const quoted = excerpt ? excerpt.split('\n').map((l) => `> ${l}`).join('\n') : '';
    return {
      ...base,
      type: 'Fragment',
      kind: 'link',
      title: item.title ?? item.url ?? 'Sin título',
      ...(item.url ? { url: item.url } : {}),
      body: [quoted, credit ? `— ${credit}` : ''].filter(Boolean).join('\n\n'),
    };
  };
}

/** Anota que la persona tocó un nodo: reinicia su caducidad (D56). Pura. */
export function touch<N extends NodeBase>(node: N, now: IsoDateTime): N {
  return { ...node, decay: { ttlDays: node.decay?.ttlDays ?? null, touched: now } };
}
