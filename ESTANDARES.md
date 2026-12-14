# ESTANDARES.md — Estándares de desarrollo de ABC Desktop

**Lectura obligatoria antes de escribir o modificar cualquier línea:** este archivo **y** la carpeta `diseno/` (`kit.css`, `prototipo.html`, `prototipo.js`). Van juntos: este archivo manda en el *código*; el diseño manda en lo *visual y de interacción*. Si dos reglas chocan, se detiene el trabajo y se pregunta; no se elige en silencio.

Cada regla es obligatoria salvo que aquí diga "preferible". Una excepción se justifica con un comentario `// excepción: <por qué>` en la misma línea.

## 1. Principios

1. Offline total: ningún recurso, fuente, script, imagen ni petición a internet, en desarrollo o en producción.
2. Ligera: antes de añadir una dependencia se prueba con lo que ya trae el lenguaje, el navegador o Tauri. Cada dependencia nueva se justifica en `CHECKLIST.md`.
3. Una sola forma de hacer cada cosa: se imita el código existente antes de inventar un patrón nuevo.
4. El usuario final no es técnico: todo mensaje visible va en español, claro, sin códigos ni términos internos.
5. Los datos del usuario nunca se pierden en silencio: toda operación que borre o sobrescriba pide confirmación y falla sin dañar nada.

## 2. Estructura y nombres

- Idioma: **el dominio va en español** (`tecnicos`, `canchas`, `programacion`, `hora_inicio`), igual que en la base de datos y el prototipo. Los términos técnicos generales van como en el lenguaje (`Result`, `Option`, `fetch`). Los comentarios van en español.
- Sin tildes ni `ñ` en identificadores, tablas, columnas ni nombres de archivo (`categorias`, `descripcion`, `anio`). Sí en textos visibles.
- Rust: `snake_case` funciones/variables/módulos, `PascalCase` tipos, `SCREAMING_SNAKE_CASE` constantes.
- TypeScript: `camelCase` funciones/variables, `PascalCase` tipos/interfaces, `SCREAMING_SNAKE_CASE` constantes, archivos en `kebab-case.ts`.
- SQL y CSS: `snake_case` en SQL; clases CSS en `kebab-case` en español, como en `kit.css` (`.barra`, `.cuerpo`, `.lista`).
- Nombres que dicen qué es: prohibidos `data`, `tmp`, `x`, `obj`, `item`, `res` salvo índices de bucle cortos (`i`) y la lambda de una línea. Booleanos con prefijo `es_`/`tiene_`/`hay_` (`esActivo`, `tieneVehiculo`).
- Una responsabilidad por archivo. Archivo > 300 líneas o función > 40 líneas se divide.
- Sin código muerto, sin código comentado, sin `TODO` sin dueño: lo pendiente va en `CHECKLIST.md`.

## 3. Declaración de variables y tipos

**Todos los lenguajes**
- Se declara cerca de donde se usa, una variable por línea, con el alcance más pequeño posible.
- Inmutable por defecto. Mutable solo si de verdad cambia.
- Sin números ni textos "mágicos": van a una constante con nombre (`MARGEN_TECNICO_MINUTOS = 180`). Excepción: `0`, `1`, `-1` evidentes.
- Sin variables globales mutables.

**Rust**
- `let` inmutable; `let mut` solo cuando haga falta.
- Firmas de funciones y structs con tipos explícitos; los locales pueden inferirse.
- Prohibido `unwrap()`, `expect()`, `panic!`, `unreachable!` e indexado directo (`v[i]`) en código de producción: se usa `?`, `match` o `get()`. Permitidos solo en tests.
- Prohibido `unsafe` y `static mut`.
- `#![forbid(unsafe_code)]` en el crate. `cargo clippy -- -D warnings` y `cargo fmt` sin diferencias antes de cada commit.
- Errores con un enum propio (`ErrorApp`) que implemente `Display` en español y `Serialize`; los detalles técnicos van al log, no a la pantalla.

