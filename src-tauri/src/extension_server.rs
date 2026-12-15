//! Servidor local que recibe lo que la extensión de navegador le ofrece a la app de escritorio
//! (D123, ADR 0032). Solo usa la biblioteca estándar: ninguna dependencia nueva.
//!
//! La app web recibe las ofertas por un puente dentro de una pestaña del navegador (ADR 0029). La
//! ventana de escritorio no es una pestaña: el navegador no puede hablarle. Por eso la app abre una
//! puerta pequeña **solo en este equipo** (`127.0.0.1`, nunca la red) y la extensión llama a ella.
//!
//! Cómo se protege, en orden:
//! 1. Escucha únicamente en `127.0.0.1`: desde otro equipo no se llega. Tampoco pide permiso al
//!    cortafuegos de Windows (solo lo pide quien escucha en la red).
//! 2. Comprueba `Host`: una página que apunte un nombre suyo a `127.0.0.1` (DNS rebinding) trae su
//!    propio `Host` y se rechaza.
//! 3. Comprueba `Origin`: el navegador lo pone él mismo en cada POST y una página no puede cambiarlo.
//!    Solo se atiende a las extensiones (`is_extension_origin`).
//! 4. Topes: cabecera de 16 KB, cuerpo de 5 MB, 5 s en total por petición y 8 conexiones a la vez.
//!
//! Lo que llega no se interpreta aquí: se entrega tal cual a la ventana, que lo valida igual que la
//! oferta de una pestaña (`parseOffer`) y que decide; la persona aún tiene que pulsar «Agregar».
//! Esto reparte lo que se ve; no abre la app ni toca el perfil.
#![cfg_attr(mobile, allow(dead_code))]

use std::io::{ErrorKind, Read, Write};
use std::net::{Ipv4Addr, Shutdown, SocketAddr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

/// Puertos donde la app busca lugar, en este orden. La extensión prueba los mismos
/// (`DESKTOP_PORTS` en `src/bridge/protocol.ts`; una prueba comprueba que coinciden).
pub const PORTS: [u16; 5] = [47319, 47320, 47321, 47322, 47323];

/// Lo que la app contesta a `/hola`: la extensión lo comprueba antes de mandar nada, para no entregarle
/// una página a otro programa que haya tomado el puerto.
pub const APP_ID: &str = "feed-rizomatico";

const MAX_HEAD: usize = 16 * 1024;
/// Una oferta lleva hasta 2 MB de HTML (`MAX_OFFER_BYTES`); en JSON puede crecer, así que el tope es holgado.
const MAX_BODY: usize = 5_000_000;
const IO_TIMEOUT: Duration = Duration::from_secs(5);
const MAX_CONNECTIONS: usize = 8;

/// Lo que contesta la ventana de la app a una oferta. Son las mismas respuestas que da una pestaña.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Answer {
    /// La app la mostró como propuesta.
    Received,
    /// La app no aceptó la oferta (forma inválida).
    Invalid,
    /// La app está ocupada con otra cosa.
    Busy,
    /// Nadie contestó a tiempo (por ejemplo, el perfil está bloqueado y no hay pantalla que escuche).
    Silent,
}

impl Answer {
    fn json(self) -> &'static str {
        match self {
            Answer::Received => r#"{"type":"received"}"#,
            Answer::Invalid => r#"{"type":"rejected","reason":"invalid"}"#,
            Answer::Busy => r#"{"type":"rejected","reason":"busy"}"#,
            Answer::Silent => r#"{"type":"silent"}"#,
        }
    }
}

/// Quien recibe el texto de una oferta y devuelve qué contestó la app.
pub type Handler = dyn Fn(String) -> Answer + Send + Sync + 'static;

