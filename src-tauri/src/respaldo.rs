use std::fs::{self, File};
use std::io::Read;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OpenFlags, MAIN_DB};
use serde::Serialize;

use crate::base_datos;
use crate::error::ErrorApp;

pub const COPIAS_QUE_SE_CONSERVAN: usize = 10;
const CARPETA: &str = "respaldos";
const PREFIJO_AUTOMATICA: &str = "abc-";
const PREFIJO_PREVIA: &str = "antes-de-restaurar-";
const EXTENSION: &str = "sqlite";
const CABECERA_SQLITE: &[u8; 16] = b"SQLite format 3\0";
const TABLAS_DE_ABC: i64 = 3;
const NO_ES_COPIA: ErrorApp = ErrorApp::Aviso(
    "Ese archivo no es una copia de ABC o está dañado. Elija otra copia o restaure una automática.",
);
const MISMO_ARCHIVO: ErrorApp =
    ErrorApp::Aviso("Esa es la información que ABC usa ahora. Elija otro archivo o carpeta.");
const NO_SE_COPIO: ErrorApp = ErrorApp::Aviso(
    "No se pudo guardar la copia. Elija otra carpeta o revise el espacio del disco.",
);

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Copia {
    nombre: String,
    /// `AAAA-MM-DD HH:MM:SS`, la hora del equipo cuando se hizo.
    fecha: String,
    bytes: u64,
    /// La que se hace sola justo antes de restaurar, para poder volver atrás.
    previa: bool,
}

pub fn carpeta(datos: &Path) -> PathBuf {
    datos.join(CARPETA)
}

pub fn base(datos: &Path) -> PathBuf {
    datos.join("abc.sqlite")
}

fn es_igual(a: &Path, b: &Path) -> bool {
    matches!((fs::canonicalize(a), fs::canonicalize(b)), (Ok(a), Ok(b)) if a == b)
}

fn con_extension(ruta: PathBuf) -> PathBuf {
    let es_sqlite = ruta
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case(EXTENSION));
    if es_sqlite {
        ruta
    } else {
        ruta.with_extension(EXTENSION)
    }
}

/// `abc-respaldo-2026-12-19.sqlite`, con la fecha del equipo.
pub fn nombre_con_fecha(conexion: &Connection, prefijo: &str) -> Result<String, ErrorApp> {
    Ok(conexion.query_row(
        "SELECT ?1 || strftime('%Y-%m-%d-%H%M%S', 'now', 'localtime') || '.sqlite'",
        [prefijo],
        |fila| fila.get(0),
    )?)
}

/// Copia consistente de la base abierta. Se escribe aparte y se renombra al final: si algo
/// falla, no queda a medias ni se pierde la copia anterior.
fn copiar(conexion: &Connection, destino: &Path) -> Result<(), ErrorApp> {
    let provisional = destino.with_extension("tmp");
    let _ = fs::remove_file(&provisional);
    let ruta = provisional.to_str().ok_or(NO_SE_COPIO)?;
    conexion
        .execute("VACUUM INTO ?1", [ruta])
        .map_err(|_| NO_SE_COPIO)?;
    fs::rename(&provisional, destino).map_err(|_| NO_SE_COPIO)
}

/// Copia hecha por la persona en la carpeta que eligió. Nunca sobre la base en uso.
pub fn guardar_en(conexion: &Connection, datos: &Path, destino: PathBuf) -> Result<(), ErrorApp> {
    let destino = con_extension(destino);
    if es_igual(&destino, &base(datos)) {
        return Err(MISMO_ARCHIVO);
    }
    copiar(conexion, &destino)
}

/// Copia automática al cerrar: en `AppData`, y solo se conservan las últimas.
pub fn copia_automatica(conexion: &Connection, datos: &Path) -> Result<(), ErrorApp> {
    let carpeta = carpeta(datos);
    fs::create_dir_all(&carpeta)?;
    let nombre = nombre_con_fecha(conexion, PREFIJO_AUTOMATICA)?;
    copiar(conexion, &carpeta.join(nombre))?;
    podar(&carpeta, PREFIJO_AUTOMATICA);
    Ok(())
}

