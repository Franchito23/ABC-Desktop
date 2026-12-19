// El calendario trabaja en UTC puro para que la zona horaria no corra el día.
export function separar(iso: string): { fecha: string; hora: string } {
  return { fecha: iso.slice(0, 10), hora: iso.slice(11, 16) };
}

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

/** `2026-12-31` → `2027-01-01`; sirve para pedir un rango cuyo final no se incluye. */
export function diaSiguiente(fecha: string): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + UN_DIA_MS).toISOString().slice(0, 10);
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

export function unaHoraDespues(hora: string): string {
  const horas = Number(hora.slice(0, 2)) + 1;
  return horas > 23 ? '23:59' : `${String(horas).padStart(2, '0')}${hora.slice(2)}`;
}
