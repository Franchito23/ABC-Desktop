use rusqlite::{params, Connection, OptionalExtension};

use crate::error::ErrorApp;

/// Un auxiliar está ocupado si tiene otro evento a menos de 3 horas, el mismo día.
const MARGEN_TECNICO_SEGUNDOS: i64 = 180 * 60;
const MAXIMO_AUXILIARES: i64 = 3;

pub const SQL_SUGERIR: &str = "SELECT t.id FROM tecnicos t
         WHERE t.estado = 1 AND t.id IS NOT ?1 AND NOT EXISTS (
           SELECT 1 FROM programacion_tecnico pt
           JOIN programaciones p ON p.id = pt.programacion_id
           WHERE pt.tecnico_id = t.id AND p.fecha = ?2 AND p.id IS NOT ?3
             AND unixepoch(?4) <= unixepoch(p.hora_fin) + ?6
             AND unixepoch(?5) >= unixepoch(p.hora_inicio) - ?6)
         ORDER BY t.tiene_vehiculo DESC, t.nombre
         LIMIT ?7";

/// Primero el técnico principal de la categoría; luego hasta 3 auxiliares libres,
/// con preferencia por quienes tienen vehículo.
pub fn sugerir(
    conexion: &Connection,
    id: Option<i64>,
    categoria: i64,
    fecha: &str,
    hora_inicio: &str,
    hora_fin: &str,
) -> Result<Vec<i64>, ErrorApp> {
    let principal = principal_activo(conexion, categoria)?;
    let mut consulta = conexion.prepare(SQL_SUGERIR)?;
    let valores = params![
        principal,
        fecha,
        id,
        hora_inicio,
        hora_fin,
        MARGEN_TECNICO_SEGUNDOS,
        MAXIMO_AUXILIARES
    ];
    let auxiliares = consulta.query_map(valores, |fila| fila.get(0))?;
    let mut sugeridos: Vec<i64> = principal.into_iter().collect();
    for auxiliar in auxiliares {
        sugeridos.push(auxiliar?);
    }
    Ok(sugeridos)
}

fn principal_activo(conexion: &Connection, categoria: i64) -> Result<Option<i64>, ErrorApp> {
    let principal = conexion
        .query_row(
            "SELECT t.id FROM categorias c JOIN tecnicos t ON t.id = c.tecnico_id
             WHERE c.id = ?1 AND t.estado = 1",
            [categoria],
            |fila| fila.get(0),
        )
        .optional()?;
    Ok(principal)
}
