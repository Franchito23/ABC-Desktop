use tauri::State;

use crate::error::ErrorApp;
use crate::programacion::{self, DatosEvento, Evento};
use crate::{con_base, sugerencia, Base};

#[tauri::command(async)]
pub fn programacion_listar(
    base: State<'_, Base>,
    desde: String,
    hasta: String,
) -> Result<Vec<Evento>, ErrorApp> {
    con_base(&base, "programacion_listar", |conexion| {
        programacion::listar(conexion, &desde, &hasta)
    })
}

#[tauri::command(async)]
pub fn programacion_guardar(
    base: State<'_, Base>,
    id: Option<i64>,
    datos: DatosEvento,
    confirmado: bool,
) -> Result<Vec<String>, ErrorApp> {
    con_base(&base, "programacion_guardar", |conexion| {
        programacion::guardar(conexion, id, &datos, confirmado)
    })
}

#[tauri::command(async)]
pub fn programacion_eliminar(base: State<'_, Base>, id: i64) -> Result<(), ErrorApp> {
    con_base(&base, "programacion_eliminar", |conexion| {
        programacion::eliminar(conexion, id)
    })
}

#[tauri::command(async)]
pub fn programacion_sugerir(
    base: State<'_, Base>,
    id: Option<i64>,
    categoria_id: i64,
    fecha: String,
    hora_inicio: String,
    hora_fin: String,
) -> Result<Vec<i64>, ErrorApp> {
    con_base(&base, "programacion_sugerir", |conexion| {
        sugerencia::sugerir(conexion, id, categoria_id, &fecha, &hora_inicio, &hora_fin)
    })
}
