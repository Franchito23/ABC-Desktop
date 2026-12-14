import { icono } from './iconos';
import { mostrarModulo, type DefinicionModulo } from './modulo';
import { contarTecnicos, crearFila, filtrarTecnicos } from './tecnicos-lista';
import type { Tecnico } from './tipos';

// Debe coincidir con CARGOS en tecnicos.rs.
const CARGOS = ['Técnico', 'Auxiliar', 'Preparador físico', 'Coordinador'];

const CAMPOS = `<div><label for="c-nombre">Nombre</label>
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
    </select></div>`;

const TECNICOS: DefinicionModulo<Tecnico> = {
  comando: 'tecnicos',
  titulo: 'Técnicos',
  uno: 'técnico',
  columnas: ['Técnico', 'Vehículo', 'Estado'],
  vacio: 'Aún no hay técnicos. Agregue el primero con el formulario.',
  contadores: [
    { clase: 'total', nombre: 'Total', dibujo: icono('tecnicos') },
    { clase: 'activos', nombre: 'Activos', dibujo: icono('si') },
    { clase: 'inactivos', nombre: 'Inactivos', dibujo: icono('pausa') },
  ],
  contar: contarTecnicos,
  filtrar: filtrarTecnicos,
  crearFila,
  campos: CAMPOS,
  leer: (campos) => ({
    nombre: String(campos.get('nombre')),
    cargo: String(campos.get('cargo')),
    tieneVehiculo: campos.get('vehiculo') === '1',
    estado: campos.get('estado') === '1',
  }),
  valores: (tecnico) => ({
    nombre: tecnico.nombre,
    cargo: tecnico.cargo,
    vehiculo: tecnico.tieneVehiculo ? '1' : '0',
    estado: tecnico.estado ? '1' : '0',
  }),
};

export function mostrarTecnicos(vista: Element): void {
  mostrarModulo(vista, TECNICOS);
}
