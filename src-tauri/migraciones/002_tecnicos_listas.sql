-- Cargo pasa a lista cerrada y el vehículo a sí/no.
CREATE TABLE tecnicos_nueva (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL CHECK (length(nombre) BETWEEN 1 AND 100),
  cargo TEXT NOT NULL
    CHECK (cargo IN ('Técnico', 'Auxiliar', 'Preparador físico', 'Coordinador')),
  tiene_vehiculo INTEGER NOT NULL CHECK (tiene_vehiculo IN (0, 1)),
  estado INTEGER NOT NULL DEFAULT 1 CHECK (estado IN (0, 1))
);
-- Un cargo que no esté en la lista detiene la migración: no se cambia nada sin avisar.
INSERT INTO tecnicos_nueva (id, nombre, cargo, tiene_vehiculo, estado)
SELECT id, nombre, cargo,
  CASE WHEN lower(vehiculo) IN ('no', 'ninguno') THEN 0 ELSE 1 END, estado
FROM tecnicos;
DROP TABLE tecnicos;
ALTER TABLE tecnicos_nueva RENAME TO tecnicos;
