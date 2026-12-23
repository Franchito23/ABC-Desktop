import { describe, expect, it } from 'vitest';
import type { Catalogos } from './evento-opciones';
import { armarReporte, enlaceMapa, filtrarGrupos, limitarEventos } from './reporte';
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
  it('agrupa por cancha y ordena cada una por fecha y hora', () => {
    const grupos = armarReporte(
      [
        evento({ id: 1, fecha: '2026-12-15' }),
        evento({ id: 2, canchaId: 2, cancha: 'Sur', categoria: 'Sub 12' }),
        evento({ id: 3, horaInicio: '15:00', horaFin: '16:00' }),
        evento({ id: 4 }),
      ],
      catalogos,
    );
    expect(grupos.map((g) => g.cancha)).toEqual(['Norte', 'Sur']);
    expect(grupos[0]?.filas.map((f) => f.id)).toEqual([4, 3, 1]);
  });

  it('omite las canchas sin eventos salvo que se pidan', () => {
    expect(armarReporte([evento({})], catalogos).map((g) => g.cancha)).toEqual(['Norte']);
    expect(armarReporte([evento({})], catalogos, true).map((g) => g.cancha)).toEqual([
      'Norte',
      'Sur',
    ]);
  });

  it('separa al principal y deja a los auxiliares por nombre, sin hablar del vehículo', () => {
    const [grupo] = armarReporte([evento({})], catalogos);
    expect(grupo?.filas[0]?.principal).toBe('Pablo');
    expect(grupo?.filas[0]?.auxiliares).toEqual(['Ana', 'Zoe']);
    expect(JSON.stringify(grupo)).not.toMatch(/veh/i);
  });

  it('lleva la dirección de la cancha para el enlace', () => {
    const [grupo] = armarReporte([evento({})], catalogos);
    expect(grupo?.direccion).toBe('Calle 1 # 2-3, Cali');
  });
});

describe('filtrarGrupos', () => {
  const grupos = armarReporte(
    [
      evento({ id: 1 }),
      evento({ id: 2, categoria: 'Sub 12', tecnicos: [2] }),
      evento({ id: 3, canchaId: 2, cancha: 'Sur', categoria: 'Sub 14' }),
    ],
    catalogos,
  );

  it('sin texto deja todo', () => {
    expect(filtrarGrupos(grupos, '  ')).toBe(grupos);
  });

  it('si coincide la cancha muestra todos sus eventos, sin importar tildes ni mayúsculas', () => {
    const [grupo] = filtrarGrupos(grupos, 'NORTE');
    expect(grupo?.filas).toHaveLength(2);
  });

  it('si no, deja solo los eventos de esa categoría o técnico', () => {
    expect(filtrarGrupos(grupos, 'sub 14').map((g) => g.cancha)).toEqual(['Sur']);
    const porTecnico = filtrarGrupos(grupos, 'zoé');
    expect(porTecnico.flatMap((g) => g.filas.map((f) => f.id))).toEqual([1, 3]);
    expect(filtrarGrupos(grupos, 'nadie')).toEqual([]);
  });
});

describe('limitarEventos', () => {
  it('corta el total de eventos y avisa cuántos había', () => {
    const grupos = armarReporte(
      [evento({ id: 1 }), evento({ id: 2 }), evento({ id: 3, canchaId: 2, cancha: 'Sur' })],
      catalogos,
    );
    const limitado = limitarEventos(grupos, 2);
    expect(limitado.total).toBe(3);
    expect(limitado.grupos.map((g) => g.filas.length)).toEqual([2]);
    expect(limitarEventos(grupos, 5).grupos).toHaveLength(2);
  });
});

describe('enlaceMapa', () => {
  it('codifica la dirección para Google Maps', () => {
    expect(enlaceMapa('Calle 1 # 2-3, Cali')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Calle%201%20%23%202-3%2C%20Cali',
    );
  });
});
