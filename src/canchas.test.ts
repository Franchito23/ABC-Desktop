import { describe, expect, it } from 'vitest';
import { filtrarCanchas } from './canchas-lista';

describe('canchas', () => {
  it('busca por nombre y por dirección', () => {
    const canchas = [{ id: 1, nombre: 'Coliseo', direccion: 'Avenida 3' }];
    expect(filtrarCanchas(canchas, 'COLI')).toHaveLength(1);
    expect(filtrarCanchas(canchas, ' avenida ')).toHaveLength(1);
    expect(filtrarCanchas(canchas, 'norte')).toHaveLength(0);
  });
});
