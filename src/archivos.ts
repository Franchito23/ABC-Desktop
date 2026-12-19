import { invoke } from '@tauri-apps/api/core';
import { celdaPrincipal, crear, iconoSuelto, sello } from './celdas';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { fechaCorta, hora12 } from './fechas';
import { icono } from './iconos';
import { limitarFilas } from './limite-lista';
import type { Archivo } from './tipos';

const PLANTILLA = `<div class="barra"><h1>Archivos</h1></div>
  <div class="cuerpo">
    <div class="tarjeta"><table class="lista">
      <thead><tr><th>PDF</th><th>Guardado</th><th>Acciones</th></tr></thead>
      <tbody></tbody>
    </table></div>
    <p class="aviso-tope" role="status"></p>
  </div>`;

const VACIO = 'Aún no hay PDF guardados. Cree uno en Programación, con «Exportar PDF».';

function boton(id: number, accion: 'abrir' | 'carpeta'): HTMLElement {
  const abrir = accion === 'abrir';
  const marca = crear('button', abrir ? 'b principal' : 'b', '');
  marca.setAttribute('type', 'button');
  marca.dataset.accion = accion;
  marca.dataset.id = String(id);
  marca.innerHTML = icono(abrir ? 'pdf' : 'archivos');
  marca.append(abrir ? 'Abrir' : 'Ver carpeta');
  return marca;
}

function crearFila(archivo: Archivo): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const rango = `Del ${fechaCorta(archivo.desde)} al ${fechaCorta(archivo.hasta)}`;
  const nombre = celdaPrincipal(iconoSuelto('pdf'), archivo.nombre, rango);
  const abrir = nombre.querySelector('button');
  abrir?.setAttribute('type', 'button');
  abrir?.setAttribute('data-accion', 'abrir');
  abrir?.setAttribute('data-id', String(archivo.id));
  fila.insertCell().append(nombre);
  const guardado = `${fechaCorta(archivo.creado.slice(0, 10))} · ${hora12(archivo.creado.slice(11, 16))}`;
  fila.insertCell().textContent = guardado;
  const acciones = fila.insertCell();
  if (archivo.existe) {
    acciones.append(crear('div', 'acciones-fila', ''));
    acciones.firstElementChild?.append(boton(archivo.id, 'abrir'), boton(archivo.id, 'carpeta'));
  } else {
    acciones.append(sello(false, 'No está en su carpeta'));
  }
  return fila;
}

function filaDeMensaje(mensaje: string): HTMLTableRowElement {
  const fila = document.createElement('tr');
  const celda = fila.insertCell();
  celda.colSpan = 3;
  celda.textContent = mensaje;
  return fila;
}

function pintar(cuerpo: HTMLTableSectionElement, aviso: HTMLElement, archivos: Archivo[]): void {
  const { filas, aviso: texto } = limitarFilas(archivos);
  aviso.textContent = texto;
  cuerpo.replaceChildren(...(filas.length ? filas.map(crearFila) : [filaDeMensaje(VACIO)]));
}

async function abrir(id: number, carpeta: boolean): Promise<void> {
  try {
    await invoke('archivos_abrir', { id, carpeta });
  } catch (error) {
    avisar(mensajeDeError(error), true);
  }
}

export function mostrarArchivos(vista: Element): void {
  vista.innerHTML = PLANTILLA;
  const cuerpo = vista.querySelector('tbody');
  const aviso = vista.querySelector<HTMLElement>('.aviso-tope');
  if (!cuerpo || !aviso) {
    return;
  }
  cuerpo.addEventListener('click', (evento) => {
    const marca = evento.target instanceof Element ? evento.target.closest('button') : null;
    if (marca?.dataset.accion) {
      void abrir(Number(marca.dataset.id), marca.dataset.accion === 'carpeta');
    }
  });
  invoke<Archivo[]>('archivos_listar').then(
    (archivos) => pintar(cuerpo, aviso, archivos),
    (error: unknown) => {
      avisar(mensajeDeError(error), true);
      cuerpo.replaceChildren(filaDeMensaje(mensajeDeError(error)));
    },
  );
}
