export const MENSAJE_GENERICO = 'Algo salió mal. Cierre la aplicación y vuelva a abrirla.';

// Los comandos de Rust rechazan con el texto de ErrorApp; cualquier otra cosa es inesperada.
export function mensajeDeError(error: unknown): string {
  return typeof error === 'string' ? error : MENSAJE_GENERICO;
}
