import { describe, expect, it } from 'vitest';
import { faltantes } from './evento-opciones';
import { ahoraLocal, fechaCorta, lunesDe, partesFecha, sumarDias } from './fechas';

describe('fechas', () => {
  it('usa el día del equipo aunque en UTC ya sea mañana', () => {
    const noche = new Date(2026, 11, 14, 22, 0);
    expect(ahoraLocal(noche).slice(0, 16)).toBe('2026-12-14T22:00');
  });

  it('escribe la fecha como día/mes/año', () => {
    expect(fechaCorta('2026-12-04')).toBe('04/12/2026');
  });

  it('encuentra el lunes de la semana, también desde domingo y cruzando año', () => {
    expect(lunesDe('2026-12-14')).toBe('2026-12-14');
    expect(lunesDe('2026-12-20')).toBe('2026-12-14');
    expect(lunesDe('2027-01-01')).toBe('2026-12-28');
    expect(sumarDias('2026-12-28', 6)).toBe('2027-01-03');
  });

  it('parte la fecha para la tarjeta', () => {
    expect(partesFecha('2026-12-14')).toEqual({ dia: 'lun', numero: '14', mes: 'dic' });
  });

  it('dice qué falta registrar antes de programar', () => {
    const vacio = { canchas: [], categorias: [], tecnicos: [] };
    expect(faltantes(vacio)).toBe(
      'Antes de programar, agregue una cancha, una categoría activa, un técnico activo.',
    );
  });
});
