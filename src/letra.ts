const CLAVE_LETRA = 'tamano_letra';

export type TamanoLetra = '' | 'grande' | 'enorme';

export function leerTamano(guardado: string | null | undefined): TamanoLetra {
  return guardado === 'grande' || guardado === 'enorme' ? guardado : '';
}

export function iniciarSelectorLetra(): void {
  const botones = document.querySelectorAll<HTMLButtonElement>('[data-letra]');
  const aplicar = (tamano: TamanoLetra): void => {
    document.documentElement.dataset.letra = tamano;
    botones.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.letra === tamano)));
  };
  botones.forEach((boton) => {
    boton.addEventListener('click', () => {
      const tamano = leerTamano(boton.dataset.letra);
      localStorage.setItem(CLAVE_LETRA, tamano);
      aplicar(tamano);
    });
  });
  aplicar(leerTamano(localStorage.getItem(CLAVE_LETRA)));
}
