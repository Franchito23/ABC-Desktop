use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::choques;
use crate::error::ErrorApp;

const TIPOS: [&str; 5] = ["entreno", "partido", "fisico", "personalizado", "reunion"];
const NO_EXISTE: &str = "Ese evento ya no existe. Vuelva a abrir la sección.";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Evento {
    id: i64,
    cancha_id: i64,
    categoria_id: i64,
    cancha: String,
    categoria: String,
    tipo: String,
    fecha: String,
    hora_inicio: String,
    hora_fin: String,
    tecnicos: Vec<i64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DatosEvento {
    pub cancha_id: i64,
    pub categoria_id: i64,
    pub tipo: String,
    pub fecha: String,
    pub hora_inicio: String,
    pub hora_fin: String,
    pub tecnicos: Vec<i64>,
}

pub const SQL_LISTAR: &str = "SELECT p.id, p.cancha_id, p.categoria_id, ca.nombre, c.nombre,
                p.tipo_encuentro, p.fecha, p.hora_inicio, p.hora_fin,
                (SELECT group_concat(tecnico_id) FROM programacion_tecnico
                 WHERE programacion_id = p.id)
         FROM programaciones p
         JOIN canchas ca ON ca.id = p.cancha_id
         JOIN categorias c ON c.id = p.categoria_id
         WHERE p.fecha >= ?1 AND p.fecha < ?2
         ORDER BY p.fecha, p.hora_inicio";

/// Eventos con fecha en `[desde, hasta)`, como los pide el calendario.
pub fn listar(conexion: &Connection, desde: &str, hasta: &str) -> Result<Vec<Evento>, ErrorApp> {
    let mut consulta = conexion.prepare(SQL_LISTAR)?;
    let filas = consulta.query_map([desde, hasta], |fila| {
        let tecnicos: Option<String> = fila.get(9)?;
        Ok(Evento {
            id: fila.get(0)?,
            cancha_id: fila.get(1)?,
            categoria_id: fila.get(2)?,
            cancha: fila.get(3)?,
            categoria: fila.get(4)?,
            tipo: fila.get(5)?,
            fecha: fila.get(6)?,
            hora_inicio: fila.get(7)?,
            hora_fin: fila.get(8)?,
            tecnicos: tecnicos
                .iter()
                .flat_map(|lista| lista.split(','))
                .filter_map(|id| id.parse().ok())
                .collect(),
        })
    })?;
    Ok(filas.collect::<Result<_, _>>()?)
}

/// Guarda si no hay choques o si ya se confirmaron. Devuelve los choques pendientes:
/// una lista vacía significa que quedó guardado.
pub fn guardar(
    conexion: &Connection,
    id: Option<i64>,
    datos: &DatosEvento,
    confirmado: bool,
) -> Result<Vec<String>, ErrorApp> {
    validar(conexion, id, datos)?;
    if !confirmado {
        let avisos = choques::buscar(conexion, id, datos)?;
        if !avisos.is_empty() {
            return Ok(avisos);
        }
    }
    let transaccion = conexion.unchecked_transaction()?;
    let id = escribir(&transaccion, id, datos)?;
    transaccion.execute(
        "DELETE FROM programacion_tecnico WHERE programacion_id = ?1",
        [id],
    )?;
    for tecnico in &datos.tecnicos {
        transaccion.execute(
            "INSERT OR IGNORE INTO programacion_tecnico (programacion_id, tecnico_id)
             VALUES (?1, ?2)",
            [id, *tecnico],
        )?;
    }
    transaccion.commit()?;
    Ok(Vec::new())
}

fn escribir(conexion: &Connection, id: Option<i64>, datos: &DatosEvento) -> Result<i64, ErrorApp> {
    let campos = params![
        datos.cancha_id,
        datos.categoria_id,
        datos.tipo,
        datos.fecha,
        datos.hora_inicio,
        datos.hora_fin,
        id,
    ];
    let Some(id) = id else {
        // Con `id` nulo, SQLite asigna el siguiente.
        conexion.execute(
            "INSERT INTO programaciones
             (cancha_id, categoria_id, tipo_encuentro, fecha, hora_inicio, hora_fin, id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            campos,
        )?;
        return Ok(conexion.last_insert_rowid());
    };
    let cambiados = conexion.execute(
        "UPDATE programaciones SET cancha_id = ?1, categoria_id = ?2, tipo_encuentro = ?3,
         fecha = ?4, hora_inicio = ?5, hora_fin = ?6 WHERE id = ?7",
        campos,
    )?;
    if cambiados == 0 {
        return Err(ErrorApp::Aviso(NO_EXISTE));
    }
    Ok(id)
}

fn validar(conexion: &Connection, id: Option<i64>, datos: &DatosEvento) -> Result<(), ErrorApp> {
    validar_formato(conexion, datos)?;
    // Lo que el evento ya tenía se conserva aunque después haya quedado inactivo.
    let existe = |sql: &str, valor: i64| -> Result<bool, ErrorApp> {
        let fila: Option<i64> = conexion
            .query_row(sql, params![valor, id], |f| f.get(0))
            .optional()?;
        Ok(fila.is_some())
    };
    if !existe(
        "SELECT id FROM canchas WHERE id = ?1 AND ?2 IS ?2",
        datos.cancha_id,
    )? {
        return Err(ErrorApp::Aviso("Elija una cancha."));
    }
    let categoria = "SELECT id FROM categorias WHERE id = ?1 AND (estado = 1 OR id =
        (SELECT categoria_id FROM programaciones WHERE id = ?2))";
    if !existe(categoria, datos.categoria_id)? {
        return Err(ErrorApp::Aviso("Elija una categoría activa."));
    }
    let tecnico = "SELECT id FROM tecnicos WHERE id = ?1 AND (estado = 1 OR id IN
        (SELECT tecnico_id FROM programacion_tecnico WHERE programacion_id = ?2))";
    for valor in &datos.tecnicos {
        if !existe(tecnico, *valor)? {
            return Err(ErrorApp::Aviso("Solo puede asignar técnicos activos."));
        }
    }
    Ok(())
}

