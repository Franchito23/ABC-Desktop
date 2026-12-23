//! Banco de carga: mide los tiempos con el volumen mediano de 10 años.
//! Se corre a demanda: `cargo test --release -- --ignored --nocapture carga`.
//! Para simular 2 núcleos, fije la afinidad del proceso de prueba a 3 (máscara 0b11).
//! excepción §9: usa un archivo temporal (nunca `abc.sqlite` de AppData) y lo borra al terminar.
//! Límite conocido: no simula un disco mecánico; eso se confirma en la fase 8.

use std::path::PathBuf;
use std::time::{Duration, Instant};

use rusqlite::Connection;

use crate::programacion::{self, DatosEvento};
use crate::{base_datos, canchas, categorias, choques, sugerencia, tecnicos};

const TECNICOS: u32 = 100;
const CANCHAS: u32 = 30;
const CATEGORIAS: u32 = 60;
const EVENTOS: u32 = 50_000;
const DIAS_DE_DIEZ_ANIOS: u32 = 3650;
const MIGRACIONES_PREVIAS: usize = 5;
const REPETICIONES: usize = 5;

const PRESUPUESTO_PANTALLA: Duration = Duration::from_millis(300);
const PRESUPUESTO_GUARDADO: Duration = Duration::from_millis(500);
const PRESUPUESTO_ARRANQUE: Duration = Duration::from_secs(3);

/// Un día con eventos y una hora sin ninguno: el evento nuevo no choca con nada.
const DIA_PRUEBA: &str = "2026-06-15";

struct ArchivoTemporal(PathBuf);

impl Drop for ArchivoTemporal {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

pub fn crear_datos(conexion: &Connection) {
    let sql = format!(
        "BEGIN;
         WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < {TECNICOS})
         INSERT INTO tecnicos (nombre, cargo, tiene_vehiculo)
           SELECT 'Tecnico ' || i, 'Auxiliar', i % 2 FROM n;
         WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < {CANCHAS})
         INSERT INTO canchas (nombre, direccion) SELECT 'Cancha ' || i, 'Calle ' || i FROM n;
         WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < {CATEGORIAS})
         INSERT INTO categorias (nombre, prefijo, tecnico_id)
           SELECT 'Categoria ' || i, 'C' || i, i % {TECNICOS} + 1 FROM n;
         WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < {EVENTOS})
         INSERT INTO programaciones
           (id, cancha_id, categoria_id, tipo_encuentro, fecha, hora_inicio, hora_fin)
           SELECT i, i % {CANCHAS} + 1, i % {CATEGORIAS} + 1, 'entreno',
                  date('2017-01-01', (i % {DIAS_DE_DIEZ_ANIOS}) || ' days'),
                  printf('%02d:00', 8 + i % 10), printf('%02d:00', 9 + i % 10)
           FROM n;
         WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < {EVENTOS})
         INSERT OR IGNORE INTO programacion_tecnico (programacion_id, tecnico_id)
           SELECT i, i % {TECNICOS} + 1 FROM n UNION ALL
           SELECT i, (i * 7 + 3) % {TECNICOS} + 1 FROM n;
         COMMIT;"
    );
    conexion.execute_batch(&sql).unwrap();
}

fn evento_nuevo() -> DatosEvento {
    DatosEvento {
        cancha_id: 1,
        categoria_id: 1,
        tipo: "entreno".to_string(),
        fecha: DIA_PRUEBA.to_string(),
        hora_inicio: "22:00".to_string(),
        hora_fin: "23:00".to_string(),
        tecnicos: vec![1, 2],
    }
}

/// Repite la operación y devuelve el peor tiempo: es el que importa para "se congela".
fn medir(mut operacion: impl FnMut()) -> Duration {
    (0..REPETICIONES)
        .map(|_| {
            let inicio = Instant::now();
            operacion();
            inicio.elapsed()
        })
        .max()
        .unwrap_or_default()
}

