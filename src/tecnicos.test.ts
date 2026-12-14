import { describe, expect, it } from 'vitest';
import { contarTecnicos, filtrarTecnicos, iniciales } from './tecnicos-lista';

const TECNICOS = [
  { id: 1, nombre: 'Ána Ruiz', cargo: 'Auxiliar', tieneVehiculo: true, estado: true },
  { id: 2, nombre: 'Beto', cargo: 'Técnico', tieneVehiculo: false, estado: false },
];

describe('tecnicos', () => {
  it('cuenta activos e inactivos', () => {
    expect(contarTecnicos(TECNICOS)).toEqual({ total: 2, activos: 1, inactivos: 1 });
  });

  it('busca por nombre, cargo y estado, sin distinguir mayúsculas', () => {
    expect(filtrarTecnicos(TECNICOS, ' ÁNA ')).toHaveLength(1);
    expect(filtrarTecnicos(TECNICOS, 'auxiliar')).toHaveLength(1);
    expect(filtrarTecnicos(TECNICOS, 'inactivo')).toHaveLength(1);
    expect(filtrarTecnicos(TECNICOS, '')).toHaveLength(2);
  });

  it('toma como máximo dos iniciales', () => {
    expect(iniciales('  ána maría ruiz ')).toBe('ÁM');
    expect(iniciales('Beto')).toBe('B');
  });
});
