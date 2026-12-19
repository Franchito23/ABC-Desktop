import { invoke } from '@tauri-apps/api/core';
import { hacerBuscable } from './combo';
import { confirmarEliminar } from './dialogo';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { icono } from './iconos';
import type { Registro } from './tipos';

export interface DefinicionFicha<T extends Registro> {
  /** Prefijo de los comandos de Rust: `canchas` usa `canchas_guardar`. */
  comando: string;
  uno: string;
  /** HTML fijo de los campos, sin datos del usuario. El primero debe ser `#c-nombre`. */
  campos: string;
  leer: (campos: FormData) => { nombre: string };
  valores: (registro: T) => Record<string, string>;
  /** Completa campos que dependen de datos; corre antes de llenar el formulario. */
  preparar?: (formulario: HTMLFormElement) => void;
}

/** `alCambiar` vuelve a cargar la lista; `alCancelar` deja el formulario en blanco. */
export interface Acciones {
  alCambiar: () => Promise<void>;
  alCancelar: () => void;
}

function plantilla(campos: string): string {
  return `<form class="campos">
    <h2></h2>
    ${campos}
    <p class="error" role="alert" hidden></p>
    <div class="acciones">
      <button class="b principal">${icono('si')}Guardar</button>
      <button type="button" class="b" id="nuevo">${icono('no')}Cancelar</button>
      <button type="button" class="b peligro">${icono('borrar')}Eliminar</button>
    </div>
  </form>`;
}

function llenar(formulario: HTMLFormElement, valores: Record<string, string>): void {
  for (const [nombre, valor] of Object.entries(valores)) {
    const campo = formulario.elements.namedItem(nombre);
    // En un grupo de opciones, asignar `value` marca la que corresponde.
    if (
      campo instanceof HTMLInputElement ||
      campo instanceof HTMLSelectElement ||
      campo instanceof RadioNodeList
    ) {
      campo.value = valor;
    }
  }
}

// Bloquea los botones mientras se guarda, para no crear duplicados con doble clic.
async function ejecutar(formulario: HTMLFormElement, accion: () => Promise<void>): Promise<void> {
  const error = formulario.querySelector<HTMLElement>('.error');
  const botones = formulario.querySelectorAll('button');
  const conFoco = document.activeElement;
  if (error) {
    error.hidden = true;
  }
  botones.forEach((b) => (b.disabled = true));
  try {
    await accion();
  } catch (fallo) {
    if (error) {
      error.textContent = mensajeDeError(fallo);
      error.hidden = false;
    }
  } finally {
    botones.forEach((b) => (b.disabled = false));
    if (conFoco instanceof HTMLElement && conFoco.isConnected) {
      conFoco.focus();
    }
  }
}

function conectar<T extends Registro>(
  definicion: DefinicionFicha<T>,
  formulario: HTMLFormElement,
  registro: T | null,
  acciones: Acciones,
): void {
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const datos = definicion.leer(new FormData(formulario));
    void ejecutar(formulario, async () => {
      await invoke(`${definicion.comando}_guardar`, { id: registro?.id ?? null, datos });
      avisar(`Se guardó ${datos.nombre.trim()}.`);
      await acciones.alCambiar();
    });
  });
  formulario.querySelector('#nuevo')?.addEventListener('click', acciones.alCancelar);
  formulario.querySelector('.peligro')?.addEventListener('click', () => {
    void ejecutar(formulario, async () => {
      if (!registro || !(await confirmarEliminar(`¿Eliminar ${registro.nombre}?`))) {
        return;
      }
      await invoke(`${definicion.comando}_eliminar`, { id: registro.id });
      avisar(`Se eliminó ${registro.nombre}.`);
      await acciones.alCambiar();
    });
  });
}

export function mostrarFicha<T extends Registro>(
  definicion: DefinicionFicha<T>,
  contenedor: HTMLElement,
  registro: T | null,
  acciones: Acciones,
): void {
  contenedor.innerHTML = plantilla(definicion.campos);
  const formulario = contenedor.querySelector('form');
  if (!formulario) {
    return;
  }
  const verbo = registro ? 'Editar' : 'Agregar';
  formulario.querySelector('h2')?.replaceChildren(`${verbo} ${definicion.uno}`);
  definicion.preparar?.(formulario);
  if (registro) {
    llenar(formulario, definicion.valores(registro));
  }
  formulario
    .querySelectorAll<HTMLSelectElement>('select[data-buscable]')
    .forEach((lista) => hacerBuscable(lista));
  // Cancelar y Eliminar solo tienen sentido al editar.
  formulario.querySelectorAll<HTMLButtonElement>('button[type=button]').forEach((boton) => {
    boton.hidden = !registro;
  });
  conectar(definicion, formulario, registro, acciones);
}
