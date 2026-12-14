import { celdaPrincipal, iconoSuelto } from './celdas';
import type { Cancha } from './tipos';

export function filtrarCanchas(canchas: Cancha[], busqueda: string): Cancha[] {
  const buscado = busqueda.trim().toLocaleLowerCase('es');
  return canchas.filter((c) =>
    [c.nombre, c.direccion].join(' ').toLocaleLowerCase('es').includes(buscado),
  );
}

export function crearFila(cancha: Cancha): HTMLTableRowElement {
  const fila = document.createElement('tr');
  fila.insertCell().append(celdaPrincipal(iconoSuelto('canchas'), cancha.nombre));
  fila.insertCell().textContent = cancha.direccion;
  return fila;
}
