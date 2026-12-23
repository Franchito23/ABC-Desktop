//! Ninguna consulta de la app recorre una tabla de datos completa: si se pierde un índice,
//! estas pruebas fallan sin depender de la velocidad del equipo.

use rusqlite::{params_from_iter, Connection};

use crate::base_datos::en_memoria;
use crate::carga::crear_datos;
use crate::{choques, ocupados, programacion, sugerencia};

/// Comprobaciones de dependientes antes de eliminar: SQLite las hace solo al borrar
/// (llave foránea `RESTRICT`), así que aquí van como consultas equivalentes.
const DEPENDIENTES: [&str; 4] = [
    "SELECT 1 FROM programaciones WHERE cancha_id = ?1",
    "SELECT 1 FROM programaciones WHERE categoria_id = ?1",
    "SELECT 1 FROM programacion_tecnico WHERE tecnico_id = ?1",
    "SELECT 1 FROM categorias WHERE tecnico_id = ?1",
];

/// Una base con el volumen mediano y estadísticas al día, como la tendría el optimizador.
fn base_con_volumen() -> Connection {
    let conexion = en_memoria();
    crear_datos(&conexion);
    conexion.execute_batch("ANALYZE").unwrap();
    conexion
}

/// Líneas del plan que recorren una tabla o índice completo.
fn recorridos(conexion: &Connection, sql: &str) -> Vec<String> {
    let mut consulta = conexion
        .prepare(&format!("EXPLAIN QUERY PLAN {sql}"))
        .unwrap();
    let parametros = vec!["2026-06-15"; consulta.parameter_count()];
    let filas = consulta
        .query_map(params_from_iter(parametros), |fila| {
            fila.get::<_, String>(3)
        })
        .unwrap();
    filas
        .map(Result::unwrap)
        .filter(|detalle| detalle.starts_with("SCAN"))
        .collect()
}

#[test]
fn las_consultas_de_eventos_no_recorren_tablas() {
    let conexion = base_con_volumen();
    for sql in [
        choques::SQL_CHOQUE_CANCHA,
        choques::SQL_CHOQUE_TECNICO,
        programacion::SQL_LISTAR,
        ocupados::SQL_OCUPADOS,
        sugerencia::SQL_EVENTOS_DEL_DIA,
    ] {
        assert_eq!(recorridos(&conexion, sql), Vec::<String>::new(), "{sql}");
    }
}

#[test]
fn la_sugerencia_solo_recorre_la_lista_de_tecnicos() {
    // Los técnicos son ~100 y se ordenan todos por diseño; lo que no debe recorrerse son los eventos.
    let conexion = base_con_volumen();
    let plan = recorridos(&conexion, sugerencia::SQL_CANDIDATOS);
    assert_eq!(plan, vec!["SCAN t".to_string()]);
}

#[test]
fn las_comprobaciones_de_dependientes_usan_indice() {
    let conexion = base_con_volumen();
    for sql in DEPENDIENTES {
        assert_eq!(recorridos(&conexion, sql), Vec::<String>::new(), "{sql}");
    }
}
