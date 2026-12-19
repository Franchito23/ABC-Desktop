use std::path::PathBuf;

use tauri::{Manager, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

use crate::error::ErrorApp;
use crate::respaldo::{self, Copia};
use crate::{con_base, con_base_mut, Base};

const FILTRO: &str = "Copia de ABC";
const EXTENSIONES: &[&str] = &["sqlite"];

fn carpeta_de_datos(ventana: &WebviewWindow) -> Result<PathBuf, ErrorApp> {
    ventana
        .path()
        .app_data_dir()
        .map_err(|_| ErrorApp::Archivo(std::io::ErrorKind::NotFound))
}

#[tauri::command(async)]
pub fn respaldo_listar(ventana: WebviewWindow) -> Result<Vec<Copia>, ErrorApp> {
    Ok(respaldo::listar(&carpeta_de_datos(&ventana)?))
}

/// Pide dónde guardar la copia y la guarda. `false` si se canceló el diálogo.
#[tauri::command(async)]
pub fn respaldo_guardar(base: State<'_, Base>, ventana: WebviewWindow) -> Result<bool, ErrorApp> {
    let datos = carpeta_de_datos(&ventana)?;
    let nombre = con_base(&base, "respaldo_nombre", |conexion| {
        respaldo::nombre_con_fecha(conexion, "abc-respaldo-")
    })?;
    let elegida = ventana
        .dialog()
        .file()
        .add_filter(FILTRO, EXTENSIONES)
        .set_file_name(nombre)
        .blocking_save_file()
        .and_then(|ruta| ruta.into_path().ok());
    let Some(destino) = elegida else {
        return Ok(false);
    };
    con_base(&base, "respaldo_guardar", |conexion| {
        respaldo::guardar_en(conexion, &datos, destino)
    })?;
    Ok(true)
}

/// Restaura una copia de la lista (`nombre`) o la que la persona elija en el diálogo.
/// `false` si se canceló el diálogo.
#[tauri::command(async)]
pub fn respaldo_restaurar(
    base: State<'_, Base>,
    ventana: WebviewWindow,
    nombre: Option<String>,
) -> Result<bool, ErrorApp> {
    let datos = carpeta_de_datos(&ventana)?;
    let origen = match nombre {
        Some(nombre) => Some(respaldo::ruta_de_la_lista(&datos, &nombre)?),
        None => ventana
            .dialog()
            .file()
            .add_filter(FILTRO, EXTENSIONES)
            .blocking_pick_file()
            .and_then(|ruta| ruta.into_path().ok()),
    };
    let Some(origen) = origen else {
        return Ok(false);
    };
    con_base_mut(&base, "respaldo_restaurar", |conexion| {
        respaldo::restaurar(conexion, &datos, &origen)
    })?;
    Ok(true)
}
