import { invoke } from '@tauri-apps/api/core';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { mostrarFicha, type DefinicionFicha } from './ficha';
import { limitarFilas } from './limite-lista';
import type { Registro } from './tipos';

/** Pantalla común: contadores, lista con búsqueda y formulario siempre visible. */
export interface DefinicionModulo<T extends Registro> extends DefinicionFicha<T> {
  titulo: string;
  columnas: string[];
  vacio: string;
  /** Datos adicionales que se leen junto con la lista. */
  alCargar?: () => Promise<void>;
  contadores: { clase: string; nombre: string; dibujo: string }[];
  contar: (registros: T[]) => Record<string, number>;
  filtrar: (registros: T[], busqueda: string) => T[];
  crearFila: (registro: T) => HTMLTableRowElement;
}

interface Partes {
  filas: HTMLTableSectionElement;
  ficha: HTMLElement;
  buscar: HTMLInputElement;
  aviso: HTMLElement;
}

function plantilla<T extends Registro>(definicion: DefinicionModulo<T>): string {
  const contadores = definicion.contadores.map(
    (c) =>
      `<li class="contador ${c.clase}">${c.dibujo}<span><strong data-cuenta="${c.clase}">–</strong>${c.nombre}</span></li>`,
  );
  return `<div class="barra"><h1>${definicion.titulo}</h1>
      <input type="search" id="buscar" placeholder="Buscar" aria-label="Buscar">
    </div>
    <ul class="contadores">${contadores.join('')}</ul>
    <div class="division">
      <div><div class="tarjeta"><table class="lista">
        <thead><tr>${definicion.columnas.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table></div>
      <p class="aviso-tope" role="status"></p></div>
      <div class="ficha"></div>
    </div>`;
}

function montar(vista: Element, html: string): Partes | null {
  vista.innerHTML = html;
  const filas = vista.querySelector('tbody');
  const ficha = vista.querySelector<HTMLElement>('.ficha');
  const buscar = vista.querySelector<HTMLInputElement>('#buscar');
  const aviso = vista.querySelector<HTMLElement>('.aviso-tope');
  return filas && ficha && buscar && aviso ? { filas, ficha, buscar, aviso } : null;
}

function filaDeMensaje(mensaje: string, columnas: number): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const celda = fila.insertCell();
  celda.colSpan = columnas;
  celda.textContent = mensaje;
  return fila;
}

// Solo marca la fila: volver a crear las filas haría perder el foco del teclado.
function marcarFila(filas: HTMLTableSectionElement, id: number | null): void {
  filas.querySelectorAll<HTMLTableRowElement>('tr[data-id]').forEach((fila) => {
    fila.setAttribute('aria-selected', String(Number(fila.dataset.id) === id));
  });
}

function pintarFilas<T extends Registro>(
  definicion: DefinicionModulo<T>,
  { filas, buscar, aviso }: Partes,
  registros: T[],
): void {
  const { filas: visibles, aviso: textoAviso } = limitarFilas(
    definicion.filtrar(registros, buscar.value),
  );
  aviso.textContent = textoAviso;
  const mensaje = registros.length
    ? 'No hay resultados. Borre la búsqueda para ver todo.'
    : definicion.vacio;
  filas.replaceChildren(
    ...(visibles.length
      ? visibles.map((registro) => {
          const fila = definicion.crearFila(registro);
          fila.dataset.id = String(registro.id);
          return fila;
        })
      : [filaDeMensaje(mensaje, definicion.columnas.length)]),
  );
}

function pintarContadores(vista: Element, cuentas: Record<string, number>): void {
  for (const [clase, cuenta] of Object.entries(cuentas)) {
    vista.querySelector(`[data-cuenta="${clase}"]`)?.replaceChildren(String(cuenta));
  }
}

function conectarLista(
  { filas, buscar }: Partes,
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

interface Pantalla<T extends Registro> {
  definicion: DefinicionModulo<T>;
  vista: Element;
  partes: Partes;
  registros: T[];
  elegido: number | null;
}

function enfocarNombre(ficha: HTMLElement): void {
  ficha.querySelector<HTMLElement>('#c-nombre')?.focus();
}

function pintar<T extends Registro>(pantalla: Pantalla<T>): void {
  pintarFilas(pantalla.definicion, pantalla.partes, pantalla.registros);
  marcarFila(pantalla.partes.filas, pantalla.elegido);
}

function elegir<T extends Registro>(pantalla: Pantalla<T>, id: number | null): void {
  pantalla.elegido = id;
  marcarFila(pantalla.partes.filas, id);
  const registro = pantalla.registros.find((r) => r.id === id) ?? null;
  mostrarFicha(pantalla.definicion, pantalla.partes.ficha, registro, {
    // Tras guardar o eliminar queda el formulario en blanco, listo para el siguiente.
    alCambiar: async () => {
      await cargar(pantalla);
      enfocarNombre(pantalla.partes.ficha);
    },
    alCancelar: () => {
      elegir(pantalla, null);
      enfocarNombre(pantalla.partes.ficha);
    },
  });
}

async function cargar<T extends Registro>(pantalla: Pantalla<T>): Promise<void> {
  const { definicion, vista, partes } = pantalla;
  try {
    await definicion.alCargar?.();
    pantalla.registros = await invoke<T[]>(`${definicion.comando}_listar`);
    pintarContadores(vista, definicion.contar(pantalla.registros));
    pantalla.elegido = null;
    pintar(pantalla);
    elegir(pantalla, null);
  } catch (error) {
    const mensaje = mensajeDeError(error);
    partes.filas.replaceChildren(filaDeMensaje(mensaje, definicion.columnas.length));
    avisar(mensaje, true);
  }
}

export function mostrarModulo<T extends Registro>(
  vista: Element,
  definicion: DefinicionModulo<T>,
): void {
  const partes = montar(vista, plantilla(definicion));
  if (!partes) {
    return;
  }
  const pantalla: Pantalla<T> = { definicion, vista, partes, registros: [], elegido: null };
  conectarLista(
    partes,
    () => pintar(pantalla),
    (id) => elegir(pantalla, id),
  );
  void cargar(pantalla);
}
