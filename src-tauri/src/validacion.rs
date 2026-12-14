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
