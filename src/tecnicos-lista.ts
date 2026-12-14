import { celdaPrincipal, crear } from './celdas';
import { icono } from './iconos';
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

export function contarTecnicos(tecnicos: Tecnico[]): {
  total: number;
  activos: number;
  inactivos: number;
} {
  const activos = tecnicos.filter((t) => t.estado).length;
  return { total: tecnicos.length, activos, inactivos: tecnicos.length - activos };
}

export function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).slice(0, 2);
  return palabras
    .map((p) => Array.from(p)[0] ?? '')
    .join('')
    .toLocaleUpperCase('es');
}

// Icono y palabra juntos: el color no es la única señal.
function sello(si: boolean, texto: string): HTMLElement {
  const marca = crear('span', si ? 'sello' : 'sello inactivo', '');
  marca.innerHTML = icono(si ? 'si' : 'no');
  marca.append(texto);
  return marca;
}

export function crearFila(tecnico: Tecnico): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const letras = document.createTextNode(iniciales(tecnico.nombre));
  fila.insertCell().append(celdaPrincipal(letras, tecnico.nombre, tecnico.cargo));
  fila.insertCell().append(sello(tecnico.tieneVehiculo, tecnico.tieneVehiculo ? 'Sí' : 'No'));
  fila.insertCell().append(sello(tecnico.estado, textoEstado(tecnico)));
  return fila;
}
