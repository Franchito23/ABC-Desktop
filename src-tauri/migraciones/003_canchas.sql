CREATE TABLE canchas (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL CHECK (length(nombre) BETWEEN 1 AND 100),
  direccion TEXT NOT NULL CHECK (length(direccion) BETWEEN 1 AND 150)
);
