import { invoke } from '@tauri-apps/api/core';
import { crearFila, filtrarCategorias } from './categorias-lista';
import { contarPorEstado } from './celdas';
import { icono } from './iconos';
import { mostrarModulo, type DefinicionModulo } from './modulo';
import type { Categoria, Tecnico } from './tipos';

const CAMPOS = `<div><label for="c-nombre">Nombre</label>
    <input id="c-nombre" name="nombre" maxlength="100" required autocomplete="off"></div>
  <div><label for="c-prefijo">Prefijo</label>
    <input id="c-prefijo" name="prefijo" maxlength="10" required autocomplete="off"></div>
  <div><label for="c-tecnico">Técnico principal</label>
    <select id="c-tecnico" name="tecnico" data-buscable></select></div>
  <div><label for="c-estado">Estado</label>
    <select id="c-estado" name="estado">
      <option value="1">Activa</option>
      <option value="0">Inactiva</option>
    </select></div>`;

// Los nombres son texto de la persona usuaria: se agregan con `Option`, nunca como HTML.
function ofrecerTecnicos(formulario: HTMLFormElement, activos: Tecnico[]): void {
  const lista = formulario.querySelector<HTMLSelectElement>('#c-tecnico');
  const inicial = activos.length ? 'Elija un técnico' : 'Primero agregue un técnico activo';
  lista?.replaceChildren(
    new Option(inicial, ''),
    ...[...activos]
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map((t) => new Option(t.nombre, String(t.id))),
  );
}

function definir(): DefinicionModulo<Categoria> {
  let activos: Tecnico[] = [];
  return {
    comando: 'categorias',
    titulo: 'Categorías',
    uno: 'categoría',
    columnas: ['Categoría', 'Técnico principal', 'Estado'],
    vacio: 'Aún no hay categorías. Agregue la primera con el formulario.',
    contadores: [
      { clase: 'total', nombre: 'Total', dibujo: icono('categorias') },
      { clase: 'activos', nombre: 'Activas', dibujo: icono('si') },
      { clase: 'inactivos', nombre: 'Inactivas', dibujo: icono('pausa') },
    ],
    contar: contarPorEstado,
    filtrar: filtrarCategorias,
    crearFila,
    campos: CAMPOS,
    alCargar: async () => {
      const tecnicos = await invoke<Tecnico[]>('tecnicos_listar');
      activos = tecnicos.filter((t) => t.estado);
    },
    preparar: (formulario) => ofrecerTecnicos(formulario, activos),
    leer: (campos) => ({
      nombre: String(campos.get('nombre')),
      prefijo: String(campos.get('prefijo')),
      tecnicoId: Number(campos.get('tecnico')),
      estado: campos.get('estado') === '1',
    }),
    // Si el técnico actual quedó inactivo, la lista queda en "Elija un técnico".
    valores: (categoria) => ({
      nombre: categoria.nombre,
      prefijo: categoria.prefijo,
      tecnico: categoria.tecnicoActivo ? String(categoria.tecnicoId) : '',
      estado: categoria.estado ? '1' : '0',
    }),
  };
}

export function mostrarCategorias(vista: Element): void {
  mostrarModulo(vista, definir());
}