fn nombres(carpeta: &Path, prefijo: &str) -> Vec<String> {
    let Ok(entradas) = fs::read_dir(carpeta) else {
        return Vec::new();
    };
    let mut lista: Vec<String> = entradas
        .filter_map(|entrada| entrada.ok()?.file_name().into_string().ok())
        .filter(|nombre| fecha_de(nombre, prefijo).is_some())
        .collect();
    // Los nombres llevan la fecha, así que ordenarlos es ordenar por antigüedad.
    lista.sort_unstable_by(|a, b| b.cmp(a));
    lista
}

fn podar(carpeta: &Path, prefijo: &str) {
    for viejo in nombres(carpeta, prefijo)
        .iter()
        .skip(COPIAS_QUE_SE_CONSERVAN)
    {
        let _ = fs::remove_file(carpeta.join(viejo));
    }
}

/// `abc-2026-12-19-103100.sqlite` → `2026-12-19 10:31:00`; `None` si el nombre no es de ABC.
fn fecha_de(nombre: &str, prefijo: &str) -> Option<String> {
    let resto = nombre.strip_prefix(prefijo)?.strip_suffix(".sqlite")?;
    let (dia, hora) = resto.get(..10).zip(resto.get(11..))?;
    let numeros = |texto: &str| texto.chars().all(|c| c.is_ascii_digit());
    let valido = resto.get(10..11) == Some("-")
        && hora.len() == 6
        && numeros(hora)
        && numeros(&dia.replace('-', ""))
        && dia.matches('-').count() == 2;
    valido.then(|| format!("{dia} {}:{}:{}", &hora[..2], &hora[2..4], &hora[4..]))
}

pub fn listar(datos: &Path) -> Vec<Copia> {
    let carpeta = carpeta(datos);
    let mut copias = Vec::new();
    for (prefijo, previa) in [(PREFIJO_AUTOMATICA, false), (PREFIJO_PREVIA, true)] {
        for nombre in nombres(&carpeta, prefijo) {
            let fecha = fecha_de(&nombre, prefijo).unwrap_or_default();
            let bytes = fs::metadata(carpeta.join(&nombre)).map_or(0, |datos| datos.len());
            copias.push(Copia {
                nombre,
                fecha,
                bytes,
                previa,
            });
        }
    }
    copias.sort_by(|a, b| b.fecha.cmp(&a.fecha));
    copias
}

/// Ruta de una copia de la lista; el nombre que llega de la pantalla debe estar en ella.
pub fn ruta_de_la_lista(datos: &Path, nombre: &str) -> Result<PathBuf, ErrorApp> {
    listar(datos)
        .iter()
        .any(|copia| copia.nombre == nombre)
        .then(|| carpeta(datos).join(nombre))
        .ok_or(NO_ES_COPIA)
}

/// Que sea un archivo SQLite sano, de ABC y no de una versión más nueva.
fn validar(origen: &Path) -> Result<(), ErrorApp> {
    let es_sqlite = origen
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case(EXTENSION));
    if !es_sqlite || !origen.is_file() {
        return Err(NO_ES_COPIA);
    }
    let mut cabecera = [0_u8; 16];
    let leida = File::open(origen).and_then(|mut archivo| archivo.read_exact(&mut cabecera));
    if leida.is_err() || &cabecera != CABECERA_SQLITE {
        return Err(NO_ES_COPIA);
    }
    let copia = Connection::open_with_flags(origen, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|_| NO_ES_COPIA)?;
    let integridad: String = copia
        .query_row("PRAGMA integrity_check", [], |fila| fila.get(0))
        .map_err(|_| NO_ES_COPIA)?;
    let version = base_datos::version(&copia).map_err(|_| NO_ES_COPIA)?;
    let tablas: i64 = copia
        .query_row(
            "SELECT count(*) FROM sqlite_master
             WHERE name IN ('tecnicos', 'canchas', 'categorias')",
            [],
            |fila| fila.get(0),
        )
        .map_err(|_| NO_ES_COPIA)?;
    if integridad != "ok" || version == 0 || tablas != TABLAS_DE_ABC {
        return Err(NO_ES_COPIA);
    }
    if version > base_datos::version_actual() {
        return Err(ErrorApp::BaseMasNueva);
    }
    Ok(())
}

