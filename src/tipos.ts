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
