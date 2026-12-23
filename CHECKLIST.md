# ABC Desktop — Checklist del proyecto

App de escritorio para Windows 11 Home para programar entrenamientos/partidos (canchas, categorías, técnicos) y exportar la programación a PDF. Uso personal, siempre en el mismo PC, **sin internet, sin dominio, sin servidor**. Equipo del usuario final con poco hardware: prioridad a que sea liviana.

Origen de la lógica: proyecto Laravel `../ABC` (solo referencia; se empieza con datos desde cero).

Estado: `[ ]` pendiente · `[x]` hecho. Las herramientas son **propuestas**, se confirman antes de cada módulo.

## Metas no funcionales

- [ ] Funciona 100% offline: ningún CDN ni fuente externa, todo empaquetado. Única consulta a internet: el botón «Buscar actualizaciones» (decisión del 22/12/2026).
- [ ] Instalador único `.exe`/`.msi`; se abre con ícono de escritorio, sin comandos.
- [ ] Ligera: instalador < ~15 MB y RAM en reposo < 120 MB de memoria privada (columna "Memoria" del Administrador de tareas) sumando `abc-desktop.exe` y todos sus `msedgewebview2.exe` (7 procesos). Medido el 19/12/2026 con el release: 88 MB en Inicio y 101 MB con Programación abierta. Margen aceptado: hasta 120 MB. El "conjunto de trabajo" suma 355–393 MB porque cuenta varias veces la memoria compartida; no es la cifra de la meta.
- [ ] Datos locales en `AppData` (sobreviven a reinstalar/actualizar la app).
- [ ] Interfaz en español, legible (letra grande, botones claros) para uso sin soporte técnico.

## Stack propuesto

| Capa | Herramienta | Por qué |
|---|---|---|
| Shell de escritorio | **Tauri 2** | Instalador pequeño, usa WebView2 (ya incluido en Windows 11) |
| Backend | **Rust** (comandos Tauri) | Reemplaza los controladores de Laravel |
| Base de datos | **SQLite** con `rusqlite` (+ migraciones propias en SQL) | Archivo local, sin servidor |
| Interfaz | **HTML + TypeScript sin framework** + **Vite** | Mínimo peso; el CRUD no justifica React/Vue |
| Estilos | **Tailwind CSS 4** | Ya usado en el proyecto actual |
| Alertas/diálogos | **`<dialog>` nativo** | Decidido: cero dependencias; sin jQuery ni Select2 |
| PDF | **Impresión a PDF desde la ventana** | Decidido: simple y liviano |
| Empaquetado | `tauri build` (NSIS) | Instalador `.exe` |

Entorno de desarrollo detectado: Rust 1.100.1, Node 26.13.1, npm 12.2.3, WebView2 159 y Visual Studio Installer presentes. Build Tools de C++ (VS 2022) y Windows SDK 10.0.26100 confirmados: se puede compilar.

## Módulos

### 0. Base del proyecto
- [x] Crear esqueleto Tauri 2 + Vite + TypeScript + Tailwind
- [x] Layout general con menú lateral (Inicio, Técnicos, Canchas, Categorías, Programación, Respaldo)
- [x] Capa de acceso a SQLite y sistema de migraciones al arrancar
- [x] Manejo de errores uniforme (Rust → mensaje en español en pantalla)
- [x] Verificar que no queda ninguna petición de red (CSP estricta sin orígenes externos)

### 1. Técnicos
Función: administrar el personal técnico.
- [x] Listar con contadores (total / activos / inactivos)
- [x] Crear, editar, eliminar
- [x] Campos: nombre (máx 100), cargo (lista), ¿tiene vehículo? (sí/no), estado activo/inactivo
- [x] Validación y mensajes en español
- [x] Eliminar solo si no tiene programaciones/categorías; si las tiene, impedir y sugerir marcar inactivo
- Herramientas: tabla `tecnicos`, comandos Rust `tecnicos_*`, vista TS

