CREATE TABLE tecnicos (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL CHECK (length(nombre) BETWEEN 1 AND 100),
  cargo TEXT NOT NULL CHECK (length(cargo) BETWEEN 1 AND 50),
  vehiculo TEXT NOT NULL CHECK (length(vehiculo) BETWEEN 1 AND 50),
  estado INTEGER NOT NULL DEFAULT 1 CHECK (estado IN (0, 1))
);
