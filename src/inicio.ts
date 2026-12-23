import { invoke } from '@tauri-apps/api/core';
import { conectarActualizacion } from './actualizacion';
import { crear } from './celdas';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { leerCatalogos } from './evento-opciones';
import { TIPOS } from './evento-plantilla';
import { ahoraLocal, diaSiguiente, fechaLarga, hora12 } from './fechas';
import { icono } from './iconos';
import { SECCIONES, type Seccion } from './secciones';
import type { Evento } from './tipos';

const ACCESOS: { seccion: Seccion; detalle: string }[] = [
  { seccion: 'programacion', detalle: 'Calendario y eventos' },
  { seccion: 'archivos', detalle: 'PDF guardados' },
  { seccion: 'tecnicos', detalle: 'Profesores y auxiliares' },
  { seccion: 'canchas', detalle: 'Lugares y direcciones' },
  { seccion: 'categorias', detalle: 'Grupos y su técnico' },
];

const CONTADORES = [
  { clase: 'tecnicos', nombre: 'Técnicos activos', dibujo: icono('tecnicos') },
  { clase: 'canchas', nombre: 'Canchas', dibujo: icono('canchas') },
  { clase: 'categorias', nombre: 'Categorías activas', dibujo: icono('categorias') },
];

const PLANTILLA = `<div class="barra"><h1>Inicio</h1><p class="fecha-hoy"></p></div>
  <ul class="contadores">${CONTADORES.map(
    (c) =>
      `<li class="contador ${c.clase}">${c.dibujo}<span><strong data-cuenta="${c.clase}">–</strong>${c.nombre}</span></li>`,
  ).join('')}</ul>
  <div class="cuerpo inicio">
    <section aria-labelledby="titulo-hoy">
      <h2 id="titulo-hoy">Hoy</h2>
      <ul class="hoy-lista"><li class="hoy-vacio">Cargando…</li></ul>
    </section>
    <section aria-labelledby="titulo-ir">
      <h2 id="titulo-ir">Ir a</h2>
      <nav class="accesos" aria-labelledby="titulo-ir">${ACCESOS.map(
        ({ seccion, detalle }) =>
          `<a class="acceso" href="#${seccion}">${icono(seccion)}<span><strong>${SECCIONES[seccion]}</strong>${detalle}</span></a>`,
      ).join('')}</nav>
    </section>
    <section aria-labelledby="titulo-actualizar">
      <h2 id="titulo-actualizar">Actualizaciones</h2>
      <p>ABC solo usa internet cuando usted aprieta este botón.</p>
      <div class="acciones-fila">
        <button type="button" class="b" id="actualizar">${icono('actualizar')}Buscar actualizaciones</button>
      </div>
      <p id="estado-actualizacion" role="status"></p>
    </section>
  </div>`;

function filaDeHoy(evento: Evento): HTMLElement {
  const fila = crear('li', 'hoy-fila', '');
  const horas = crear('div', 'hoy-hora', '');
  horas.append(crear('strong', '', hora12(evento.horaInicio)), `hasta ${hora12(evento.horaFin)}`);
  const detalle = crear('div', '', '');
  const tipo = TIPOS[evento.tipo] ?? evento.tipo;
  detalle.append(crear('strong', '', evento.categoria), `${evento.cancha} · ${tipo}`);
  fila.append(horas, detalle);
  return fila;
}

function pintarHoy(lista: Element, eventos: Evento[]): void {
  if (!eventos.length) {
    const vacio = crear('li', 'hoy-vacio', 'Hoy no hay programaciones. ');
    const enlace = crear('a', '', 'Programar un evento');
    enlace.setAttribute('href', '#programacion');
    vacio.append(enlace);
    lista.replaceChildren(vacio);
    return;
  }
  lista.replaceChildren(...eventos.map(filaDeHoy));
}

export function mostrarInicio(vista: Element): void {
  vista.innerHTML = PLANTILLA;
  conectarActualizacion(vista);
  const hoy = ahoraLocal().slice(0, 10);
  const nombre = fechaLarga(hoy);
  vista
    .querySelector('.fecha-hoy')
    ?.replaceChildren(nombre.charAt(0).toUpperCase() + nombre.slice(1));
  const lista = vista.querySelector('.hoy-lista');
  Promise.all([
    invoke<Evento[]>('programacion_listar', { desde: hoy, hasta: diaSiguiente(hoy) }),
    leerCatalogos(),
  ]).then(
    ([eventos, { tecnicos, canchas, categorias }]) => {
      const cuentas = {
        tecnicos: tecnicos.filter((t) => t.estado).length,
        canchas: canchas.length,
        categorias: categorias.filter((c) => c.estado).length,
      };
      for (const [clase, cuenta] of Object.entries(cuentas)) {
        vista.querySelector(`[data-cuenta="${clase}"]`)?.replaceChildren(String(cuenta));
      }
      if (lista) {
        pintarHoy(lista, eventos);
      }
    },
    (error: unknown) => {
      avisar(mensajeDeError(error), true);
      lista?.replaceChildren(crear('li', 'hoy-vacio', mensajeDeError(error)));
    },
  );
}
