use rusqlite::ErrorCode;

use crate::error::ErrorApp;

/// Texto obligatorio: sin espacios sobrantes y con un máximo de caracteres.
pub fn texto<'a>(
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

/// Interpreta un `DELETE`: la llave foránea `ON DELETE RESTRICT` significa que está en uso.
pub fn revisar_borrado(
    resultado: rusqlite::Result<usize>,
    no_existe: &'static str,
    en_uso: &'static str,
) -> Result<(), ErrorApp> {
    match resultado {
        Ok(0) => Err(ErrorApp::Aviso(no_existe)),
        Ok(_) => Ok(()),
        Err(error) if error.sqlite_error_code() == Some(ErrorCode::ConstraintViolation) => {
            Err(ErrorApp::Aviso(en_uso))
        }
        Err(error) => Err(error.into()),
    }
}
