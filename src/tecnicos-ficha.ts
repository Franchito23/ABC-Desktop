import { invoke } from '@tauri-apps/api/core';
import { confirmarEliminar } from './dialogo';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { icono } from './iconos';
import type { DatosTecnico, Tecnico } from './tipos';

// Debe coincidir con CARGOS en tecnicos.rs.
const CARGOS = ['Técnico', 'Auxiliar', 'Preparador físico', 'Coordinador'];

const PLANTILLA = `<form class="campos">
  <h2></h2>
  <div><label for="c-nombre">Nombre</label>
    <input id="c-nombre" name="nombre" maxlength="100" required autocomplete="off"></div>
  <div><label for="c-cargo">Cargo</label>
    <select id="c-cargo" name="cargo" required>
      <option value="">Elija un cargo</option>
      ${CARGOS.map((cargo) => `<option>${cargo}</option>`).join('')}
    </select></div>
  <fieldset><legend>¿Tiene vehículo?</legend>
    <div class="opciones">
      <label class="marca"><input type="radio" name="vehiculo" value="1" required>Sí</label>
      <label class="marca"><input type="radio" name="vehiculo" value="0">No</label>
    </div></fieldset>
  <div><label for="c-estado">Estado</label>
    <select id="c-estado" name="estado">
      <option value="1">Activo</option>
      <option value="0">Inactivo</option>
    </select></div>
  <p class="error" role="alert" hidden></p>
  <div class="acciones">
    <button class="b principal">${icono('si')}Guardar</button>
    <button type="button" class="b" id="nuevo">${icono('no')}Cancelar</button>
    <button type="button" class="b peligro">${icono('borrar')}Eliminar</button>
  </div>
</form>`;

/** `alCambiar` vuelve a cargar la lista; `alCancelar` deja el formulario en blanco. */
export interface Acciones {
  alCambiar: () => Promise<void>;
  alCancelar: () => void;
}

function leerFormulario(formulario: HTMLFormElement): DatosTecnico {
  const campos = new FormData(formulario);
  return {
    nombre: String(campos.get('nombre')),
    cargo: String(campos.get('cargo')),
    tieneVehiculo: campos.get('vehiculo') === '1',
    estado: campos.get('estado') === '1',
  };
}

function llenar(formulario: HTMLFormElement, tecnico: Tecnico): void {
  const valores = {
    nombre: tecnico.nombre,
    cargo: tecnico.cargo,
    estado: tecnico.estado ? '1' : '0',
  };
  for (const nombre of ['nombre', 'cargo', 'estado'] as const) {
    const campo = formulario.querySelector<HTMLInputElement | HTMLSelectElement>(`#c-${nombre}`);
    if (campo) {
      campo.value = valores[nombre];
    }
  }
  const vehiculo = tecnico.tieneVehiculo ? '1' : '0';
  const opcion = formulario.querySelector<HTMLInputElement>(`[name=vehiculo][value="${vehiculo}"]`);
  if (opcion) {
    opcion.checked = true;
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

function conectar(formulario: HTMLFormElement, tecnico: Tecnico | null, acciones: Acciones): void {
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const datos = leerFormulario(formulario);
    void ejecutar(formulario, async () => {
      await invoke('tecnicos_guardar', { id: tecnico?.id ?? null, datos });
      avisar(`Se guardó ${datos.nombre.trim()}.`);
      await acciones.alCambiar();
    });
  });
  formulario.querySelector('#nuevo')?.addEventListener('click', acciones.alCancelar);
  formulario.querySelector('.peligro')?.addEventListener('click', () => {
    void ejecutar(formulario, async () => {
      if (!tecnico || !(await confirmarEliminar(`¿Eliminar ${tecnico.nombre}?`))) {
        return;
      }
      await invoke('tecnicos_eliminar', { id: tecnico.id });
      avisar(`Se eliminó ${tecnico.nombre}.`);
      await acciones.alCambiar();
    });
  });
}

export function mostrarFicha(
  contenedor: HTMLElement,
  tecnico: Tecnico | null,
  acciones: Acciones,
): void {
  contenedor.innerHTML = PLANTILLA;
  const formulario = contenedor.querySelector('form');
  if (!formulario) {
    return;
  }
  formulario.querySelector('h2')?.replaceChildren(tecnico ? 'Editar técnico' : 'Agregar técnico');
  if (tecnico) {
    llenar(formulario, tecnico);
  }
  // Cancelar y Eliminar solo tienen sentido al editar.
  formulario.querySelectorAll<HTMLButtonElement>('button[type=button]').forEach((boton) => {
    boton.hidden = !tecnico;
  });
  conectar(formulario, tecnico, acciones);
}
