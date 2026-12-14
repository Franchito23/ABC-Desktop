use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::error::ErrorApp;
use crate::validacion::{revisar_borrado, texto};

const MAXIMO_NOMBRE: usize = 100;
const MAXIMO_PREFIJO: usize = 10;
const NO_EXISTE: &str = "Esa categoría ya no existe. Vuelva a abrir la sección.";
const EN_USO: &str = "No se puede eliminar porque tiene eventos programados. \
                      Puede marcarla como Inactiva.";
const SIN_TECNICO: &str = "Elija un técnico principal que esté activo.";

#[derive(Debug, Serialize)]
pub struct Categoria {
    id: i64,
    nombre: String,
    prefijo: String,
    #[serde(rename = "tecnicoId")]
    tecnico_id: i64,
    tecnico: String,
    #[serde(rename = "tecnicoActivo")]
    tecnico_activo: bool,
    estado: bool,
}

#[derive(Debug, Deserialize)]
pub struct DatosCategoria {
    nombre: String,
    prefijo: String,
    #[serde(rename = "tecnicoId")]
    tecnico_id: i64,
    estado: bool,
}

pub fn listar(conexion: &Connection) -> Result<Vec<Categoria>, ErrorApp> {
    let mut consulta = conexion.prepare(
        "SELECT c.id, c.nombre, c.prefijo, c.tecnico_id, t.nombre, t.estado, c.estado
         FROM categorias c JOIN tecnicos t ON t.id = c.tecnico_id
         ORDER BY c.id DESC",
    )?;
    let filas = consulta.query_map([], |fila| {
        Ok(Categoria {
            id: fila.get(0)?,
            nombre: fila.get(1)?,
            prefijo: fila.get(2)?,
            tecnico_id: fila.get(3)?,
            tecnico: fila.get(4)?,
            tecnico_activo: fila.get(5)?,
            estado: fila.get(6)?,
        })
    })?;
    Ok(filas.collect::<Result<_, _>>()?)
}

/// Sin `id` crea; con `id` actualiza. Devuelve el id guardado.
pub fn guardar(
    conexion: &Connection,
    id: Option<i64>,
    datos: &DatosCategoria,
) -> Result<i64, ErrorApp> {
    let (nombre, prefijo) = validar(conexion, datos)?;
    let Some(id) = id else {
        conexion.execute(
            "INSERT INTO categorias (nombre, prefijo, tecnico_id, estado)
             VALUES (?1, ?2, ?3, ?4)",
            params![nombre, prefijo, datos.tecnico_id, datos.estado],
        )?;
        return Ok(conexion.last_insert_rowid());
    };
    let cambiados = conexion.execute(
        "UPDATE categorias SET nombre = ?1, prefijo = ?2, tecnico_id = ?3, estado = ?4
         WHERE id = ?5",
        params![nombre, prefijo, datos.tecnico_id, datos.estado, id],
    )?;
    if cambiados == 0 {
        return Err(ErrorApp::Aviso(NO_EXISTE));
    }
    Ok(id)
}

fn validar<'a>(
    conexion: &Connection,
    datos: &'a DatosCategoria,
) -> Result<(&'a str, &'a str), ErrorApp> {
    let nombre = texto(
        &datos.nombre,
        MAXIMO_NOMBRE,
        "El nombre es obligatorio.",
        "El nombre no puede tener más de 100 caracteres.",
    )?;
    let prefijo = texto(
        &datos.prefijo,
        MAXIMO_PREFIJO,
        "El prefijo es obligatorio.",
        "El prefijo no puede tener más de 10 caracteres.",
    )?;
    let activo: Option<bool> = conexion
        .query_row(
            "SELECT estado FROM tecnicos WHERE id = ?1",
            [datos.tecnico_id],
            |fila| fila.get(0),
        )
        .optional()?;
    if activo != Some(true) {
        return Err(ErrorApp::Aviso(SIN_TECNICO));
    }
    Ok((nombre, prefijo))
}

pub fn eliminar(conexion: &Connection, id: i64) -> Result<(), ErrorApp> {
    let resultado = conexion.execute("DELETE FROM categorias WHERE id = ?1", [id]);
    revisar_borrado(resultado, NO_EXISTE, EN_USO)
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use crate::base_datos::en_memoria;
    use crate::tecnicos;

    fn con_tecnico(activo: bool) -> (Connection, i64) {
        let conexion = en_memoria();
        conexion
            .execute(
                "INSERT INTO tecnicos (nombre, cargo, tiene_vehiculo, estado)
                 VALUES ('Ana', 'Auxiliar', 1, ?1)",
                [activo],
            )
            .unwrap();
        let id = conexion.last_insert_rowid();
        (conexion, id)
    }

    fn datos(tecnico_id: i64) -> DatosCategoria {
        DatosCategoria {
            nombre: " Sub 10 ".to_string(),
            prefijo: "S10".to_string(),
            tecnico_id,
            estado: true,
        }
    }

    #[test]
    fn crea_y_lista_con_el_nombre_del_tecnico() {
        let (conexion, tecnico) = con_tecnico(true);
        guardar(&conexion, None, &datos(tecnico)).unwrap();
        let lista = listar(&conexion).unwrap();
        assert_eq!(lista[0].nombre, "Sub 10");
        assert_eq!(lista[0].tecnico, "Ana");
    }

    #[test]
    fn exige_un_tecnico_que_exista_y_este_activo() {
        let (conexion, inactivo) = con_tecnico(false);
        let esperado = Err(ErrorApp::Aviso(SIN_TECNICO));
        assert_eq!(
            guardar(&conexion, None, &datos(inactivo)).map(|_| ()),
            esperado
        );
        assert_eq!(guardar(&conexion, None, &datos(99)).map(|_| ()), esperado);
        assert!(listar(&conexion).unwrap().is_empty());
    }

    #[test]
    fn un_tecnico_principal_no_se_puede_eliminar() {
        let (conexion, tecnico) = con_tecnico(true);
        let categoria = guardar(&conexion, None, &datos(tecnico)).unwrap();
        assert!(tecnicos::eliminar(&conexion, tecnico).is_err());
        eliminar(&conexion, categoria).unwrap();
        tecnicos::eliminar(&conexion, tecnico).unwrap();
    }
}
