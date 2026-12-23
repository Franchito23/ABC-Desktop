import { check, type Update } from '@tauri-apps/plugin-updater';
import { confirmar } from './dialogo';

const TIEMPO_BUSQUEDA_MS = 15_000;
const SIN_INTERNET =
  'No se pudo buscar actualizaciones. Revise que el equipo tenga internet e intente de nuevo.';
const NO_SE_INSTALO =
  'No se pudo instalar la actualización. Su información no se tocó. Intente de nuevo más tarde.';

async function instalar(nueva: Update, estado: HTMLElement): Promise<void> {
  let total = 0;
  let bajado = 0;
  estado.textContent = `Descargando la versión ${nueva.version}…`;
  await nueva.downloadAndInstall((evento) => {
    if (evento.event === 'Started') {
      total = evento.data.contentLength ?? 0;
    } else if (evento.event === 'Progress' && total) {
      bajado += evento.data.chunkLength;
      estado.textContent = `Descargando la versión ${nueva.version}… ${Math.round((bajado / total) * 100)} %`;
    } else if (evento.event === 'Finished') {
      estado.textContent = 'Instalando. ABC se cerrará un momento y volverá a abrirse.';
    }
  });
}

async function buscar(estado: HTMLElement): Promise<void> {
  estado.textContent = 'Buscando…';
  let nueva: Update | null;
  try {
    nueva = await check({ timeout: TIEMPO_BUSQUEDA_MS });
  } catch {
    estado.textContent = SIN_INTERNET;
    return;
  }
  if (!nueva) {
    estado.textContent = 'Ya tiene la última versión de ABC.';
    return;
  }
  estado.textContent = '';
  const quiere = await confirmar({
    pregunta: `Hay una versión nueva (${nueva.version})`,
    detalle: [
      'ABC la descargará e instalará. Se cerrará un momento y volverá a abrirse.',
      'Su información no se toca.',
    ],
    si: 'Sí, actualizar',
    no: 'Ahora no',
    esPeligro: false,
  });
  if (!quiere) {
    return;
  }
  try {
    await instalar(nueva, estado);
  } catch {
    estado.textContent = NO_SE_INSTALO;
  }
}

/** Es lo único que usa internet: solo al apretar el botón, nunca por su cuenta. */
export function conectarActualizacion(vista: Element): void {
  const boton = vista.querySelector<HTMLButtonElement>('#actualizar');
  const estado = vista.querySelector<HTMLElement>('#estado-actualizacion');
  if (!boton || !estado) {
    return;
  }
  boton.addEventListener('click', () => {
    boton.disabled = true;
    buscar(estado)
      .catch(() => {
        estado.textContent = SIN_INTERNET;
      })
      .finally(() => {
        boton.disabled = false;
      });
  });
}
