#![deny(unsafe_code)]
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod archivos;
mod base_datos;
mod canchas;
#[cfg(test)]
mod carga;
mod categorias;
mod choques;
mod comandos_archivos;
#[cfg(test)]
mod comandos_async;
mod comandos_programacion;
mod comandos_respaldo;
mod error;
mod festivos;
mod ocupados;
mod pdf;
#[cfg(test)]
mod plan_consultas;
mod programacion;
#[cfg(test)]
mod programacion_pruebas;
mod respaldo;
mod sugerencia;
mod tecnicos;
mod validacion;

use std::sync::Mutex;

use rusqlite::Connection;
use tauri::{App, AppHandle, Manager, RunEvent, State};
use tauri_plugin_log::{RotationStrategy, Target, TargetKind};

use crate::canchas::{Cancha, DatosCancha};
use crate::categorias::{Categoria, DatosCategoria};
use crate::error::ErrorApp;
use crate::tecnicos::{DatosTecnico, Tecnico};

const TAMANO_MAXIMO_LOG: u128 = 1_000_000;

/// Si la base no abre, la app abre igual y muestra el motivo en pantalla.
struct Base(Result<Mutex<Connection>, ErrorApp>);

/// Todos los comandos pasan por aquí: toma la conexión y registra los fallos técnicos.
fn con_base<T>(
    base: &Base,
    operacion: &str,
    accion: impl FnOnce(&Connection) -> Result<T, ErrorApp>,
) -> Result<T, ErrorApp> {
    con_base_mut(base, operacion, |conexion| accion(conexion))
}

/// Igual que `con_base`, para lo que necesita cambiar la conexión (restaurar una copia).
fn con_base_mut<T>(
    base: &Base,
    operacion: &str,
    accion: impl FnOnce(&mut Connection) -> Result<T, ErrorApp>,
) -> Result<T, ErrorApp> {
    let conexion = base.0.as_ref().map_err(|error| *error)?;
    let mut conexion = conexion.lock().map_err(|_| ErrorApp::BaseDatos(None))?;
    accion(&mut conexion).inspect_err(|error| {
        if !matches!(error, ErrorApp::Aviso(_)) {
            log::error!("{operacion}: {error:?}");
        }
    })
}

/// Al cerrar se guarda una copia automática; si falla, solo queda en el registro.
fn copia_al_cerrar(app: &AppHandle) {
    let Ok(datos) = app.path().app_data_dir() else {
        return;
    };
    let base = app.state::<Base>();
    let _ = con_base(&base, "copia_al_cerrar", |conexion| {
        respaldo::copia_automatica(conexion, &datos)
    });
}

#[tauri::command(async)]
fn comprobar_base(base: State<'_, Base>) -> Result<(), ErrorApp> {
    con_base(&base, "comprobar_base", |conexion| {
        base_datos::version(conexion).map(|_| ())
    })
}

#[tauri::command(async)]
fn tecnicos_listar(base: State<'_, Base>) -> Result<Vec<Tecnico>, ErrorApp> {
    con_base(&base, "tecnicos_listar", tecnicos::listar)
}

#[tauri::command(async)]
fn tecnicos_guardar(
    base: State<'_, Base>,
    id: Option<i64>,
    datos: DatosTecnico,
) -> Result<i64, ErrorApp> {
    con_base(&base, "tecnicos_guardar", |conexion| {
        tecnicos::guardar(conexion, id, &datos)
    })
}

#[tauri::command(async)]
fn tecnicos_eliminar(base: State<'_, Base>, id: i64) -> Result<(), ErrorApp> {
    con_base(&base, "tecnicos_eliminar", |conexion| {
        tecnicos::eliminar(conexion, id)
    })
}

#[tauri::command(async)]
fn canchas_listar(base: State<'_, Base>) -> Result<Vec<Cancha>, ErrorApp> {
    con_base(&base, "canchas_listar", canchas::listar)
}

#[tauri::command(async)]
fn canchas_guardar(
    base: State<'_, Base>,
    id: Option<i64>,
    datos: DatosCancha,
) -> Result<i64, ErrorApp> {
    con_base(&base, "canchas_guardar", |conexion| {
        canchas::guardar(conexion, id, &datos)
    })
}

#[tauri::command(async)]
fn canchas_eliminar(base: State<'_, Base>, id: i64) -> Result<(), ErrorApp> {
    con_base(&base, "canchas_eliminar", |conexion| {
        canchas::eliminar(conexion, id)
    })
}

#[tauri::command(async)]
fn categorias_listar(base: State<'_, Base>) -> Result<Vec<Categoria>, ErrorApp> {
    con_base(&base, "categorias_listar", categorias::listar)
}

#[tauri::command(async)]
fn categorias_guardar(
    base: State<'_, Base>,
    id: Option<i64>,
    datos: DatosCategoria,
) -> Result<i64, ErrorApp> {
    con_base(&base, "categorias_guardar", |conexion| {
        categorias::guardar(conexion, id, &datos)
    })
}

#[tauri::command(async)]
fn categorias_eliminar(base: State<'_, Base>, id: i64) -> Result<(), ErrorApp> {
    con_base(&base, "categorias_eliminar", |conexion| {
        categorias::eliminar(conexion, id)
    })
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

    let app = tauri::Builder::default()
        // Debe ir primero: si ya hay una ventana abierta, solo se trae al frente.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(ventana) = app.get_webview_window("principal") {
                let _ = ventana.unminimize();
                let _ = ventana.set_focus();
            }
        }))
        .plugin(registro)
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let base = abrir_base(app);
            if let Err(error) = &base {
                log::error!("abrir_base: {error:?}");
            }
            app.manage(Base(base));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            comprobar_base,
            tecnicos_listar,
            tecnicos_guardar,
            tecnicos_eliminar,
            canchas_listar,
            canchas_guardar,
            canchas_eliminar,
            categorias_listar,
            categorias_guardar,
            categorias_eliminar,
            comandos_programacion::programacion_listar,
            comandos_programacion::programacion_guardar,
            comandos_programacion::programacion_eliminar,
            comandos_programacion::programacion_sugerir,
            comandos_programacion::programacion_ocupados,
            comandos_programacion::pdf_guardar,
            comandos_archivos::archivos_listar,
            comandos_archivos::archivos_abrir,
            comandos_respaldo::respaldo_listar,
            comandos_respaldo::respaldo_guardar,
            comandos_respaldo::respaldo_restaurar
        ])
        .build(tauri::generate_context!())?;
    app.run(|app, evento| {
        if let RunEvent::Exit = evento {
            copia_al_cerrar(app);
        }
    });
    Ok(())
}
