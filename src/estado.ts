export function avisar(mensaje: string, esError = false): void {
  const estado = document.querySelector('#estado');
  if (estado) {
    estado.textContent = mensaje;
    estado.classList.toggle('error', esError);
  }
}
