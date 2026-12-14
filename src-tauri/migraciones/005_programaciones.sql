CREATE TABLE programaciones (
  id INTEGER PRIMARY KEY,
  cancha_id INTEGER NOT NULL REFERENCES canchas (id) ON DELETE RESTRICT,
  categoria_id INTEGER NOT NULL REFERENCES categorias (id) ON DELETE RESTRICT,
  tipo_encuentro TEXT NOT NULL
    CHECK (tipo_encuentro IN ('entreno', 'partido', 'fisico', 'personalizado', 'reunion')),
  fecha TEXT NOT NULL CHECK (date(fecha) IS fecha),
  hora_inicio TEXT NOT NULL CHECK (strftime('%H:%M', hora_inicio) IS hora_inicio),
  hora_fin TEXT NOT NULL CHECK (strftime('%H:%M', hora_fin) IS hora_fin),
  CHECK (hora_fin > hora_inicio)
);
CREATE INDEX programaciones_fecha ON programaciones (fecha);

CREATE TABLE programacion_tecnico (
  programacion_id INTEGER NOT NULL REFERENCES programaciones (id) ON DELETE RESTRICT,
  tecnico_id INTEGER NOT NULL REFERENCES tecnicos (id) ON DELETE RESTRICT,
  PRIMARY KEY (programacion_id, tecnico_id)
);
