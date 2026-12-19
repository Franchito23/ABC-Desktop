# ABC Desktop

Aplicación de escritorio para **programar entrenamientos y partidos** (canchas, categorías y técnicos) y **enviar el cronograma en PDF a los profesores**. Funciona en Windows 11, **sin internet**, en un equipo de pocos recursos.

Es un proyecto personal con dos propósitos:

- **Aprender Rust** construyendo algo completo: base de datos, comandos, pruebas, errores, empaquetado e instalador.
- **Ayudar a mi padre con su tarea principal**: organizar quién entrena en qué cancha y a qué hora, y avisarles a los profesores. Está pensada para alguien que no es técnico: letra grande, botones claros y todo en español.

| Inicio | Cronograma en PDF |
|---|---|
| ![Inicio](docs/capturas/inicio.png) | ![Cronograma](docs/capturas/cronograma.png) |

| Archivos | Respaldo |
|---|---|
| ![Archivos](docs/capturas/archivos.png) | ![Respaldo](docs/capturas/respaldo.png) |

> Las capturas usan datos de ejemplo.

## Qué hace

- **Técnicos, canchas y categorías**: listas con búsqueda, y cada categoría con su técnico principal.
- **Programación**: calendario de mes, semana y día; crear, mover y editar eventos arrastrando.
  - **Sugerencia de técnicos**: el principal de la categoría y hasta tres auxiliares libres, con prioridad a quienes tienen vehículo.
  - **Avisos de cruce**: si una cancha o un técnico ya está ocupado en ese horario, avisa y deja decidir.
  - **Técnicos ocupados**: al elegir técnicos se ve su cargo, si tienen vehículo y si ya están programados ese día.
- **PDF para los profesores**: eligen un rango de fechas, ven una vista previa y lo guardan **sin impresora**. Agrupa por día, cancha y horario, con un color por bloque, y la dirección de la cancha es un enlace a Google Maps.
- **Archivos**: lista de los PDF guardados, con abrir y ver carpeta.
- **Inicio**: las programaciones de hoy, contadores y accesos rápidos.
- **Respaldo**: copia manual a una USB, restauración validada y copia automática al cerrar (últimas 10).
- **Instalador de 1,85 MB**, una sola ventana abierta a la vez y 91 MB de memoria en uso.

## Herramientas

| Para qué | Qué se usó |
|---|---|
| Aplicación de escritorio | [Tauri 2](https://tauri.app) (Rust + WebView2) |
| Lógica y datos | **Rust**, SQLite con [`rusqlite`](https://github.com/rusqlite/rusqlite) (migraciones versionadas) |
| Interfaz | TypeScript sin framework, [Vite](https://vite.dev), [Tailwind CSS 4](https://tailwindcss.com) (solo tema y utilidades), CSS propio (`kit.css`) |
| Calendario y listas | [FullCalendar](https://fullcalendar.io) y [Tom Select](https://tom-select.js.org), empaquetados (sin CDN) |
| PDF | HTML con `@media print`, convertido con la función `PrintToPdf` de WebView2 |
| Instalador | NSIS, generado por Tauri |
| Plugins de Tauri | `log`, `dialog` y `single-instance` |
| Calidad | `cargo test`, `clippy`, `rustfmt`, `cargo audit`, Vitest, ESLint, Prettier, TypeScript estricto |

## Decisiones que quise aprender bien

- **Offline total**: ninguna petición a internet, ni fuentes ni CDN, con una CSP estricta.
- **La validación vive en Rust**: la interfaz solo ayuda; todo se vuelve a comprobar en el backend. SQL siempre con parámetros y las escrituras relacionadas en una transacción.
- **Errores con un enum propio** (`ErrorApp`): el usuario ve un mensaje en español y los detalles técnicos van al registro.
- **Rendimiento con 10 años de datos**: índices y pruebas que fallan si una consulta recorre una tabla completa; los comandos corren fuera del hilo principal.
- **`unsafe` aislado**: solo existe en `src-tauri/src/pdf.rs`, para llamar a WebView2; el resto del programa lo tiene prohibido (`deny(unsafe_code)`).
- **Respaldo seguro**: la copia usa `VACUUM INTO`, restaurar valida el archivo y guarda antes una copia de lo actual, y nunca se escribe sobre la base en uso.
- **Pruebas donde hay reglas de negocio**: choques de horario, sugerencia, validaciones, migraciones, agrupación del cronograma y respaldo.

## Estructura

```
src/                 Interfaz en TypeScript (una pantalla o responsabilidad por archivo)
src/estilos/         kit.css: colores, tamaños y componentes
src-tauri/src/       Rust: comandos, base de datos, sugerencia, choques, PDF y respaldo
src-tauri/migraciones/   Cambios de la base, numerados e inmutables
manual/              Manual de una página para el usuario final
docs/capturas/       Imágenes de este README
CHECKLIST.md         Módulos y decisiones tomadas
PENDIENTE.md         Estado del trabajo y qué sigue
```

## Cómo ejecutarlo

Requisitos: Windows 11, [Node.js](https://nodejs.org), [Rust](https://rustup.rs) y las [herramientas de compilación de Tauri para Windows](https://tauri.app/start/prerequisites/).

```bash
npm install
npm run tauri dev                   # abre la aplicación en desarrollo
npm run tauri build                 # genera el instalador NSIS en src-tauri/target/release/bundle/nsis

npm test                            # pruebas de la interfaz
cd src-tauri && cargo test          # pruebas de Rust
npm run lint && npm run typecheck   # formato y tipos
```

Los datos se guardan en `%APPDATA%\com.abc.escritorio`, fuera de la carpeta del programa, así que reinstalar no los borra.

## Licencia

[MIT](LICENSE): puedes usar y adaptar el código, conservando el aviso de autoría.
