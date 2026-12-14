import { icono } from './iconos';

// El foco queda en "No, conservar" para que un Enter por descuido no borre nada.
export function confirmarEliminar(pregunta: string): Promise<boolean> {
  const dialogo = document.querySelector<HTMLDialogElement>('#dlg');
  if (!dialogo) {
    return Promise.resolve(false);
  }
  dialogo.innerHTML = `<form method="dialog">
    <h2 id="dlg-titulo"></h2>
    <p>Esto no se puede deshacer.</p>
    <div class="acciones">
      <button class="b peligro" value="si">${icono('borrar')}Sí, eliminar</button>
      <button class="b" value="no" autofocus>${icono('no')}No, conservar</button>
    </div>
  </form>`;
  dialogo.querySelector('h2')?.replaceChildren(pregunta);
  dialogo.returnValue = '';
  dialogo.showModal();
  return new Promise((resolver) => {
    dialogo.addEventListener('close', () => resolver(dialogo.returnValue === 'si'), { once: true });
  });
}