fn validar_formato(conexion: &Connection, datos: &DatosEvento) -> Result<(), ErrorApp> {
    let (fecha_valida, horas_validas): (bool, bool) = conexion.query_row(
        "SELECT date(?1) IS ?1,
                strftime('%H:%M', ?2) IS ?2 AND strftime('%H:%M', ?3) IS ?3",
        [&datos.fecha, &datos.hora_inicio, &datos.hora_fin],
        |fila| Ok((fila.get(0)?, fila.get(1)?)),
    )?;
    let mensaje = if !TIPOS.contains(&datos.tipo.as_str()) {
        "Elija el tipo de encuentro."
    } else if !fecha_valida {
        "Escriba una fecha válida."
    } else if !horas_validas {
        "Escriba la hora de inicio y la de fin."
    } else if datos.hora_fin <= datos.hora_inicio {
        "La hora de fin debe ser después de la hora de inicio."
    } else if datos.tecnicos.is_empty() {
        "Asigne al menos un técnico."
    } else {
        return Ok(());
    };
    Err(ErrorApp::Aviso(mensaje))
}

pub fn eliminar(conexion: &Connection, id: i64) -> Result<(), ErrorApp> {
    let transaccion = conexion.unchecked_transaction()?;
    transaccion.execute(
        "DELETE FROM programacion_tecnico WHERE programacion_id = ?1",
        [id],
    )?;
    if transaccion.execute("DELETE FROM programaciones WHERE id = ?1", [id])? == 0 {
        return Err(ErrorApp::Aviso(NO_EXISTE));
    }
    transaccion.commit()?;
    Ok(())
}
