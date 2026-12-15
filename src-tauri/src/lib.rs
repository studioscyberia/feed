mod extension_bridge;
mod extension_server;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_http::init())
    .manage(extension_bridge::Pending::default())
    .invoke_handler(tauri::generate_handler![extension_bridge::responder_oferta])
    .setup(|app| {
      // Solo en escritorio: la extensión de navegador no existe en el teléfono.
      #[cfg(desktop)]
      extension_bridge::start(app.handle().clone());
      #[cfg(not(desktop))]
      let _ = app;
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("no se pudo iniciar Feed rizomático (prototipo)");
}
