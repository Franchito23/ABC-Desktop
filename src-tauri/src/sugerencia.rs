use std::collections::HashMap;

use rusqlite::{params, Connection, OptionalExtension};

use crate::error::ErrorApp;
use crate::festivos::es_dia_libre;

const MAXIMO_AUXILIARES: usize = 3;
/// Minutos que necesita un técnico para ir de una cancha a otra (entre eventos).
const MARGEN_SEMANA_CON_VEHICULO: i64 = 90;
const MARGEN_LIBRE_CON_VEHICULO: i64 = 120;
const MARGEN_LIBRE_SIN_VEHICULO: i64 = 240;

/// Con vehículo primero y luego por nombre: ese es el orden de preferencia.
pub const SQL_CANDIDATOS: &str = "SELECT t.id, t.tiene_vehiculo FROM tecnicos t
         WHERE t.estado = 1 AND t.id IS NOT ?1
         ORDER BY t.tiene_vehiculo DESC, t.nombre";

pub const SQL_EVENTOS_DEL_DIA: &str = "SELECT pt.tecnico_id, p.cancha_id, p.hora_inicio, p.hora_fin
         FROM programaciones p
         JOIN programacion_tecnico pt ON pt.programacion_id = p.id
         WHERE p.fecha = ?1 AND p.id IS NOT ?2";

/// Otro evento del mismo técnico ese día; las horas van en minutos desde medianoche.
struct Compromiso {
    cancha: i64,
    inicio: i64,
    fin: i64,
}

/// El evento que se quiere sugerir.
struct Nuevo {
    cancha: i64,
    inicio: i64,
    fin: i64,
    es_dia_libre: bool,
}

/// Primero el técnico principal de la categoría; luego hasta 3 auxiliares que puedan llegar:
/// en la misma cancha no necesitan margen; en otra, depende del día y del vehículo.
pub fn sugerir(
    conexion: &Connection,
    id: Option<i64>,
    categoria: i64,
    cancha: i64,
    fecha: &str,
    hora_inicio: &str,
    hora_fin: &str,
) -> Result<Vec<i64>, ErrorApp> {
    let nuevo = Nuevo {
        cancha,
        inicio: minutos(hora_inicio)?,
        fin: minutos(hora_fin)?,
        es_dia_libre: es_dia_libre(fecha).ok_or(ErrorApp::Aviso("Escriba una fecha válida."))?,
    };
    let principal = principal_activo(conexion, categoria)?;
    let mut compromisos = compromisos_del_dia(conexion, fecha, id)?;
    let mut consulta = conexion.prepare(SQL_CANDIDATOS)?;
    let candidatos = consulta.query_map([principal], |fila| {
        Ok((fila.get::<_, i64>(0)?, fila.get::<_, bool>(1)?))
    })?;
    let mut sugeridos: Vec<i64> = principal.into_iter().collect();
    let mut auxiliares = 0;
    for candidato in candidatos {
        let (tecnico, tiene_vehiculo) = candidato?;
        let otros = compromisos.remove(&tecnico).unwrap_or_default();
        if auxiliares < MAXIMO_AUXILIARES && puede_ir(&otros, &nuevo, tiene_vehiculo) {
            sugeridos.push(tecnico);
            auxiliares += 1;
        }
    }
    Ok(sugeridos)
}

/// Minutos que debe haber entre dos eventos de canchas distintas; `None` si no se sugiere.
fn margen_entre_canchas(es_dia_libre: bool, tiene_vehiculo: bool) -> Option<i64> {
    match (es_dia_libre, tiene_vehiculo) {
        (false, true) => Some(MARGEN_SEMANA_CON_VEHICULO),
        (false, false) => None,
        (true, true) => Some(MARGEN_LIBRE_CON_VEHICULO),
        (true, false) => Some(MARGEN_LIBRE_SIN_VEHICULO),
    }
}

fn puede_ir(otros: &[Compromiso], nuevo: &Nuevo, tiene_vehiculo: bool) -> bool {
    otros.iter().all(|otro| {
        if otro.inicio < nuevo.fin && nuevo.inicio < otro.fin {
            return false;
        }
        if otro.cancha == nuevo.cancha {
            return true;
        }
        let espera = if otro.fin <= nuevo.inicio {
            nuevo.inicio - otro.fin
        } else {
            otro.inicio - nuevo.fin
        };
        margen_entre_canchas(nuevo.es_dia_libre, tiene_vehiculo)
            .is_some_and(|margen| espera >= margen)
    })
}

fn compromisos_del_dia(
    conexion: &Connection,
    fecha: &str,
    id: Option<i64>,
) -> Result<HashMap<i64, Vec<Compromiso>>, ErrorApp> {
    let mut consulta = conexion.prepare(SQL_EVENTOS_DEL_DIA)?;
    let filas = consulta.query_map(params![fecha, id], |fila| {
        let inicio: String = fila.get(2)?;
        let fin: String = fila.get(3)?;
        Ok((fila.get::<_, i64>(0)?, fila.get::<_, i64>(1)?, inicio, fin))
    })?;
    let mut por_tecnico: HashMap<i64, Vec<Compromiso>> = HashMap::new();
    for fila in filas {
        let (tecnico, cancha, inicio, fin) = fila?;
        por_tecnico.entry(tecnico).or_default().push(Compromiso {
            cancha,
            inicio: minutos(&inicio)?,
            fin: minutos(&fin)?,
        });
    }
    Ok(por_tecnico)
}

/// `15:30` → 930. Las horas guardadas ya vienen validadas; la de la pantalla no.
fn minutos(hora: &str) -> Result<i64, ErrorApp> {
    let numeros = hora
        .split_once(':')
        .and_then(|(h, m)| Some((h.parse::<i64>().ok()?, m.parse::<i64>().ok()?)));
    match numeros {
        Some((horas, minutos)) if (0..24).contains(&horas) && (0..60).contains(&minutos) => {
            Ok(horas * 60 + minutos)
        }
        _ => Err(ErrorApp::Aviso("Escriba la hora de inicio y la de fin.")),
    }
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
