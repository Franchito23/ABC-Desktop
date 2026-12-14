import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

// FullCalendar incrusta una fuente de íconos que la CSP bloquea y que no se usa (van con palabras).
const sinFuenteDeIconos: Plugin = {
  name: 'sin-fuente-de-iconos',
  apply: 'build',
  transform: (codigo, id) =>
    id.includes('@fullcalendar/core') ? codigo.replace(/@font-face\{[^}]*\}/g, '') : null,
};

export default defineConfig({
  plugins: [tailwindcss(), sinFuenteDeIconos],
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ['**/src-tauri/**'] } },
});
