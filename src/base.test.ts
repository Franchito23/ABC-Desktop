import { describe, expect, it } from 'vitest';
import { MENSAJE_GENERICO, mensajeDeError } from './errores';
import { leerTamano } from './letra';
import { seccionDe } from './secciones';

describe('base', () => {
  it('ignora un tamaño de letra guardado que no existe', () => {
    expect(leerTamano('enorme')).toBe('enorme');
    expect(leerTamano('gigante')).toBe('');
    expect(leerTamano(null)).toBe('');
  });

  it('abre Inicio cuando la dirección no es una sección', () => {
    expect(seccionDe('#canchas')).toBe('canchas');
    expect(seccionDe('#toString')).toBe('inicio');
    expect(seccionDe('')).toBe('inicio');
  });

  it('no muestra al usuario errores internos', () => {
    expect(mensajeDeError('No se pudo guardar.')).toBe('No se pudo guardar.');
    expect(mensajeDeError(new Error('stack'))).toBe(MENSAJE_GENERICO);
  });
});
