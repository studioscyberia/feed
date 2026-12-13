export function probeCandidates(origin: URL): string[] {
  // TODO(human): Menos rutas ahorran peticiones al servidor ajeno, pero pueden dejar feeds sin descubrir.
  // Más rutas, o rutas según el tipo de sitio, amplían la cobertura a costa de peticiones o reglas.
  // Probar WordPress primero si se anuncia ahorra sondeos, pero puede preferir la API a un feed que funciona.
  return ['/feed/', '/feed', '/rss', '/rss.xml', '/atom.xml', '/index.xml', '/feed.xml']
    .slice(0, 6).map((path) => new URL(path, origin).href);
}
