import { describe, expect, it } from 'vitest';
import { faltantes } from './evento-opciones';
import { ahoraLocal, fechaCorta, separar, unaHoraDespues } from './fechas';

describe('fechas', () => {
  it('separa la fecha y la hora que entrega el calendario', () => {
    expect(separar('2026-12-14T15:30:00Z')).toEqual({ fecha: '2026-12-14', hora: '15:30' });
    expect(separar('2026-12-14')).toEqual({ fecha: '2026-12-14', hora: '' });
  });

  it('usa el día del equipo aunque en UTC ya sea mañana', () => {
    const noche = new Date(2026, 11, 14, 22, 0);
    expect(ahoraLocal(noche).slice(0, 16)).toBe('2026-12-14T22:00');
  });

  it('escribe la fecha como día/mes/año', () => {
    expect(fechaCorta('2026-12-04')).toBe('04/12/2026');
  });

  it('propone una hora de duración sin pasar de medianoche', () => {
    expect(unaHoraDespues('15:30')).toBe('16:30');
    expect(unaHoraDespues('23:30')).toBe('23:59');
  });

  it('dice qué falta registrar antes de programar', () => {
    const vacio = { canchas: [], categorias: [], tecnicos: [] };
    expect(faltantes(vacio)).toBe(
      'Antes de programar, agregue una cancha, una categoría activa, un técnico activo.',
    );
  });
});
