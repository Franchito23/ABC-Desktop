import { invoke } from '@tauri-apps/api/core';
import { crear } from './celdas';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { abrirEvento } from './evento-dialogo';
import { leerCatalogos, type Catalogos } from './evento-opciones';
import {
  ahoraLocal,
  diaSiguiente,
  fechaSinAnio,
  hora12,
  lunesDe,
  partesFecha,
  sumarDias,
} from './fechas';
import { icono } from './iconos';
import { LIMITE_FILAS_LISTA } from './limite-lista';
import {
  armarReporte,
  filtrarGrupos,
  limitarEventos,
  type Fila,
  type GrupoCancha,
} from './reporte';
import { abrirExportar } from './reporte-dialogo';
import type { Evento } from './tipos';

const COLORES = 8;

const PLANTILLA = `<div class="barra"><h1>Programación</h1>
    <button type="button" class="b" id="pdf">${icono('pdf')}Exportar PDF</button>
    <button type="button" class="b principal" id="nuevo">${icono('mas')}Nuevo evento</button>
  </div>
  <div class="cuerpo programacion">
    <p class="fecha-hoy" id="rango"></p>
    <div class="semana">
      <button type="button" class="b" id="anterior">Semana anterior</button>
      <button type="button" class="b" id="esta">Esta semana</button>
      <button type="button" class="b" id="siguiente">Semana siguiente</button>
    </div>
    <div class="herramientas">
      <label for="buscar">Buscar</label>
      <input id="buscar" type="search" autocomplete="off"
        placeholder="Escriba una cancha, categoría o técnico">
      <label class="marca"><input id="vacias" type="checkbox">Mostrar también canchas sin eventos</label>
    </div>
    <p class="resumen" id="resumen" role="status"></p>
    <div id="canchas"></div>
  </div>`;

interface Semana {
  eventos: Map<number, Evento>;
  catalogos: Catalogos;
}

function dibujarTarjeta(fila: Fila, alAbrir: () => void): HTMLElement {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'ev';
  const { dia, numero, mes } = partesFecha(fila.fecha);
  const fecha = crear('span', 'ev-fecha', '');
  fecha.append(crear('small', '', dia), crear('strong', '', numero), crear('span', '', mes));
  const titulo = crear('span', 'ev-titulo', '');
  titulo.append(
    crear('strong', '', fila.categoria),
    crear('span', fila.esPartido ? 'tipo partido' : 'tipo', fila.tipo),
  );
  const equipo = crear('span', 'ev-equipo', '');
  const auxiliares = fila.auxiliares.join(', ');
  equipo.append(
    crear('b', '', fila.principal),
    fila.principal && auxiliares ? `  ·  ${auxiliares}` : auxiliares,
  );
  const cuando = crear('span', 'ev-hora', `${hora12(fila.horaInicio)} – ${hora12(fila.horaFin)}`);
  const detalle = crear('span', 'ev-detalle', '');
  detalle.append(cuando, titulo, equipo);
  boton.append(fecha, detalle);
  boton.addEventListener('click', alAbrir);
  return boton;
}

function dibujarCancha(
  grupo: GrupoCancha,
  numero: number,
  alAbrir: (id: number) => void,
): HTMLElement {
  const seccion = crear('section', `grupo-cancha color-${(numero % COLORES) + 1}`, '');
  const nombre = crear('div', '', '');
  nombre.append(crear('h2', '', grupo.cancha));
  if (grupo.direccion) {
    nombre.append(crear('small', '', grupo.direccion));
  }
  const cuenta = grupo.filas.length;
  const cabecera = crear('header', 'grupo-cabecera', '');
  cabecera.append(
    crear('i', '', ''),
    nombre,
    crear('span', 'sello', `${cuenta} ${cuenta === 1 ? 'evento' : 'eventos'}`),
  );
  const tarjetas = crear('div', 'grupo-eventos', '');
  tarjetas.append(
    ...(cuenta
      ? grupo.filas.map((fila) => dibujarTarjeta(fila, () => alAbrir(fila.id)))
      : [crear('p', 'hoy-vacio', 'Sin eventos esta semana.')]),
  );
  seccion.append(cabecera, tarjetas);
  return seccion;
}

