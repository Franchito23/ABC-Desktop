import type { Catalogos } from './evento-opciones';
import { TIPOS } from './evento-plantilla';
import type { Evento } from './tipos';

export interface Encuentro {
  categoria: string;
  tipo: string;
  tecnicos: string[];
}

/** Lo que ocurre en una cancha, un día y un horario: una sola tarjeta del cronograma. */
export interface Bloque {
  cancha: string;
  direccion: string;
  horaInicio: string;
  horaFin: string;
  encuentros: Encuentro[];
}

export interface Dia {
  fecha: string;
  bloques: Bloque[];
}

export function enlaceMapa(direccion: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`;
}

const porNombre = (a: string, b: string): number => a.localeCompare(b, 'es');

/** Primero el técnico principal de la categoría y luego los demás por nombre. */
function nombresDelEquipo(
  evento: Evento,
  principalId: number | undefined,
  nombres: Map<number, string>,
): string[] {
  const nombre = (id: number): string => nombres.get(id) ?? '';
  const principal = evento.tecnicos.filter((id) => id === principalId).map(nombre);
  const auxiliares = evento.tecnicos.filter((id) => id !== principalId).map(nombre);
  return [...principal, ...auxiliares.sort(porNombre)].filter(Boolean);
}

/** Agrupa por día y, dentro del día, por cancha y horario; ordenado por hora. */
export function armarReporte(eventos: Evento[], catalogos: Catalogos): Dia[] {
  const canchas = new Map(catalogos.canchas.map((c) => [c.id, c]));
  const categorias = new Map(catalogos.categorias.map((c) => [c.id, c]));
  const nombres = new Map(catalogos.tecnicos.map((t) => [t.id, t.nombre]));
  const ordenados = [...eventos].sort(
    (a, b) =>
      a.fecha.localeCompare(b.fecha) ||
      a.horaInicio.localeCompare(b.horaInicio) ||
      porNombre(a.cancha, b.cancha) ||
      a.horaFin.localeCompare(b.horaFin),
  );
  const bloques = new Map<string, { fecha: string; bloque: Bloque }>();
  for (const evento of ordenados) {
    const clave = [evento.fecha, evento.canchaId, evento.horaInicio, evento.horaFin].join('|');
    const actual = bloques.get(clave) ?? {
      fecha: evento.fecha,
      bloque: {
        cancha: evento.cancha,
        direccion: canchas.get(evento.canchaId)?.direccion ?? '',
        horaInicio: evento.horaInicio,
        horaFin: evento.horaFin,
        encuentros: [],
      },
    };
    const principal = categorias.get(evento.categoriaId)?.tecnicoId;
    actual.bloque.encuentros.push({
      categoria: evento.categoria,
      tipo: TIPOS[evento.tipo] ?? evento.tipo,
      tecnicos: nombresDelEquipo(evento, principal, nombres),
    });
    bloques.set(clave, actual);
  }
  const dias = new Map<string, Dia>();
  for (const { fecha, bloque } of bloques.values()) {
    const dia = dias.get(fecha) ?? { fecha, bloques: [] };
    dia.bloques.push(bloque);
    dias.set(fecha, dia);
  }
  return [...dias.values()];
}
