//! Guarda en un PDF lo que la ventana muestra al imprimir, sin pasar por ninguna impresora.
//!
// excepción: WebView2 solo ofrece `PrintToPdf` como llamada COM, que es `unsafe`. Este es el
// único módulo que lo permite; el resto del programa sigue con `deny(unsafe_code)`.
#![allow(unsafe_code)]

use std::path::{Path, PathBuf};
use std::sync::mpsc::{channel, Sender};
use std::time::Duration;

use tauri::webview::PlatformWebview;
use tauri::WebviewWindow;
use tauri_plugin_dialog::DialogExt;
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2Environment6, ICoreWebView2_2, ICoreWebView2_7,
};
use webview2_com::PrintToPdfCompletedHandler;
use windows::core::{Interface, HSTRING};

use crate::error::ErrorApp;

const ESPERA_MAXIMA: Duration = Duration::from_secs(60);
const LARGO_MAXIMO_NOMBRE: usize = 80;
const NOMBRE_POR_DEFECTO: &str = "cronograma";
/// Hoja A4 en pulgadas, que es la unidad de WebView2. Los márgenes los pone la hoja con CSS.
const ANCHO_A4: f64 = 8.27;
const ALTO_A4: f64 = 11.69;
const NO_SE_GUARDO: ErrorApp = ErrorApp::Aviso(
    "No se pudo guardar el PDF. Elija otra carpeta o revise que el disco tenga espacio.",
);

/// Deja solo letras, números, espacios, guiones y guion bajo: el nombre viene de la pantalla.
pub fn nombre_seguro(nombre: &str) -> String {
    let limpio: String = nombre
        .chars()
        .filter(|c| c.is_alphanumeric() || matches!(c, ' ' | '-' | '_'))
        .take(LARGO_MAXIMO_NOMBRE)
        .collect();
    let limpio = limpio.trim();
    if limpio.is_empty() {
        NOMBRE_POR_DEFECTO.to_string()
    } else {
        limpio.to_string()
    }
}

fn con_extension_pdf(ruta: PathBuf) -> PathBuf {
    let es_pdf = ruta
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("pdf"));
    if es_pdf {
        ruta
    } else {
        ruta.with_extension("pdf")
    }
}

/// Pide la carpeta y el nombre con el diálogo de Windows. `None` si se canceló.
fn elegir_ruta(ventana: &WebviewWindow, nombre: &str) -> Option<PathBuf> {
    let elegida = ventana
        .dialog()
        .file()
        .add_filter("PDF", &["pdf"])
        .set_file_name(format!("{}.pdf", nombre_seguro(nombre)))
        .blocking_save_file()?;
    elegida.into_path().ok().map(con_extension_pdf)
}

fn escribir(
    vista: &PlatformWebview,
    ruta: &Path,
    aviso: Sender<bool>,
) -> windows::core::Result<()> {
    // SAFETY: solo llamadas COM sobre la vista que Tauri mantiene viva durante este cierre.
    unsafe {
        let nucleo = vista.controller().CoreWebView2()?;
        let entorno = nucleo
            .cast::<ICoreWebView2_2>()?
            .Environment()?
            .cast::<ICoreWebView2Environment6>()?;
        let ajustes = entorno.CreatePrintSettings()?;
        ajustes.SetShouldPrintBackgrounds(true)?;
        ajustes.SetShouldPrintHeaderAndFooter(false)?;
        ajustes.SetPageWidth(ANCHO_A4)?;
        ajustes.SetPageHeight(ALTO_A4)?;
        ajustes.SetMarginTop(0.0)?;
        ajustes.SetMarginBottom(0.0)?;
        ajustes.SetMarginLeft(0.0)?;
        ajustes.SetMarginRight(0.0)?;
        let al_terminar = PrintToPdfCompletedHandler::create(Box::new(move |error, guardado| {
            let _ = aviso.send(error.is_ok() && guardado);
            Ok(())
        }));
        nucleo.cast::<ICoreWebView2_7>()?.PrintToPdf(
            &HSTRING::from(ruta.as_os_str()),
            &ajustes,
            &al_terminar,
        )
    }
}

/// Convierte la hoja que está en la ventana en un PDF y devuelve dónde quedó.
/// `Ok(None)` si se canceló el diálogo.
pub fn guardar(ventana: &WebviewWindow, nombre: &str) -> Result<Option<PathBuf>, ErrorApp> {
    let Some(ruta) = elegir_ruta(ventana, nombre) else {
        return Ok(None);
    };
    let destino = ruta.clone();
    let (envia, recibe) = channel();
    let aviso = envia.clone();
    ventana
        .with_webview(move |vista| {
            if escribir(&vista, &ruta, envia).is_err() {
                let _ = aviso.send(false);
            }
        })
        .map_err(|_| NO_SE_GUARDO)?;
    match recibe.recv_timeout(ESPERA_MAXIMA) {
        Ok(true) => Ok(Some(destino)),
        _ => Err(NO_SE_GUARDO),
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn el_nombre_del_archivo_queda_limpio() {
        assert_eq!(
            nombre_seguro("Cronograma 14-12-2026"),
            "Cronograma 14-12-2026"
        );
        assert_eq!(
            nombre_seguro("..\\..\\Windows/system32:*?"),
            "Windowssystem32"
        );
        assert_eq!(nombre_seguro("   "), "cronograma");
        assert_eq!(nombre_seguro(&"a".repeat(500)).len(), LARGO_MAXIMO_NOMBRE);
    }

    #[test]
    fn la_ruta_siempre_termina_en_pdf() {
        assert_eq!(
            con_extension_pdf(PathBuf::from("a")),
            PathBuf::from("a.pdf")
        );
        assert_eq!(
            con_extension_pdf(PathBuf::from("a.PDF")),
            PathBuf::from("a.PDF")
        );
        assert_eq!(
            con_extension_pdf(PathBuf::from("a.exe")),
            PathBuf::from("a.pdf")
        );
    }
}
