use tauri::State;

use crate::archivos::{self, Archivo};
use crate::error::ErrorApp;
use crate::{con_base, Base};

#[tauri::command(async)]
pub fn archivos_listar(base: State<'_, Base>) -> Result<Vec<Archivo>, ErrorApp> {
    con_base(&base, "archivos_listar", archivos::listar)
}

#[tauri::command(async)]
pub fn archivos_abrir(base: State<'_, Base>, id: i64, carpeta: bool) -> Result<(), ErrorApp> {
    con_base(&base, "archivos_abrir", |conexion| {
        archivos::abrir(conexion, id, carpeta)
    })
}
