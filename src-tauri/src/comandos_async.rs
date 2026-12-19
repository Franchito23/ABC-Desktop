//! Todo comando de Tauri corre fuera del hilo principal: sin `(async)` la ventana se congela.

use std::fs;
use std::path::Path;

#[test]
fn todo_comando_de_tauri_es_async() {
    // La aguja se arma en dos partes para que este archivo no se encuentre a sí mismo.
    let sin_async = format!("#[tauri::command{}", "]");
    let carpeta = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let mut culpables = Vec::new();
    for entrada in fs::read_dir(carpeta).unwrap() {
        let ruta = entrada.unwrap().path();
        if fs::read_to_string(&ruta).unwrap().contains(&sin_async) {
            culpables.push(ruta.file_name().unwrap().to_string_lossy().into_owned());
        }
    }
    assert!(
        culpables.is_empty(),
        "comandos sin (async) en: {culpables:?}"
    );
}
