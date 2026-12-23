import { invoke } from '@tauri-apps/api/core';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { leerCatalogos } from './evento-opciones';
import { diaSiguiente } from './fechas';
import { icono } from './iconos';
import { armarReporte, type GrupoCancha } from './reporte';
import { dibujarReporte } from './reporte-vista';
import type { Evento } from './tipos';

export interface Rango {
  desde: string;
  hasta: string;
}

const PLANTILLA_RANGO = `<form class="campos">
  <h2 id="dlg-titulo">Exportar PDF</h2>
  <div class="dos">
    <div><label for="p-desde">Desde</label>
      <input id="p-desde" type="date" name="desde" required></div>
    <div><label for="p-hasta">Hasta</label>
      <input id="p-hasta" type="date" name="hasta" required></div>
  </div>
  <p class="error" role="alert" hidden></p>
  <div class="acciones">
    <button class="b principal">${icono('pdf')}Ver vista previa</button>
    <button type="button" class="b" data-cerrar>${icono('no')}Cancelar</button>
  </div>
</form>`;

const PLANTILLA_PREVIA = `<form class="campos" method="dialog">
  <h2 id="previa-titulo">Vista previa del PDF</h2>
  <div class="previa"></div>
  <p class="error" role="alert" hidden></p>
  <div class="acciones">
    <button type="button" class="b principal" data-guardar>${icono('pdf')}Guardar PDF</button>
    <button type="button" class="b" data-cerrar>${icono('no')}Cerrar</button>
  </div>
</form>`;

function mostrarError(formulario: HTMLFormElement, mensaje: string): void {
  const error = formulario.querySelector<HTMLElement>('.error');
  if (error) {
    error.textContent = mensaje;
    error.hidden = !mensaje;
  }
}

// Bloquea los botones mientras trabaja, para no guardar el mismo PDF dos veces.
async function ejecutar(formulario: HTMLFormElement, accion: () => Promise<void>): Promise<void> {
  const botones = formulario.querySelectorAll('button');
  botones.forEach((b) => (b.disabled = true));
  mostrarError(formulario, '');
  try {
    await accion();
  } catch (fallo) {
    mostrarError(formulario, mensajeDeError(fallo));
  } finally {
    botones.forEach((b) => (b.disabled = false));
  }
}

async function leerGrupos({ desde, hasta }: Rango): Promise<GrupoCancha[]> {
  const [eventos, catalogos] = await Promise.all([
    invoke<Evento[]>('programacion_listar', { desde, hasta: diaSiguiente(hasta) }),
    leerCatalogos(),
  ]);
  return armarReporte(eventos, catalogos);
}

/** La hoja se pone en la ventana solo mientras WebView2 la convierte: al imprimir es lo único visible. */
async function guardarPdf(grupos: GrupoCancha[], rango: Rango): Promise<boolean> {
  document.querySelector('#impresion')?.remove();
  const hoja = dibujarReporte(grupos, rango.desde, rango.hasta);
  hoja.id = 'impresion';
  document.body.append(hoja);
  try {
    return await invoke<boolean>('pdf_guardar', {
      nombre: `Cronograma ${rango.desde} a ${rango.hasta}`,
      desde: rango.desde,
      hasta: rango.hasta,
    });
  } finally {
    hoja.remove();
  }
}

function abrirPrevia(grupos: GrupoCancha[], rango: Rango): void {
  const dialogo = document.querySelector<HTMLDialogElement>('#dlg-previa');
  if (!dialogo) {
    return;
  }
  dialogo.innerHTML = PLANTILLA_PREVIA;
  const formulario = dialogo.querySelector('form');
  const previa = dialogo.querySelector('.previa');
  if (!formulario || !previa) {
    return;
  }
  previa.append(dibujarReporte(grupos, rango.desde, rango.hasta));
  // Los enlaces solo deben abrirse desde el PDF; aquí sacarían a la persona de la aplicación.
  previa.addEventListener('click', (evento) => {
    if (evento.target instanceof Element && evento.target.closest('a')) {
      evento.preventDefault();
    }
  });
  formulario.querySelector('[data-cerrar]')?.addEventListener('click', () => dialogo.close());
  formulario.querySelector('[data-guardar]')?.addEventListener('click', () => {
    void ejecutar(formulario, async () => {
      if (await guardarPdf(grupos, rango)) {
        dialogo.close();
        avisar('Se guardó el PDF. Lo encuentra en Archivos.');
      }
    });
  });
  dialogo.showModal();
}

async function alEnviar(dialogo: HTMLDialogElement, formulario: HTMLFormElement): Promise<void> {
  const campos = new FormData(formulario);
  const rango = { desde: String(campos.get('desde')), hasta: String(campos.get('hasta')) };
  if (!rango.desde || !rango.hasta || rango.hasta < rango.desde) {
    mostrarError(formulario, 'La fecha final debe ser igual o posterior a la inicial.');
    return;
  }
  await ejecutar(formulario, async () => {
    const grupos = await leerGrupos(rango);
    if (!grupos.length) {
      mostrarError(formulario, 'No hay eventos entre esas fechas.');
      return;
    }
    dialogo.close();
    abrirPrevia(grupos, rango);
  });
}

/** Pide el rango de fechas y muestra cómo quedará el PDF antes de guardarlo. */
export function abrirExportar(rango: Rango): void {
  const dialogo = document.querySelector<HTMLDialogElement>('#dlg');
  if (!dialogo || dialogo.open) {
    return;
  }
  dialogo.innerHTML = PLANTILLA_RANGO;
  const formulario = dialogo.querySelector('form');
  if (!formulario) {
    return;
  }
  const desde = formulario.querySelector<HTMLInputElement>('#p-desde');
  const hasta = formulario.querySelector<HTMLInputElement>('#p-hasta');
  if (desde && hasta) {
    desde.value = rango.desde;
    hasta.value = rango.hasta;
  }
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    alEnviar(dialogo, formulario).catch((fallo: unknown) => avisar(mensajeDeError(fallo), true));
  });
  formulario.querySelector('[data-cerrar]')?.addEventListener('click', () => dialogo.close());
  dialogo.showModal();
}
