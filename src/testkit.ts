/** Dobles de prueba (M0-C3): transporte de mentira con respuestas guardadas, reloj fijo y feeds de ejemplo. */
import type { FetchRequest, FetchResponse, Transport } from './contracts';
import { TransportFailure } from './collector/transport';

export const NOW = '2026-11-15T12:00:00.000Z';
export const fixedClock = (iso = NOW) => () => iso;

export const RSS = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
  <title>Blog de ejemplo</title>
  <link>https://ejemplo.test/</link>
  <language>es</language>
  <item>
    <title>Primer texto &amp; algo más</title>
    <link>https://ejemplo.test/primero</link>
    <guid>https://ejemplo.test/primero</guid>
    <pubDate>Thu, 12 Nov 2026 10:00:00 GMT</pubDate>
    <dc:creator>Ana</dc:creator>
    <description><![CDATA[<p>Un <b>resumen</b> con <script>alert(1)</script>marcado &amp; entidades&nbsp;raras.</p>]]></description>
  </item>
  <item>
    <title>Segundo texto</title>
    <link>/segundo</link>
    <pubDate>Fri, 13 Nov 2026 09:00:00 GMT</pubDate>
    <description>Solo texto plano.</description>
  </item>
  <item>
    <title>Tercero, sin fecha</title>
    <link>https://ejemplo.test/tercero</link>
  </item>
</channel>
</rss>`;

export const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">
  <title>Atom de ejemplo</title>
  <id>urn:atom:ejemplo</id>
  <entry>
    <title>Entrada Atom</title>
    <id>urn:atom:1</id>
    <link rel="alternate" href="https://atom.test/uno"/>
    <updated>2026-11-14T08:00:00Z</updated>
    <author><name>Beto</name></author>
    <summary>Resumen atom</summary>
    <content type="html">&lt;p&gt;Contenido &lt;em&gt;atom&lt;/em&gt;&lt;/p&gt;</content>
  </entry>
</feed>`;

export const JSON_FEED = JSON.stringify({
  version: 'https://jsonfeed.org/version/1.1',
  title: 'JSON de ejemplo',
  items: [{ id: 'j1', url: 'https://json.test/uno', title: 'Entrada JSON', content_text: 'Texto de la entrada', date_published: '2026-11-10T00:00:00Z' }],
});

export type Canned = { body: string | Uint8Array; headers?: Record<string, string>; status?: number; finalUrl?: string } | Error;

/** Devuelve respuestas guardadas por dirección. Si hay `etag` en la petición condicional y coincide, responde "sin cambios". */
export class FakeTransport implements Transport {
  readonly kind = 'collector' as const;
  requests: FetchRequest[] = [];
  constructor(private readonly responses: Record<string, Canned>) {}
  async available() {
    return true;
  }
  async fetch(req: FetchRequest): Promise<FetchResponse> {
    this.requests.push(req);
    const r = this.responses[req.url];
    if (!r) throw new TransportFailure({ code: 'unavailable', url: req.url, message: 'sin respuesta guardada' });
    if (r instanceof Error) throw r;
    const headers = r.headers ?? {};
    const finalUrl = r.finalUrl ?? req.url;
    if (req.conditional?.etag && headers.etag === req.conditional.etag) {
      return { status: 304, headers, body: new Uint8Array(), finalUrl, notModified: true };
    }
    const body = typeof r.body === 'string' ? new TextEncoder().encode(r.body) : r.body;
    return { status: r.status ?? 200, headers, body, finalUrl, notModified: false };
  }
}

/** Un generador de números al azar con semilla: las pruebas con azar se repiten igual y un fallo se puede reproducir. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
