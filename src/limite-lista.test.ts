import { describe, expect, it } from 'vitest';
import { LIMITE_FILAS_LISTA, limitarFilas } from './limite-lista';
import { contarTecnicos, filtrarTecnicos } from './tecnicos-lista';

const TOTAL = 250;
const REGISTROS = Array.from({ length: TOTAL }, (_, i) => ({
  id: i + 1,
  nombre: `Persona ${i + 1}`,
  cargo: 'Auxiliar',
  tieneVehiculo: false,
  estado: i % 5 !== 0,
}));

describe('tope de filas de las listas', () => {
  it('con más de 100 resultados muestra 100 y avisa el total', () => {
    const { filas, aviso } = limitarFilas(filtrarTecnicos(REGISTROS, ''));
    expect(filas).toHaveLength(LIMITE_FILAS_LISTA);
    expect(aviso).toBe('Mostrando 100 de 250. Escriba en Buscar para ver los demás.');
  });

  it('con 100 resultados o menos muestra todos y no avisa', () => {
    for (const cantidad of [0, 1, LIMITE_FILAS_LISTA]) {
      const { filas, aviso } = limitarFilas(REGISTROS.slice(0, cantidad));
      expect(filas).toHaveLength(cantidad);
      expect(aviso).toBe('');
    }
  });

  it('la búsqueda alcanza un registro que no estaba a la vista', () => {
    const { filas, aviso } = limitarFilas(filtrarTecnicos(REGISTROS, 'Persona 180'));
    expect(filas.map((f) => f.id)).toEqual([180]);
    expect(aviso).toBe('');
  });

  it('los contadores cuentan los 250, no los 100 que se ven', () => {
    expect(contarTecnicos(REGISTROS)).toEqual({ total: 250, activos: 200, inactivos: 50 });
  });

  it('una búsqueda sin coincidencias no deja aviso', () => {
    expect(limitarFilas(filtrarTecnicos(REGISTROS, 'zzz'))).toEqual({ filas: [], aviso: '' });
  });
});
