import { describe, expect, it } from 'vitest';
import { contarTecnicos, filtrarTecnicos } from './tecnicos-lista';

const TECNICOS = [
  { id: 1, nombre: 'Ána Ruiz', cargo: 'Auxiliar', vehiculo: 'Moto', estado: true },
  { id: 2, nombre: 'Beto', cargo: 'Técnico', vehiculo: 'Carro', estado: false },
];

describe('tecnicos', () => {
  it('cuenta activos e inactivos', () => {
    expect(contarTecnicos(TECNICOS)).toBe('Total: 2 · Activos: 1 · Inactivos: 1');
  });

  it('busca en todos los campos, sin distinguir mayúsculas', () => {
    expect(filtrarTecnicos(TECNICOS, ' ÁNA ')).toHaveLength(1);
    expect(filtrarTecnicos(TECNICOS, 'carro')).toHaveLength(1);
    expect(filtrarTecnicos(TECNICOS, 'inactivo')).toHaveLength(1);
    expect(filtrarTecnicos(TECNICOS, '')).toHaveLength(2);
  });
});