/// TODO(human): ¿qué extensiones pueden mandarle ofertas a la app de escritorio?
/// `origin` es el valor de la cabecera `Origin`: el navegador lo pone y ninguna página puede falsificarlo.
/// Una extensión de Chrome se anuncia como `chrome-extension://<id>` y una de Firefox como
/// `moz-extension://<uuid>`. Aquí se decide en quién se confía:
/// - Cualquier extensión (esta versión): lo más cómodo, porque el `id` de una extensión cargada a mano
///   cambia de un equipo a otro. Pero cualquier extensión que tengas instalada puede ofrecerle sitios a
///   tu Feed (la persona aún confirma con «Agregar», así que lo peor es una propuesta no pedida).
/// - Una lista de ids (por ejemplo, un archivo en la carpeta de datos): solo las tuyas, a cambio de
///   copiar el id al archivo cada vez que reinstalas la extensión.
/// - La primera que se presente, y a partir de ahí solo esa: cómodo, pero quien llegue primero gana.
/// Un origen que no se pueda leer nunca es de confianza.
pub fn is_extension_origin(origin: &str) -> bool {
    let rest = origin
        .strip_prefix("chrome-extension://")
        .or_else(|| origin.strip_prefix("moz-extension://"));
    match rest {
        // El identificador va tal cual a una cabecera de respuesta: solo letras, cifras y guiones.
        Some(id) => !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-'),
        None => false,
    }
}

/// Qué falló al leer una petición, con el código HTTP que le toca.
#[derive(Debug, PartialEq, Eq)]
enum Fail {
    Bad,
    Timeout,
    LengthRequired,
    TooLarge,
}

