import { invoke } from '@tauri-apps/api/core';
import { confirmarEliminar } from './dialogo';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { icono } from './iconos';
import type { DatosTecnico, Tecnico } from './tipos';

const PLANTILLA = `<form class="campos">
  <h2></h2>
  <div><label for="c-nombre">Nombre</label>
    <input id="c-nombre" name="nombre" maxlength="100" required autocomplete="off"></div>
  <div><label for="c-cargo">Cargo</label>
    <input id="c-cargo" name="cargo" maxlength="50" required autocomplete="off"></div>
  <div><label for="c-vehiculo">Vehículo</label>
    <input id="c-vehiculo" name="vehiculo" maxlength="50" required autocomplete="off"></div>
  <div><label for="c-estado">Estado</label>
    <select id="c-estado" name="estado">
      <option value="1">Activo</option>
      <option value="0">Inactivo</option>
    </select></div>
  <p class="error" role="alert" hidden></p>
  <div class="acciones">
    <button class="b principal">${icono('si')}Guardar</button>
    <button type="button" class="b peligro">${icono('borrar')}Eliminar</button>
  </div>
</form>`;

/** `alCambiar` recibe el id que debe quedar elegido y vuelve a cargar la lista. */
type AlCambiar = (id: number | null) => Promise<void>;

function leerFormulario(formulario: HTMLFormElement): DatosTecnico {
  const campos = new FormData(formulario);
  return {
    nombre: String(campos.get('nombre')),
    cargo: String(campos.get('cargo')),
    vehiculo: String(campos.get('vehiculo')),
    estado: campos.get('estado') === '1',
  };
}

function llenar(formulario: HTMLFormElement, tecnico: Tecnico): void {
  const valores = { ...tecnico, estado: tecnico.estado ? '1' : '0' };
  for (const nombre of ['nombre', 'cargo', 'vehiculo', 'estado'] as const) {
    const campo = formulario.querySelector<HTMLInputElement | HTMLSelectElement>(`#c-${nombre}`);
    if (campo) {
      campo.value = valores[nombre];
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

export function mostrarFicha(
  contenedor: HTMLElement,
  tecnico: Tecnico | null,
  alCambiar: AlCambiar,
): void {
  contenedor.innerHTML = PLANTILLA;
  const formulario = contenedor.querySelector('form');
  const borrar = contenedor.querySelector<HTMLButtonElement>('.peligro');
  if (!formulario || !borrar) {
    return;
  }
  formulario.querySelector('h2')?.replaceChildren(tecnico ? 'Editar técnico' : 'Agregar técnico');
  if (tecnico) {
    llenar(formulario, tecnico);
  }
  borrar.hidden = !tecnico;

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const datos = leerFormulario(formulario);
    void ejecutar(formulario, async () => {
      const id = await invoke<number>('tecnicos_guardar', { id: tecnico?.id ?? null, datos });
      avisar(`Se guardó ${datos.nombre.trim()}.`);
      await alCambiar(id);
    });
  });
  borrar.addEventListener('click', () => {
    void ejecutar(formulario, async () => {
      if (!tecnico || !(await confirmarEliminar(`¿Eliminar ${tecnico.nombre}?`))) {
        return;
      }
      await invoke('tecnicos_eliminar', { id: tecnico.id });
      avisar(`Se eliminó ${tecnico.nombre}.`);
      await alCambiar(null);
    });
  });
}
