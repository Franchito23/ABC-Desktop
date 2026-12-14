# ABC Desktop — Dónde vamos

Última actualización: 13/12/2026. El detalle de módulos y decisiones está en `CHECKLIST.md`.

## Hecho

| Fase | Qué quedó | Estado |
|---|---|---|
| 0 | Base: Tauri 2, SQLite con migraciones, CSP estricta | aprobada |
| 1 | Técnicos | aprobada |
| 2 | Canchas (solo nombre y dirección, sin estado) | aprobada |
| 3 | Categorías | aprobada |
| 4 | Programación: calendario mes/semana/día, arrastrar, sugerencia, avisos de cruce, listas con búsqueda, cargo visible al elegir técnicos | **en auditoría, falta la aprobación** |

Último cambio de código: commit `40d87f6`. Verificaciones: TypeScript 13/13, Rust 22/22, `npm audit --omit=dev` sin vulnerabilidades.

## Al retomar

1. **Actualizar el ejecutable.** El de `src-tauri\target\release\abc-desktop.exe` todavía no muestra el cargo. Con la app cerrada: `npm run tauri build -- --no-bundle`.
2. **Preguntar cómo salió la auditoría** de la fase 4 y corregir lo que aparezca.
3. **Datos de prueba** en la base real (marcados "(prueba)": 10 técnicos, 3 canchas, 5 categorías, 16 eventos). Quitarlos antes de cargar datos reales.
   - Copia previa: `%APPDATA%\com.abc.escritorio\respaldo-antes-de-pruebas.sqlite` (tenía 3 técnicos, 1 cancha y 1 categoría propios del usuario).
   - Restaurar la copia borra todo lo registrado después. Alternativa: borrar solo lo marcado "(prueba)", empezando por los eventos. Preguntar cuál prefiere.
4. Con la fase 4 aprobada, empezar la fase 5. No antes.

## Por hacer

- **Fase 5 — PDF:** rango de fechas (fin ≥ inicio), agrupado por día; hora, cancha, categoría, tipo, técnico principal y auxiliares. Por impresión desde la ventana (`@media print`), sin librería de PDF.
- **Fase 6 — Inicio:** programaciones de hoy, contadores y accesos directos grandes.
- **Fase 7 — Respaldo:** manual, restauración validada con confirmación y automático al cerrar (últimos 10).
- **Fase 8 — Entrega:** ícono ABC, instalador NSIS, impedir dos ventanas a la vez, prueba sin internet en un Windows 11 limpio, manual de una página.

## Sin probar

- Estirar un evento para cambiar su duración (mover sí se probó).
- Ratón y teclado reales: los recorridos usan clics y arrastre simulados.
- La app con la red apagada.
- `cargo audit`: no está instalado; es obligatorio antes de la fase 8.

## A tener en cuenta

- La sugerencia descarta a quien tenga un evento a menos de 3 horas: con pocos técnicos propone menos de tres auxiliares.
- En letra "Muy grande" el calendario muestra pocas horas y los formularios obligan a desplazarse.
- No se incluyó arrastrar categorías desde una lista lateral (la web lo tenía).
- `diseno/` no está en git. Los estilos nuevos están en `diseno/kit.css` y en su copia `src/estilos/kit.css`; `prototipo.js` no se actualizó.

## Cómo trabajamos

- Una fase a la vez; al terminar, detenerse y esperar aprobación.
- Al cerrar fase: verificaciones de `ESTANDARES.md` §9 con su resultado real, probar con `npm run tauri dev`, marcar `CHECKLIST.md`, commit en español **sin** línea Co-Authored-By y agregando archivos por nombre.
- Preferencias del usuario: listas para elegir en vez de escribir (con búsqueda si son largas), sin botones innecesarios, contadores visuales; la pantalla Técnicos es el modelo.
- Proyecto web original: `../ABC`, solo consulta.
- Para probar sin tocar los datos reales: compilar con un archivo de configuración que cambie `identifier` (por ejemplo `com.abc.pruebas`). Los guiones de recorrido eran temporales y no están en el repositorio.
