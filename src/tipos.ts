// Espejo de los structs de Rust.
export interface DatosTecnico {
  nombre: string;
  cargo: string;
  tieneVehiculo: boolean;
  estado: boolean;
}

export interface Tecnico extends DatosTecnico {
  id: number;
}

export interface Registro {
  id: number;
  nombre: string;
}

export interface DatosCancha {
  nombre: string;
  direccion: string;
}

export interface Cancha extends DatosCancha, Registro {}

export interface DatosCategoria {
  nombre: string;
  prefijo: string;
  tecnicoId: number;
  estado: boolean;
}

export interface Categoria extends DatosCategoria, Registro {
  tecnico: string;
  tecnicoActivo: boolean;
}