function textoResumen(visibles: GrupoCancha[], total: number, hayTexto: boolean): string {
  if (!visibles.length) {
    return hayTexto
      ? 'Ningún evento coincide con lo que escribió. Pruebe con otro nombre.'
      : 'No hay eventos esta semana. Pruebe otra semana o use «Nuevo evento».';
  }
  const canchas = `${visibles.length} ${visibles.length === 1 ? 'cancha' : 'canchas'}`;
  const eventos = `${total} ${total === 1 ? 'evento' : 'eventos'}`;
  const resumen = `${eventos} en ${canchas}.`;
  return total > LIMITE_FILAS_LISTA
    ? `Mostrando ${LIMITE_FILAS_LISTA} de ${resumen} Escriba en Buscar para ver los demás.`
    : resumen;
}

function pintar(vista: Element, semana: Semana, alAbrir: (id: number) => void): void {
  const texto = vista.querySelector<HTMLInputElement>('#buscar')?.value ?? '';
  const conVacias = vista.querySelector<HTMLInputElement>('#vacias')?.checked ?? false;
  const todos = armarReporte([...semana.eventos.values()], semana.catalogos, conVacias);
  const { grupos, total } = limitarEventos(filtrarGrupos(todos, texto), LIMITE_FILAS_LISTA);
  vista
    .querySelector('#canchas')
    ?.replaceChildren(...grupos.map((grupo, numero) => dibujarCancha(grupo, numero, alAbrir)));
  vista
    .querySelector('#resumen')
    ?.replaceChildren(textoResumen(grupos, total, texto.trim() !== ''));
}

function pintarRango(vista: Element, lunes: string): void {
  const domingo = sumarDias(lunes, 6);
  const anio = domingo.slice(0, 4);
  vista
    .querySelector('#rango')
    ?.replaceChildren(`${fechaSinAnio(lunes)} al ${fechaSinAnio(domingo)} de ${anio}`);
}

interface Acciones {
  lunes: () => string;
  irA: (lunes: string) => void;
  abrir: (datos: Partial<Evento>) => void;
  redibujar: () => void;
}

function conectar(vista: Element, acciones: Acciones): void {
  const alClic = (id: string, accion: () => void): void =>
    vista.querySelector(`#${id}`)?.addEventListener('click', accion);
  const hoy = (): string => ahoraLocal().slice(0, 10);
  alClic('anterior', () => acciones.irA(sumarDias(acciones.lunes(), -7)));
  alClic('siguiente', () => acciones.irA(sumarDias(acciones.lunes(), 7)));
  alClic('esta', () => acciones.irA(lunesDe(hoy())));
  alClic('pdf', () =>
    abrirExportar({ desde: acciones.lunes(), hasta: sumarDias(acciones.lunes(), 6) }),
  );
  alClic('nuevo', () => {
    const fecha = lunesDe(hoy()) === acciones.lunes() ? hoy() : acciones.lunes();
    acciones.abrir({ fecha, horaInicio: '15:00', horaFin: '16:00' });
  });
  vista.querySelector('#buscar')?.addEventListener('input', acciones.redibujar);
  vista.querySelector('#vacias')?.addEventListener('change', acciones.redibujar);
}

export function mostrarProgramacion(vista: Element): void {
  vista.innerHTML = PLANTILLA;
  let lunes = lunesDe(ahoraLocal().slice(0, 10));
  let semana: Semana | null = null;

  const abrir = (datos: Partial<Evento>): void => {
    abrirEvento(datos, () => void cargar()).catch((error: unknown) =>
      avisar(mensajeDeError(error), true),
    );
  };
  const redibujar = (): void => {
    if (semana) {
      pintar(vista, semana, (id) => abrir(semana?.eventos.get(id) ?? {}));
    }
  };

  async function cargar(): Promise<void> {
    const pedida = lunes;
    pintarRango(vista, pedida);
    vista.querySelector('#resumen')?.replaceChildren('Cargando…');
    try {
      const [lista, catalogos] = await Promise.all([
        invoke<Evento[]>('programacion_listar', {
          desde: pedida,
          hasta: diaSiguiente(sumarDias(pedida, 6)),
        }),
        leerCatalogos(),
      ]);
      if (pedida === lunes) {
        semana = { eventos: new Map(lista.map((e) => [e.id, e])), catalogos };
        redibujar();
      }
    } catch (error) {
      vista.querySelector('#resumen')?.replaceChildren(mensajeDeError(error));
      avisar(mensajeDeError(error), true);
    }
  }

  conectar(vista, {
    lunes: () => lunes,
    irA: (nuevoLunes) => {
      lunes = nuevoLunes;
      void cargar();
    },
    abrir,
    redibujar,
  });
  void cargar();
}
