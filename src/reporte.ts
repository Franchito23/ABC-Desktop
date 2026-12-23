import type { Catalogos } from './evento-opciones';
import { TIPOS } from './evento-plantilla';
import type { Evento } from './tipos';

/** Un evento tal como se lee en la pantalla y en el PDF: el técnico principal va aparte. */
export interface Fila {
  id: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  categoria: string;
  tipo: string;
  esPartido: boolean;
  principal: string;
  auxiliares: string[];
}

/** Todo lo que ocurre en una cancha, en orden de fecha y hora. */
export interface GrupoCancha {
  canchaId: number;
  cancha: string;
  direccion: string;
  filas: Fila[];
}

export function enlaceMapa(direccion: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`;
}

const porNombre = (a: string, b: string): number => a.localeCompare(b, 'es');

/** Separa al técnico principal de la categoría de los auxiliares, que van por nombre. */
function equipoDe(
  evento: Evento,
  principalId: number | undefined,
  nombres: Map<number, string>,
): { principal: string; auxiliares: string[] } {
  const nombre = (id: number): string => nombres.get(id) ?? '';
  const esPrincipal = (id: number): boolean => id === principalId;
  return {
    principal: evento.tecnicos.some(esPrincipal) ? nombre(principalId ?? 0) : '',
    auxiliares: evento.tecnicos
      .filter((id) => !esPrincipal(id))
      .map(nombre)
      .filter(Boolean)
      .sort(porNombre),
  };
}

const quitarTildes = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Agrupa por cancha (orden alfabético) y, dentro de cada una, por fecha y hora. */
export function armarReporte(
  eventos: Evento[],
  catalogos: Catalogos,
  incluirVacias = false,
): GrupoCancha[] {
  const categorias = new Map(catalogos.categorias.map((c) => [c.id, c]));
  const nombres = new Map(catalogos.tecnicos.map((t) => [t.id, t.nombre]));
  const grupos = new Map<number, GrupoCancha>();
  for (const cancha of catalogos.canchas) {
    grupos.set(cancha.id, {
      canchaId: cancha.id,
      cancha: cancha.nombre,
      direccion: cancha.direccion,
      filas: [],
    });
  }
  for (const evento of eventos) {
    const principal = categorias.get(evento.categoriaId)?.tecnicoId;
    grupos.get(evento.canchaId)?.filas.push({
      id: evento.id,
      fecha: evento.fecha,
      horaInicio: evento.horaInicio,
      horaFin: evento.horaFin,
      categoria: evento.categoria,
      tipo: TIPOS[evento.tipo] ?? evento.tipo,
      esPartido: evento.tipo === 'partido',
      ...equipoDe(evento, principal, nombres),
    });
  }
  const lista = [...grupos.values()].filter((g) => incluirVacias || g.filas.length);
  for (const grupo of lista) {
    grupo.filas.sort(
      (a, b) =>
        a.fecha.localeCompare(b.fecha) ||
        a.horaInicio.localeCompare(b.horaInicio) ||
        a.horaFin.localeCompare(b.horaFin) ||
        porNombre(a.categoria, b.categoria),
    );
  }
  return lista.sort((a, b) => porNombre(a.cancha, b.cancha));
}

/** Si el texto coincide con la cancha se ve todo lo suyo; si no, solo los eventos que coinciden. */
export function filtrarGrupos(grupos: GrupoCancha[], texto: string): GrupoCancha[] {
  const buscado = quitarTildes(texto.trim());
  if (!buscado) {
    return grupos;
  }
  const coincide = (valor: string): boolean => quitarTildes(valor).includes(buscado);
  return grupos.flatMap((grupo) => {
    if (coincide(grupo.cancha)) {
      return [grupo];
    }
    const filas = grupo.filas.filter((fila) =>
      coincide([fila.categoria, fila.principal, ...fila.auxiliares].join(' ')),
    );
    return filas.length ? [{ ...grupo, filas }] : [];
  });
}

/** Corta en `maximo` eventos en total (ESTANDARES §8) y dice cuántos había. */
export function limitarEventos(
  grupos: GrupoCancha[],
  maximo: number,
): { grupos: GrupoCancha[]; total: number } {
  const total = grupos.reduce((suma, g) => suma + g.filas.length, 0);
  let libres = maximo;
  const recortados = grupos.flatMap((grupo) => {
    const filas = grupo.filas.slice(0, libres);
    libres -= filas.length;
    return filas.length || !grupo.filas.length ? [{ ...grupo, filas }] : [];
  });
  return { grupos: recortados, total };
}
