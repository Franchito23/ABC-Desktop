import TomSelect from 'tom-select';

/** Convierte un `<select>` en una lista donde se puede escribir para buscar. */
export function hacerBuscable(lista: HTMLSelectElement): TomSelect {
  // El `<select>` queda oculto y su aviso nativo no se vería: la validación la hace Rust.
  lista.required = false;
  return new TomSelect(lista, {
    maxOptions: null,
    // Sin espera: con Enter rápido se elegiría una opción aún sin filtrar.
    refreshThrottle: 0,
    plugins: lista.multiple ? { remove_button: { title: 'Quitar' } } : {},
    render: { no_results: () => '<div class="no-results">No hay resultados.</div>' },
  });
}
