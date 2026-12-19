import { invoke } from '@tauri-apps/api/core';
import { mostrarArchivos } from './archivos';
import { mostrarCanchas } from './canchas';
import { mostrarCategorias } from './categorias';
import { mensajeDeError } from './errores';
import { avisar, AVISO_PENDIENTE } from './estado';
import './estilos/app.css';
import { mostrarInicio } from './inicio';
import { icono } from './iconos';
import { iniciarSelectorLetra } from './letra';
import { mostrarProgramacion } from './programacion';
import { mostrarRespaldo } from './respaldo';
import { esSeccion, SECCIONES, seccionDe, type Seccion } from './secciones';
import { mostrarTecnicos } from './tecnicos';

const PANTALLAS: Partial<Record<Seccion, (vista: Element) => void>> = {
  inicio: mostrarInicio,
  archivos: mostrarArchivos,
  respaldo: mostrarRespaldo,
  tecnicos: mostrarTecnicos,
  canchas: mostrarCanchas,
  categorias: mostrarCategorias,
  programacion: mostrarProgramacion,
};

function mostrarSeccion(): void {
  const seccion = seccionDe(location.hash);
  document.querySelectorAll<HTMLAnchorElement>('.menu a').forEach((enlace) => {
    if (enlace.hash === `#${seccion}`) {
      enlace.setAttribute('aria-current', 'page');
    } else {
      enlace.removeAttribute('aria-current');
    }
  });

  const vista = document.querySelector('#vista');
  if (!vista) {
    return;
  }
  const pantalla = PANTALLAS[seccion];
  if (pantalla) {
    pantalla(vista);
    return;
  }
  const barra = document.createElement('div');
  barra.className = 'barra';
  const titulo = document.createElement('h1');
  titulo.textContent = SECCIONES[seccion];
  barra.append(titulo);

  const cuerpo = document.createElement('div');
  cuerpo.className = 'cuerpo';
  cuerpo.textContent = 'Esta sección todavía no está disponible.';
  vista.replaceChildren(barra, cuerpo);
}

async function comprobarBase(): Promise<void> {
  try {
    await invoke('comprobar_base');
    avisar(sessionStorage.getItem(AVISO_PENDIENTE) ?? 'Listo.');
    sessionStorage.removeItem(AVISO_PENDIENTE);
  } catch (error) {
    avisar(mensajeDeError(error), true);
  }
}

// Ctrl+N: agregar en la sección abierta.
document.addEventListener('keydown', (evento) => {
  const hayDialogo = document.querySelector('dialog[open]') !== null;
  if (evento.ctrlKey && evento.key.toLowerCase() === 'n' && !hayDialogo) {
    evento.preventDefault();
    document.querySelector<HTMLButtonElement>('#nuevo')?.click();
  }
});
document.querySelectorAll<HTMLAnchorElement>('[data-ico]').forEach((enlace) => {
  const nombre = enlace.dataset.ico ?? '';
  if (esSeccion(nombre)) {
    enlace.insertAdjacentHTML('afterbegin', icono(nombre));
  }
});
iniciarSelectorLetra();
addEventListener('hashchange', mostrarSeccion);
mostrarSeccion();
void comprobarBase();
