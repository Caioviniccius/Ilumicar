/**
 * Abre e fecha <dialog> com animação de saída, trava a rolagem da página
 * enquanto há um modal aberto e fecha ao clicar no fundo ou em [data-dialog-close].
 * O <dialog> nativo já cuida do foco preso dentro dele e da tecla Esc.
 */
import { $$ } from './dom.js';

const openDialogs = new Set();
const supportsModal = typeof HTMLDialogElement === 'function'
  && typeof HTMLDialogElement.prototype.showModal === 'function';

function syncScrollLock() {
  document.documentElement.classList.toggle('is-locked', openDialogs.size > 0);
}

export function openDialog(dialog) {
  if (dialog.open) return;
  dialog.classList.remove('is-closing');
  if (supportsModal) dialog.showModal();
  else dialog.setAttribute('open', '');
  openDialogs.add(dialog);
  syncScrollLock();
  dialog.dispatchEvent(new CustomEvent('dialog:open'));
}

export function closeDialog(dialog) {
  if (!dialog.open || dialog.classList.contains('is-closing')) return Promise.resolve();
  dialog.classList.add('is-closing');

  const animations = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
  const finished = Promise.all(animations.map((a) => a.finished.catch(() => {})));
  // Rede de segurança: se alguma animação não terminar, fecha mesmo assim.
  const timeout = new Promise((resolve) => setTimeout(resolve, 350));

  return Promise.race([finished, timeout]).then(() => {
    dialog.classList.remove('is-closing');
    if (supportsModal) dialog.close();
    else dialog.removeAttribute('open');
    openDialogs.delete(dialog);
    syncScrollLock();
    dialog.dispatchEvent(new CustomEvent('dialog:close'));
  });
}

/** Liga os comportamentos padrão em todos os <dialog> da página. */
export function initDialogs(root = document) {
  $$('dialog', root).forEach((dialog) => {
    // Esc: troca o fechamento seco pelo animado.
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeDialog(dialog);
    });

    dialog.addEventListener('click', (event) => {
      // Clique no fundo escurecido: o alvo é o próprio <dialog>, fora do conteúdo.
      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        const inside = event.clientX >= rect.left && event.clientX <= rect.right
          && event.clientY >= rect.top && event.clientY <= rect.bottom;
        if (!inside) closeDialog(dialog);
        return;
      }
      const closer = event.target.closest('[data-dialog-close]');
      if (closer && dialog.contains(closer)) {
        // Links internos (ex.: "Ver produtos") fecham o diálogo e seguem para a âncora.
        const href = closer.getAttribute('href');
        if (href && href.startsWith('#')) {
          event.preventDefault();
          closeDialog(dialog).then(() => {
            document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
          });
        } else {
          closeDialog(dialog);
        }
      }
    });
  });
}
