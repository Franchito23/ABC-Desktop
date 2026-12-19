import {
  Calendar,
  type CalendarOptions,
  type EventInput,
  type EventSourceFunc,
} from '@fullcalendar/core';
import esLocale from '@fullcalendar/core/locales/es';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import { invoke } from '@tauri-apps/api/core';
import { crear } from './celdas';
import { mensajeDeError } from './errores';
import { avisar } from './estado';
import { abrirEvento } from './evento-dialogo';
import { guardarConAvisos } from './evento-guardar';
import { TIPOS } from './evento-plantilla';
import { ahoraLocal, separar, unaHoraDespues } from './fechas';
import { icono } from './iconos';
import { abrirExportar, type Rango } from './reporte-dialogo';
import type { Evento } from './tipos';

const PLANTILLA = `<div class="barra"><h1>Programación</h1>
    <button type="button" class="b" id="pdf">${icono('pdf')}Exportar PDF</button>
    <button type="button" class="b principal" id="nuevo">${icono('mas')}Nuevo evento</button>
  </div>
  <div class="calendario"><div></div></div>`;

const HORA_CORTA = { hour: 'numeric', minute: '2-digit', hour12: true } as const;

const OPCIONES: CalendarOptions = {
  plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
  locale: esLocale,
  timeZone: 'UTC',
  now: () => ahoraLocal(),
  initialView: 'timeGridWeek',
  height: '100%',
  headerToolbar: {
    left: 'prev,today,next',
    center: 'title',
    right: 'dayGridMonth,timeGridWeek,timeGridDay',
  },
  // Con palabras: los íconos de la librería usan una fuente que la CSP no permite.
  buttonIcons: false,
  buttonText: {
    prev: 'Anterior',
    next: 'Siguiente',
    today: 'Hoy',
    month: 'Mes',
    week: 'Semana',
    day: 'Día',
  },
  allDaySlot: false,
  scrollTime: '06:00',
  eventTimeFormat: HORA_CORTA,
  slotLabelFormat: { hour: 'numeric', hour12: true },
  views: { timeGrid: { dayHeaderFormat: { weekday: 'short', day: 'numeric' } } },
  eventDisplay: 'block',
  // Se muestran todos los eventos del día; "+N más" los escondía.
  dayMaxEvents: false,
  fixedWeekCount: false,
  editable: true,
  eventInteractive: true,
};

function aCalendario(evento: Evento): EventInput {
  return {
    id: String(evento.id),
    title: evento.categoria,
    start: `${evento.fecha}T${evento.horaInicio}:00Z`,
    end: `${evento.fecha}T${evento.horaFin}:00Z`,
    classNames: [`tipo-${evento.tipo}`],
  };
}

function contenido(evento: Evento, horas: string): { domNodes: Node[] } {
  const detalle = `${TIPOS[evento.tipo] ?? ''} · ${evento.cancha}`;
  const caja = crear('div', 'evento-texto', '');
  caja.title = `${evento.categoria}, ${horas}, ${detalle}`;
  caja.append(
    crear('strong', '', evento.categoria),
    crear('span', 'hora', horas),
    crear('span', 'detalle-evento', detalle),
  );
  return { domNodes: [caja] };
}

interface Movimiento {
  event: { id: string; startStr: string; endStr: string };
  revert: () => void;
}

// Arrastrar o estirar un evento pasa por las mismas reglas y avisos que el formulario.
async function mover(evento: Evento | undefined, cambio: Movimiento): Promise<boolean> {
  const inicio = separar(cambio.event.startStr);
  const fin = separar(cambio.event.endStr);
  if (!evento || inicio.fecha !== fin.fecha) {
    avisar('El evento debe empezar y terminar el mismo día.', true);
    return false;
  }
  const datos = { ...evento, fecha: inicio.fecha, horaInicio: inicio.hora, horaFin: fin.hora };
  if (!(await guardarConAvisos(evento.id, datos))) {
    return false;
  }
  avisar('Se movió el evento.');
  return true;
}

// Lee los eventos del rango visible y los recuerda para editarlos o moverlos.
function fuente(eventos: Map<string, Evento>): EventSourceFunc {
  return (rango, listo, fallo) => {
    const fechas = { desde: rango.startStr.slice(0, 10), hasta: rango.endStr.slice(0, 10) };
    invoke<Evento[]>('programacion_listar', fechas).then(
      (lista) => {
        lista.forEach((e) => eventos.set(String(e.id), e));
        listo(lista.map(aCalendario));
      },
      (error: unknown) => {
        avisar(mensajeDeError(error), true);
        fallo(new Error(mensajeDeError(error)));
      },
    );
  };
}

function alSoltar(
  eventos: Map<string, Evento>,
  refrescar: () => void,
): (cambio: Movimiento) => void {
  return (cambio) => {
    mover(eventos.get(cambio.event.id), cambio)
      .then((guardado) => (guardado ? refrescar() : cambio.revert()))
      .catch((error: unknown) => {
        cambio.revert();
        avisar(mensajeDeError(error), true);
      });
  };
}

function crearCalendario(lienzo: HTMLElement): { calendario: Calendar; nuevo: () => void } {
  const eventos = new Map<string, Evento>();
  const refrescar = (): void => calendario.refetchEvents();
  const abrir = (datos: Partial<Evento>): void => {
    abrirEvento(datos, refrescar).catch((error: unknown) => avisar(mensajeDeError(error), true));
  };
  const soltar = alSoltar(eventos, refrescar);
  const calendario: Calendar = new Calendar(lienzo, {
    ...OPCIONES,
    events: fuente(eventos),
    eventContent: (info) => {
      const evento = eventos.get(info.event.id);
      return evento ? contenido(evento, info.timeText.split(' - ')[0] ?? '') : true;
    },
    eventClick: (info) => abrir(eventos.get(info.event.id) ?? {}),
    dateClick: (info) => {
      const { fecha, hora } = separar(info.dateStr);
      const horaInicio = hora || '15:00';
      abrir({ fecha, horaInicio, horaFin: unaHoraDespues(horaInicio) });
    },
    eventDrop: soltar,
    eventResize: soltar,
  });
  const nuevo = (): void => {
    const fecha = ahoraLocal().slice(0, 10);
    abrir({ fecha, horaInicio: '15:00', horaFin: '16:00' });
  };
  return { calendario, nuevo };
}

/** Los días que muestra el calendario; `activeEnd` no se incluye. */
function rangoVisible({ view }: Calendar): Rango {
  const dia = (fecha: Date): string => fecha.toISOString().slice(0, 10);
  return { desde: dia(view.activeStart), hasta: dia(new Date(view.activeEnd.getTime() - 1)) };
}

export function mostrarProgramacion(vista: Element): void {
  vista.innerHTML = PLANTILLA;
  const lienzo = vista.querySelector<HTMLElement>('.calendario > div');
  if (!lienzo) {
    return;
  }
  const { calendario, nuevo } = crearCalendario(lienzo);
  vista.querySelector('#nuevo')?.addEventListener('click', nuevo);
  vista
    .querySelector('#pdf')
    ?.addEventListener('click', () => abrirExportar(rangoVisible(calendario)));
  calendario.render();
  const medidor = new ResizeObserver(() => calendario.updateSize());
  medidor.observe(lienzo);
  addEventListener(
    'hashchange',
    () => {
      medidor.disconnect();
      calendario.destroy();
    },
    { once: true },
  );
}
