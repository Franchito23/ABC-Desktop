-- PDF guardados: la persona elige la carpeta, así que aquí queda dónde quedó cada uno.
CREATE TABLE archivos (
  id INTEGER PRIMARY KEY,
  ruta TEXT NOT NULL UNIQUE CHECK (length(ruta) BETWEEN 1 AND 1000),
  desde TEXT NOT NULL CHECK (date(desde) IS desde),
  hasta TEXT NOT NULL CHECK (date(hasta) IS hasta AND hasta >= desde),
  creado TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX archivos_creado ON archivos (creado, id);
