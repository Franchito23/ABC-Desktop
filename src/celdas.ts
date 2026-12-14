import { icono } from './iconos';

export function crear(etiqueta: string, clase: string, texto: string): HTMLElement {
  const elemento = document.createElement(etiqueta);
  elemento.className = clase;
  elemento.textContent = texto;
  return elemento;
}

/** Primera columna: círculo decorativo y botón, para poder elegir la fila con el teclado. */
export function celdaPrincipal(circulo: Node, titulo: string, detalle?: string): HTMLElement {
  const celda = crear('div', 'persona', '');
  const adorno = crear('span', 'inicial', '');
  adorno.setAttribute('aria-hidden', 'true');
  adorno.append(circulo);
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.append(crear('strong', '', titulo));
  if (detalle) {
    boton.append(crear('small', '', detalle));
  }
  celda.append(adorno, boton);
  return celda;
}

export function iconoSuelto(nombre: Parameters<typeof icono>[0]): Node {
  const caja = document.createElement('span');
  caja.innerHTML = icono(nombre);
  return caja;
}

// Icono y palabra juntos: el color no es la única señal.
export function sello(si: boolean, texto: string): HTMLElement {
  const marca = crear('span', si ? 'sello' : 'sello inactivo', '');
  marca.innerHTML = icono(si ? 'si' : 'no');
  marca.append(texto);
  return marca;
}

export function contarPorEstado(registros: { estado: boolean }[]): {
  total: number;
  activos: number;
  inactivos: number;
} {
  const activos = registros.filter((r) => r.estado).length;
  return { total: registros.length, activos, inactivos: registros.length - activos };
}