**TypeScript**
- `"strict": true`, `noUncheckedIndexedAccess`, `noImplicitAny`. Prohibido `any` y `as` para esquivar el compilador (preferible `unknown` + comprobación).
- `const` por defecto; `let` solo si se reasigna; **prohibido `var`**.
- Tipos explícitos en parámetros y retornos de toda función exportada; los de los comandos Tauri se declaran una sola vez en un `tipos.ts` espejo de los structs Rust.
- `===` siempre; nunca `==`. Sin `null` y `undefined` mezclados: `null` para "no hay valor" en datos que vienen de la base.
- Módulos ES (`import`/`export`), sin `<script>` global ni variables en `window`. (El prototipo usa script global solo por ser prototipo.)
- `eslint` y `prettier` sin errores antes de cada commit.

**SQL**
- Tablas y columnas en `snake_case`, plural en tablas (`tecnicos`), `id INTEGER PRIMARY KEY`.
- Toda columna con `NOT NULL` salvo que `NULL` signifique algo; `CHECK` para enumeraciones (`tipo_encuentro IN (...)`) y para `estado IN (0,1)`.
- Llaves foráneas declaradas siempre, con `PRAGMA foreign_keys = ON` en cada conexión. Borrado: `ON DELETE RESTRICT` (ver regla de eliminación en §6).

## 4. Formato

- Indentación: 4 espacios en Rust; 2 en TypeScript, CSS, HTML y SQL. Sin tabuladores. Fin de línea LF. Codificación UTF-8 sin BOM.
- Línea ≤ 100 caracteres (Rust), ≤ 100 (resto). Una sentencia por línea. Llaves siempre, incluso en `if` de una línea.
- Comillas simples en TypeScript, dobles en HTML/Rust/JSON. `;` siempre en TypeScript.
- Un archivo termina con una línea en blanco. Sin espacios al final.
- Comentarios: solo el *porqué* que el código no muestra, en una línea. Nada de comentar lo obvio.
- Formato automático: `cargo fmt`, `prettier`. Si el formateador y esta guía discrepan, gana el formateador.

## 5. Seguridad (mínimos no negociables)

