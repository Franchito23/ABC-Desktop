import { invoke } from '@tauri-apps/api/core';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { icono } from './iconos';
import { mostrarFicha } from './tecnicos-ficha';
import { contarTecnicos, crearFila, filtrarTecnicos } from './tecnicos-lista';
import type { Tecnico } from './tipos';

const PLANTILLA = `<div class="barra"><h1>Técnicos</h1>
    <input type="search" id="buscar" placeholder="Buscar" aria-label="Buscar">
    <button type="button" class="b principal" id="nuevo">${icono('mas')}Agregar técnico</button>
    <p id="contadores">Cargando…</p>
  </div>
  <div class="division">
    <div><table class="lista">
      <thead><tr><th>Nombre</th><th>Cargo</th><th>Vehículo</th><th>Estado</th></tr></thead>
      <tbody></tbody>
    </table></div>
    <div class="ficha"></div>
  </div>`;

function filaDeMensaje(mensaje: string): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const celda = fila.insertCell();
  celda.colSpan = 4;
  celda.textContent = mensaje;
  return fila;
}

function pintarFilas(
  filas: HTMLTableSectionElement,
  tecnicos: Tecnico[],
  busqueda: string,
  elegido: number | null,
): void {
  const visibles = filtrarTecnicos(tecnicos, busqueda);
  const vacio = tecnicos.length
    ? 'No hay resultados. Borre la búsqueda para ver todo.'
    : 'Aún no hay técnicos. Agregue el primero con el formulario.';
  filas.replaceChildren(
    ...(visibles.length
      ? visibles.map((t) => crearFila(t, t.id === elegido))
      : [filaDeMensaje(vacio)]),
  );
}

// Solo marca la fila: volver a crear las filas haría perder el foco del teclado.
function marcarFila(filas: HTMLTableSectionElement, id: number | null): void {
  filas.querySelectorAll<HTMLTableRowElement>('tr[data-id]').forEach((fila) => {
    fila.setAttribute('aria-selected', String(Number(fila.dataset.id) === id));
  });
}

function conectarEventos(
  vista: Element,
  filas: HTMLTableSectionElement,
  ficha: HTMLElement,
  buscar: HTMLInputElement,
  pintar: () => void,
  elegir: (id: number | null) => void,
): void {
  filas.addEventListener('click', (evento) => {
    const fila = evento.target instanceof Element ? evento.target.closest('tr[data-id]') : null;
    if (fila instanceof HTMLTableRowElement) {
      elegir(Number(fila.dataset.id));
    }
  });
  buscar.addEventListener('input', pintar);
  vista.querySelector('#nuevo')?.addEventListener('click', () => {
    elegir(null);
    ficha.querySelector<HTMLInputElement>('#c-nombre')?.focus();
  });
}

function mostrarFallo(filas: Element, contadores: Element, mensaje: string): void {
  contadores.textContent = '';
  filas.replaceChildren(filaDeMensaje(mensaje));
  avisar(mensaje, true);
}

export function mostrarTecnicos(vista: Element): void {
  vista.innerHTML = PLANTILLA;
  const filas = vista.querySelector('tbody');
  const ficha = vista.querySelector<HTMLElement>('.ficha');
  const buscar = vista.querySelector<HTMLInputElement>('#buscar');
  const contadores = vista.querySelector('#contadores');
  if (!filas || !ficha || !buscar || !contadores) {
    return;
  }
  let tecnicos: Tecnico[] = [];
  let elegido: number | null = null;

  const pintar = (): void => pintarFilas(filas, tecnicos, buscar.value, elegido);
  const elegir = (id: number | null): void => {
    elegido = id;
    marcarFila(filas, id);
    mostrarFicha(ficha, tecnicos.find((t) => t.id === id) ?? null, alCambiar);
  };
  const alCambiar = async (id: number | null): Promise<void> => {
    await cargar(id);
    const destino =
      filas.querySelector<HTMLButtonElement>('tr[aria-selected="true"] button') ??
      vista.querySelector<HTMLButtonElement>('#nuevo');
    destino?.focus();
  };
  const cargar = async (id: number | null): Promise<void> => {
    try {
      tecnicos = await invoke<Tecnico[]>('tecnicos_listar');
      contadores.textContent = contarTecnicos(tecnicos);
      elegido = id;
      pintar();
      elegir(id);
    } catch (error) {
      mostrarFallo(filas, contadores, mensajeDeError(error));
    }
  };

  conectarEventos(vista, filas, ficha, buscar, pintar, elegir);
  void cargar(null);
}
