# ABC Desktop — Checklist del proyecto

App de escritorio para Windows 11 Home para programar entrenamientos/partidos (canchas, categorías, técnicos) y exportar la programación a PDF. Uso personal, siempre en el mismo PC, **sin internet, sin dominio, sin servidor**. Equipo del usuario final con poco hardware: prioridad a que sea liviana.

Origen de la lógica: proyecto Laravel `../ABC` (solo referencia; se empieza con datos desde cero).

Estado: `[ ]` pendiente · `[x]` hecho. Las herramientas son **propuestas**, se confirman antes de cada módulo.

## Metas no funcionales

- [ ] Funciona 100% offline: ningún CDN ni fuente externa, todo empaquetado.
- [ ] Instalador único `.exe`/`.msi`; se abre con ícono de escritorio, sin comandos.
- [ ] Ligera: instalador < ~15 MB y RAM en reposo < ~120 MB.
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
| Calendario | **FullCalendar 6** (npm, local) | Ya usado en el proyecto actual |
| Alertas/diálogos | **SweetAlert2** (npm, local) o `<dialog>` nativo | A decidir; evitar jQuery y Select2 |
| PDF | A decidir: impresión a PDF desde la ventana vs. `genpdf` en Rust | Ver módulo PDF |
| Empaquetado | `tauri build` (NSIS) | Instalador `.exe` |

Entorno de desarrollo detectado: Rust 1.100.1, Node 26.13.1, npm 12.2.3, WebView2 159 y Visual Studio Installer presentes. Falta confirmar que estén las *Build Tools de C++* (`MSVC` + Windows SDK).

## Módulos

### 0. Base del proyecto
- [ ] Crear esqueleto Tauri 2 + Vite + TypeScript + Tailwind
- [ ] Layout general con menú lateral (Inicio, Técnicos, Canchas, Categorías, Programación, Respaldo)
- [ ] Capa de acceso a SQLite y sistema de migraciones al arrancar
- [ ] Manejo de errores uniforme (Rust → mensaje en español en pantalla)
- [ ] Verificar que no queda ninguna petición de red (CSP estricta sin orígenes externos)

### 1. Técnicos
Función: administrar el personal técnico.
- [ ] Listar con contadores (total / activos / inactivos)
- [ ] Crear, editar, eliminar
- [ ] Campos: nombre (máx 100), cargo (máx 50), vehículo (máx 50), estado activo/inactivo
- [ ] Validación y mensajes en español
- [ ] Impedir o advertir al eliminar un técnico con programaciones/categorías asociadas
- Herramientas: tabla `tecnicos`, comandos Rust `tecnicos_*`, vista TS

### 2. Canchas
Función: administrar las sedes/canchas.
- [ ] Listar, crear, editar, eliminar
- [ ] Campos: nombre, dirección
- [ ] Impedir o advertir al eliminar una cancha con programaciones
- Herramientas: tabla `canchas`, comandos Rust `canchas_*`

### 3. Categorías
Función: administrar categorías y su técnico principal.
- [ ] Listar, crear, editar, eliminar
- [ ] Campos: nombre, prefijo (máx 10), técnico principal (obligatorio), estado
- [ ] Selector de técnico (solo activos)
- Herramientas: tabla `categorias` con FK a `tecnicos`

### 4. Programación (módulo central)
Función: agendar eventos en un calendario.
- [ ] Calendario con vistas mes / semana / día (FullCalendar, local)
- [ ] Crear evento: cancha, categoría, tipo (entreno, partido, físico, personalizado, reunión), fecha, hora inicio/fin, técnicos
- [ ] Editar, eliminar y mover/redimensionar evento arrastrando
- [ ] Validación: hora fin > hora inicio, al menos 1 técnico
- [ ] **Nuevo:** detectar choque de cancha en el mismo horario (el sistema anterior no lo hacía)
- [ ] Sugerencia de técnicos: principal = el de la categoría; hasta 3 auxiliares libres (ventana ±3 h el mismo día), priorizando quienes tienen vehículo
- [ ] Eventos con técnicos asignados (tabla pivote `programacion_tecnico`)
- Herramientas: tablas `programaciones` + `programacion_tecnico`, FullCalendar, transacciones SQLite

### 5. Exportar PDF
Función: imprimir/guardar la programación de un rango de fechas, agrupada por día.
- [ ] Selector de rango de fechas (fin ≥ inicio)
- [ ] Contenido: hora, cancha, categoría, tipo, técnico principal, auxiliares
- [ ] Guardar el PDF en una carpeta elegida por el usuario
- [ ] **Decisión pendiente:** impresión desde la ventana (simple, ligera) vs. `genpdf` en Rust (más control, más trabajo)

### 6. Inicio (dashboard)
Función: resumen rápido al abrir la app.
- [ ] Programaciones de hoy y de los próximos días
- [ ] Accesos directos a los módulos
- [ ] (A definir con el usuario qué indicadores quiere ver; el anterior estaba vacío)

### 7. Respaldo y datos
Función: no perder la información si falla el PC.
- [ ] Botón "Exportar respaldo" (copia del `.sqlite` a USB/carpeta)
- [ ] Botón "Restaurar respaldo" con confirmación
- [ ] Respaldo automático al cerrar la app (últimos N, en `AppData`)

### 8. Instalación y entrega
- [ ] Ícono y nombre de la app
- [ ] Instalador NSIS con acceso directo en escritorio
- [ ] Prueba en un Windows 11 Home limpio / equipo de bajo recurso
- [ ] Manual de una página para el usuario final
- [ ] Procedimiento de actualización (reinstalar encima conserva los datos)
- Nota: sin firma digital Windows mostrará aviso SmartScreen la primera vez.

## Preguntas abiertas

- Nombre definitivo de la app e ícono.
- PDF: ¿impresión desde ventana o `genpdf`?
- Diálogos: ¿SweetAlert2 o `<dialog>` nativo?
- Dashboard: qué debe mostrar.
- ¿Se necesita un idioma/formato de fecha específico (dd/mm/aaaa)?
