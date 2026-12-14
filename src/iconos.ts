import type { Seccion } from './secciones';

const TRAZOS: Record<Seccion, string> = {
  inicio: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  tecnicos:
    'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M16 4a4 4 0 010 7M18 14a6 6 0 014 6v1',
  canchas: 'M3 5h18v14H3zM12 5v14M12 9a3 3 0 100 6 3 3 0 000-6zM3 9h3v6H3M21 9h-3v6h3',
  categorias: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  programacion: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  respaldo: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
};

// El contenido es fijo (no hay datos del usuario), por eso se puede insertar como HTML.
export function icono(seccion: Seccion): string {
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRAZOS[seccion]}"/></svg>`;
}
