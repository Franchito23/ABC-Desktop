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

function crear(etiqueta: string, clase: string, texto: string): HTMLElement {
  const elemento = document.createElement(etiqueta);
  elemento.className = clase;
  elemento.textContent = texto;
  return elemento;
}

function celdaPersona(tecnico: Tecnico): HTMLElement {
  const persona = crear('div', 'persona', '');
  const circulo = crear('span', 'inicial', iniciales(tecnico.nombre));
  circulo.setAttribute('aria-hidden', 'true');
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.append(crear('strong', '', tecnico.nombre), crear('small', '', tecnico.cargo));
  persona.append(circulo, boton);
  return persona;
}

// Icono y palabra juntos: el color no es la única señal.
function sello(si: boolean, texto: string): HTMLElement {
  const marca = crear('span', si ? 'sello' : 'sello inactivo', '');
  marca.innerHTML = icono(si ? 'si' : 'no');
  marca.append(texto);
  return marca;
}

export function crearFila(tecnico: Tecnico, esElegido: boolean): HTMLTableRowElement {
  const fila = document.createElement('tr');
  fila.dataset.id = String(tecnico.id);
  fila.setAttribute('aria-selected', String(esElegido));
  fila.insertCell().append(celdaPersona(tecnico));
  fila.insertCell().append(sello(tecnico.tieneVehiculo, tecnico.tieneVehiculo ? 'Sí' : 'No'));
  fila.insertCell().append(sello(tecnico.estado, textoEstado(tecnico)));
  return fila;
}