**Tauri**
- `tauri.conf.json` con **CSP estricta**: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost`. Sin `unsafe-inline` ni `unsafe-eval`, sin orígenes externos. Esto obliga a que no haya `<script>`, `onclick=` ni `style=` inline.
- Capabilities: solo los permisos estrictamente usados, por ventana. Prohibido `fs:default` amplio, `shell`, `http`, `opener` abierto y `core:default` si basta con menos. Todo permiso nuevo se anota y justifica en `CHECKLIST.md`.
- Una sola ventana; sin `withGlobalTauri`; sin devtools en el build de producción.
- Ningún servidor local ni puerto abierto.

**Entradas y datos**
- **Toda validación se repite en Rust.** La del frontend es solo comodidad; Rust no confía en ella: longitudes, rangos, formatos de fecha (`AAAA-MM-DD`) y hora (`HH:MM`), valores de enumeraciones, existencia de ids.
- SQL **siempre con parámetros** (`?1`, `params![]`). Prohibido construir SQL con `format!` o concatenación, también para nombres de columna (se eligen de una lista fija).
- Varias escrituras relacionadas van en **una transacción**; si algo falla se revierte todo.
- Texto del usuario nunca se inserta con `innerHTML` sin escapar. Preferible `textContent`/`createElement`; si se arma HTML, todo dato pasa por la función `esc` del prototipo.
- Rutas de archivos (respaldo/restauración) las elige el usuario con el diálogo del sistema; Rust valida extensión `.sqlite`, que sea un archivo normal, y antes de restaurar comprueba la cabecera SQLite y `PRAGMA integrity_check`. Nunca se arma una ruta con texto del usuario.
- Restaurar siempre hace primero una copia de seguridad de la base actual.

**Secretos y privacidad**
- No hay claves, tokens ni telemetría en el código. Ningún dato sale del equipo.
- El log no registra nombres ni datos personales, solo operación y código de error. Los logs rotan y no crecen sin límite.

**Dependencias**
- Versiones fijadas (`Cargo.lock`, `package-lock.json` en el repo). Solo paquetes mantenidos y muy usados.
- Antes de un lanzamiento: `cargo audit` y `npm audit --omit=dev` sin vulnerabilidades altas o críticas.
- Build de producción: `cargo build --release` con `panic = "abort"`, `lto`, `strip` (también reduce el tamaño).

## 6. Reglas de negocio y datos

- Fechas guardadas como texto `AAAA-MM-DD`; horas como `HH:MM` de 24 h. Se **muestran** en formato local de Colombia: `dd/mm/aaaa` y hora de 12 h con `a. m.`/`p. m.` (ver `hora()` y `fecha()` del prototipo). Las fechas se tratan en UTC puro para que la zona horaria no corra el día.
- `estado`: `1` activo, `0` inactivo; en Rust un `bool`, en la interfaz "Activo"/"Inactivo".
- **Eliminar**: se permite solo si el registro no tiene dependientes. Si los tiene, se impide con un mensaje que explica por qué y ofrece marcarlo inactivo. Nunca borrado en cascada.
- Choques (cancha o técnico en el mismo horario): **avisar y permitir** con confirmación explícita. El rango choca si `inicio_a < fin_b && inicio_b < fin_a` (horas seguidas no chocan).
- Migraciones: archivos SQL numerados e inmutables en `migraciones/`; la versión se guarda en `PRAGMA user_version`. Nunca se edita una migración ya publicada: se crea otra nueva. Cada migración corre en una transacción.
- Respaldo automático al cerrar: últimos 10, rotando los más antiguos.

## 7. Errores

- Rust devuelve `Result<T, ErrorApp>`; nunca falla en silencio ni con `panic`.
- El frontend muestra siempre un mensaje en español en un `<dialog>` o en la barra de estado; jamás deja una pantalla vacía o un botón sin respuesta.
- Mensaje al usuario = qué pasó + qué puede hacer. Sin rutas internas, SQL ni trazas.
- Toda llamada a un comando Tauri va dentro de `try/catch`; ninguna promesa queda sin manejar.

## 8. Interfaz (código; lo visual está en `diseno/`)

- **Fuente de verdad visual: `diseno/kit.css` y `diseno/prototipo.*`.** No se inventan colores, tamaños, espacios, botones ni patrones que no estén ahí; si falta algo, se agrega primero al kit y luego se usa.
- Colores solo mediante las variables CSS de `:root` (azules, naranjas y blancos). Prohibido `#hex`, `rgb()` o nombres de color sueltos fuera de `:root`.
- Tamaños en `rem`/`em` (nunca `px` para texto) para que funcione el selector de tamaño de letra (normal, grande, muy grande). La preferencia se guarda localmente y se restaura al abrir.
- Objetivos táctiles/clic de al menos `2.75rem` de alto. Foco visible siempre (`:focus-visible`). Todo se puede usar con teclado.
- Diálogos con `<dialog>` nativo; sin `alert`, `confirm` ni `prompt`.
- Íconos SVG propios del kit, **siempre acompañados de una palabra**; el SVG lleva `aria-hidden="true"`.
- HTML semántico (`nav`, `main`, `table` con `th`), `lang="es"`, etiquetas `label` enlazadas a cada campo, `role="status"` para avisos.
- Sin fuentes externas: se usa la fuente del sistema (`Segoe UI`).
- Estados que siempre se contemplan: vacío (sin registros), cargando, error y confirmación.

## 9. Pruebas y verificación

- Lo que tiene regla de negocio lleva prueba automática: choques de horario, sugerencia de técnicos, validaciones, eliminación con dependientes, migraciones y restauración. Rust: `#[cfg(test)]` junto al código. TypeScript: pruebas del módulo con `vitest` si se añade, o `console.assert` autocomprobables como en el prototipo para lo trivial.
- Las pruebas de base de datos usan SQLite en memoria; nunca la base real.
- Antes de cada commit: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, `eslint`, `tsc --noEmit`.
- Antes de entregar un instalador: probar en una instalación limpia de Windows 11, **sin internet**, y revisar que no haya peticiones de red.

## 10. Git y entrega

- Un commit = un cambio con un solo propósito, mensaje en español en imperativo (`Agregar módulo de técnicos`).
- Los commits **no llevan línea `Co-Authored-By`**.
- Nunca se hace `git add -A` ni `git add .`: se agregan los archivos por nombre y se revisa `git status` antes.
- No se versionan: `target/`, `node_modules/`, bases `.sqlite`, respaldos, logs ni instaladores.
- Al terminar un módulo se marca en `CHECKLIST.md` y se documenta cualquier decisión nueva en su sección "Decisiones tomadas".
