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

/// Guarda un evento sin avisos de choque: aquí se prueba la sugerencia, no los choques.
fn ocupar(conexion: &Connection, fecha: &str, cancha: i64, horas: (&str, &str), tecnico: i64) {
    let mut datos = evento(cancha, horas.0, horas.1, &[tecnico]);
    datos.fecha = fecha.to_string();
    guardar(conexion, None, &datos, true).unwrap();
}

/// Deja a los cuatro auxiliares con vehículo cruzados con un evento de 3 a 4 p. m. en la cancha 1.
fn ocupar_a_los_de_vehiculo(conexion: &Connection, fecha: &str) {
    for tecnico in 3..=6 {
        ocupar(conexion, fecha, 1, ("15:00", "16:00"), tecnico);
    }
}

fn sugerir_el(conexion: &Connection, fecha: &str) -> Vec<i64> {
    sugerir(conexion, None, 1, 1, fecha, "15:00", "16:00").unwrap()
}

#[test]
fn sugiere_el_principal_y_tres_libres_con_vehiculo_primero() {
    let conexion = escuela();
    assert_eq!(sugerir_el(&conexion, DIA), [1, 3, 4, 5]);
}

#[test]
fn entre_semana_en_otra_cancha_pide_hora_y_media_y_vehiculo() {
    let conexion = escuela();
    // Beto termina 60 min antes (no llega); Caro, 90 min (justo); Ana no tiene vehículo.
    ocupar(&conexion, DIA, 2, ("12:00", "14:00"), 3);
    ocupar(&conexion, DIA, 2, ("11:30", "13:30"), 4);
    ocupar(&conexion, DIA, 2, ("07:00", "08:00"), 2);
    assert_eq!(sugerir_el(&conexion, DIA), [1, 4, 5, 6]);
    // También cuenta el evento que viene después del nuevo.
    ocupar(&conexion, DIA, 2, ("16:30", "17:30"), 5);
    assert_eq!(sugerir_el(&conexion, DIA), [1, 4, 6]);
    // Al editar el evento de Beto (id 1), él deja de contar como ocupado.
    let editando = sugerir(&conexion, Some(1), 1, 1, DIA, "15:00", "16:00").unwrap();
    assert_eq!(editando, [1, 3, 4, 6]);
}

#[test]
fn entre_semana_quien_esta_en_la_misma_cancha_se_sugiere_sin_margen() {
    let conexion = escuela();
    ocupar_a_los_de_vehiculo(&conexion, DIA);
    // Ana, sin vehículo, viene de la misma cancha y termina justo antes.
    ocupar(&conexion, DIA, 1, ("14:00", "15:00"), 2);
    assert_eq!(sugerir_el(&conexion, DIA), [1, 2]);
}

#[test]
fn entre_semana_sin_vehiculo_no_se_sugiere_si_viene_de_otra_cancha() {
    let conexion = escuela();
    ocupar_a_los_de_vehiculo(&conexion, DIA);
    ocupar(&conexion, DIA, 2, ("06:00", "07:00"), 2);
    assert_eq!(sugerir_el(&conexion, DIA), [1]);
}

#[test]
fn en_fin_de_semana_con_vehiculo_pide_dos_horas_en_otra_cancha() {
    let conexion = escuela();
    let sabado = "2026-12-12";
    ocupar(&conexion, sabado, 2, ("12:00", "13:00"), 3);
    ocupar(&conexion, sabado, 2, ("12:30", "13:30"), 4);
    ocupar(&conexion, sabado, 1, ("14:30", "15:00"), 5);
    assert_eq!(sugerir_el(&conexion, sabado), [1, 3, 5, 6]);
}

#[test]
fn en_fin_de_semana_y_festivo_sin_vehiculo_pide_cuatro_horas_en_otra_cancha() {
    let conexion = escuela();
    // El 8 de diciembre es festivo aunque caiga un martes; el 13 es domingo.
    for (fecha, hasta, esperado) in [
        ("2026-12-08", "12:00", vec![1]),
        ("2026-12-08", "11:00", vec![1, 2]),
        ("2026-12-13", "12:00", vec![1]),
        ("2026-12-13", "11:00", vec![1, 2]),
    ] {
        let desde = if hasta == "12:00" { "11:00" } else { "10:00" };
        ocupar_a_los_de_vehiculo(&conexion, fecha);
        ocupar(&conexion, fecha, 2, (desde, hasta), 2);
        assert_eq!(sugerir_el(&conexion, fecha), esperado, "{fecha} {hasta}");
        conexion
            .execute("DELETE FROM programacion_tecnico", [])
            .unwrap();
        conexion.execute("DELETE FROM programaciones", []).unwrap();
    }
}

#[test]
fn rechaza_una_fecha_u_hora_que_no_existe() {
    let conexion = escuela();
    assert!(sugerir(&conexion, None, 1, 1, "2026-02-30", "15:00", "16:00").is_err());
    assert!(sugerir(&conexion, None, 1, 1, DIA, "15:00", "").is_err());
}
