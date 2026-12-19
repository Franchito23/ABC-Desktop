/** Mensaje que la pantalla muestra al volver a abrirse, tras recargarla. */
export const AVISO_PENDIENTE = 'aviso-pendiente';

export function avisar(mensaje: string, esError = false): void {
  const estado = document.querySelector('#estado');
  if (estado) {
    estado.textContent = mensaje;
    estado.classList.toggle('error', esError);
  }
}
