use std::path::Path;

use rusqlite::Connection;

use crate::error::ErrorApp;

/// Cada fase agrega aquí `include_str!("../migraciones/NNN_nombre.sql")`. Publicada, no se edita.
const MIGRACIONES: &[&str] = &[
    include_str!("../migraciones/001_tecnicos.sql"),
    include_str!("../migraciones/002_tecnicos_listas.sql"),
    include_str!("../migraciones/003_canchas.sql"),
    include_str!("../migraciones/004_categorias.sql"),
    include_str!("../migraciones/005_programaciones.sql"),
];

pub fn abrir(ruta: &Path) -> Result<Connection, ErrorApp> {
    let mut conexion = Connection::open(ruta)?;
    preparar(&mut conexion, MIGRACIONES)?;
    Ok(conexion)
}

/// Deja la base en una versión anterior para probar lo que hace una migración al aplicarse.
#[cfg(test)]
pub fn abrir_hasta(ruta: &Path, migraciones: usize) -> Result<Connection, ErrorApp> {
    let mut conexion = Connection::open(ruta)?;
    preparar(
        &mut conexion,
        MIGRACIONES.get(..migraciones).unwrap_or(MIGRACIONES),
    )?;
    Ok(conexion)
}

#[cfg(test)]
pub fn en_memoria() -> Connection {
    let mut conexion = Connection::open_in_memory().unwrap();
    preparar(&mut conexion, MIGRACIONES).unwrap();
    conexion
}

pub fn version(conexion: &Connection) -> Result<u32, ErrorApp> {
    Ok(conexion.query_row("PRAGMA user_version", [], |fila| fila.get(0))?)
}

fn preparar(conexion: &mut Connection, migraciones: &[&str]) -> Result<(), ErrorApp> {
    conexion.pragma_update(None, "foreign_keys", true)?;
    let actual = version(conexion)?;
    let disponibles = u32::try_from(migraciones.len()).unwrap_or(u32::MAX);
    if actual > disponibles {
        return Err(ErrorApp::BaseMasNueva);
    }
    for (numero, sql) in (1_u32..).zip(migraciones) {
        if numero <= actual {
            continue;
        }
        // Si algo falla, la transacción se revierte sola al salir.
        let transaccion = conexion.transaction()?;
        transaccion.execute_batch(sql)?;
        transaccion.pragma_update(None, "user_version", numero)?;
        transaccion.commit()?;
    }
    Ok(())
}

#[cfg(test)]
mod pruebas {
    use super::*;

    const CREAR: &str = "CREATE TABLE padres (id INTEGER PRIMARY KEY);
        CREATE TABLE hijos (padre_id INTEGER NOT NULL REFERENCES padres (id) ON DELETE RESTRICT);";

    #[test]
    fn aplica_solo_las_migraciones_pendientes() {
        let mut conexion = Connection::open_in_memory().unwrap();
        preparar(&mut conexion, &[CREAR]).unwrap();
        // Repetir la primera fallaría porque las tablas ya existen.
        preparar(&mut conexion, &[CREAR, "CREATE TABLE otra (id INTEGER)"]).unwrap();
        assert_eq!(version(&conexion).unwrap(), 2);
    }

    #[test]
    fn una_migracion_fallida_no_deja_cambios() {
        let mut conexion = Connection::open_in_memory().unwrap();
        let mala = "CREATE TABLE a (id INTEGER); ESTO NO ES SQL;";
        assert!(preparar(&mut conexion, &[mala]).is_err());
        assert_eq!(version(&conexion).unwrap(), 0);
        assert!(conexion.prepare("SELECT id FROM a").is_err());
    }

    #[test]
    fn rechaza_una_base_de_una_version_mas_nueva() {
        let mut conexion = Connection::open_in_memory().unwrap();
        conexion.pragma_update(None, "user_version", 5).unwrap();
        assert_eq!(preparar(&mut conexion, &[]), Err(ErrorApp::BaseMasNueva));
    }

    #[test]
    fn la_lista_de_vehiculo_pasa_a_si_o_no_sin_perder_registros() {
        let mut conexion = Connection::open_in_memory().unwrap();
        preparar(&mut conexion, &MIGRACIONES[..1]).unwrap();
        conexion
            .execute_batch(
                "INSERT INTO tecnicos (nombre, cargo, vehiculo) VALUES
                 ('Ana', 'Auxiliar', 'Moto'), ('Beto', 'Técnico', 'Ninguno');",
            )
            .unwrap();
        preparar(&mut conexion, MIGRACIONES).unwrap();
        let con_vehiculo: String = conexion
            .query_row(
                "SELECT group_concat(tiene_vehiculo) FROM tecnicos",
                [],
                |f| f.get(0),
            )
            .unwrap();
        assert_eq!(con_vehiculo, "1,0");
    }

    #[test]
    fn las_llaves_foraneas_estan_activas() {
        let mut conexion = Connection::open_in_memory().unwrap();
        preparar(&mut conexion, &[CREAR]).unwrap();
        assert!(conexion
            .execute("INSERT INTO hijos (padre_id) VALUES (1)", [])
            .is_err());
    }
}
