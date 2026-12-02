/**
 * Lectura de una página sin feed (ADR 0028, capas 2 y 3): de un HTML ya descargado a ítems de
 * sedimento. Es una función pura (datos que entran, entradas que salen; sin red ni interfaz) para
 * poder correrla en un Web Worker con plazo, igual que las recetas (recipe-runner.ts, D112).
 *
 * Las capas, de la más a la menos fiable:
 *   2. Datos estructurados que la página ya trae (JSON-LD, microdatos, Open Graph): page-structured.ts.
 *   3. Lectura genérica: un listado detectado por su forma (page-listing.ts) o, si la página es un
 *      solo artículo, su texto (page-article.ts).
 * La capa 1 (feeds que el sitio anuncia o que están en rutas típicas) ocurre antes, en feed-xml.ts.
 */
import { parse, type HTMLElement } from 'node-html-parser';
import { SCHEMA_VERSION, type NodeId, type SedimentItem, type TransportKind } from '../contracts';
import { imageRef, itemKey } from './feed-common';
import { entryUrl, sameEntryKey, type PageEntry, type PageVia } from './page-common';
import { readArticle } from './page-article';
import { findListing, MIN_LISTING } from './page-listing';
import { fill, readStructured } from './page-structured';
import { countElements, MAX_ELEMENTS, MAX_ITEMS } from './recipe-extract';
import { clip, titleToText } from './text';

/** Con menos de dos entradas en datos estructurados no hay lista: es una sola cosa destacada. */
export const MIN_STRUCTURED = 2;

/** Todo lo que el hilo aparte necesita. Solo datos copiables: cruza la frontera con postMessage. */
export interface PageInput {
  html: string;
  finalUrl: string;
  maxTextChars: number;
  source: NodeId;
  now: string;
  transport: TransportKind;
}

/** Errores como códigos, no como textos: el idioma lo pone el hilo de la interfaz. */
export type PageOutput =
  | { ok: true; via: PageVia; items: SedimentItem[]; title?: string }
  | { ok: false; error: 'too-many-elements' | 'no-entries' };

/**
 * TODO(human): cuando las dos capas encuentran una lista, ¿cuál manda?
 * Los datos estructurados dicen más de cada entrada (fecha, autor), pero una portada suele
 * declarar solo las tres o cuatro destacadas y mostrar treinta. El listado detectado ve las treinta,
 * pero puede coger algo que no es una entrada. Preferir siempre la capa 2 pierde entradas;
 * preferir siempre la 3 tira datos fiables. Quien no gana igual presta lo que le falta al ganador
 * (se completan fecha, autor e imagen por dirección: ver `complete`).
 * Esta versión: manda la capa 2 salvo que el listado tenga más del doble de entradas.
 */
export function pickLayer(structured: PageEntry[], listing: PageEntry[]): 'structured' | 'listing' {
  return listing.length > structured.length * 2 ? 'listing' : 'structured';
}

/** Completa cada entrada del ganador con lo que la otra capa sabe de la misma dirección. */
function complete(winner: PageEntry[], other: PageEntry[]): PageEntry[] {
  const known = new Map(other.map((entry) => [sameEntryKey(entry.url), entry]));
  return winner.map((entry) => {
    const extra = known.get(sameEntryKey(entry.url));
    return extra ? fill(entry, extra) : entry;
  });
}

function toItem(entry: PageEntry, input: PageInput, lang: string | undefined): SedimentItem {
  const image = imageRef(entry.image, input.finalUrl);
  const text = entry.text ? clip(entry.text, input.maxTextChars) : '';
  // Un artículo leído entero se resume con su arranque, como hacen los feeds que solo traen el contenido.
  const summary = entry.summary ? clip(entry.summary, 500) : text ? clip(text.replace(/\s+/g, ' '), 300) : '';
  return {
    v: SCHEMA_VERSION,
    key: itemKey(input.source, entry.url),
    source: input.source,
    url: entry.url,
    title: clip(entry.title, 300),
    ...(summary ? { summary } : {}),
    ...(text ? { text } : {}),
    ...(entry.author ? { author: entry.author } : {}),
    ...(entry.published ? { published: entry.published } : {}),
    retrieved: input.now,
    ...(lang ? { lang } : {}),
    ...(image ? { media: [image] } : {}),
    transport: input.transport,
    extra: { via: entry.via },
  };
}

function pageTitle(doc: HTMLElement): string {
  const raw = doc.querySelector('title')?.text ?? '';
  // «Título del artículo | Nombre del sitio»: el sitio sobra en el título de una entrada.
  const parts = titleToText(raw).split(/\s+[|–—·»-]\s+/);
  return parts[0]?.trim() ?? '';
}

export function extractPage(input: PageInput): PageOutput {
  const doc = parse(input.html);
  if (countElements(doc, MAX_ELEMENTS) > MAX_ELEMENTS) return { ok: false, error: 'too-many-elements' };

  const lang = doc.querySelector('html')?.getAttribute('lang')?.slice(0, 2).toLowerCase() || undefined;
  const structured = readStructured(doc, input.finalUrl, input.maxTextChars);
  const site = structured.site;
  const done = (via: PageVia, entries: PageEntry[]): PageOutput => ({
    ok: true, via,
    items: entries.slice(0, MAX_ITEMS).map((entry) => toItem(entry, input, lang)),
    ...(site ? { title: site } : {}),
  });

  // Una página que dice ser un artículo se lee como uno: sus enlaces a «otros artículos» no son su lista.
  if (structured.page) {
    const body = readArticle(doc, input.finalUrl, input.maxTextChars);
    const page = body
      ? fill(structured.page, {
        url: structured.page.url, title: structured.page.title, via: 'article',
        text: body.text,
        ...(body.author ? { author: body.author } : {}),
        ...(body.published ? { published: body.published } : {}),
        ...(body.image ? { image: body.image } : {}),
      })
      : structured.page;
    return done(structured.page.via, [page]);
  }

  const listed = structured.entries.length >= MIN_STRUCTURED ? structured.entries : [];
  const found = findListing(doc, input.finalUrl);
  const listing = found.length >= MIN_LISTING ? found : [];
  if (listed.length || listing.length) {
    const layer = !listing.length ? 'structured' : !listed.length ? 'listing' : pickLayer(listed, listing);
    return layer === 'structured'
      ? done(listed[0]!.via, complete(listed, listing))
      : done('listing', complete(listing, listed));
  }

  // Ninguna lista: ¿la página entera es un texto?
  const body = readArticle(doc, input.finalUrl, input.maxTextChars);
  if (body) {
    const title = body.title || pageTitle(doc);
    if (title) {
      return done('article', [{
        url: entryUrl(input.finalUrl, input.finalUrl) ?? input.finalUrl, title, via: 'article', text: body.text,
        ...(body.author ? { author: body.author } : {}),
        ...(body.published ? { published: body.published } : {}),
        ...(body.image ? { image: body.image } : {}),
      }]);
    }
  }
  return { ok: false, error: 'no-entries' };
}
