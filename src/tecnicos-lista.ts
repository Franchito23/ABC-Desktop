import type { Tecnico } from './tipos';

export function textoEstado(tecnico: Tecnico): string {
  return tecnico.estado ? 'Activo' : 'Inactivo';
}

export function filtrarTecnicos(tecnicos: Tecnico[], busqueda: string): Tecnico[] {
  const buscado = busqueda.trim().toLocaleLowerCase('es');
  return tecnicos.filter((t) =>
    [t.nombre, t.cargo, t.vehiculo, textoEstado(t)]
      .join(' ')
      .toLocaleLowerCase('es')
      .includes(buscado),
  );
}

export function contarTecnicos(tecnicos: Tecnico[]): string {
  const activos = tecnicos.filter((t) => t.estado).length;
  const inactivos = tecnicos.length - activos;
  return `Total: ${tecnicos.length} · Activos: ${activos} · Inactivos: ${inactivos}`;
}

export function crearFila(tecnico: Tecnico, esElegido: boolean): HTMLTableRowElement {
  const fila = document.createElement('tr');
  fila.dataset.id = String(tecnico.id);
  fila.setAttribute('aria-selected', String(esElegido));
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.textContent = tecnico.nombre;
  fila.insertCell().append(boton);
  for (const texto of [tecnico.cargo, tecnico.vehiculo, textoEstado(tecnico)]) {
    fila.insertCell().textContent = texto;
  }
  return fila;
}
