CREATE INDEX programaciones_cancha_fecha ON programaciones (cancha_id, fecha);
CREATE INDEX programaciones_categoria ON programaciones (categoria_id);
CREATE INDEX programacion_tecnico_tecnico ON programacion_tecnico (tecnico_id);
CREATE INDEX categorias_tecnico ON categorias (tecnico_id);
