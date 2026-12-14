import { celdaPrincipal, iconoSuelto, sello } from './celdas';
import type { Categoria } from './tipos';

export function textoEstado(categoria: Categoria): string {
  return categoria.estado ? 'Activa' : 'Inactiva';
}

export function filtrarCategorias(categorias: Categoria[], busqueda: string): Categoria[] {
  const buscado = busqueda.trim().toLocaleLowerCase('es');
  return categorias.filter((c) =>
    [c.nombre, c.prefijo, c.tecnico, textoEstado(c)]
      .join(' ')
      .toLocaleLowerCase('es')
      .includes(buscado),
  );
}

export function crearFila(categoria: Categoria): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const circulo = iconoSuelto('categorias');
  const detalle = `Prefijo ${categoria.prefijo}`;
  fila.insertCell().append(celdaPrincipal(circulo, categoria.nombre, detalle));
  const aviso = categoria.tecnicoActivo ? '' : ' (inactivo)';
  fila.insertCell().textContent = `${categoria.tecnico}${aviso}`;
  fila.insertCell().append(sello(categoria.estado, textoEstado(categoria)));
  return fila;
}
