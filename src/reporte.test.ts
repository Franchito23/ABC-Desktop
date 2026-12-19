import { describe, expect, it } from 'vitest';
import type { Catalogos } from './evento-opciones';
import { armarReporte, enlaceMapa } from './reporte';
import type { Evento } from './tipos';

const catalogos: Catalogos = {
  canchas: [
    { id: 1, nombre: 'Norte', direccion: 'Calle 1 # 2-3, Cali' },
    { id: 2, nombre: 'Sur', direccion: 'Carrera 4 # 5-6' },
  ],
  categorias: [
    {
      id: 1,
      nombre: 'Sub 10',
      prefijo: 'S10',
      tecnicoId: 3,
      estado: true,
      tecnico: 'Pablo',
      tecnicoActivo: true,
    },
  ],
  tecnicos: [
    { id: 1, nombre: 'Zoe', cargo: 'Auxiliar', tieneVehiculo: true, estado: true },
    { id: 2, nombre: 'Ana', cargo: 'Auxiliar', tieneVehiculo: false, estado: true },
    { id: 3, nombre: 'Pablo', cargo: 'Técnico', tieneVehiculo: false, estado: true },
  ],
};

function evento(datos: Partial<Evento>): Evento {
  return {
    id: 1,
    canchaId: 1,
    cancha: 'Norte',
    categoriaId: 1,
    categoria: 'Sub 10',
    tipo: 'entreno',
    fecha: '2026-12-14',
    horaInicio: '13:30',
    horaFin: '14:30',
    tecnicos: [1, 2, 3],
    ...datos,
  };
}

describe('armarReporte', () => {
  it('agrupa por día y por cancha y horario, en orden de hora', () => {
    const dias = armarReporte(
      [
        evento({ id: 1 }),
        evento({ id: 5, horaInicio: '15:00', horaFin: '16:00' }),
        evento({ id: 2, canchaId: 2, cancha: 'Sur', categoria: 'Sub 12' }),
        evento({ id: 3, categoria: 'Sub 14' }),
        evento({ id: 4, fecha: '2026-12-15' }),
      ],
      catalogos,
    );
    expect(dias.map((d) => d.fecha)).toEqual(['2026-12-14', '2026-12-15']);
    const primero = dias[0]?.bloques ?? [];
    expect(primero.map((b) => `${b.cancha} ${b.horaInicio}`)).toEqual([
      'Norte 13:30',
      'Sur 13:30',
      'Norte 15:00',
    ]);
    expect(primero[0]?.encuentros.map((e) => e.categoria)).toEqual(['Sub 10', 'Sub 14']);
  });

  it('pone primero al principal, luego a los demás por nombre, y no dice nada del vehículo', () => {
    const [dia] = armarReporte([evento({})], catalogos);
    const encuentro = dia?.bloques[0]?.encuentros[0];
    expect(encuentro?.tecnicos).toEqual(['Pablo', 'Ana', 'Zoe']);
    expect(JSON.stringify(dia)).not.toMatch(/veh/i);
  });

  it('lleva la dirección de la cancha para el enlace', () => {
    const [dia] = armarReporte([evento({})], catalogos);
    expect(dia?.bloques[0]?.direccion).toBe('Calle 1 # 2-3, Cali');
  });
});

describe('enlaceMapa', () => {
  it('codifica la dirección para Google Maps', () => {
    expect(enlaceMapa('Calle 1 # 2-3, Cali')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Calle%201%20%23%202-3%2C%20Cali',
    );
  });
});
