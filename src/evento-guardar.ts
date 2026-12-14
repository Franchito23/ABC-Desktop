import { invoke } from '@tauri-apps/api/core';
import { confirmar } from './dialogo';
import type { DatosEvento } from './tipos';

/** Guarda el evento; si hay cruces de horario pregunta antes. `false` si no se guardó. */
export async function guardarConAvisos(id: number | null, datos: DatosEvento): Promise<boolean> {
  const avisos = await invoke<string[]>('programacion_guardar', { id, datos, confirmado: false });
  if (!avisos.length) {
    return true;
  }
  const seguir = await confirmar({
    pregunta: 'Hay un cruce de horario',
    detalle: avisos,
    si: 'Guardar de todos modos',
    no: 'No guardar',
    esPeligro: false,
  });
  if (seguir) {
    await invoke('programacion_guardar', { id, datos, confirmado: true });
  }
  return seguir;
}
