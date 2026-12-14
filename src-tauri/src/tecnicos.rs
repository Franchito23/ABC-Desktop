use rusqlite::{params, Connection, ErrorCode};
use serde::{Deserialize, Serialize};

use crate::error::ErrorApp;

const MAXIMO_NOMBRE: usize = 100;
const MAXIMO_TEXTO: usize = 50;
const NO_EXISTE: &str = "Ese técnico ya no existe. Vuelva a abrir la sección.";
const EN_USO: &str = "No se puede eliminar porque tiene categorías o eventos asignados. \
                      Puede marcarlo como Inactivo.";

#[derive(Debug, Serialize)]
pub struct Tecnico {
    id: i64,
    nombre: String,
    cargo: String,
    vehiculo: String,
    estado: bool,
}

#[derive(Debug, Deserialize)]
pub struct DatosTecnico {
    nombre: String,
    cargo: String,
    vehiculo: String,
    estado: bool,
}

pub fn listar(conexion: &Connection) -> Result<Vec<Tecnico>, ErrorApp> {
    let mut consulta = conexion
        .prepare("SELECT id, nombre, cargo, vehiculo, estado FROM tecnicos ORDER BY id DESC")?;
    let filas = consulta.query_map([], |fila| {
        Ok(Tecnico {
            id: fila.get(0)?,
            nombre: fila.get(1)?,
            cargo: fila.get(2)?,
            vehiculo: fila.get(3)?,
            estado: fila.get(4)?,
        })
    })?;
    Ok(filas.collect::<Result<_, _>>()?)
}

/// Sin `id` crea; con `id` actualiza. Devuelve el id guardado.
pub fn guardar(
    conexion: &Connection,
    id: Option<i64>,
    datos: &DatosTecnico,
) -> Result<i64, ErrorApp> {
    let [nombre, cargo, vehiculo] = validar(datos)?;
    let Some(id) = id else {
        conexion.execute(
            "INSERT INTO tecnicos (nombre, cargo, vehiculo, estado) VALUES (?1, ?2, ?3, ?4)",
            params![nombre, cargo, vehiculo, datos.estado],
        )?;
        return Ok(conexion.last_insert_rowid());
    };
    let cambiados = conexion.execute(
        "UPDATE tecnicos SET nombre = ?1, cargo = ?2, vehiculo = ?3, estado = ?4 WHERE id = ?5",
        params![nombre, cargo, vehiculo, datos.estado, id],
    )?;
    if cambiados == 0 {
        return Err(ErrorApp::Aviso(NO_EXISTE));
    }
    Ok(id)
}

/// Devuelve nombre, cargo y vehículo sin espacios sobrantes.
fn validar(datos: &DatosTecnico) -> Result<[&str; 3], ErrorApp> {
    let nombre = texto(
        &datos.nombre,
        MAXIMO_NOMBRE,
        "El nombre es obligatorio.",
        "El nombre no puede tener más de 100 caracteres.",
    )?;
    let cargo = texto(
        &datos.cargo,
        MAXIMO_TEXTO,
        "El cargo es obligatorio.",
        "El cargo no puede tener más de 50 caracteres.",
    )?;
    let vehiculo = texto(
        &datos.vehiculo,
        MAXIMO_TEXTO,
        "El vehículo es obligatorio.",
        "El vehículo no puede tener más de 50 caracteres.",
    )?;
    Ok([nombre, cargo, vehiculo])
}

/// Las llaves foráneas con `ON DELETE RESTRICT` impiden borrar a quien está en uso.
pub fn eliminar(conexion: &Connection, id: i64) -> Result<(), ErrorApp> {
    match conexion.execute("DELETE FROM tecnicos WHERE id = ?1", [id]) {
        Ok(0) => Err(ErrorApp::Aviso(NO_EXISTE)),
        Ok(_) => Ok(()),
        Err(error) if error.sqlite_error_code() == Some(ErrorCode::ConstraintViolation) => {
            Err(ErrorApp::Aviso(EN_USO))
        }
        Err(error) => Err(error.into()),
    }
}

fn texto<'a>(
    valor: &'a str,
    maximo: usize,
    vacio: &'static str,
    largo: &'static str,
) -> Result<&'a str, ErrorApp> {
    let limpio = valor.trim();
    if limpio.is_empty() {
        return Err(ErrorApp::Aviso(vacio));
    }
    if limpio.chars().count() > maximo {
        return Err(ErrorApp::Aviso(largo));
    }
    Ok(limpio)
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use crate::base_datos::en_memoria;

    fn datos(nombre: &str) -> DatosTecnico {
        DatosTecnico {
            nombre: nombre.to_string(),
            cargo: "Auxiliar".to_string(),
            vehiculo: "Moto".to_string(),
            estado: true,
        }
    }

    #[test]
    fn crea_actualiza_y_lista_primero_los_nuevos() {
        let conexion = en_memoria();
        let id = guardar(&conexion, None, &datos("  Ana  ")).unwrap();
        guardar(&conexion, None, &datos("Beto")).unwrap();
        let mut cambio = datos("Ana María");
        cambio.estado = false;
        guardar(&conexion, Some(id), &cambio).unwrap();

        let lista = listar(&conexion).unwrap();
        assert_eq!(lista[0].nombre, "Beto");
        assert_eq!(lista[1].nombre, "Ana María");
        assert!(!lista[1].estado);
    }

    #[test]
    fn valida_campos_obligatorios_y_longitudes() {
        let conexion = en_memoria();
        assert!(guardar(&conexion, None, &datos("   ")).is_err());
        assert!(guardar(&conexion, None, &datos(&"ñ".repeat(101))).is_err());
        assert!(guardar(&conexion, None, &datos(&"ñ".repeat(100))).is_ok());
        let mut sin_vehiculo = datos("Ana");
        sin_vehiculo.vehiculo = String::new();
        assert!(guardar(&conexion, None, &sin_vehiculo).is_err());
        assert_eq!(listar(&conexion).unwrap().len(), 1);
    }

    #[test]
    fn avisa_si_el_tecnico_no_existe() {
        let conexion = en_memoria();
        let esperado = Err(ErrorApp::Aviso(NO_EXISTE));
        assert_eq!(
            guardar(&conexion, Some(9), &datos("Ana")).map(|_| ()),
            esperado
        );
        assert_eq!(eliminar(&conexion, 9), esperado);
    }

    #[test]
    fn no_elimina_a_quien_tiene_dependientes() {
        let conexion = en_memoria();
        let id = guardar(&conexion, None, &datos("Ana")).unwrap();
        // Tabla de prueba: las reales llegan en las fases 3 y 4.
        conexion
            .execute_batch(
                "CREATE TABLE dependientes (
                   tecnico_id INTEGER NOT NULL REFERENCES tecnicos (id) ON DELETE RESTRICT);",
            )
            .unwrap();
        conexion
            .execute("INSERT INTO dependientes VALUES (?1)", [id])
            .unwrap();

        assert_eq!(eliminar(&conexion, id), Err(ErrorApp::Aviso(EN_USO)));
        assert_eq!(listar(&conexion).unwrap().len(), 1);
        conexion.execute("DELETE FROM dependientes", []).unwrap();
        eliminar(&conexion, id).unwrap();
        assert!(listar(&conexion).unwrap().is_empty());
    }
}
