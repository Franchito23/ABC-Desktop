/** La hora del equipo, escrita como si fuera UTC, para marcar bien "hoy". */
export function ahoraLocal(ahora = new Date()): string {
  const desfase = ahora.getTimezoneOffset() * 60_000;
  return new Date(ahora.getTime() - desfase).toISOString();
}

/** `2026-12-14` → `14/12/2026` */
export function fechaCorta(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}

const UN_DIA_MS = 86_400_000;

/** `2026-12-31` + 1 → `2027-01-01`; las fechas se tratan en UTC puro para que la zona no corra el día. */
export function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * UN_DIA_MS).toISOString().slice(0, 10);
}

/** Sirve para pedir un rango cuyo final no se incluye. */
export function diaSiguiente(fecha: string): string {
  return sumarDias(fecha, 1);
}

/** El lunes de la semana de esa fecha: la semana empieza en lunes. */
export function lunesDe(fecha: string): string {
  const diaSemana = new Date(`${fecha}T00:00:00Z`).getUTCDay();
  return sumarDias(fecha, -((diaSemana + 6) % 7));
}

/** `15:30` → `3:30 p. m.` */
export function hora12(hora: string): string {
  return new Date(`1970-01-01T${hora}:00Z`).toLocaleTimeString('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  });
}

/** `2026-12-14` → `lunes, 14 de diciembre de 2026` */
export function fechaLarga(fecha: string): string {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** `2026-12-14` → `{ dia: 'lun', numero: '14', mes: 'dic' }` */
export function partesFecha(fecha: string): { dia: string; numero: string; mes: string } {
  const fechaUtc = new Date(`${fecha}T00:00:00Z`);
  return {
    dia: DIAS_CORTOS[fechaUtc.getUTCDay()] ?? '',
    numero: String(fechaUtc.getUTCDate()),
    mes: MESES_CORTOS[fechaUtc.getUTCMonth()] ?? '',
  };
}

/** `2026-12-14` → `14 de diciembre` */
export function fechaSinAnio(fecha: string): string {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}
