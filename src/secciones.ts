export const SECCIONES = {
  inicio: 'Inicio',
  tecnicos: 'Técnicos',
  canchas: 'Canchas',
  categorias: 'Categorías',
  programacion: 'Programación',
  archivos: 'Archivos',
  respaldo: 'Respaldo',
};

export type Seccion = keyof typeof SECCIONES;

export function esSeccion(nombre: string): nombre is Seccion {
  return Object.hasOwn(SECCIONES, nombre);
}

export function seccionDe(hash: string): Seccion {
  const nombre = hash.slice(1);
  return esSeccion(nombre) ? nombre : 'inicio';
}