/// Reemplaza la información actual por la de `origen`. Antes guarda una copia de lo actual.
pub fn restaurar(conexion: &mut Connection, datos: &Path, origen: &Path) -> Result<(), ErrorApp> {
    validar(origen)?;
    if es_igual(origen, &base(datos)) {
        return Err(MISMO_ARCHIVO);
    }
    let carpeta = carpeta(datos);
    fs::create_dir_all(&carpeta)?;
    let nombre = nombre_con_fecha(conexion, PREFIJO_PREVIA)?;
    copiar(conexion, &carpeta.join(nombre))?;
    podar(&carpeta, PREFIJO_PREVIA);
    // SQLite copia página por página dentro de una transacción: si falla, no cambia nada.
    conexion.restore(MAIN_DB, origen, None::<fn(rusqlite::backup::Progress)>)?;
    base_datos::actualizar(conexion)
}

#[cfg(test)]
mod pruebas {
    use super::*;

    fn carpeta_nueva(nombre: &str) -> PathBuf {
        let carpeta = std::env::temp_dir().join(format!("abc-prueba-respaldo-{nombre}"));
        let _ = fs::remove_dir_all(&carpeta);
        fs::create_dir_all(&carpeta).unwrap();
        carpeta
    }

    fn tecnicos(conexion: &Connection) -> i64 {
        conexion
            .query_row("SELECT count(*) FROM tecnicos", [], |f| f.get(0))
            .unwrap()
    }

    fn con_un_tecnico(datos: &Path) -> Connection {
        let conexion = base_datos::abrir(&base(datos)).unwrap();
        conexion
            .execute(
                "INSERT INTO tecnicos (nombre, cargo, tiene_vehiculo) VALUES ('Ana', 'Técnico', 1)",
                [],
            )
            .unwrap();
        conexion
    }

    #[test]
    fn restaurar_devuelve_lo_de_la_copia_y_guarda_antes_lo_actual() {
        let datos = carpeta_nueva("restaurar");
        let mut conexion = con_un_tecnico(&datos);
        let copia = datos.join("copia.sqlite");
        guardar_en(&conexion, &datos, copia.clone()).unwrap();
        conexion.execute("DELETE FROM tecnicos", []).unwrap();
        assert_eq!(tecnicos(&conexion), 0);
        restaurar(&mut conexion, &datos, &copia).unwrap();
        assert_eq!(tecnicos(&conexion), 1);
        let previas: Vec<_> = listar(&datos).into_iter().filter(|c| c.previa).collect();
        assert_eq!(previas.len(), 1);
    }

    #[test]
    fn rechaza_lo_que_no_es_una_copia_de_abc() {
        let datos = carpeta_nueva("rechazos");
        let mut conexion = con_un_tecnico(&datos);
        let texto = datos.join("texto.sqlite");
        fs::write(&texto, "esto no es una base").unwrap();
        let ajena = datos.join("ajena.sqlite");
        let otra = Connection::open(&ajena).unwrap();
        otra.execute_batch("CREATE TABLE cosas (id INTEGER); PRAGMA user_version = 3;")
            .unwrap();
        drop(otra);
        let pdf = datos.join("cronograma.pdf");
        fs::write(&pdf, b"%PDF").unwrap();
        for origen in [texto, ajena, pdf, datos.join("no-existe.sqlite")] {
            assert!(
                restaurar(&mut conexion, &datos, &origen).is_err(),
                "{origen:?}"
            );
        }
        assert_eq!(tecnicos(&conexion), 1);
        assert!(
            listar(&datos).is_empty(),
            "no se hace copia previa si se rechaza"
        );
    }

