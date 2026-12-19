use std::os::windows::process::CommandExt;
use std::path::Path;
use std::process::Command;

use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;

use crate::error::ErrorApp;

const FECHAS_INVALIDAS: &str = "Elija fechas válidas.";
const NO_ESTA_EN_LA_LISTA: &str = "Ese archivo ya no está en la lista. Vuelva a abrir la sección.";
const NO_ESTA_EN_LA_CARPETA: &str =
    "Ese PDF ya no está en su carpeta. Es posible que lo hayan movido o borrado.";
const NO_SE_ABRIO: &str = "No se pudo abrir el archivo. Búsquelo en su carpeta.";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Archivo {
    id: i64,
    nombre: String,
    desde: String,
    hasta: String,
    creado: String,
    existe: bool,
}

pub const SQL_LISTAR: &str =
    "SELECT id, ruta, desde, hasta, creado FROM archivos ORDER BY creado DESC, id DESC";

/// Anota un PDF recién guardado; si se guarda otra vez en la misma ruta, solo se actualiza.
pub fn registrar(
    conexion: &Connection,
    ruta: &Path,
    desde: &str,
    hasta: &str,
) -> Result<(), ErrorApp> {
    let valido: bool = conexion.query_row(
        "SELECT date(?1) IS ?1 AND date(?2) IS ?2 AND ?2 >= ?1",
        [desde, hasta],
        |fila| fila.get(0),
    )?;
    let ruta = ruta.to_str().filter(|_| valido);
    let Some(ruta) = ruta else {
        return Err(ErrorApp::Aviso(FECHAS_INVALIDAS));
    };
    conexion.execute(
        "INSERT INTO archivos (ruta, desde, hasta) VALUES (?1, ?2, ?3)
         ON CONFLICT (ruta) DO UPDATE SET desde = excluded.desde, hasta = excluded.hasta,
           creado = datetime('now', 'localtime')",
        params![ruta, desde, hasta],
    )?;
    Ok(())
}

pub fn listar(conexion: &Connection) -> Result<Vec<Archivo>, ErrorApp> {
    let mut consulta = conexion.prepare(SQL_LISTAR)?;
    let filas = consulta.query_map([], |fila| {
        let ruta: String = fila.get(1)?;
        let ruta = Path::new(&ruta);
        Ok(Archivo {
            id: fila.get(0)?,
            nombre: ruta
                .file_name()
                .map(|nombre| nombre.to_string_lossy().into_owned())
                .unwrap_or_default(),
            desde: fila.get(2)?,
            hasta: fila.get(3)?,
            creado: fila.get(4)?,
            existe: ruta.is_file(),
        })
    })?;
    Ok(filas.collect::<Result<_, _>>()?)
}

/// Abre el PDF con el programa de Windows, o la carpeta con el archivo marcado.
/// La ruta sale de la base, nunca de la pantalla.
pub fn abrir(conexion: &Connection, id: i64, carpeta: bool) -> Result<(), ErrorApp> {
    let ruta: Option<String> = conexion
        .query_row("SELECT ruta FROM archivos WHERE id = ?1", [id], |fila| {
            fila.get(0)
        })
        .optional()?;
    let ruta = ruta.ok_or(ErrorApp::Aviso(NO_ESTA_EN_LA_LISTA))?;
    let camino = Path::new(&ruta);
    let es_pdf = camino
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("pdf"));
    if !es_pdf || !camino.is_file() {
        return Err(ErrorApp::Aviso(NO_ESTA_EN_LA_CARPETA));
    }
    let mut orden = Command::new("explorer.exe");
    if carpeta {
        orden.raw_arg(format!("/select,\"{ruta}\""));
    } else {
        orden.arg(&ruta);
    }
    orden.spawn().map_err(|_| ErrorApp::Aviso(NO_SE_ABRIO))?;
    Ok(())
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use crate::base_datos::en_memoria;

    fn temporal(nombre: &str) -> std::path::PathBuf {
        std::env::temp_dir().join(nombre)
    }

    #[test]
    fn lista_primero_lo_ultimo_y_marca_lo_que_ya_no_existe() {
        let conexion = en_memoria();
        let existente = temporal("abc-prueba-archivos.pdf");
        std::fs::write(&existente, b"%PDF").unwrap();
        let perdido = temporal("abc-prueba-perdido.pdf");
        registrar(&conexion, &perdido, "2026-12-01", "2026-12-07").unwrap();
        conexion
            .execute("UPDATE archivos SET creado = '2026-12-01 08:00:00'", [])
            .unwrap();
        registrar(&conexion, &existente, "2026-12-14", "2026-12-20").unwrap();
        let archivos = listar(&conexion).unwrap();
        std::fs::remove_file(&existente).unwrap();
        let nombres: Vec<_> = archivos.iter().map(|a| (&a.nombre[..], a.existe)).collect();
        assert_eq!(
            nombres,
            [
                ("abc-prueba-archivos.pdf", true),
                ("abc-prueba-perdido.pdf", false)
            ]
        );
    }

    #[test]
    fn guardar_dos_veces_en_la_misma_ruta_no_duplica() {
        let conexion = en_memoria();
        let ruta = temporal("abc-prueba-repetido.pdf");
        registrar(&conexion, &ruta, "2026-12-01", "2026-12-07").unwrap();
        registrar(&conexion, &ruta, "2026-12-08", "2026-12-14").unwrap();
        let archivos = listar(&conexion).unwrap();
        assert_eq!(archivos.len(), 1);
        assert_eq!(
            archivos.first().map(|a| a.desde.as_str()),
            Some("2026-12-08")
        );
    }

    #[test]
    fn rechaza_fechas_invalidas_o_al_reves() {
        let conexion = en_memoria();
        let ruta = temporal("abc-prueba-fechas.pdf");
        for (desde, hasta) in [("2026-12-14", "2026-12-01"), ("2026-02-30", "2026-03-01")] {
            assert!(registrar(&conexion, &ruta, desde, hasta).is_err());
        }
        assert!(listar(&conexion).unwrap().is_empty());
    }

    #[test]
    fn no_abre_lo_que_no_esta_en_la_lista_ni_lo_que_falta_en_disco() {
        let conexion = en_memoria();
        assert!(abrir(&conexion, 99, false).is_err());
        registrar(
            &conexion,
            &temporal("abc-no-existe.pdf"),
            "2026-12-01",
            "2026-12-07",
        )
        .unwrap();
        assert_eq!(
            abrir(&conexion, 1, false),
            Err(ErrorApp::Aviso(NO_ESTA_EN_LA_CARPETA))
        );
    }

    #[test]
    fn la_lista_sale_ordenada_por_el_indice() {
        let conexion = en_memoria();
        let mut plan = conexion
            .prepare(&format!("EXPLAIN QUERY PLAN {SQL_LISTAR}"))
            .unwrap();
        let detalles: Vec<String> = plan
            .query_map([], |fila| fila.get(3))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        assert!(
            detalles.iter().all(|d| !d.contains("TEMP B-TREE")),
            "{detalles:?}"
        );
    }
}
