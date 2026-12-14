import { invoke } from '@tauri-apps/api/core';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { icono } from './iconos';
import { mostrarFicha } from './tecnicos-ficha';
import { contarTecnicos, crearFila, filtrarTecnicos } from './tecnicos-lista';
import type { Tecnico } from './tipos';

function contador(
  clase: 'total' | 'activos' | 'inactivos',
  nombre: string,
  dibujo: string,
): string {
  return `<li class="contador ${clase}">${dibujo}<span><strong data-cuenta="${clase}">–</strong>${nombre}</span></li>`;
}

const PLANTILLA = `<div class="barra"><h1>Técnicos</h1>
    <input type="search" id="buscar" placeholder="Buscar" aria-label="Buscar">
  </div>
  <ul class="contadores">
    ${contador('total', 'Total', icono('tecnicos'))}
    ${contador('activos', 'Activos', icono('si'))}
    ${contador('inactivos', 'Inactivos', icono('pausa'))}
  </ul>
  <div class="division">
    <div><div class="tarjeta"><table class="lista">
      <thead><tr><th>Técnico</th><th>Vehículo</th><th>Estado</th></tr></thead>
      <tbody></tbody>
    </table></div></div>
    <div class="ficha"></div>
  </div>`;

function filaDeMensaje(mensaje: string): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const celda = fila.insertCell();
  celda.colSpan = 3;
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

function pintarContadores(vista: Element, tecnicos: Tecnico[]): void {
  for (const [clase, cuenta] of Object.entries(contarTecnicos(tecnicos))) {
    vista.querySelector(`[data-cuenta="${clase}"]`)?.replaceChildren(String(cuenta));
  }
}

// Solo marca la fila: volver a crear las filas haría perder el foco del teclado.
function marcarFila(filas: HTMLTableSectionElement, id: number | null): void {
  filas.querySelectorAll<HTMLTableRowElement>('tr[data-id]').forEach((fila) => {
    fila.setAttribute('aria-selected', String(Number(fila.dataset.id) === id));
  });
}

function enfocarNombre(ficha: HTMLElement): void {
  ficha.querySelector<HTMLInputElement>('#c-nombre')?.focus();
}

function mostrarFallo(filas: Element, mensaje: string): void {
  filas.replaceChildren(filaDeMensaje(mensaje));
  avisar(mensaje, true);
}

function conectarLista(
  filas: HTMLTableSectionElement,
  buscar: HTMLInputElement,
  pintar: () => void,
  elegir: (id: number) => void,
): void {
  filas.addEventListener('click', (evento) => {
    const fila = evento.target instanceof Element ? evento.target.closest('tr[data-id]') : null;
    if (fila instanceof HTMLTableRowElement) {
      elegir(Number(fila.dataset.id));
    }
  });
  buscar.addEventListener('input', pintar);
}

function montar(vista: Element): {
  filas: HTMLTableSectionElement;
  ficha: HTMLElement;
  buscar: HTMLInputElement;
} | null {
  vista.innerHTML = PLANTILLA;
  const filas = vista.querySelector('tbody');
  const ficha = vista.querySelector<HTMLElement>('.ficha');
  const buscar = vista.querySelector<HTMLInputElement>('#buscar');
  return filas && ficha && buscar ? { filas, ficha, buscar } : null;
}

export function mostrarTecnicos(vista: Element): void {
  const partes = montar(vista);
  if (!partes) {
    return;
  }
  const { filas, ficha, buscar } = partes;
  let tecnicos: Tecnico[] = [];
  let elegido: number | null = null;

  const pintar = (): void => pintarFilas(filas, tecnicos, buscar.value, elegido);
  const elegir = (id: number | null): void => {
    elegido = id;
    marcarFila(filas, id);
    const tecnico = tecnicos.find((t) => t.id === id) ?? null;
    mostrarFicha(ficha, tecnico, { alCambiar, alCancelar });
  };
  const alCancelar = (): void => {
    elegir(null);
    enfocarNombre(ficha);
  };
  const cargar = async (): Promise<void> => {
    try {
      tecnicos = await invoke<Tecnico[]>('tecnicos_listar');
      pintarContadores(vista, tecnicos);
      elegido = null;
      pintar();
      elegir(null);
    } catch (error) {
      mostrarFallo(filas, mensajeDeError(error));
    }
  };
  // Tras guardar o eliminar queda el formulario en blanco, listo para el siguiente.
  const alCambiar = async (): Promise<void> => {
    await cargar();
    enfocarNombre(ficha);
  };

  conectarLista(filas, buscar, pintar, elegir);
  void cargar();
}
