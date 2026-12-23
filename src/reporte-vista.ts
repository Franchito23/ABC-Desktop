import { crear } from './celdas';
import { ahoraLocal, fechaLarga, hora12, partesFecha } from './fechas';
import { enlaceMapa, type Fila, type GrupoCancha } from './reporte';

const COLORES = 8;

// Sin dirección no hay a dónde llevar: se omite el enlace.
function dibujarDireccion(direccion: string): HTMLElement | null {
  if (!direccion) {
    return null;
  }
  const enlace = crear('a', 'direccion', direccion);
  enlace.setAttribute('href', enlaceMapa(direccion));
  return enlace;
}

function dibujarFila(fila: Fila, cuerpo: HTMLTableSectionElement): void {
  const { dia, numero, mes } = partesFecha(fila.fecha);
  const linea = cuerpo.insertRow();
  linea
    .insertCell()
    .append(
      crear('strong', '', `${dia} ${numero} ${mes}`),
      crear('small', '', `${hora12(fila.horaInicio)} – ${hora12(fila.horaFin)}`),
    );
  linea.insertCell().append(crear('strong', '', fila.categoria), crear('span', 'tipo', fila.tipo));
  const lista = fila.auxiliares.join(', ');
  linea
    .insertCell()
    .append(crear('strong', '', fila.principal), fila.principal && lista ? `, ${lista}` : lista);
}

function dibujarCancha(grupo: GrupoCancha, numero: number): HTMLElement {
  const seccion = crear('section', `cancha-hoja color-${(numero % COLORES) + 1}`, '');
  const cabecera = crear('header', '', '');
  cabecera.append(crear('h2', '', grupo.cancha));
  const direccion = dibujarDireccion(grupo.direccion);
  if (direccion) {
    cabecera.append(direccion);
  }
  const tabla = document.createElement('table');
  tabla.className = 'filas';
  const cuerpo = tabla.createTBody();
  grupo.filas.forEach((fila) => dibujarFila(fila, cuerpo));
  seccion.append(cabecera, tabla);
  return seccion;
}

function dibujarTitulo(rango: string): HTMLElement {
  const titulo = crear('div', 'hoja-titulo', '');
  const texto = crear('div', '', '');
  texto.append(crear('strong', '', 'Cronograma de entrenamientos'), crear('span', 'rango', rango));
  titulo.append(crear('span', 'marca', 'ABC'), texto);
  return titulo;
}

function dibujarPie(): HTMLElement {
  const pie = crear('div', 'hoja-pie', '');
  pie.append(
    crear('span', '', 'ABC'),
    crear('span', '', `Generado el ${fechaLarga(ahoraLocal().slice(0, 10))}`),
  );
  return pie;
}

/**
 * La hoja que se imprime. Es una tabla para que el título y el pie se repitan en cada página:
 * con `@page { margin: 0 }` el navegador no imprime su encabezado con la dirección interna.
 */
export function dibujarReporte(grupos: GrupoCancha[], desde: string, hasta: string): HTMLElement {
  const rango =
    desde === hasta ? fechaLarga(desde) : `${fechaLarga(desde)} al ${fechaLarga(hasta)}`;
  const hoja = document.createElement('table');
  hoja.className = 'hoja';
  hoja.createTHead().insertRow().insertCell().append(dibujarTitulo(rango));
  hoja
    .createTBody()
    .insertRow()
    .insertCell()
    .append(...grupos.map(dibujarCancha));
  hoja.createTFoot().insertRow().insertCell().append(dibujarPie());
  const contenedor = crear('div', '', '');
  contenedor.append(hoja);
  return contenedor;
}
