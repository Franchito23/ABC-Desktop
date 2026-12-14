// El calendario trabaja en UTC puro para que la zona horaria no corra el día.
export function separar(iso: string): { fecha: string; hora: string } {
  return { fecha: iso.slice(0, 10), hora: iso.slice(11, 16) };
}

/** La hora del equipo, escrita como si fuera UTC, para marcar bien "hoy". */
export function ahoraLocal(ahora = new Date()): string {
  const desfase = ahora.getTimezoneOffset() * 60_000;
  return new Date(ahora.getTime() - desfase).toISOString();
}

export function unaHoraDespues(hora: string): string {
  const horas = Number(hora.slice(0, 2)) + 1;
  return horas > 23 ? '23:59' : `${String(horas).padStart(2, '0')}${hora.slice(2)}`;
}
