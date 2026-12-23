//! Festivos de Colombia (Ley Emiliani), calculados sin internet para cualquier año.

const DIAS_DESDE_1970_A_0000_03_01: i64 = 719_468;
const JUEVES: i64 = 4;
const DOMINGO: i64 = 0;
const SABADO: i64 = 6;

/// Festivos que siempre caen en su fecha: (mes, día).
const FIJOS: [(i64, i64); 6] = [(1, 1), (5, 1), (7, 20), (8, 7), (12, 8), (12, 25)];
/// Festivos que se pasan al lunes siguiente: (mes, día).
const AL_LUNES: [(i64, i64); 7] = [
    (1, 6),
    (3, 19),
    (6, 29),
    (8, 15),
    (10, 12),
    (11, 1),
    (11, 11),
];

/// Días desde 1970-01-01 de una fecha del calendario gregoriano.
fn dias_desde_1970(anio: i64, mes: i64, dia: i64) -> i64 {
    let anio = if mes <= 2 { anio - 1 } else { anio };
    let era = anio.div_euclid(400);
    let anio_de_era = anio - era * 400;
    let mes_desde_marzo = if mes > 2 { mes - 3 } else { mes + 9 };
    let dia_del_anio = (153 * mes_desde_marzo + 2) / 5 + dia - 1;
    let dia_de_era = anio_de_era * 365 + anio_de_era / 4 - anio_de_era / 100 + dia_del_anio;
    era * 146_097 + dia_de_era - DIAS_DESDE_1970_A_0000_03_01
}

/// Lo contrario de `dias_desde_1970`: (año, mes, día).
fn fecha_de(dias: i64) -> (i64, i64, i64) {
    let z = dias + DIAS_DESDE_1970_A_0000_03_01;
    let era = z.div_euclid(146_097);
    let dia_de_era = z - era * 146_097;
    let anio_de_era =
        (dia_de_era - dia_de_era / 1460 + dia_de_era / 36_524 - dia_de_era / 146_096) / 365;
    let dia_del_anio = dia_de_era - (365 * anio_de_era + anio_de_era / 4 - anio_de_era / 100);
    let mes_desde_marzo = (5 * dia_del_anio + 2) / 153;
    let dia = dia_del_anio - (153 * mes_desde_marzo + 2) / 5 + 1;
    let mes = if mes_desde_marzo < 10 {
        mes_desde_marzo + 3
    } else {
        mes_desde_marzo - 9
    };
    let anio = anio_de_era + era * 400 + i64::from(mes <= 2);
    (anio, mes, dia)
}

/// 0 es domingo.
fn dia_de_la_semana(dias: i64) -> i64 {
    (dias + JUEVES).rem_euclid(7)
}

/// El mismo día si ya es lunes; si no, el lunes que sigue.
fn lunes_desde(dias: i64) -> i64 {
    dias + (8 - dia_de_la_semana(dias)) % 7
}

/// Domingo de Pascua (algoritmo de Meeus, calendario gregoriano).
fn pascua(anio: i64) -> i64 {
    let a = anio % 19;
    let b = anio / 100;
    let c = anio % 100;
    let f = (b + 8) / 25;
    let g = (b - f + 1) / 3;
    let h = (19 * a + b - b / 4 - g + 15) % 30;
    let l = (32 + 2 * (b % 4) + 2 * (c / 4) - h - c % 4) % 7;
    let m = (a + 11 * h + 22 * l) / 451;
    let mes = (h + l - 7 * m + 114) / 31;
    let dia = (h + l - 7 * m + 114) % 31 + 1;
    dias_desde_1970(anio, mes, dia)
}

fn es_festivo(anio: i64, dias: i64) -> bool {
    let domingo_de_pascua = pascua(anio);
    let moviles = [
        domingo_de_pascua - 3,
        domingo_de_pascua - 2,
        lunes_desde(domingo_de_pascua + 39),
        lunes_desde(domingo_de_pascua + 60),
        lunes_desde(domingo_de_pascua + 68),
    ];
    FIJOS
        .iter()
        .map(|&(mes, dia)| dias_desde_1970(anio, mes, dia))
        .chain(
            AL_LUNES
                .iter()
                .map(|&(mes, dia)| lunes_desde(dias_desde_1970(anio, mes, dia))),
        )
        .chain(moviles)
        .any(|festivo| festivo == dias)
}

/// `AAAA-MM-DD` → si es sábado, domingo o festivo; `None` si la fecha no existe.
pub fn es_dia_libre(fecha: &str) -> Option<bool> {
    let mut partes = fecha.split('-').map(str::parse::<i64>);
    let (Some(Ok(anio)), Some(Ok(mes)), Some(Ok(dia)), None) =
        (partes.next(), partes.next(), partes.next(), partes.next())
    else {
        return None;
    };
    let dias = dias_desde_1970(anio, mes, dia);
    // Si la fecha no existe (30 de febrero), al volver del número de días no coincide.
    if fecha_de(dias) != (anio, mes, dia) {
        return None;
    }
    let semana = dia_de_la_semana(dias);
    Some(semana == DOMINGO || semana == SABADO || es_festivo(anio, dias))
}

#[cfg(test)]
mod pruebas {
    use super::*;

    const LUNES: i64 = 1;

    #[test]
    fn el_lunes_es_dia_de_semana_y_sabado_y_domingo_son_libres() {
        assert_eq!(dia_de_la_semana(dias_desde_1970(2026, 12, 14)), LUNES);
        assert_eq!(es_dia_libre("2026-12-14"), Some(false));
        assert_eq!(es_dia_libre("2026-12-12"), Some(true));
        assert_eq!(es_dia_libre("2026-12-13"), Some(true));
    }

    #[test]
    fn conoce_los_festivos_de_colombia_de_2026() {
        let festivos = [
            "2026-01-01",
            "2026-01-12",
            "2026-03-23",
            "2026-04-02",
            "2026-04-03",
            "2026-05-01",
            "2026-05-18",
            "2026-06-08",
            "2026-06-15",
            "2026-06-29",
            "2026-07-20",
            "2026-08-07",
            "2026-08-17",
            "2026-10-12",
            "2026-11-02",
            "2026-11-16",
            "2026-12-08",
            "2026-12-25",
        ];
        for festivo in festivos {
            assert_eq!(es_dia_libre(festivo), Some(true), "{festivo}");
        }
        // Un martes común y el día "sin mover" de un festivo trasladado.
        assert_eq!(es_dia_libre("2026-12-15"), Some(false));
        assert_eq!(es_dia_libre("2026-01-06"), Some(false));
        assert_eq!(es_dia_libre("2026-08-14"), Some(false));
    }

    #[test]
    fn calcula_la_pascua_de_otros_anios() {
        assert_eq!(fecha_de(pascua(2025)), (2025, 4, 20));
        assert_eq!(fecha_de(pascua(2027)), (2027, 3, 28));
        // Viernes Santo de 2027 y 2028 (año bisiesto).
        assert_eq!(es_dia_libre("2027-03-26"), Some(true));
        assert_eq!(es_dia_libre("2028-04-14"), Some(true));
    }

    #[test]
    fn rechaza_fechas_que_no_existen() {
        for fecha in [
            "2026-02-30",
            "2026-13-01",
            "hoy",
            "2026-12",
            "2026-12-01-02",
            "",
        ] {
            assert_eq!(es_dia_libre(fecha), None, "{fecha}");
        }
    }
}
