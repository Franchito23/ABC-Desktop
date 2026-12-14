import { crear } from './celdas';
import { icono } from './iconos';

export interface Confirmacion {
  pregunta: string;
  detalle: string[];
  si: string;
  no: string;
  esPeligro: boolean;
}

// El foco queda en la opción segura para que un Enter por descuido no haga nada.
export function confirmar(confirmacion: Confirmacion): Promise<boolean> {
  const dialogo = document.querySelector<HTMLDialogElement>('#dlg');
  if (!dialogo) {
    return Promise.resolve(false);
  }
  const clase = confirmacion.esPeligro ? 'b peligro' : 'b';
  dialogo.innerHTML = `<form method="dialog">
    <h2 id="dlg-titulo"></h2>
    <div class="detalle"></div>
    <div class="acciones">
      <button class="${clase}" value="si">${icono(confirmacion.esPeligro ? 'borrar' : 'si')}</button>
      <button class="b" value="no" autofocus>${icono('no')}</button>
    </div>
  </form>`;
  dialogo.querySelector('h2')?.replaceChildren(confirmacion.pregunta);
  dialogo.querySelector('.detalle')?.append(...confirmacion.detalle.map((l) => crear('p', '', l)));
  dialogo.querySelector('[value=si]')?.append(confirmacion.si);
  dialogo.querySelector('[value=no]')?.append(confirmacion.no);
  dialogo.returnValue = '';
  dialogo.showModal();
  return new Promise((resolver) => {
    dialogo.addEventListener('close', () => resolver(dialogo.returnValue === 'si'), { once: true });
  });
}

export function confirmarEliminar(pregunta: string): Promise<boolean> {
  return confirmar({
    pregunta,
    detalle: ['Esto no se puede deshacer.'],
    si: 'Sí, eliminar',
    no: 'No, conservar',
    esPeligro: true,
  });
}
