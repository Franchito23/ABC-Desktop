import { invoke } from '@tauri-apps/api/core';
import type TomSelect from 'tom-select';
import { hacerBuscable } from './combo';
import { confirmarEliminar } from './dialogo';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { guardarConAvisos } from './evento-guardar';
import { faltantes, leerCatalogos, llenarListas } from './evento-opciones';
import { PLANTILLA_EVENTO } from './evento-plantilla';
import { leerOcupados, listaDeTecnicos } from './evento-tecnicos';
import type { DatosEvento, Evento } from './tipos';

interface Formulario {
  dialogo: HTMLDialogElement;
  formulario: HTMLFormElement;
  equipo: TomSelect;
  id: number | null;
  alCambiar: () => void;
}

function mostrarError(formulario: HTMLFormElement, mensaje: string): void {
  const error = formulario.querySelector<HTMLElement>('.error');
  if (error) {
    error.textContent = mensaje;
    error.hidden = !mensaje;
    error.scrollIntoView({ block: 'nearest' });
  }
}

function leer(formulario: HTMLFormElement): DatosEvento {
  const campos = new FormData(formulario);
  return {
    canchaId: Number(campos.get('canchaId')),
    categoriaId: Number(campos.get('categoriaId')),
    tipo: String(campos.get('tipo')),
    fecha: String(campos.get('fecha')),
    horaInicio: String(campos.get('horaInicio')),
    horaFin: String(campos.get('horaFin')),
    tecnicos: campos.getAll('tecnicos').map(Number),
  };
}

// Bloquea los botones mientras trabaja, para no crear eventos repetidos.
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

async function sugerir({ formulario, equipo, id }: Formulario): Promise<void> {
  const { canchaId, categoriaId, fecha, horaInicio, horaFin } = leer(formulario);
  if (!canchaId || !categoriaId || !fecha || !horaInicio || !horaFin) {
    mostrarError(
      formulario,
      'Elija la cancha, la categoría, la fecha y las horas para sugerir técnicos.',
    );
    return;
  }
  const datos = { id, categoriaId, canchaId, fecha, horaInicio, horaFin };
  const sugeridos = await invoke<number[]>('programacion_sugerir', datos);
  equipo.setValue(sugeridos.map(String));
}

function terminar({ dialogo, alCambiar }: Formulario, mensaje: string): void {
  dialogo.close();
  avisar(mensaje);
  alCambiar();
}

function conectar(partes: Formulario): void {
  const { dialogo, formulario, id } = partes;
  const alHacerClic = (selector: string, accion: () => void): void => {
    formulario.querySelector(selector)?.addEventListener('click', accion);
  };
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    void ejecutar(formulario, async () => {
      if (await guardarConAvisos(id, leer(formulario))) {
        terminar(partes, 'Se guardó el evento.');
      }
    });
  });
  alHacerClic('#sugerir', () => void ejecutar(formulario, () => sugerir(partes)));
  alHacerClic('[data-cerrar]', () => dialogo.close());
  alHacerClic('.peligro', () => {
    void ejecutar(formulario, async () => {
      if (await confirmarEliminar('¿Eliminar este evento?')) {
        await invoke('programacion_eliminar', { id });
        terminar(partes, 'Se eliminó el evento.');
      }
    });
  });
}

function llenarValores(formulario: HTMLFormElement, evento: Partial<Evento>): void {
  for (const [nombre, valor] of Object.entries(evento)) {
    const campo = formulario.elements.namedItem(nombre);
    if (campo instanceof HTMLInputElement) {
      campo.value = String(valor);
    } else if (campo instanceof HTMLSelectElement) {
      for (const opcion of campo.options) {
        opcion.selected = Array.isArray(valor)
          ? valor.includes(Number(opcion.value))
          : opcion.value === String(valor);
      }
    }
  }
}

/** Abre el formulario: con `evento.id` edita; sin él, crea. */
export async function abrirEvento(evento: Partial<Evento>, alCambiar: () => void): Promise<void> {
  const dialogo = document.querySelector<HTMLDialogElement>('#dlg-evento');
  if (!dialogo || dialogo.open) {
    return;
  }
  const catalogos = await leerCatalogos();
  dialogo.innerHTML = PLANTILLA_EVENTO;
  const formulario = dialogo.querySelector('form');
  const equipoLista = dialogo.querySelector<HTMLSelectElement>('#e-tecnicos');
  if (!formulario || !equipoLista) {
    return;
  }
  const id = evento.id ?? null;
  formulario.querySelector('h2')?.replaceChildren(id ? 'Editar evento' : 'Nuevo evento');
  formulario.querySelector<HTMLElement>('.peligro')?.toggleAttribute('hidden', !id);
  llenarListas(formulario, catalogos, evento);
  llenarValores(formulario, evento);
  const { equipo, mostrarOcupados } = listaDeTecnicos(equipoLista, catalogos.tecnicos);
  const partes: Formulario = { dialogo, formulario, equipo, id, alCambiar };
  const campoFecha = formulario.querySelector<HTMLInputElement>('#e-fecha');
  const mostrarOtrosEncuentros = (): void =>
    void ejecutar(formulario, async () =>
      mostrarOcupados(await leerOcupados(id, campoFecha?.value ?? '')),
    );
  campoFecha?.addEventListener('change', mostrarOtrosEncuentros);
  mostrarOtrosEncuentros();
  formulario.querySelectorAll<HTMLSelectElement>('#e-categoria, #e-cancha').forEach((lista) => {
    const buscador = hacerBuscable(lista);
    // En un evento nuevo, al elegir la categoría o la cancha se proponen técnicos; sin cancha, espera.
    if (!id) {
      buscador.on('change', () => {
        if (leer(formulario).canchaId) {
          void ejecutar(formulario, () => sugerir(partes));
        }
      });
    }
  });
  conectar(partes);
  dialogo.showModal();
  mostrarError(formulario, faltantes(catalogos) ?? '');
}
