/**
 * Avisos rápidos no rodapé da tela, com ação opcional ("Desfazer").
 * Ficam dentro de uma região aria-live, então leitores de tela também anunciam.
 *
 * Um <dialog> modal deixa todo o resto da página inativo, então cada diálogo
 * tem a própria região de avisos: o aviso aparece no diálogo aberto mais recente,
 * senão na região da página.
 */
const MAX_TOASTS = 3;

function currentRegion() {
  const dialogs = [...document.querySelectorAll('dialog[open]:not(.is-closing)')];
  const top = dialogs.at(-1);
  return top?.querySelector(':scope > [data-toasts]')
    ?? document.querySelector('body > [data-toasts]');
}

export function showToast(message, { action, duration = 4200 } = {}) {
  const region = currentRegion();
  if (!region) return () => {};

  const toast = document.createElement('div');
  toast.className = 'toast';
  const text = document.createElement('p');
  text.textContent = message;
  toast.append(text);

  let timer = 0;
  const dismiss = () => {
    clearTimeout(timer);
    if (!toast.isConnected || toast.classList.contains('is-leaving')) return;
    toast.classList.add('is-leaving');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
    setTimeout(() => toast.remove(), 400);
  };

  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      action.onClick();
      dismiss();
    });
    toast.append(button);
  }

  // Pausa o tempo enquanto o mouse ou o foco estão no aviso.
  const start = () => { timer = setTimeout(dismiss, duration); };
  toast.addEventListener('pointerenter', () => clearTimeout(timer));
  toast.addEventListener('pointerleave', start);
  toast.addEventListener('focusin', () => clearTimeout(timer));
  toast.addEventListener('focusout', start);

  region.append(toast);
  while (region.children.length > MAX_TOASTS) region.firstElementChild.remove();
  start();
  return dismiss;
}
