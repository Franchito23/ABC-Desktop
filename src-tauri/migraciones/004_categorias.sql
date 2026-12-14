CREATE TABLE categorias (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL CHECK (length(nombre) BETWEEN 1 AND 100),
  prefijo TEXT NOT NULL CHECK (length(prefijo) BETWEEN 1 AND 10),
  tecnico_id INTEGER NOT NULL REFERENCES tecnicos (id) ON DELETE RESTRICT,
  estado INTEGER NOT NULL DEFAULT 1 CHECK (estado IN (0, 1))
);
