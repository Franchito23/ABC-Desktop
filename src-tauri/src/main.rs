#![forbid(unsafe_code)]
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod base_datos;
mod error;

use std::sync::Mutex;

use rusqlite::Connection;
use tauri::{App, Manager, State};
use tauri_plugin_log::{RotationStrategy, Target, TargetKind};

use crate::error::ErrorApp;

const TAMANO_MAXIMO_LOG: u128 = 1_000_000;

/// Si la base no abre, la app abre igual y muestra el motivo en pantalla.
struct Base(Result<Mutex<Connection>, ErrorApp>);

#[tauri::command]
fn comprobar_base(base: State<'_, Base>) -> Result<(), ErrorApp> {
    let conexion = base.0.as_ref().map_err(|error| *error)?;
    let conexion = conexion.lock().map_err(|_| ErrorApp::BaseDatos(None))?;
    base_datos::version(&conexion)?;
    Ok(())
}

fn abrir_base(app: &App) -> Result<Mutex<Connection>, ErrorApp> {
    let carpeta = app
        .path()
        .app_data_dir()
        .map_err(|_| ErrorApp::Archivo(std::io::ErrorKind::NotFound))?;
    std::fs::create_dir_all(&carpeta)?;
    Ok(Mutex::new(base_datos::abrir(&carpeta.join("abc.sqlite"))?))
}

fn main() -> tauri::Result<()> {
    let registro = tauri_plugin_log::Builder::new()
        .level(log::LevelFilter::Warn)
        .targets([Target::new(TargetKind::LogDir { file_name: None })])
        .max_file_size(TAMANO_MAXIMO_LOG)
        .rotation_strategy(RotationStrategy::KeepOne)
        .build();

    tauri::Builder::default()
        .plugin(registro)
        .setup(|app| {
            let base = abrir_base(app);
            if let Err(error) = &base {
                log::error!("abrir_base: {error:?}");
            }
            app.manage(Base(base));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![comprobar_base])
        .run(tauri::generate_context!())
}
