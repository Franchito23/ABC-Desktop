import { invoke } from '@tauri-apps/api/core';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import './estilos/app.css';
import { icono } from './iconos';
import { iniciarSelectorLetra } from './letra';
import { esSeccion, SECCIONES, seccionDe } from './secciones';
import { mostrarTecnicos } from './tecnicos';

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
  if (seccion === 'tecnicos') {
    mostrarTecnicos(vista);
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
    avisar('Listo.');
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
