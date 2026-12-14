import { invoke } from '@tauri-apps/api/core';
import type { Cancha, Categoria, Evento, Tecnico } from './tipos';

export interface Catalogos {
  canchas: Cancha[];
  categorias: Categoria[];
  tecnicos: Tecnico[];
}

export async function leerCatalogos(): Promise<Catalogos> {
  const [canchas, categorias, tecnicos] = await Promise.all([
    invoke<Cancha[]>('canchas_listar'),
    invoke<Categoria[]>('categorias_listar'),
    invoke<Tecnico[]>('tecnicos_listar'),
  ]);
  return { canchas, categorias, tecnicos };
}

/** Qué falta registrar antes de poder programar, o `null` si no falta nada. */
export function faltantes({ canchas, categorias, tecnicos }: Catalogos): string | null {
  const faltan = [
    canchas.length ? '' : 'una cancha',
    categorias.some((c) => c.estado) ? '' : 'una categoría activa',
    tecnicos.some((t) => t.estado) ? '' : 'un técnico activo',
  ].filter(Boolean);
  return faltan.length ? `Antes de programar, agregue ${faltan.join(', ')}.` : null;
}

// Los nombres son texto de la persona usuaria: se agregan con `Option`, nunca como HTML.
function llenar(lista: HTMLSelectElement, inicial: string, opciones: [number, string][]): void {
  lista.replaceChildren(
    ...(inicial ? [new Option(inicial, '')] : []),
    ...opciones
      .sort(([, a], [, b]) => a.localeCompare(b, 'es'))
      .map(([id, nombre]) => new Option(nombre, String(id))),
  );
}

/** Solo ofrece lo activo, más lo que el evento ya tenía. */
export function llenarListas(
  formulario: HTMLFormElement,
  { canchas, categorias, tecnicos }: Catalogos,
  evento: Partial<Evento>,
): void {
  const lista = (id: string): HTMLSelectElement | null => formulario.querySelector(`#${id}`);
  const cancha = lista('e-cancha');
  const categoria = lista('e-categoria');
  const equipo = lista('e-tecnicos');
  if (!cancha || !categoria || !equipo) {
    return;
  }
  llenar(
    cancha,
    'Elija una cancha',
    canchas.map((c) => [c.id, c.nombre]),
  );
  const vigentes = categorias.filter((c) => c.estado || c.id === evento.categoriaId);
  llenar(
    categoria,
    'Elija una categoría',
    vigentes.map((c) => [c.id, c.nombre]),
  );
  const asignables = tecnicos.filter((t) => t.estado || evento.tecnicos?.includes(t.id));
  llenar(
    equipo,
    '',
    asignables.map((t) => [
      t.id,
      `${t.nombre} · ${t.cargo} · ${t.tieneVehiculo ? 'con' : 'sin'} vehículo${t.estado ? '' : ' (inactivo)'}`,
    ]),
  );
}
