const TRAZOS = {
  inicio: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  tecnicos:
    'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M16 4a4 4 0 010 7M18 14a6 6 0 014 6v1',
  canchas: 'M3 5h18v14H3zM12 5v14M12 9a3 3 0 100 6 3 3 0 000-6zM3 9h3v6H3M21 9h-3v6h3',
  categorias: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  programacion: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  respaldo: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
  mas: 'M12 5v14M5 12h14',
  si: 'M4 12l5 5L20 6',
  no: 'M6 6l12 12M18 6L6 18',
  pausa: 'M9 5v14M15 5v14',
  archivos: 'M3 6h6l2 2h10v11H3z',
  pdf: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  vehiculo: 'M3 13l2-6h14l2 6v5H3zM3 13h18M7 18v2M17 18v2',
  actualizar: 'M20 12a8 8 0 11-2.3-5.7M20 4v5h-5',
  borrar: 'M4 7h16M10 3h4M6 7l1 14h10l1-14M10 11v6M14 11v6',
};

// El contenido es fijo (no hay datos del usuario), por eso se puede insertar como HTML.
export function icono(nombre: keyof typeof TRAZOS): string {
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRAZOS[nombre]}"/></svg>`;
}
