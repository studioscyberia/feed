// Evita una consola adicional en Windows durante las compilaciones de producción.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  feed_rizomatico_prototipo_lib::run();
}
