import { invoke } from '@tauri-apps/api/core';
import { celdaPrincipal, iconoSuelto } from './celdas';
import { confirmar } from './dialogo';
import { mensajeDeError } from './errores';
import { avisar, AVISO_PENDIENTE } from './estado';
import { fechaCorta, hora12 } from './fechas';
import { icono } from './iconos';
import type { Copia } from './tipos';

const PLANTILLA = `<div class="barra"><h1>Respaldo</h1></div>
  <div class="cuerpo inicio">
    <section>
      <p>Guarde una copia de su información en una memoria USB al menos una vez por semana.</p>
      <div class="acciones-fila">
        <button type="button" class="b principal" data-accion="guardar">${icono('respaldo')}Guardar una copia</button>
        <button type="button" class="b" data-accion="elegir">${icono('archivos')}Restaurar una copia</button>
      </div>
      <p class="error" role="alert" hidden></p>
    </section>
    <section aria-labelledby="titulo-automaticas">
      <h2 id="titulo-automaticas">Copias automáticas</h2>
      <p>ABC guarda una copia cada vez que se cierra y conserva las últimas 10.</p>
      <div class="tarjeta"><table class="lista">
        <thead><tr><th>Copia</th><th>Tamaño</th><th>Acciones</th></tr></thead>
        <tbody></tbody>
      </table></div>
    </section>
  </div>`;

const VACIO = 'Todavía no hay copias automáticas. Se crean al cerrar ABC.';

const CONFIRMACION = {
  pregunta: '¿Restaurar esta copia?',
  detalle: [
    'Se reemplazará toda la información actual por la de la copia.',
    'Antes, ABC guarda una copia de lo que hay ahora, por si necesita volver atrás.',
  ],
  si: 'Sí, restaurar',
  no: 'No, conservar lo actual',
  esPeligro: true,
};

function tamano(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function crearFila(copia: Copia): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const cuando = `${fechaCorta(copia.fecha.slice(0, 10))} · ${hora12(copia.fecha.slice(11, 16))}`;
  const origen = copia.previa ? 'Guardada antes de restaurar' : 'Automática';
  fila.insertCell().append(celdaPrincipal(iconoSuelto('respaldo'), cuando, origen));
  fila.insertCell().textContent = tamano(copia.bytes);
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'b';
  boton.dataset.accion = 'restaurar';
  boton.dataset.nombre = copia.nombre;
  boton.append(origen === 'Automática' ? 'Restaurar' : 'Volver a esta');
  const acciones = document.createElement('div');
  acciones.className = 'acciones-fila';
  acciones.append(boton);
  fila.insertCell().append(acciones);
  return fila;
}

function mostrarError(vista: Element, mensaje: string): void {
  const error = vista.querySelector<HTMLElement>('.error');
  if (error) {
    error.textContent = mensaje;
    error.hidden = !mensaje;
  }
}

async function cargarLista(vista: Element): Promise<void> {
  const cuerpo = vista.querySelector('tbody');
  const copias = await invoke<Copia[]>('respaldo_listar');
  if (!cuerpo) {
    return;
  }
  if (copias.length) {
    cuerpo.replaceChildren(...copias.map(crearFila));
    return;
  }
  const fila = document.createElement('tr');
  const celda = fila.insertCell();
  celda.colSpan = 3;
  celda.textContent = VACIO;
  cuerpo.replaceChildren(fila);
}

async function guardar(): Promise<void> {
  if (await invoke<boolean>('respaldo_guardar')) {
    avisar('Se guardó la copia.');
  }
}

/** `nombre` vacío: la persona elige el archivo en el diálogo de Windows. */
async function restaurar(nombre: string | null): Promise<void> {
  if (!(await confirmar(CONFIRMACION))) {
    return;
  }
  if (await invoke<boolean>('respaldo_restaurar', { nombre })) {
    // Recargar para que todas las pantallas lean la información restaurada.
    sessionStorage.setItem(AVISO_PENDIENTE, 'Se restauró la copia.');
    location.reload();
  }
}

export function mostrarRespaldo(vista: Element): void {
  vista.innerHTML = PLANTILLA;
  vista.addEventListener('click', (evento) => {
    const boton = evento.target instanceof Element ? evento.target.closest('button') : null;
    const accion = boton?.dataset.accion;
    if (!boton || !accion) {
      return;
    }
    const botones = vista.querySelectorAll('button');
    botones.forEach((b) => (b.disabled = true));
    mostrarError(vista, '');
    const tarea =
      accion === 'guardar'
        ? guardar()
        : restaurar(accion === 'elegir' ? null : (boton.dataset.nombre ?? null));
    tarea
      .catch((error: unknown) => mostrarError(vista, mensajeDeError(error)))
      .finally(() => botones.forEach((b) => (b.disabled = false)));
  });
  cargarLista(vista).catch((error: unknown) => mostrarError(vista, mensajeDeError(error)));
}