### 2. Canchas
Función: administrar las sedes/canchas.
- [x] Listar, crear, editar, eliminar
- [x] Campos: nombre (máx 100), dirección (máx 150), ambos obligatorios. Sin estado.
- [x] Eliminar solo si no tiene programaciones
- Herramientas: tabla `canchas`, comandos Rust `canchas_*`

### 3. Categorías
Función: administrar categorías y su técnico principal.
- [x] Listar, crear, editar, eliminar
- [x] Campos: nombre (máx 100), prefijo (máx 10), técnico principal (obligatorio), estado
- [x] Selector de técnico (solo activos)
- [x] Eliminar solo si no tiene programaciones; si las tiene, impedir y sugerir inactivar
- Herramientas: tabla `categorias` con FK a `tecnicos`

### 4. Programación (módulo central)
Función: agendar eventos y verlos agrupados por cancha.
- [x] Vista por cancha, una semana a la vez (reemplazó al calendario de FullCalendar; ver Decisiones tomadas)
- [x] Crear evento: cancha, categoría, tipo (entreno, partido, físico, personalizado, reunión), fecha, hora inicio/fin, técnicos
- [x] Editar y eliminar evento (abriendo su tarjeta)
- [x] Validación: hora fin > hora inicio, al menos 1 técnico
- [x] detectar choque de cancha en el mismo horario → advertir y permitir guardar si el usuario confirma
- [x] detectar cruce de horario de un técnico → advertir y permitir
- [x] Sugerencia de técnicos: principal = el de la categoría; hasta 3 auxiliares que puedan llegar (reglas de márgenes por cancha, día y vehículo, ver Decisiones tomadas), priorizando quienes tienen vehículo
- [x] Eventos con técnicos asignados (tabla pivote `programacion_tecnico`)
- Herramientas: tablas `programaciones` + `programacion_tecnico`, FullCalendar, transacciones SQLite

### 5. Exportar PDF
Función: imprimir/guardar la programación de un rango de fechas, agrupada por cancha.
- [x] Selector de rango de fechas (fin ≥ inicio)
- [x] Contenido: por cancha, sus eventos con fecha, hora, categoría, tipo, técnico principal y auxiliares
- [x] Guardar el PDF en una carpeta elegida por el usuario
- Decidido: la hoja es HTML con `@media print` y WebView2 la guarda como PDF sin impresora, sin `genpdf` (ver Decisiones tomadas).

### 6. Inicio (dashboard)
Función: resumen rápido al abrir la app.
- [x] Programaciones de hoy (hora, cancha, categoría)
- [x] Contadores: técnicos activos, canchas, categorías
- [x] Accesos directos grandes a cada módulo

### 7. Respaldo y datos
Función: no perder la información si falla el PC.
- [x] Botón "Exportar respaldo" (copia del `.sqlite` a USB/carpeta)
- [x] Botón "Restaurar respaldo" con confirmación
- [x] Respaldo automático al cerrar la app (últimos 10, en `AppData`)

### 8. Instalación y entrega
- [x] Ícono y nombre de la app
- [x] Instalador NSIS con acceso directo en escritorio (casilla en la última página, marcada por defecto)
- [ ] Prueba en un Windows 11 Home limpio / equipo de bajo recurso
- [x] Manual de una página para el usuario final (`manual/Manual ABC.pdf`)
- [x] Procedimiento de actualización (reinstalar encima conserva los datos; en el manual; falta probarlo)
- Nota: sin firma digital Windows mostrará aviso SmartScreen la primera vez.

## Decisiones tomadas

