import { invoke } from '@tauri-apps/api/core';
import type TomSelect from 'tom-select';
import { crear, sello } from './celdas';
import { hacerBuscable } from './combo';
import { icono } from './iconos';
import type { Ocupacion, Tecnico } from './tipos';

export interface ListaTecnicos {
  equipo: TomSelect;
  mostrarOcupados: (ocupaciones: Ocupacion[]) => void;
}

/** Quién ya tiene otro encuentro ese día; sin fecha no hay nada que consultar. */
export async function leerOcupados(id: number | null, fecha: string): Promise<Ocupacion[]> {
  return fecha ? invoke<Ocupacion[]>('programacion_ocupados', { id, fecha }) : [];
}

function marcaVehiculo(tieneVehiculo: boolean): HTMLElement {
  if (!tieneVehiculo) {
    return sello(false, 'Sin vehículo');
  }
  const marca = crear('span', 'sello', '');
  marca.innerHTML = icono('vehiculo');
  marca.append('Con vehículo');
  return marca;
}

function marcaOcupado(detalles: string[]): HTMLElement {
  const marca = crear('span', 'sello inactivo', '');
  marca.innerHTML = icono('programacion');
  marca.append(`Ya programado: ${detalles.join('; ')}`);
  return marca;
}

/** Lista de técnicos del evento: cargo, vehículo y, si lo hay, el otro encuentro del día. */
export function listaDeTecnicos(lista: HTMLSelectElement, tecnicos: Tecnico[]): ListaTecnicos {
  const porId = new Map(tecnicos.map((t) => [String(t.id), t]));
  let ocupados = new Map<string, string[]>();
  const dibujar = ({ value, text }: { value: string; text: string }): HTMLElement => {
    const tecnico = porId.get(String(value));
    const fila = crear('div', 'tecnico-opcion', '');
    if (!tecnico) {
      fila.textContent = text;
      return fila;
    }
    const cargo = tecnico.estado ? tecnico.cargo : `${tecnico.cargo} (inactivo)`;
    fila.append(crear('strong', '', tecnico.nombre), crear('small', '', cargo));
    fila.append(marcaVehiculo(tecnico.tieneVehiculo));
    const otros = ocupados.get(String(value));
    if (otros) {
      fila.append(marcaOcupado(otros));
    }
    return fila;
  };
  const equipo = hacerBuscable(lista, { option: dibujar, item: dibujar });
  const mostrarOcupados = (ocupaciones: Ocupacion[]): void => {
    ocupados = new Map();
    for (const { tecnicoId, detalle } of ocupaciones) {
      ocupados.set(String(tecnicoId), [...(ocupados.get(String(tecnicoId)) ?? []), detalle]);
    }
    // Volver a dibujar cada opción y cada técnico ya elegido con la información nueva.
    for (const opcion of Object.values(equipo.options)) {
      equipo.updateOption(String(opcion.value), opcion);
    }
  };
  return { equipo, mostrarOcupados };
}
