import { icono } from './iconos';

export const TIPOS: Record<string, string> = {
  entreno: 'Entreno',
  partido: 'Partido',
  fisico: 'Físico',
  personalizado: 'Personalizado',
  reunion: 'Reunión',
};

export const PLANTILLA_EVENTO = `<form class="campos">
  <h2 id="evento-titulo"></h2>
  <div class="dos">
    <div><label for="e-categoria">Categoría</label>
      <select id="e-categoria" name="categoriaId"></select></div>
    <div><label for="e-tipo">Tipo de encuentro</label>
      <select id="e-tipo" name="tipo">
        ${Object.entries(TIPOS)
          .map(([valor, nombre]) => `<option value="${valor}">${nombre}</option>`)
          .join('')}
      </select></div>
  </div>
  <div class="dos">
    <div><label for="e-cancha">Cancha</label>
      <select id="e-cancha" name="canchaId"></select></div>
    <div><label for="e-fecha">Fecha</label>
      <input id="e-fecha" type="date" name="fecha" required></div>
  </div>
  <div class="dos">
    <div><label for="e-inicio">Hora de inicio</label>
      <input id="e-inicio" type="time" name="horaInicio" required></div>
    <div><label for="e-fin">Hora de fin</label>
      <input id="e-fin" type="time" name="horaFin" required></div>
  </div>
  <div><label for="e-tecnicos">Técnicos</label>
    <select id="e-tecnicos" name="tecnicos" multiple></select></div>
  <div><button type="button" class="b" id="sugerir">${icono('tecnicos')}Sugerir técnicos</button></div>
  <p class="error" role="alert" hidden></p>
  <div class="acciones">
    <button type="button" class="b peligro">${icono('borrar')}Eliminar</button>
    <button class="b principal">${icono('si')}Guardar evento</button>
    <button type="button" class="b" data-cerrar>${icono('no')}Cancelar</button>
  </div>
</form>`;