- Nombre: **ABC**; ícono simple con las letras ABC.
- PDF: hoja HTML convertida con WebView2 (sin impresora); diálogos con `<dialog>` nativo.
- Inicio: programaciones de hoy + contadores + accesos directos.
- Choques de cancha y de técnico: advertir y permitir.
- Eliminar con programaciones asociadas: impedir y sugerir inactivar.
- Respaldo automático: últimos 10 al cerrar.
- Fechas en formato dd/mm/aaaa (supuesto, confirmar si no aplica).
- Orden del menú: el de este checklist (Programación después de Categorías), no el del prototipo.
- Identificador `com.abc.escritorio`: define la carpeta de datos en `AppData`; no cambiarlo después de entregar.
- Tailwind sin *preflight*: los estilos base son los de `kit.css`.
- `diseno/` no está en git, así que la app usa una copia: `src/estilos/kit.css`. Sus `rgb()` de diálogos pasaron a variables de `:root`.
- TypeScript 6.0.3 (no 7): `typescript-eslint` aún no admite la 7. `skipLibCheck` para no revisar tipos de terceros.
- Mantenimiento: sin calendario obligatorio; revisión anual (`cargo audit`, `npm audit`) o ante un error.
- Ícono provisional; el definitivo es de la fase 8.

- Técnicos: todo obligatorio. Cargo es una lista (Técnico, Auxiliar, Preparador físico, Coordinador). Del vehículo solo se guarda si lo tiene (sí/no): define el horario. Lista con los más nuevos primero.
- Técnicos: sin botón "Agregar" porque el formulario siempre está visible; al editar aparece "Cancelar", y al guardar el formulario queda en blanco.
- Kit (`diseno/kit.css`): contadores en tarjetas, lista en tarjeta con iniciales y sellos de estado, y opciones sí/no. El prototipo (`prototipo.js`) no se actualizó.
- PDF: se genera con `PrintToPdf` de WebView2, sin impresora ni ventana de impresión; vista previa en la app y diálogo de Windows para elegir la carpeta. Excepción a `unsafe` (ESTANDARES §3): solo `src-tauri/src/pdf.rs`, porque esa llamada es COM; el crate pasó de `forbid` a `deny(unsafe_code)`.
- Dependencias nuevas del PDF: `webview2-com` y `windows` (ya venían dentro de Tauri; se fijan para llamar a WebView2) y `tauri-plugin-dialog` (diálogo «Guardar como»; arrastra `tauri-plugin-fs` y `rfd`, sin permisos en la ventana: solo se usa desde Rust).
- Respaldo: la copia es `VACUUM INTO` (consistente con la base abierta); restaurar valida extensión, cabecera SQLite, `integrity_check`, que tenga las tablas de ABC y que no sea de una versión más nueva, guarda antes `antes-de-restaurar-*.sqlite` y usa la API de respaldo de SQLite (si falla no cambia nada). Nunca se escribe ni se restaura sobre la base en uso. Copias automáticas en `AppData\respaldos`, últimas 10 de cada tipo. Dependencia: la función `backup` de `rusqlite` (ya compilado).
- Entrega: versión 1.0.0, instalación por usuario (sin administrador), idioma español, sin WebView2 incluido (Windows 11 lo trae). Una sola ventana con `tauri-plugin-single-instance` (dependencia nueva; la segunda ejecución trae al frente la primera).
- Archivos: lista de los PDF guardados (tabla `archivos`, migración 007) con "Abrir" y "Ver carpeta". Se guarda la ruta porque la persona elige la carpeta; Rust busca la ruta por id y abre con `explorer.exe`, sin permisos de `shell` ni `opener`. Si el archivo ya no está, se marca "No está en su carpeta".
- Inicio: programaciones de hoy, contadores (técnicos y categorías activas, canchas) y accesos grandes; usa los listados que ya existían, sin comandos nuevos.
- La web mostraba además ID y fecha de registro; no se guardan ni se muestran.
- `kit.css` (copia de la app): la fila elegida conserva el contraste al pasar el ratón.

- Canchas: sin estado (decisión del usuario). Los límites son los del prototipo; la web admitía 255.
- Las pantallas de lista + formulario comparten `modulo.ts` y `ficha.ts`; cada módulo solo define sus campos y columnas.

- Categorías: si su técnico principal queda inactivo, la lista lo marca "(inactivo)" y para guardar cambios hay que elegir uno activo.

