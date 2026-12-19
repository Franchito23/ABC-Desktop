# ABC Desktop — Dónde vamos

Última actualización: 19/12/2026. El detalle de módulos y decisiones está en `CHECKLIST.md`.

## Hecho

| Fase | Qué quedó | Estado |
|---|---|---|
| 0 a 3 | Base, Técnicos, Canchas, Categorías | aprobadas |
| 4 | Programación (calendario, sugerencia, cruces, técnicos con cargo, vehículo y otro encuentro del día) | aprobada |
| 5 | PDF: cronograma por día, cancha y horario con colores, vista previa y guardado directo con WebView2 (sin impresora) | construida, **falta probarla en la app** |
| 6 | Inicio: hoy, contadores, accesos | construida |
| — | Archivos: lista de PDF guardados con Abrir y Ver carpeta | construida |
| 7 | Respaldo: guardar copia, restaurar (validada, con copia previa), automática al cerrar (últimas 10) | construida, **falta probar restaurar en la app** |
| 8 | Ícono ABC, instalador NSIS (1,85 MB), una sola ventana, manual de una página, versión 1.0.0 | construida, **falta la prueba en un Windows limpio** |

Verificaciones del 19/12/2026: Rust 43/43, Vitest 23/23, clippy, fmt, eslint y prettier limpios, `cargo audit` y `npm audit --omit=dev` sin vulnerabilidades. Memoria privada de la app abierta en Inicio: 91 MB (meta < 120 MB).

## Al retomar

1. **Probar en la app** (`npm run tauri dev` o el instalador): Exportar PDF → vista previa → Guardar PDF (carpeta, enlaces de Maps, colores, sin encabezado del navegador); Archivos → Abrir y Ver carpeta; Respaldo → guardar copia, restaurar una copia y volver con "Volver a esta".
2. **Prueba en un Windows 11 Home limpio, sin internet**, instalando `src-tauri\target\release\bundle\nsis\ABC_1.0.0_x64-setup.exe`. Revisar: acceso directo en el escritorio (casilla de la última página del instalador, marcada por defecto), que abra sin internet y que reinstalar encima conserve los datos.
3. **Datos de prueba** en la base real (marcados "(prueba)": 10 técnicos, 3 canchas, 5 categorías, 16 eventos). Quitarlos antes de cargar datos reales; con Respaldo → Guardar una copia primero.
   - Copia previa: `%APPDATA%\com.abc.escritorio\respaldo-antes-de-pruebas.sqlite` (tenía 3 técnicos, 1 cancha y 1 categoría propios del usuario).
   - Restaurarla borra todo lo registrado después. Alternativa: borrar solo lo marcado "(prueba)", empezando por los eventos.

## Cambio `evitar-congelamientos-por-volumen` (rendimiento con 10 años de datos)

Hecho: banco de carga (`carga.rs`), migración `006` con índices y pruebas de plan de consulta, comandos `async`, tope de 100 filas en listas, reglas nuevas en `ESTANDARES.md`. Falta que Frank lo apruebe y archivarlo (`openspec archive`).
- **Pendiente 5.2:** comprobar a mano que escribir en Buscar responde en < 100 ms con 100 filas (`npm run tauri dev`, herramientas del navegador, CPU 4× más lenta).
- **Pendiente fase 8:** tiempo de guardado en un HDD real y sin internet.
- La base real (`com.abc.escritorio`) todavía está en la versión 5: la `006` se aplica sola la primera vez que se abra el ejecutable nuevo. Copia previa: `respaldo-antes-de-006.sqlite` en esa carpeta. La carpeta `com.abc.pruebas` es de prueba y se puede borrar.

## Sin probar

- Estirar un evento para cambiar su duración (mover sí se probó).
- Ratón y teclado reales: los recorridos usan clics y arrastre simulados.
- La app con la red apagada y el instalador en un equipo limpio.
- El diálogo de Windows de guardar y abrir (el PDF, la copia y restaurar): solo se probó la lógica en pruebas automáticas.

## A tener en cuenta

- La sugerencia descarta a quien tenga un evento a menos de 3 horas: con pocos técnicos propone menos de tres auxiliares.
- En letra "Muy grande" el calendario muestra pocas horas y los formularios obligan a desplazarse.
- No se incluyó arrastrar categorías desde una lista lateral (la web lo tenía).
- `diseno/` no está en git. Los estilos nuevos están en `diseno/kit.css` y en su copia `src/estilos/kit.css`; `prototipo.js` no se actualizó.
- El instalador no está firmado: Windows mostrará el aviso SmartScreen la primera vez ("Más información" → "Ejecutar de todas formas").
- WebView2 no se incluye en el instalador (`webviewInstallMode: skip`): Windows 11 ya lo trae. Incluirlo costaría ~170 MB.
- `cargo audit` avisa de 3 paquetes sin mantenimiento (`zbus_names`, `zvariant`, `zvariant_derive`): son de Linux, no se compilan en Windows.
- Mantenimiento: revisión anual de `cargo audit` y `npm audit --omit=dev`.

## Cómo trabajamos

- Una fase a la vez; al terminar, detenerse y esperar aprobación.
- Al cerrar fase: verificaciones de `ESTANDARES.md` §9 con su resultado real, probar con `npm run tauri dev`, marcar `CHECKLIST.md`, commit en español **sin** línea Co-Authored-By y agregando archivos por nombre.
- Preferencias del usuario: listas para elegir en vez de escribir (con búsqueda si son largas), sin botones innecesarios, contadores visuales; la pantalla Técnicos es el modelo.
- Proyecto web original: `../ABC`, solo consulta.
- Para probar sin tocar los datos reales: compilar con un archivo de configuración que cambie `identifier` (por ejemplo `com.abc.pruebas`). Los guiones de recorrido eran temporales y no están en el repositorio.
