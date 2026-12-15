//! La parte de Tauri del puente con la extensión (D123, ADR 0032): lleva lo que llega por el servidor local
//! (`extension_server.rs`) a la ventana, espera lo que la ventana contesta y se lo devuelve a la extensión.
//!
//! El camino de una oferta, igual que en una pestaña pero sin navegador de por medio:
//! extensión → servidor local → evento `oferta-extension` → ventana (`src/app/desktop-offer.ts`) →
//! comando `responder_oferta` → servidor local → extensión.
#![cfg_attr(mobile, allow(dead_code, unused_imports))]

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, State};

use crate::extension_server::{self, Answer};

/// Cuánto espera el servidor a que la ventana conteste antes de decirle a la extensión que nadie escucha.
/// Es el mismo plazo que el de la pestaña (`BRIDGE_TIMEOUT_MS`).
const ANSWER_TIMEOUT: Duration = Duration::from_millis(2000);

/// Las ofertas que esperan respuesta de la ventana, por número.
#[derive(Default)]
pub struct Pending {
    next: AtomicU64,
    waiting: Mutex<HashMap<u64, mpsc::Sender<Answer>>>,
}

/// La ventana contesta una oferta: `received`, `busy` o cualquier otra cosa (que cuenta como inválida).
#[tauri::command]
pub fn responder_oferta(pending: State<'_, Pending>, id: u64, resultado: String) {
    let answer = match resultado.as_str() {
        "received" => Answer::Received,
        "busy" => Answer::Busy,
        _ => Answer::Invalid,
    };
    let sender = pending.waiting.lock().ok().and_then(|mut waiting| waiting.remove(&id));
    if let Some(sender) = sender {
        let _ = sender.send(answer);
    }
}

fn deliver(app: &AppHandle, body: String) -> Answer {
    let pending = app.state::<Pending>();
    let id = pending.next.fetch_add(1, Ordering::Relaxed);
    let (sender, receiver) = mpsc::channel();
    match pending.waiting.lock() {
        Ok(mut waiting) => waiting.insert(id, sender),
        Err(_) => return Answer::Silent,
    };
    let answer = if app.emit("oferta-extension", (id, body)).is_ok() {
        receiver.recv_timeout(ANSWER_TIMEOUT).unwrap_or(Answer::Silent)
    } else {
        Answer::Silent
    };
    if let Ok(mut waiting) = pending.waiting.lock() {
        waiting.remove(&id);
    }
    if answer == Answer::Received {
        // Como la pestaña que se pone al frente: la persona ve de una vez qué le propuso la extensión.
        // Windows puede negarse a pasar la ventana al frente; entonces el icono parpadea en la barra.
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
    answer
}

/// Abre la puerta local y empieza a atender. Si no hay puerto libre, la app sigue sin ella.
#[cfg(desktop)]
pub fn start(app: AppHandle) {
    let Some(listener) = extension_server::bind() else {
        eprintln!("Feed rizomático: no hay un puerto libre para recibir ofertas de la extensión; la app sigue sin esa puerta.");
        return;
    };
    let handler: Arc<extension_server::Handler> = Arc::new(move |body| deliver(&app, body));
    std::thread::spawn(move || extension_server::serve(listener, handler));
}
