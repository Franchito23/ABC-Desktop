/** Máximo de filas que pinta una lista: con la búsqueda se llega a los demás registros. */
export const LIMITE_FILAS_LISTA = 100;

export interface FilasLimitadas<T> {
  filas: T[];
  /** Texto para el aviso bajo la tabla; vacío si se muestran todas. */
  aviso: string;
}

export function limitarFilas<T>(visibles: T[]): FilasLimitadas<T> {
  if (visibles.length <= LIMITE_FILAS_LISTA) {
    return { filas: visibles, aviso: '' };
  }
  return {
    filas: visibles.slice(0, LIMITE_FILAS_LISTA),
    aviso: `Mostrando ${LIMITE_FILAS_LISTA} de ${visibles.length}. Escriba en Buscar para ver los demás.`,
  };
}
