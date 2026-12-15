/**
 * La réplica de la página que se muestra para señalar una entrada. Es el HTML de la pestaña
 * (ya con lo que pintó su JavaScript) dentro de un `<iframe sandbox="allow-same-origin">`, **sin
 * `allow-scripts`**: ningún script de la página corre, y la ventana puede leer su documento para saber
 * qué se señaló. (`allow-same-origin` junto con `allow-scripts` sería peligroso; solo, no.)
 *
 * Además de esa jaula, se prepara el documento con el analizador del propio navegador:
 * - `<base>` para que las rutas relativas (hojas de estilo, imágenes) apunten al sitio y no a la extensión;
 * - una política de contenido que solo deja cargar estilos, imágenes y tipografías (nada de scripts,
 *   marcos, formularios ni conexiones);
 * - se quitan los `<script>` y los atributos `on…`, por si acaso.
 */
export const PREVIEW_POLICY = "default-src 'none'; img-src https: http: data:; style-src https: http: 'unsafe-inline'; font-src https: http: data:";

/** Cuántos elementos se visitan como máximo al limpiar: la limpieza no es el sitio para un bucle largo. */
const MAX_VISITED = 200_000;

export function previewDocument(html: string, pageUrl: string, parse: (html: string) => Document = (text) => new DOMParser().parseFromString(text, 'text/html')): string {
  const doc = parse(html);
  doc.querySelectorAll('script, iframe, frame, object, embed, base, meta[http-equiv]').forEach((element) => element.remove());
  let visited = 0;
  for (const element of doc.querySelectorAll('*')) {
    if (++visited > MAX_VISITED) break;
    for (const attribute of [...element.attributes]) if (/^on/i.test(attribute.name)) element.removeAttribute(attribute.name);
  }
  const base = doc.createElement('base');
  base.href = pageUrl;
  const policy = doc.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = PREVIEW_POLICY;
  doc.head.prepend(base, policy);
  return `<!doctype html>${doc.documentElement.outerHTML}`;
}