fn medir_guardado(conexion: &Connection) -> (Duration, Duration) {
    let datos = evento_nuevo();
    let (mut peor_guardado, mut peor_eliminado) = (Duration::ZERO, Duration::ZERO);
    for _ in 0..REPETICIONES {
        // Se elimina en cada vuelta: si no, el evento anterior chocaría con el siguiente.
        let inicio = Instant::now();
        let avisos = programacion::guardar(conexion, None, &datos, false).unwrap();
        peor_guardado = peor_guardado.max(inicio.elapsed());
        assert!(avisos.is_empty(), "el evento de prueba no debe chocar");
        let id: i64 = conexion
            .query_row("SELECT MAX(id) FROM programaciones", [], |fila| fila.get(0))
            .unwrap();
        let inicio = Instant::now();
        programacion::eliminar(conexion, id).unwrap();
        peor_eliminado = peor_eliminado.max(inicio.elapsed());
    }
    (peor_guardado, peor_eliminado)
}

type Resultado = (&'static str, Duration, Duration);

fn medir_lecturas(conexion: &Connection) -> Vec<Resultado> {
    let datos = evento_nuevo();
    let pantalla = PRESUPUESTO_PANTALLA;
    let listar_mes = || programacion::listar(conexion, "2026-06-01", "2026-07-01").map(drop);
    let sugerir = || sugerencia::sugerir(conexion, None, 1, 1, DIA_PRUEBA, "22:00", "23:00");
    vec![
        (
            "listar tecnicos",
            medir(|| drop(tecnicos::listar(conexion).unwrap())),
            pantalla,
        ),
        (
            "listar canchas",
            medir(|| drop(canchas::listar(conexion).unwrap())),
            pantalla,
        ),
        (
            "listar categorias",
            medir(|| drop(categorias::listar(conexion).unwrap())),
            pantalla,
        ),
        (
            "programacion_listar (un mes)",
            medir(|| listar_mes().unwrap()),
            pantalla,
        ),
        (
            "buscar choques",
            medir(|| drop(choques::buscar(conexion, None, &datos).unwrap())),
            pantalla,
        ),
        (
            "sugerir tecnicos",
            medir(|| drop(sugerir().unwrap())),
            pantalla,
        ),
    ]
}

fn medir_escrituras(conexion: &Connection) -> Vec<Resultado> {
    let (guardar, eliminar) = medir_guardado(conexion);
    let tope = PRESUPUESTO_GUARDADO;
    vec![
        ("guardar evento", guardar, tope),
        ("eliminar evento", eliminar, tope),
        (
            "eliminar tecnico con eventos",
            medir(|| {
                let _ = tecnicos::eliminar(conexion, 1);
            }),
            tope,
        ),
        (
            "eliminar cancha con eventos",
            medir(|| {
                let _ = canchas::eliminar(conexion, 1);
            }),
            tope,
        ),
        (
            "eliminar categoria con eventos",
            medir(|| {
                let _ = categorias::eliminar(conexion, 1);
            }),
            tope,
        ),
    ]
}

fn tiempo_de_abrir(archivo: &ArchivoTemporal) -> Duration {
    let inicio = Instant::now();
    let conexion = base_datos::abrir(&archivo.0).unwrap();
    let transcurrido = inicio.elapsed();
    drop(conexion);
    transcurrido
}

#[test]
#[ignore = "banco de carga: se corre a demanda con --ignored"]
fn carga_volumen_mediano() {
    let archivo = ArchivoTemporal(
        std::env::temp_dir().join(format!("abc-carga-{}.sqlite", std::process::id())),
    );
    let anterior = base_datos::abrir_hasta(&archivo.0, MIGRACIONES_PREVIAS).unwrap();
    crear_datos(&anterior);
    drop(anterior);

    let mut resultados = vec![
        (
            "abrir la app (migracion pendiente)",
            tiempo_de_abrir(&archivo),
            PRESUPUESTO_ARRANQUE,
        ),
        (
            "abrir la app (ya migrada)",
            tiempo_de_abrir(&archivo),
            PRESUPUESTO_ARRANQUE,
        ),
    ];
    let conexion = base_datos::abrir(&archivo.0).unwrap();
    resultados.extend(medir_lecturas(&conexion));
    resultados.extend(medir_escrituras(&conexion));
    for (nombre, tiempo, presupuesto) in &resultados {
        println!("{nombre:<40} {tiempo:>10.2?}  (presupuesto {presupuesto:?})");
    }
    let excedidos: Vec<String> = resultados
        .iter()
        .filter(|(_, tiempo, presupuesto)| tiempo > presupuesto)
        .map(|(nombre, tiempo, _)| format!("{nombre}: {tiempo:?}"))
        .collect();
    assert!(excedidos.is_empty(), "fuera de presupuesto: {excedidos:?}");
}
