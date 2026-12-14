use rusqlite::Connection;

use crate::base_datos::en_memoria;
use crate::programacion::{eliminar, guardar, listar, DatosEvento};
use crate::sugerencia::sugerir;
use crate::{canchas, categorias, tecnicos};

const DIA: &str = "2026-12-14";

/// Técnicos 1 (principal), 2 sin vehículo, 3 a 6 con vehículo; canchas 1 y 2; categoría 1.
fn escuela() -> Connection {
    let conexion = en_memoria();
    conexion
        .execute_batch(
            "INSERT INTO tecnicos (nombre, cargo, tiene_vehiculo) VALUES
               ('Principal', 'Técnico', 0), ('Ana', 'Auxiliar', 0), ('Beto', 'Auxiliar', 1),
               ('Caro', 'Auxiliar', 1), ('Dani', 'Auxiliar', 1), ('Eli', 'Auxiliar', 1);
             INSERT INTO canchas (nombre, direccion) VALUES ('Norte', 'a'), ('Sur', 'b');
             INSERT INTO categorias (nombre, prefijo, tecnico_id) VALUES ('Sub 10', 'S10', 1);",
        )
        .unwrap();
    conexion
}

fn evento(cancha: i64, inicio: &str, fin: &str, tecnicos: &[i64]) -> DatosEvento {
    DatosEvento {
        cancha_id: cancha,
        categoria_id: 1,
        tipo: "entreno".to_string(),
        fecha: DIA.to_string(),
        hora_inicio: inicio.to_string(),
        hora_fin: fin.to_string(),
        tecnicos: tecnicos.to_vec(),
    }
}

fn total(conexion: &Connection) -> usize {
    listar(conexion, "2026-01-01", "2027-01-01").unwrap().len()
}

#[test]
fn rechaza_datos_invalidos() {
    let conexion = escuela();
    let mut casos = vec![
        evento(1, "16:00", "15:00", &[1]),
        evento(1, "15:00", "15:00", &[1]),
        evento(1, "25:00", "26:00", &[1]),
        evento(9, "15:00", "16:00", &[1]),
        evento(1, "15:00", "16:00", &[]),
        evento(1, "15:00", "16:00", &[99]),
    ];
    let mut fecha_imposible = evento(1, "15:00", "16:00", &[1]);
    fecha_imposible.fecha = "2026-02-30".to_string();
    let mut tipo_raro = evento(1, "15:00", "16:00", &[1]);
    tipo_raro.tipo = "fiesta".to_string();
    casos.extend([fecha_imposible, tipo_raro]);
    for caso in casos {
        assert!(guardar(&conexion, None, &caso, true).is_err(), "{caso:?}");
    }
    assert_eq!(total(&conexion), 0);
}

#[test]
fn avisa_el_choque_y_solo_guarda_si_se_confirma() {
    let conexion = escuela();
    assert!(
        guardar(&conexion, None, &evento(1, "15:00", "16:00", &[1]), false)
            .unwrap()
            .is_empty()
    );
    let cruzado = evento(1, "15:30", "16:30", &[1]);
    let avisos = guardar(&conexion, None, &cruzado, false).unwrap();
    assert_eq!(
        avisos,
        [
            "Norte ya está en Sub 10 de 3:00 p. m. a 4:00 p. m.",
            "Principal ya está en Sub 10 de 3:00 p. m. a 4:00 p. m.",
        ]
    );
    assert_eq!(total(&conexion), 1);
    assert!(guardar(&conexion, None, &cruzado, true).unwrap().is_empty());
    assert_eq!(total(&conexion), 2);
}

#[test]
fn las_horas_seguidas_y_el_mismo_evento_no_chocan() {
    let conexion = escuela();
    let primero = evento(1, "15:00", "16:00", &[1]);
    guardar(&conexion, None, &primero, false).unwrap();
    assert!(
        guardar(&conexion, None, &evento(1, "16:00", "17:00", &[1]), false)
            .unwrap()
            .is_empty()
    );
    assert!(guardar(&conexion, Some(1), &primero, false)
        .unwrap()
        .is_empty());
}

#[test]
fn eliminar_quita_los_tecnicos_y_libera_lo_demas() {
    let conexion = escuela();
    guardar(&conexion, None, &evento(2, "15:00", "16:00", &[2]), false).unwrap();
    assert!(canchas::eliminar(&conexion, 2).is_err());
    assert!(categorias::eliminar(&conexion, 1).is_err());
    assert!(tecnicos::eliminar(&conexion, 2).is_err());
    eliminar(&conexion, 1).unwrap();
    assert!(eliminar(&conexion, 1).is_err());
    canchas::eliminar(&conexion, 2).unwrap();
    tecnicos::eliminar(&conexion, 2).unwrap();
}

#[test]
fn conserva_lo_inactivo_que_ya_tenia_pero_no_lo_asigna_de_nuevo() {
    let conexion = escuela();
    let datos = evento(1, "15:00", "16:00", &[2]);
    guardar(&conexion, None, &datos, false).unwrap();
    conexion
        .execute_batch(
            "UPDATE tecnicos SET estado = 0 WHERE id = 2; UPDATE categorias SET estado = 0;",
        )
        .unwrap();
    assert!(guardar(&conexion, Some(1), &datos, true).is_ok());
    assert!(guardar(&conexion, None, &datos, true).is_err());
}

#[test]
fn sugiere_el_principal_y_tres_libres_con_vehiculo_primero() {
    let conexion = escuela();
    let libres = sugerir(&conexion, None, 1, DIA, "15:00", "16:00").unwrap();
    assert_eq!(libres, [1, 3, 4, 5]);
}

#[test]
fn excluye_a_quien_tiene_un_evento_a_menos_de_tres_horas() {
    let conexion = escuela();
    // Beto termina 3 h antes (ocupado); Caro, 3 h y 1 min antes (libre).
    guardar(&conexion, None, &evento(2, "11:00", "12:00", &[3]), false).unwrap();
    guardar(&conexion, None, &evento(2, "10:00", "11:59", &[4]), false).unwrap();
    let libres = sugerir(&conexion, None, 1, DIA, "15:00", "16:00").unwrap();
    assert_eq!(libres, [1, 4, 5, 6]);
    // Al editar el propio evento, sus técnicos no cuentan como ocupados.
    let editando = sugerir(&conexion, Some(1), 1, DIA, "15:00", "16:00").unwrap();
    assert_eq!(editando, [1, 3, 4, 5]);
}
