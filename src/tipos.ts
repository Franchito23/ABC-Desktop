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

export interface DatosEvento {
  canchaId: number;
  categoriaId: number;
  tipo: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  tecnicos: number[];
}

export interface Archivo {
  id: number;
  nombre: string;
  desde: string;
  hasta: string;
  creado: string;
  existe: boolean;
}

export interface Copia {
  nombre: string;
  fecha: string;
  bytes: number;
  previa: boolean;
}

export interface Ocupacion {
  tecnicoId: number;
  detalle: string;
}

export interface Evento extends DatosEvento {
  id: number;
  cancha: string;
  categoria: string;
}
