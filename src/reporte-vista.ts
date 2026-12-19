import { crear } from './celdas';
import { ahoraLocal, fechaLarga, hora12 } from './fechas';
import { enlaceMapa, type Bloque, type Dia, type Encuentro } from './reporte';

const COLORES = 8;

function dibujarEncuentro({ categoria, tipo, tecnicos }: Encuentro): HTMLElement {
  const fila = crear('li', 'encuentro', '');
  const profesores = crear('span', 'profesores', '');
  profesores.append(crear('small', 'etiqueta', 'Profesores'), tecnicos.join(', '));
  fila.append(crear('strong', 'categoria', categoria), crear('span', 'tipo', tipo), profesores);
  return fila;
}

// Sin dirección no hay a dónde llevar: se omite el enlace.
function dibujarDireccion(direccion: string): HTMLElement | null {
  if (!direccion) {
    return null;
  }
  const enlace = crear('a', 'direccion', direccion);
  enlace.setAttribute('href', enlaceMapa(direccion));
  const linea = crear('p', 'mapa', '');
  linea.append(enlace);
  return linea;
}

/** `1:30 p. m.` se parte en la hora grande y la franja pequeña. */
function dibujarHora(inicio: string, fin: string): HTMLElement {
  const [numero = '', ...franja] = hora12(inicio).split(/\s/);
  const hora = crear('div', 'hora', '');
  hora.append(
    crear('strong', '', numero),
    crear('span', 'franja', franja.join(' ')),
    crear('small', '', `hasta ${hora12(fin)}`),
  );
  return hora;
}

function dibujarBloque(bloque: Bloque, numero: number): HTMLElement {
  const caja = crear('section', `bloque color-${(numero % COLORES) + 1}`, '');
  const detalle = crear('div', 'detalle', '');
  detalle.append(crear('h3', '', bloque.cancha));
  const direccion = dibujarDireccion(bloque.direccion);
  if (direccion) {
    detalle.append(direccion);
  }
  const encuentros = crear('ul', 'encuentros', '');
  encuentros.append(...bloque.encuentros.map(dibujarEncuentro));
  detalle.append(encuentros);
  caja.append(dibujarHora(bloque.horaInicio, bloque.horaFin), detalle);
  return caja;
}

function dibujarDias(dias: Dia[]): HTMLElement[] {
  let numero = 0;
  return dias.map((dia) => {
    const seccion = crear('section', 'dia', '');
    const nombre = fechaLarga(dia.fecha);
    seccion.append(crear('h2', '', nombre.charAt(0).toUpperCase() + nombre.slice(1)));
    for (const bloque of dia.bloques) {
      seccion.append(dibujarBloque(bloque, numero));
      numero += 1;
    }
    return seccion;
  });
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
export function dibujarReporte(dias: Dia[], desde: string, hasta: string): HTMLElement {
  const rango =
    desde === hasta ? fechaLarga(desde) : `${fechaLarga(desde)} al ${fechaLarga(hasta)}`;
  const hoja = document.createElement('table');
  hoja.className = 'hoja';
  hoja.createTHead().insertRow().insertCell().append(dibujarTitulo(rango));
  hoja
    .createTBody()
    .insertRow()
    .insertCell()
    .append(...dibujarDias(dias));
  hoja.createTFoot().insertRow().insertCell().append(dibujarPie());
  const contenedor = crear('div', '', '');
  contenedor.append(hoja);
  return contenedor;
}
