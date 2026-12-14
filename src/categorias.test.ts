import { describe, expect, it } from 'vitest';
import { filtrarCategorias } from './categorias-lista';
import { contarPorEstado } from './celdas';

const CATEGORIAS = [
  {
    id: 1,
    nombre: 'Sub 10',
    prefijo: 'S10',
    tecnicoId: 1,
    tecnico: 'Laura',
    tecnicoActivo: true,
    estado: true,
  },
];

describe('categorias', () => {
  it('busca por nombre, prefijo, técnico y estado', () => {
    for (const busqueda of ['sub', 's10', 'LAURA', 'activa']) {
      expect(filtrarCategorias(CATEGORIAS, busqueda)).toHaveLength(1);
    }
    expect(filtrarCategorias(CATEGORIAS, 'inactiva')).toHaveLength(0);
  });

  it('cuenta por estado', () => {
    expect(contarPorEstado(CATEGORIAS)).toEqual({ total: 1, activos: 1, inactivos: 0 });
  });
});
