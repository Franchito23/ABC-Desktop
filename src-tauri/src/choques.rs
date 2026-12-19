use rusqlite::{params, Connection};

use crate::error::ErrorApp;
use crate::programacion::DatosEvento;

pub const SQL_CHOQUE_CANCHA: &str = "SELECT ca.nombre, c.nombre, p.hora_inicio, p.hora_fin
         FROM programaciones p
         JOIN canchas ca ON ca.id = p.cancha_id
         JOIN categorias c ON c.id = p.categoria_id
         WHERE p.cancha_id = ?1 AND p.fecha = ?2 AND p.hora_inicio < ?4 AND ?3 < p.hora_fin
           AND p.id IS NOT ?5
         ORDER BY p.hora_inicio";

pub const SQL_CHOQUE_TECNICO: &str = "SELECT t.nombre, c.nombre, p.hora_inicio, p.hora_fin
         FROM programacion_tecnico pt
         JOIN programaciones p ON p.id = pt.programacion_id
         JOIN tecnicos t ON t.id = pt.tecnico_id
         JOIN categorias c ON c.id = p.categoria_id
         WHERE pt.tecnico_id = ?1 AND p.fecha = ?2 AND p.hora_inicio < ?4 AND ?3 < p.hora_fin
           AND p.id IS NOT ?5
         ORDER BY p.hora_inicio";

/// Hay choque si `inicio_a < fin_b && inicio_b < fin_a`: las horas seguidas no chocan.
pub fn buscar(
    conexion: &Connection,
    id: Option<i64>,
    datos: &DatosEvento,
) -> Result<Vec<String>, ErrorApp> {
    let mut avisos = Vec::new();
    let mut cancha = conexion.prepare(SQL_CHOQUE_CANCHA)?;
    let valores = params![
        datos.cancha_id,
        datos.fecha,
        datos.hora_inicio,
        datos.hora_fin,
        id
    ];
    let filas = cancha.query_map(valores, |f| {
        Ok(describir(
            &f.get::<_, String>(0)?,
            &f.get::<_, String>(1)?,
            f.get(2)?,
            f.get(3)?,
        ))
    })?;
    for fila in filas {
        avisos.push(fila?);
    }
    for tecnico in &datos.tecnicos {
        buscar_tecnico(conexion, id, datos, *tecnico, &mut avisos)?;
    }
    Ok(avisos)
}

fn buscar_tecnico(
    conexion: &Connection,
    id: Option<i64>,
    datos: &DatosEvento,
    tecnico: i64,
    avisos: &mut Vec<String>,
) -> Result<(), ErrorApp> {
    let mut consulta = conexion.prepare(SQL_CHOQUE_TECNICO)?;
    let valores = params![tecnico, datos.fecha, datos.hora_inicio, datos.hora_fin, id];
    let filas = consulta.query_map(valores, |f| {
        Ok(describir(
            &f.get::<_, String>(0)?,
            &f.get::<_, String>(1)?,
            f.get(2)?,
            f.get(3)?,
        ))
    })?;
    for fila in filas {
        avisos.push(fila?);
    }
    Ok(())
}

fn describir(ocupado: &str, categoria: &str, inicio: String, fin: String) -> String {
    format!(
        "{ocupado} ya está en {categoria} de {} a {}",
        hora(&inicio),
        hora(&fin)
    )
}

/// `15:00` se muestra como `3:00 p. m.`.
pub fn hora(texto: &str) -> String {
    let Some((horas, minutos)) = texto.split_once(':') else {
        return texto.to_string();
    };
    let Ok(horas) = horas.parse::<u8>() else {
        return texto.to_string();
    };
    let doce = if horas % 12 == 0 { 12 } else { horas % 12 };
    let franja = if horas < 12 { "a. m." } else { "p. m." };
    format!("{doce}:{minutos} {franja}")
}
