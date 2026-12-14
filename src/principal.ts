import { invoke } from '@tauri-apps/api/core';
import { mensajeDeError } from './errores';
import './estilos/app.css';
import { icono } from './iconos';
import { iniciarSelectorLetra } from './letra';
import { esSeccion, SECCIONES, seccionDe } from './secciones';

function mostrarSeccion(): void {
  const seccion = seccionDe(location.hash);
  document.querySelectorAll<HTMLAnchorElement>('.menu a').forEach((enlace) => {
    if (enlace.hash === `#${seccion}`) {
      enlace.setAttribute('aria-current', 'page');
    } else {
      enlace.removeAttribute('aria-current');
    }
  });

  const barra = document.createElement('div');
  barra.className = 'barra';
  const titulo = document.createElement('h1');
  titulo.textContent = SECCIONES[seccion];
  barra.append(titulo);

  const cuerpo = document.createElement('div');
  cuerpo.className = 'cuerpo';
  cuerpo.textContent = 'Esta sección todavía no está disponible.';

  document.querySelector('#vista')?.replaceChildren(barra, cuerpo);
}

async function comprobarBase(): Promise<void> {
  const estado = document.querySelector('#estado');
  if (!estado) {
    return;
  }
  try {
    await invoke('comprobar_base');
    estado.textContent = 'Listo.';
  } catch (error) {
    estado.textContent = mensajeDeError(error);
    estado.classList.add('error');
  }
}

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