    #[test]
    fn rechaza_una_copia_de_una_version_mas_nueva() {
        let datos = carpeta_nueva("nueva");
        let mut conexion = con_un_tecnico(&datos);
        let copia = datos.join("nueva.sqlite");
        guardar_en(&conexion, &datos, copia.clone()).unwrap();
        let abierta = Connection::open(&copia).unwrap();
        abierta
            .pragma_update(None, "user_version", base_datos::version_actual() + 1)
            .unwrap();
        drop(abierta);
        assert_eq!(
            restaurar(&mut conexion, &datos, &copia),
            Err(ErrorApp::BaseMasNueva)
        );
    }

    #[test]
    fn no_se_guarda_ni_se_restaura_sobre_la_base_en_uso() {
        let datos = carpeta_nueva("misma");
        let mut conexion = con_un_tecnico(&datos);
        assert_eq!(
            guardar_en(&conexion, &datos, base(&datos)),
            Err(MISMO_ARCHIVO)
        );
        assert_eq!(
            restaurar(&mut conexion, &datos, &base(&datos)),
            Err(MISMO_ARCHIVO)
        );
        assert_eq!(tecnicos(&conexion), 1);
    }

    #[test]
    fn la_copia_manual_termina_en_sqlite() {
        let datos = carpeta_nueva("extension");
        let conexion = con_un_tecnico(&datos);
        guardar_en(&conexion, &datos, datos.join("mi copia")).unwrap();
        assert!(datos.join("mi copia.sqlite").is_file());
    }

    #[test]
    fn conserva_solo_las_ultimas_diez_automaticas() {
        let datos = carpeta_nueva("rotar");
        let conexion = con_un_tecnico(&datos);
        let carpeta = carpeta(&datos);
        fs::create_dir_all(&carpeta).unwrap();
        for dia in 1..=12 {
            fs::write(
                carpeta.join(format!("abc-2026-11-{dia:02}-080000.sqlite")),
                b"x",
            )
            .unwrap();
        }
        copia_automatica(&conexion, &datos).unwrap();
        let automaticas: Vec<_> = listar(&datos).into_iter().filter(|c| !c.previa).collect();
        assert_eq!(automaticas.len(), COPIAS_QUE_SE_CONSERVAN);
        assert!(automaticas.iter().all(|c| !c.nombre.contains("2026-11-01")));
        assert!(!carpeta.join("abc-2026-11-03-080000.sqlite").exists());
    }

    #[test]
    fn solo_se_restaura_lo_que_esta_en_la_lista() {
        let datos = carpeta_nueva("lista");
        let conexion = con_un_tecnico(&datos);
        copia_automatica(&conexion, &datos).unwrap();
        let copias = listar(&datos);
        let nombre = &copias.first().unwrap().nombre;
        assert!(ruta_de_la_lista(&datos, nombre).is_ok());
        for raro in [
            "..\\abc.sqlite",
            "C:\\Windows\\x.sqlite",
            "abc-2026-01-01-000000.sqlite",
        ] {
            assert!(ruta_de_la_lista(&datos, raro).is_err(), "{raro}");
        }
    }

    #[test]
    fn lee_la_fecha_del_nombre() {
        let nombre = "abc-2026-12-19-103100.sqlite";
        assert_eq!(
            fecha_de(nombre, PREFIJO_AUTOMATICA).as_deref(),
            Some("2026-12-19 10:31:00")
        );
        for malo in [
            "abc-respaldo-2026-12-19.sqlite",
            "abc-2026-12-19-1031.sqlite",
            "x.sqlite",
        ] {
            assert_eq!(fecha_de(malo, PREFIJO_AUTOMATICA), None, "{malo}");
        }
    }
}
