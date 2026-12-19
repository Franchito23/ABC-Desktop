use rusqlite::{params, Connection};
use serde::Serialize;

use crate::choques::hora;
use crate::error::ErrorApp;

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Ocupacion {
    tecnico_id: i64,
    detalle: String,
}

pub const SQL_OCUPADOS: &str = "SELECT pt.tecnico_id, c.nombre, p.hora_inicio, p.hora_fin
         FROM programaciones p
         JOIN programacion_tecnico pt ON pt.programacion_id = p.id
         JOIN categorias c ON c.id = p.categoria_id
         WHERE p.fecha = ?1 AND p.id IS NOT ?2
         ORDER BY p.hora_inicio";

/// Quién ya tiene otro encuentro ese día y cuál es; `id` deja fuera el evento que se edita.
pub fn ocupados(
    conexion: &Connection,
    id: Option<i64>,
    fecha: &str,
) -> Result<Vec<Ocupacion>, ErrorApp> {
    let mut consulta = conexion.prepare(SQL_OCUPADOS)?;
    let filas = consulta.query_map(params![fecha, id], |fila| {
        let categoria: String = fila.get(1)?;
        let inicio: String = fila.get(2)?;
        let fin: String = fila.get(3)?;
        Ok(Ocupacion {
            tecnico_id: fila.get(0)?,
            detalle: format!("{categoria} de {} a {}", hora(&inicio), hora(&fin)),
        })
    })?;
    Ok(filas.collect::<Result<_, _>>()?)
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use crate::base_datos::en_memoria;

    #[test]
    fn dice_en_cual_encuentro_esta_cada_tecnico_y_omite_el_que_se_edita() {
        let conexion = en_memoria();
        conexion
            .execute_batch(
                "INSERT INTO tecnicos (nombre, cargo, tiene_vehiculo) VALUES
                   ('Ana', 'Técnico', 1), ('Beto', 'Auxiliar', 0);
                 INSERT INTO canchas (nombre, direccion) VALUES ('Norte', 'a');
                 INSERT INTO categorias (nombre, prefijo, tecnico_id) VALUES ('Sub 10', 'S10', 1);
                 INSERT INTO programaciones
                   (id, cancha_id, categoria_id, tipo_encuentro, fecha, hora_inicio, hora_fin)
                   VALUES (1, 1, 1, 'entreno', '2026-12-14', '15:00', '16:00'),
                          (2, 1, 1, 'partido', '2026-12-15', '09:00', '10:00');
                 INSERT INTO programacion_tecnico (programacion_id, tecnico_id)
                   VALUES (1, 1), (1, 2), (2, 1);",
            )
            .unwrap();
        let detalle = "Sub 10 de 3:00 p. m. a 4:00 p. m.".to_string();
        let ese_dia = ocupados(&conexion, None, "2026-12-14").unwrap();
        assert_eq!(
            ese_dia,
            [
                Ocupacion {
                    tecnico_id: 1,
                    detalle: detalle.clone()
                },
                Ocupacion {
                    tecnico_id: 2,
                    detalle
                },
            ]
        );
        assert!(ocupados(&conexion, Some(1), "2026-12-14")
            .unwrap()
            .is_empty());
        assert!(ocupados(&conexion, None, "2026-12-16").unwrap().is_empty());
    }
}
