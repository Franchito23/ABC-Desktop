import { celdaPrincipal, contarPorEstado, sello } from './celdas';
import type { Tecnico } from './tipos';

export function textoEstado(tecnico: Tecnico): string {
  return tecnico.estado ? 'Activo' : 'Inactivo';
}

export function filtrarTecnicos(tecnicos: Tecnico[], busqueda: string): Tecnico[] {
  const buscado = busqueda.trim().toLocaleLowerCase('es');
  return tecnicos.filter((t) =>
    [t.nombre, t.cargo, textoEstado(t)].join(' ').toLocaleLowerCase('es').includes(buscado),
  );
}

export const contarTecnicos = contarPorEstado;

export function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).slice(0, 2);
  return palabras
    .map((p) => Array.from(p)[0] ?? '')
    .join('')
    .toLocaleUpperCase('es');
}

export function crearFila(tecnico: Tecnico): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const letras = document.createTextNode(iniciales(tecnico.nombre));
  fila.insertCell().append(celdaPrincipal(letras, tecnico.nombre, tecnico.cargo));
  fila.insertCell().append(sello(tecnico.tieneVehiculo, tecnico.tieneVehiculo ? 'Sí' : 'No'));
  fila.insertCell().append(sello(tecnico.estado, textoEstado(tecnico)));
  return fila;
}
