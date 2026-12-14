use std::fmt;
use std::io;

use serde::{Serialize, Serializer};

/// Solo guarda códigos: es lo único que puede ir al log.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum ErrorApp {
    BaseDatos(Option<rusqlite::ErrorCode>),
    Archivo(io::ErrorKind),
    BaseMasNueva,
    /// Mensaje ya escrito para la persona usuaria: validaciones y reglas.
    Aviso(&'static str),
}

impl fmt::Display for ErrorApp {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::Aviso(mensaje) => mensaje,
            Self::BaseDatos(_) => {
                "No se pudo usar la información guardada. Cierre la aplicación y vuelva a abrirla."
            }
            Self::Archivo(_) => {
                "No se pudo acceder a la carpeta de datos. Revise que el disco tenga espacio."
            }
            Self::BaseMasNueva => {
                "La información es de una versión más nueva. Instale la última versión de ABC."
            }
        })
    }
}

impl Serialize for ErrorApp {
    fn serialize<S: Serializer>(&self, serializador: S) -> Result<S::Ok, S::Error> {
        serializador.collect_str(self)
    }
}

impl From<rusqlite::Error> for ErrorApp {
    fn from(error: rusqlite::Error) -> Self {
        Self::BaseDatos(error.sqlite_error_code())
    }
}

impl From<io::Error> for ErrorApp {
    fn from(error: io::Error) -> Self {
        Self::Archivo(error.kind())
    }
}
