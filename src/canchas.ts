import { crearFila, filtrarCanchas } from './canchas-lista';
import { icono } from './iconos';
import { mostrarModulo, type DefinicionModulo } from './modulo';
import type { Cancha } from './tipos';

const CAMPOS = `<div><label for="c-nombre">Nombre</label>
    <input id="c-nombre" name="nombre" maxlength="100" required autocomplete="off"></div>
  <div><label for="c-direccion">Dirección</label>
    <input id="c-direccion" name="direccion" maxlength="150" required autocomplete="off"></div>`;

const CANCHAS: DefinicionModulo<Cancha> = {
  comando: 'canchas',
  titulo: 'Canchas',
  uno: 'cancha',
  columnas: ['Cancha', 'Dirección'],
  vacio: 'Aún no hay canchas. Agregue la primera con el formulario.',
  contadores: [{ clase: 'total', nombre: 'Total', dibujo: icono('canchas') }],
  contar: (canchas) => ({ total: canchas.length }),
  filtrar: filtrarCanchas,
  crearFila,
  campos: CAMPOS,
  leer: (campos) => ({
    nombre: String(campos.get('nombre')),
    direccion: String(campos.get('direccion')),
  }),
  valores: (cancha) => ({ nombre: cancha.nombre, direccion: cancha.direccion }),
};

export function mostrarCanchas(vista: Element): void {
  mostrarModulo(vista, CANCHAS);
}
