use rusqlite::{params, Connection, ErrorCode};
use serde::{Deserialize, Serialize};

use crate::error::ErrorApp;
use crate::validacion::texto;

const MAXIMO_NOMBRE: usize = 100;
const MAXIMO_DIRECCION: usize = 150;
const NO_EXISTE: &str = "Esa cancha ya no existe. Vuelva a abrir la sección.";
const EN_USO: &str = "No se puede eliminar porque tiene eventos programados.";

#[derive(Debug, Serialize)]
pub struct Cancha {
    id: i64,
    nombre: String,
    direccion: String,
}

#[derive(Debug, Deserialize)]
pub struct DatosCancha {
    nombre: String,
    direccion: String,
}

pub fn listar(conexion: &Connection) -> Result<Vec<Cancha>, ErrorApp> {
    let mut consulta =
        conexion.prepare("SELECT id, nombre, direccion FROM canchas ORDER BY id DESC")?;
    let filas = consulta.query_map([], |fila| {
        Ok(Cancha {
            id: fila.get(0)?,
            nombre: fila.get(1)?,
            direccion: fila.get(2)?,
        })
    })?;
    Ok(filas.collect::<Result<_, _>>()?)
}

/// Sin `id` crea; con `id` actualiza. Devuelve el id guardado.
pub fn guardar(
    conexion: &Connection,
    id: Option<i64>,
    datos: &DatosCancha,
) -> Result<i64, ErrorApp> {
    let nombre = texto(
        &datos.nombre,
        MAXIMO_NOMBRE,
        "El nombre es obligatorio.",
        "El nombre no puede tener más de 100 caracteres.",
    )?;
    let direccion = texto(
        &datos.direccion,
        MAXIMO_DIRECCION,
        "La dirección es obligatoria.",
        "La dirección no puede tener más de 150 caracteres.",
    )?;
    let Some(id) = id else {
        conexion.execute(
            "INSERT INTO canchas (nombre, direccion) VALUES (?1, ?2)",
            params![nombre, direccion],
        )?;
        return Ok(conexion.last_insert_rowid());
    };
    let cambiados = conexion.execute(
        "UPDATE canchas SET nombre = ?1, direccion = ?2 WHERE id = ?3",
        params![nombre, direccion, id],
    )?;
    if cambiados == 0 {
        return Err(ErrorApp::Aviso(NO_EXISTE));
    }
    Ok(id)
}

/// Las llaves foráneas con `ON DELETE RESTRICT` impiden borrar una cancha en uso.
pub fn eliminar(conexion: &Connection, id: i64) -> Result<(), ErrorApp> {
    match conexion.execute("DELETE FROM canchas WHERE id = ?1", [id]) {
        Ok(0) => Err(ErrorApp::Aviso(NO_EXISTE)),
        Ok(_) => Ok(()),
        Err(error) if error.sqlite_error_code() == Some(ErrorCode::ConstraintViolation) => {
            Err(ErrorApp::Aviso(EN_USO))
        }
        Err(error) => Err(error.into()),
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use crate::base_datos::en_memoria;

    fn datos(nombre: &str, direccion: &str) -> DatosCancha {
        DatosCancha {
            nombre: nombre.to_string(),
            direccion: direccion.to_string(),
        }
    }

    #[test]
    fn crea_actualiza_y_lista() {
        let conexion = en_memoria();
        let id = guardar(&conexion, None, &datos(" Norte ", "Calle 1")).unwrap();
        guardar(&conexion, Some(id), &datos("Norte", "Calle 2")).unwrap();
        let lista = listar(&conexion).unwrap();
        assert_eq!(lista.len(), 1);
        assert_eq!(lista[0].nombre, "Norte");
        assert_eq!(lista[0].direccion, "Calle 2");
    }

    #[test]
    fn exige_nombre_y_direccion_dentro_del_limite() {
        let conexion = en_memoria();
        assert!(guardar(&conexion, None, &datos("  ", "Calle 1")).is_err());
        assert!(guardar(&conexion, None, &datos("Norte", "")).is_err());
        assert!(guardar(&conexion, None, &datos("Norte", &"a".repeat(151))).is_err());
        assert!(listar(&conexion).unwrap().is_empty());
    }

    #[test]
    fn no_elimina_una_cancha_con_dependientes() {
        let conexion = en_memoria();
        let id = guardar(&conexion, None, &datos("Norte", "Calle 1")).unwrap();
        // Tabla de prueba: los eventos llegan en la fase 4.
        conexion
            .execute_batch(
                "CREATE TABLE dependientes (
                   cancha_id INTEGER NOT NULL REFERENCES canchas (id) ON DELETE RESTRICT);",
            )
            .unwrap();
        conexion
            .execute("INSERT INTO dependientes VALUES (?1)", [id])
            .unwrap();

        assert_eq!(eliminar(&conexion, id), Err(ErrorApp::Aviso(EN_USO)));
        conexion.execute("DELETE FROM dependientes", []).unwrap();
        eliminar(&conexion, id).unwrap();
        assert_eq!(eliminar(&conexion, id), Err(ErrorApp::Aviso(NO_EXISTE)));
    }
}