impl Fail {
    fn status(&self) -> (u16, &'static str) {
        match self {
            Fail::Bad => (400, "Bad Request"),
            Fail::Timeout => (408, "Request Timeout"),
            Fail::LengthRequired => (411, "Length Required"),
            Fail::TooLarge => (413, "Payload Too Large"),
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
struct Head {
    method: String,
    path: String,
    host: Option<String>,
    origin: Option<String>,
    content_length: Option<usize>,
}

fn parse_head(text: &str) -> Result<Head, Fail> {
    let mut lines = text.split("\r\n");
    let request_line = lines.next().ok_or(Fail::Bad)?;
    let mut parts = request_line.split(' ');
    let (method, path, version) = (parts.next(), parts.next(), parts.next());
    let (Some(method), Some(path), Some(version), None) = (method, path, version, parts.next()) else {
        return Err(Fail::Bad);
    };
    if !version.starts_with("HTTP/1.") || method.is_empty() || !path.starts_with('/') {
        return Err(Fail::Bad);
    }
    let mut head = Head { method: method.to_string(), path: path.to_string(), host: None, origin: None, content_length: None };
    for line in lines {
        let (name, value) = line.split_once(':').ok_or(Fail::Bad)?;
        let value = value.trim();
        match name.to_ascii_lowercase().as_str() {
            "host" => head.host = Some(value.to_string()),
            "origin" => head.origin = Some(value.to_string()),
            "content-length" => {
                let n: usize = value.parse().map_err(|_| Fail::Bad)?;
                // Dos longitudes distintas: no se sabe cuál creer.
                if head.content_length.is_some_and(|previous| previous != n) {
                    return Err(Fail::Bad);
                }
                head.content_length = Some(n);
            }
            // Un cuerpo por trozos no se atiende: la extensión siempre manda la longitud.
            "transfer-encoding" => return Err(Fail::LengthRequired),
            _ => {}
        }
    }
    Ok(head)
}

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).position(|w| w == needle)
}

/// Lee un trozo más de la conexión, sin pasarse del plazo total de la petición.
fn read_some(stream: &mut TcpStream, deadline: Instant, into: &mut Vec<u8>) -> Result<(), Fail> {
    let remaining = deadline.checked_duration_since(Instant::now()).filter(|d| !d.is_zero()).ok_or(Fail::Timeout)?;
    stream.set_read_timeout(Some(remaining)).map_err(|_| Fail::Bad)?;
    let mut chunk = [0u8; 8192];
    match stream.read(&mut chunk) {
        Ok(0) => Err(Fail::Bad),
        Ok(n) => {
            into.extend_from_slice(&chunk[..n]);
            Ok(())
        }
        Err(e) if matches!(e.kind(), ErrorKind::WouldBlock | ErrorKind::TimedOut) => Err(Fail::Timeout),
        Err(_) => Err(Fail::Bad),
    }
}

fn read_request(stream: &mut TcpStream, io_timeout: Duration) -> Result<(Head, Vec<u8>), Fail> {
    let deadline = Instant::now() + io_timeout;
    let mut buf = Vec::with_capacity(4096);
    let head_end = loop {
        if let Some(pos) = find(&buf, b"\r\n\r\n") {
            break pos;
        }
        if buf.len() > MAX_HEAD {
            return Err(Fail::Bad);
        }
        read_some(stream, deadline, &mut buf)?;
    };
    let head = parse_head(std::str::from_utf8(&buf[..head_end]).map_err(|_| Fail::Bad)?)?;
    let wanted = head.content_length.unwrap_or(0);
    if wanted > MAX_BODY {
        return Err(Fail::TooLarge);
    }
    let mut body = buf[head_end + 4..].to_vec();
    while body.len() < wanted {
        read_some(stream, deadline, &mut body)?;
    }
    body.truncate(wanted);
    Ok((head, body))
}

struct Response {
    status: u16,
    reason: &'static str,
    body: String,
    /// El origen al que se le contesta con permiso de leer (solo extensiones ya comprobadas).
    allow_origin: Option<String>,
}

impl Response {
    fn plain(status: u16, reason: &'static str) -> Self {
        Response { status, reason, body: format!(r#"{{"error":"{reason}"}}"#), allow_origin: None }
    }

    fn to_bytes(&self) -> Vec<u8> {
        let mut head = format!(
            "HTTP/1.1 {} {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n",
            self.status,
            self.reason,
            self.body.len()
        );
        if let Some(origin) = &self.allow_origin {
            head.push_str(&format!("Access-Control-Allow-Origin: {origin}\r\nVary: Origin\r\n"));
        }
        head.push_str("\r\n");
        let mut bytes = head.into_bytes();
        bytes.extend_from_slice(self.body.as_bytes());
        bytes
    }
}

fn respond(head: &Head, body: Vec<u8>, port: u16, handler: &Handler) -> Response {
    // 1. Host: solo se atiende a quien llama a esta dirección por su nombre.
    let host_ok = head.host.as_deref().is_some_and(|host| {
        let host = host.to_ascii_lowercase();
        host == format!("127.0.0.1:{port}") || host == format!("localhost:{port}")
    });
    if !host_ok {
        return Response::plain(421, "Misdirected Request");
    }
    if head.method != "POST" {
        return Response::plain(405, "Method Not Allowed");
    }
    // 2. Origin: solo extensiones. Sin origen (una orden de consola, otro programa) no se atiende.
    let Some(origin) = head.origin.as_deref().filter(|o| is_extension_origin(o)) else {
        return Response::plain(403, "Forbidden");
    };
    let ok = |body: String| Response { status: 200, reason: "OK", body, allow_origin: Some(origin.to_string()) };
    match head.path.as_str() {
        "/hola" => ok(format!(r#"{{"app":"{APP_ID}","puente":1}}"#)),
        "/oferta" => match String::from_utf8(body) {
            Ok(text) => ok(handler(text).json().to_string()),
            Err(_) => Response::plain(400, "Bad Request"),
        },
        _ => Response::plain(404, "Not Found"),
    }
}

fn handle(mut stream: TcpStream, port: u16, handler: &Handler, io_timeout: Duration) {
    let response = match read_request(&mut stream, io_timeout) {
        Ok((head, body)) => respond(&head, body, port, handler),
        Err(fail) => {
            let (status, reason) = fail.status();
            Response::plain(status, reason)
        }
    };
    let _ = stream.set_write_timeout(Some(io_timeout));
    let _ = stream.write_all(&response.to_bytes());
    let _ = stream.flush();
    let _ = stream.shutdown(Shutdown::Both);
}

/// Abre el primer puerto libre de `PORTS` en `127.0.0.1`. Si todos están ocupados, la app sigue sin esta puerta.
pub fn bind() -> Option<TcpListener> {
    PORTS.iter().find_map(|&port| TcpListener::bind(SocketAddr::from((Ipv4Addr::LOCALHOST, port))).ok())
}

/// Atiende conexiones sin parar (se llama en un hilo propio). Cada conexión tiene su hilo, con tope.
pub fn serve(listener: TcpListener, handler: Arc<Handler>) {
    serve_with(listener, handler, IO_TIMEOUT);
}

fn serve_with(listener: TcpListener, handler: Arc<Handler>, io_timeout: Duration) {
    let Ok(local) = listener.local_addr() else { return };
    let port = local.port();
    let active = Arc::new(AtomicUsize::new(0));
    for connection in listener.incoming() {
        let Ok(stream) = connection else { continue };
        if active.fetch_add(1, Ordering::SeqCst) >= MAX_CONNECTIONS {
            active.fetch_sub(1, Ordering::SeqCst);
            continue; // se cierra al salir de este turno
        }
        let (handler, active) = (Arc::clone(&handler), Arc::clone(&active));
        thread::spawn(move || {
            // Aunque el hilo falle, la cuenta baja.
            struct Release(Arc<AtomicUsize>);
            impl Drop for Release {
                fn drop(&mut self) {
                    self.0.fetch_sub(1, Ordering::SeqCst);
                }
            }
            let _release = Release(active);
            handle(stream, port, handler.as_ref(), io_timeout);
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex;

    const EXTENSION: &str = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";

    #[test]
    fn extension_origins_are_recognised() {
        assert!(is_extension_origin(EXTENSION));
        assert!(is_extension_origin("moz-extension://2f1c9a58-7a0e-4a4b-9b43-0f4d2c8e5e11"));
    }

    #[test]
    fn everything_else_is_not_an_extension() {
        for origin in [
            "",
            "null",
            "https://evil.example",
            "http://localhost:4173",
            "chrome-extension://",
            "chrome-extension://abc/def",
            "chrome-extension://abc\r\nSet-Cookie: x=1",
            "moz-extension://",
            "safari-web-extension://abc",
            "CHROME-EXTENSION://abc",
        ] {
            assert!(!is_extension_origin(origin), "{origin:?}");
        }
        assert!(!is_extension_origin(&format!("chrome-extension://{}", "a".repeat(65))));
    }

    #[test]
    fn head_is_read_without_caring_about_header_case() {
        let head = parse_head("POST /oferta HTTP/1.1\r\nhOsT: 127.0.0.1:47319\r\nORIGIN: x\r\ncontent-LENGTH: 12").unwrap();
        assert_eq!(head.method, "POST");
        assert_eq!(head.path, "/oferta");
        assert_eq!(head.host.as_deref(), Some("127.0.0.1:47319"));
        assert_eq!(head.origin.as_deref(), Some("x"));
        assert_eq!(head.content_length, Some(12));
    }

    #[test]
    fn malformed_heads_are_refused() {
        assert_eq!(parse_head("").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST /oferta").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST oferta HTTP/1.1").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST /oferta SPDY/3").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST /oferta HTTP/1.1 extra").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST /a HTTP/1.1\r\nsin dos puntos").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST /a HTTP/1.1\r\nContent-Length: abc").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST /a HTTP/1.1\r\nContent-Length: 1\r\nContent-Length: 2").unwrap_err(), Fail::Bad);
        assert_eq!(parse_head("POST /a HTTP/1.1\r\nTransfer-Encoding: chunked").unwrap_err(), Fail::LengthRequired);
        // La misma longitud repetida no es ambigua.
        assert!(parse_head("POST /a HTTP/1.1\r\nContent-Length: 2\r\nContent-Length: 2").is_ok());
    }

    /// Arranca el servidor en un puerto libre y devuelve el puerto y lo que recibió el manejador.
    fn start(answer: Answer, io_timeout: Duration) -> (u16, Arc<Mutex<Vec<String>>>) {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let port = listener.local_addr().unwrap().port();
        let seen = Arc::new(Mutex::new(Vec::new()));
        let recorder = Arc::clone(&seen);
        let handler: Arc<Handler> = Arc::new(move |text| {
            recorder.lock().unwrap().push(text);
            answer
        });
        thread::spawn(move || serve_with(listener, handler, io_timeout));
        (port, seen)
    }

    fn talk(port: u16, raw: &[u8]) -> String {
        let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).unwrap();
        stream.set_read_timeout(Some(Duration::from_secs(10))).unwrap();
        stream.write_all(raw).unwrap();
        let mut out = Vec::new();
        let _ = stream.read_to_end(&mut out);
        String::from_utf8_lossy(&out).into_owned()
    }

    fn post(port: u16, path: &str, host: &str, origin: Option<&str>, body: &str) -> String {
        let origin = origin.map(|o| format!("Origin: {o}\r\n")).unwrap_or_default();
        talk(port, format!("POST {path} HTTP/1.1\r\nHost: {host}\r\n{origin}Content-Length: {}\r\n\r\n{body}", body.len()).as_bytes())
    }

    fn local(port: u16) -> String {
        format!("127.0.0.1:{port}")
    }

    #[test]
    fn hello_identifies_the_app_to_an_extension() {
        let (port, _) = start(Answer::Received, IO_TIMEOUT);
        let reply = post(port, "/hola", &local(port), Some(EXTENSION), "");
        assert!(reply.starts_with("HTTP/1.1 200 OK"), "{reply}");
        assert!(reply.contains(r#"{"app":"feed-rizomatico","puente":1}"#), "{reply}");
        assert!(reply.contains(&format!("Access-Control-Allow-Origin: {EXTENSION}")), "{reply}");
    }

    #[test]
    fn host_may_be_localhost_too() {
        let (port, _) = start(Answer::Received, IO_TIMEOUT);
        let reply = post(port, "/hola", &format!("LOCALHOST:{port}"), Some(EXTENSION), "");
        assert!(reply.starts_with("HTTP/1.1 200 OK"), "{reply}");
    }

    #[test]
    fn an_offer_reaches_the_app_and_its_answer_comes_back() {
        for (answer, json) in [
            (Answer::Received, r#"{"type":"received"}"#),
            (Answer::Invalid, r#"{"type":"rejected","reason":"invalid"}"#),
            (Answer::Busy, r#"{"type":"rejected","reason":"busy"}"#),
            (Answer::Silent, r#"{"type":"silent"}"#),
        ] {
            let (port, seen) = start(answer, IO_TIMEOUT);
            let body = r#"{"type":"site","url":"https://blog.test/","html":"<p>ñandú \"hola\"</p>"}"#;
            let reply = post(port, "/oferta", &local(port), Some(EXTENSION), body);
            assert!(reply.starts_with("HTTP/1.1 200 OK"), "{reply}");
            assert!(reply.ends_with(json), "{reply}");
            assert_eq!(*seen.lock().unwrap(), vec![body.to_string()]);
        }
    }

    #[test]
    fn a_web_page_cannot_make_an_offer() {
        let (port, seen) = start(Answer::Received, IO_TIMEOUT);
        for origin in [Some("https://evil.example"), Some("http://localhost:4173"), Some("null"), None] {
            let reply = post(port, "/oferta", &local(port), origin, "{}");
            assert!(reply.starts_with("HTTP/1.1 403"), "{origin:?}: {reply}");
            assert!(!reply.contains("Access-Control-Allow-Origin"), "{origin:?}: {reply}");
        }
        assert!(seen.lock().unwrap().is_empty());
    }

    #[test]
    fn a_rebound_name_is_refused() {
        let (port, seen) = start(Answer::Received, IO_TIMEOUT);
        for host in [format!("evil.example:{port}"), "127.0.0.1".to_string(), format!("127.0.0.1:{}", port.wrapping_add(1))] {
            let reply = post(port, "/oferta", &host, Some(EXTENSION), "{}");
            assert!(reply.starts_with("HTTP/1.1 421"), "{host}: {reply}");
        }
        let no_host = talk(port, format!("POST /oferta HTTP/1.1\r\nOrigin: {EXTENSION}\r\nContent-Length: 2\r\n\r\n{{}}").as_bytes());
        assert!(no_host.starts_with("HTTP/1.1 421"), "{no_host}");
        assert!(seen.lock().unwrap().is_empty());
    }

    #[test]
    fn only_post_to_known_paths() {
        let (port, seen) = start(Answer::Received, IO_TIMEOUT);
        let get = talk(port, format!("GET /hola HTTP/1.1\r\nHost: {}\r\nOrigin: {EXTENSION}\r\n\r\n", local(port)).as_bytes());
        assert!(get.starts_with("HTTP/1.1 405"), "{get}");
        let unknown = post(port, "/otra", &local(port), Some(EXTENSION), "{}");
        assert!(unknown.starts_with("HTTP/1.1 404"), "{unknown}");
        assert!(seen.lock().unwrap().is_empty());
    }

    #[test]
    fn a_body_that_is_not_text_is_refused() {
        let (port, seen) = start(Answer::Received, IO_TIMEOUT);
        let mut raw = format!("POST /oferta HTTP/1.1\r\nHost: {}\r\nOrigin: {EXTENSION}\r\nContent-Length: 2\r\n\r\n", local(port)).into_bytes();
        raw.extend_from_slice(&[0xff, 0xfe]);
        assert!(talk(port, &raw).starts_with("HTTP/1.1 400"));
        assert!(seen.lock().unwrap().is_empty());
    }

    #[test]
    fn an_oversized_or_chunked_body_is_refused_before_reading_it() {
        let (port, seen) = start(Answer::Received, IO_TIMEOUT);
        let big = talk(port, format!("POST /oferta HTTP/1.1\r\nHost: {}\r\nOrigin: {EXTENSION}\r\nContent-Length: {}\r\n\r\n", local(port), MAX_BODY + 1).as_bytes());
        assert!(big.starts_with("HTTP/1.1 413"), "{big}");
        let chunked = talk(port, format!("POST /oferta HTTP/1.1\r\nHost: {}\r\nOrigin: {EXTENSION}\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n", local(port)).as_bytes());
        assert!(chunked.starts_with("HTTP/1.1 411"), "{chunked}");
        assert!(seen.lock().unwrap().is_empty());
    }

    #[test]
    fn a_body_at_the_limit_goes_through() {
        let (port, seen) = start(Answer::Received, IO_TIMEOUT);
        let body = "a".repeat(MAX_BODY);
        let reply = post(port, "/oferta", &local(port), Some(EXTENSION), &body);
        assert!(reply.starts_with("HTTP/1.1 200 OK"), "{}", &reply[..80.min(reply.len())]);
        assert_eq!(seen.lock().unwrap()[0].len(), MAX_BODY);
    }

    #[test]
    fn a_slow_client_is_cut_off() {
        let (port, seen) = start(Answer::Received, Duration::from_millis(300));
        // Promete 100 bytes y manda 3: el plazo corta la espera.
        let started = Instant::now();
        let reply = talk(port, format!("POST /oferta HTTP/1.1\r\nHost: {}\r\nOrigin: {EXTENSION}\r\nContent-Length: 100\r\n\r\nabc", local(port)).as_bytes());
        assert!(reply.starts_with("HTTP/1.1 408"), "{reply}");
        assert!(started.elapsed() < Duration::from_secs(3));
        assert!(seen.lock().unwrap().is_empty());
    }

    #[test]
    fn a_client_that_says_nothing_does_not_block_the_next_one() {
        let (port, _) = start(Answer::Received, Duration::from_millis(500));
        let _silent = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).unwrap();
        let reply = post(port, "/hola", &local(port), Some(EXTENSION), "");
        assert!(reply.starts_with("HTTP/1.1 200 OK"), "{reply}");
    }

    #[test]
    fn the_first_free_port_is_taken() {
        let first = bind();
        let second = bind();
        // Dos arranques seguidos no pueden quedarse con el mismo puerto.
        if let (Some(a), Some(b)) = (&first, &second) {
            assert_ne!(a.local_addr().unwrap().port(), b.local_addr().unwrap().port());
        }
        if let Some(listener) = first {
            assert!(PORTS.contains(&listener.local_addr().unwrap().port()));
            assert!(listener.local_addr().unwrap().ip().is_loopback());
        }
    }
}
