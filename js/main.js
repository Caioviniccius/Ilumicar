/**
 * Ponto de entrada. Cada parte do site sobe isolada: se uma falhar,
 * as outras continuam funcionando e o erro aparece no console.
 *
 * O que não depende de dados (intro, cabeçalho, diálogos) sobe na hora.
 * Catálogo, carrinho e preços esperam os dados da loja (banco → cópia salva →
 * catálogo embutido), o que acontece enquanto a intro ainda está rodando.
 */
import { $, $$, plural } from './lib/dom.js';
import { initDialogs } from './lib/dialog.js';
import { enhanceWhatsAppLinks } from './lib/whatsapp.js';
import { loadStoreData } from './data/store-data.js';
import { setServices } from './data/services.js';
import { CATALOG, setCatalog } from './features/catalog-model.js';
import { applyStoreInfo } from './features/store-info.js';
import { createCart } from './features/cart-store.js';
import { initCartUI } from './features/cart-ui.js';
import { initCatalog } from './features/catalog.js';
import { initQuickview } from './features/quickview.js';
import { initBooking } from './features/booking.js';
import { initCompare } from './features/compare.js';
import { initHeader } from './features/header.js';
import { runIntro } from './features/intro.js';

function boot(name, fn) {
  try {
    return fn();
  } catch (error) {
    console.error(`[IlumiCar] Falha ao iniciar "${name}":`, error);
    return null;
  }
}

// A intro começa primeiro: é a primeira coisa que a pessoa vê.
runIntro().catch((error) => {
  console.error('[IlumiCar] Falha na intro:', error);
  clearTimeout(window.__introFallback);
  document.documentElement.classList.remove('intro-pending');
});

boot('textos fixos', () => {
  enhanceWhatsAppLinks();
  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
});
boot('diálogos', () => initDialogs());
boot('cabeçalho', () => initHeader());
boot('antes e depois', () => initCompare());
boot('agendamento', () => initBooking());

// Cards "fantasma" enquanto os produtos carregam.
boot('esqueleto do catálogo', () => {
  const grid = $('[data-catalog-grid]');
  if (grid) {
    grid.setAttribute('aria-busy', 'true');
    grid.insertAdjacentHTML('beforeend', '<div class="product product--skeleton" aria-hidden="true"><span></span><i></i><i></i><b></b></div>'.repeat(8));
  }
});

function startStore(data) {
  boot('dados da loja', () => {
    setServices(data.services);
    setCatalog({ products: data.products, categories: data.categories, now: Date.now() + data.clockOffset });
    applyStoreInfo(data);
    $$('[data-product-total]').forEach((el) => { el.textContent = plural(CATALOG.length, 'produto', 'produtos'); });
  });

  const grid = $('[data-catalog-grid]');
  grid?.querySelectorAll('.product--skeleton').forEach((el) => el.remove());
  grid?.removeAttribute('aria-busy');

  const cart = boot('carrinho', () => createCart());
  if (!cart) return;
  const cartUI = boot('interface do carrinho', () => initCartUI({ cart }));
  const quickview = cartUI && boot('detalhes do produto', () => initQuickview({ cart, cartUI }));

  boot('catálogo', () => initCatalog({
    cart,
    onAdd(id, button) {
      cartUI?.add(id, 1, button);
      // Confirmação no próprio botão.
      const label = button.querySelector('[data-add-label]');
      button.classList.add('is-added');
      if (label) label.textContent = 'Adicionado';
      clearTimeout(button._resetTimer);
      button._resetTimer = setTimeout(() => {
        button.classList.remove('is-added');
        if (label) label.textContent = 'Adicionar';
      }, 1400);
    },
    onOpenProduct(id, opener) {
      quickview?.open(id, opener);
    },
  }));
}

loadStoreData()
  .then(startStore)
  .catch((error) => console.error('[IlumiCar] Falha ao carregar os dados da loja:', error));

// Âncoras: com o cabeçalho fixo, rolar com scroll-padding já desconta a altura.
// Aqui só garantimos que o foco acompanhe a rolagem (acessibilidade de teclado).
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || link.hasAttribute('data-dialog-close')) return;
  const href = link.getAttribute('href');
  if (href.length < 2) return;
  const target = document.getElementById(decodeURIComponent(href.slice(1)));
  if (!target || target.id === 'conteudo') return;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  requestAnimationFrame(() => target.focus({ preventScroll: true }));
});