- Programación: se quitó el calendario (FullCalendar) porque a la persona usuaria no le servía. Ahora los eventos se agrupan por cancha, una semana a la vez (botones Semana anterior / Esta semana / Semana siguiente), con un cuadro Buscar (cancha, categoría o técnico, sin importar tildes) y una casilla para ver también las canchas sin eventos. Las canchas siempre se ven abiertas, pensando en 40 canchas y una persona mayor. Tope de 100 eventos en pantalla con aviso. Ya no se arrastran ni se estiran eventos: se abre la tarjeta y se edita. Choque de cancha: avisar y permitir.
- PDF: ya no es por día sino por cancha; cada cancha lleva su dirección con enlace a Maps y una fila por evento (fecha y hora, categoría y tipo, técnicos). Diseño aprobado en la maqueta `diseno/prueba-por-cancha.html`.
- Programación, sugeridos (pedido del 22/12/2026; reemplaza la ventana de ±3 h): el principal de la categoría va primero siempre; los auxiliares se eligen con vehículo primero y luego por nombre, hasta 3. Un auxiliar no se sugiere si se cruza con otro evento suyo ese día. Si su otro evento es en la misma cancha, se sugiere sin margen. Si es en otra cancha, entre semana solo con vehículo y con 1 h 30 min entre eventos (sin vehículo no se sugiere); en sábado, domingo y festivo, 2 h con vehículo y 4 h sin vehículo. Aplica a los eventos de antes y de después. Los festivos son los de Colombia (Ley Emiliani), calculados en `festivos.rs` sin internet. Supuestos a confirmar con el usuario: "hora y 30 minutos" = 90 min; un técnico sin vehículo que entre semana tiene un evento en otra cancha no se sugiere sin importar cuánto tiempo haya. Sin columna `estado`.
- Programación: no se incluyó arrastrar categorías desde una lista lateral, que tenía la web.
- Listas con búsqueda (Tom Select) donde la lista crece: técnico, categoría, cancha y técnicos del evento. Cargo, estado y tipo siguen como listas normales.
- Actualizaciones (pedido del 22/12/2026): botón en Inicio «Buscar actualizaciones»; solo usa internet al apretarlo. Consulta `releases/latest/download/latest.json` del repositorio público en GitHub, comprueba la firma con la llave propia (`pubkey` en `tauri.conf.json`), pide confirmación e instala en modo pasivo; Windows cierra la app y el instalador la vuelve a abrir. Los datos están en `AppData`, no se tocan. Pasos de publicación en `ACTUALIZAR.md`. El instalador sigue sin firma de Windows (SmartScreen).
- Dependencias retiradas: `@fullcalendar/*` (4 paquetes) y el plugin de Vite que le quitaba la fuente de íconos; `index.html` ya no necesita `<style data-fullcalendar>`.

- Rendimiento: sin modo WAL (no dejar archivos `-wal`/`-shm` en disco); las listas muestran máximo 100 filas y avisan el total, sin paginación; todos los comandos de Tauri son `async` para no congelar la ventana. Presupuestos con ~50.000 eventos: pantalla 300 ms, tecla 100 ms, guardar/eliminar 500 ms, abrir 3 s. Los índices son de la migración `006`.

## Dependencias y permisos (fase 0)

- `rusqlite` (`bundled`): SQLite incluido en el `.exe`. `serde`: enviar errores a la interfaz.
- `log` + `tauri-plugin-log`: log en disco con rotación (1 MB).
- `@tauri-apps/api`: llamar comandos de Rust. `vite`, `typescript`, `tailwindcss`: compilación. `vitest`, `eslint`, `typescript-eslint`, `prettier`: verificaciones.
- `tom-select`: escribir para buscar en listas largas (la opción nativa no filtra; no usa jQuery ni internet).
- Capabilities: solo `updater:allow-check` y `updater:allow-download-and-install` (botón «Buscar actualizaciones»).
- `tauri-plugin-updater` y `@tauri-apps/plugin-updater` (2.14.1) más `serde_json` (ya venía dentro de Tauri; el plugin lo exige para leer su configuración).

## Por decidir

- Fase 8: impedir dos ventanas de la app abiertas a la vez.
