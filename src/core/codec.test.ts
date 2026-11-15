import { describe, expect, it } from 'vitest';
import { codec, storedFrom, CodecError } from './codec';
import { canonicalJson, sha256Of } from './canonical';
import { uuidV7 } from './ids';
import type { FragmentNode } from '../contracts';

const id = uuidV7(Date.parse('2026-11-15T12:00:00Z'), new Uint8Array(10).fill(7));
const fragment: FragmentNode = {
  '@context': 'rz:v1', schema: 1, id, type: 'Fragment', created: '2026-11-15T12:00:00Z', updated: '2026-11-15T12:00:00Z',
  visibility: 'private', kind: 'text', title: 'Título', body: 'Un cuerpo\n\ncon dos párrafos.',
};

describe('forma canónica', () => {
  it('no depende del orden de las claves', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
    expect(canonicalJson({ b: 1, a: [2, 1] })).toBe('{"a":[2,1],"b":1}');
  });
  it('el hash cambia si cambia un valor y no si cambia el orden', () => {
    const e = new TextEncoder();
    expect(sha256Of(e.encode(canonicalJson({ a: 1, b: 2 })))).toBe(sha256Of(e.encode(canonicalJson({ b: 2, a: 1 }))));
    expect(sha256Of(e.encode(canonicalJson({ a: 1 })))).not.toBe(sha256Of(e.encode(canonicalJson({ a: 2 }))));
  });
});

describe('uuid v7', () => {
  it('tiene versión 7, variante correcta y se ordena por fecha', () => {
    expect(id).toMatch(/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const later = uuidV7(Date.parse('2026-11-16T00:00:00Z'), new Uint8Array(10));
    expect(later > id).toBe(true);
  });
});

describe('codec', () => {
  it('con cuerpo es Markdown y sin cuerpo es JSON', () => {
    expect(codec.formatOf(fragment)).toBe('markdown');
    const { body: _b, ...noBody } = fragment;
    expect(codec.formatOf(noBody as FragmentNode)).toBe('json');
  });

  it('escribe y lee el mismo archivo byte a byte', () => {
    const s = storedFrom(fragment);
    const bytes = codec.serialize(s);
    const back = codec.parse(s.path, bytes);
    expect(back.node).toEqual(fragment);
    expect(codec.serialize(back)).toEqual(bytes);
    expect(new TextDecoder().decode(bytes).startsWith('---\n')).toBe(true);
  });

  it('conserva los campos desconocidos al reescribir', () => {
    const s = storedFrom(fragment);
    const text = new TextDecoder().decode(codec.serialize(s)).replace('"kind": "text"', '"kind": "text",\n  "futuro": {"x": [1, 2]}');
    const parsed = codec.parse(s.path, new TextEncoder().encode(text));
    expect(parsed.unknown).toEqual({ futuro: { x: [1, 2] } });
    const rewritten = new TextDecoder().decode(codec.serialize(parsed));
    expect(rewritten).toContain('"futuro"');
  });

  it('el hash no depende de los campos desconocidos', () => {
    const s = storedFrom(fragment);
    const text = new TextDecoder().decode(codec.serialize(s)).replace('"kind": "text"', '"kind": "text",\n  "futuro": 1');
    expect(codec.parse(s.path, new TextEncoder().encode(text)).hash).toBe(s.hash);
  });

  it('el hash no incluye las pruebas', async () => {
    const withProof = { ...fragment, proofs: [{ type: 'x', verificationMethod: 'did:key:z', created: '', covers: 'sha256-a', proofValue: 'z' }] } as FragmentNode;
    expect(await codec.hash(withProof)).toBe(await codec.hash(fragment));
  });

  it('un nodo sin cuerpo viaja como JSON y la ruta se reparte por carpetas', () => {
    const { body: _b, ...noBody } = fragment;
    const s = storedFrom(noBody as FragmentNode);
    expect(s.path).toMatch(/^territory\/nodes\/[0-9a-f]{2}\/[0-9a-f-]{36}\.json$/);
    expect(codec.parse(s.path, codec.serialize(s)).node).toEqual(noBody);
  });

  it('acepta finales de línea de Windows en Markdown', () => {
    const s = storedFrom(fragment);
    const crlf = new TextDecoder().decode(codec.serialize(s)).replace(/\n/g, '\r\n');
    expect(codec.parse(s.path, new TextEncoder().encode(crlf)).node).toEqual(fragment);
  });

  it('rechaza lo que no es un nodo, con un error claro', () => {
    expect(() => codec.parse('x.json', new TextEncoder().encode('[1]'))).toThrow(CodecError);
    expect(() => codec.parse('x.json', new TextEncoder().encode('{"a":1}'))).toThrow(/no es un nodo/);
    expect(() => codec.parse('x.md', new TextEncoder().encode('sin metadatos'))).toThrow(CodecError);
  });
});
