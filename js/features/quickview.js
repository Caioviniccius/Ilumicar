/** Detalhes do produto em um modal, com escolha de quantidade. */
import { $, escapeHTML, formatPrice, clamp, plural } from '../lib/dom.js';
import { openDialog, closeDialog } from '../lib/dialog.js';
import { MAX_QTY } from '../config.js';
import { PRODUCT_MAP } from './catalog-model.js';
import { showToast } from './toast.js';

export function initQuickview({ cart, cartUI }) {
  const dialog = $('[data-quickview]');
  if (!dialog) return null;
  const el = {
    image: $('[data-qv-image]', dialog),
    cat: $('[data-qv-cat]', dialog),
    name: $('[data-qv-name]', dialog),
    desc: $('[data-qv-desc]', dialog),
    specs: $('[data-qv-specs]', dialog),
    price: $('[data-qv-price]', dialog),
    qty: $('[data-qv-qty]', dialog),
    stepper: $('[data-qv-stepper]', dialog),
    add: $('[data-qv-add]', dialog),
    incart: $('[data-qv-incart]', dialog),
  };
  let current = null;
  let qty = 1;
  let returnFocus = null;

  function renderQty() {
    el.qty.textContent = qty;
    el.stepper.querySelector('[data-step="-1"]').disabled = qty <= 1;
    el.stepper.querySelector('[data-step="1"]').disabled = qty >= MAX_QTY - cart.qty(current.id);
  }

  function renderInCart() {
    const inCart = cart.qty(current.id);
    el.incart.hidden = inCart === 0;
    el.incart.textContent = inCart ? `Você já tem ${plural(inCart, 'unidade', 'unidades')} no carrinho.` : '';
  }

  function open(id, opener) {
    const product = PRODUCT_MAP.get(id);
    if (!product) return;
    current = product;
    qty = 1;
    returnFocus = opener ?? document.activeElement;

    el.image.src = product.image;
    el.image.alt = product.name;
    el.cat.innerHTML = [
      escapeHTML(product.categoryLabels.join(', ')),
      ...product.features.map((f) => `<span class="badge">${escapeHTML(f.charAt(0).toUpperCase() + f.slice(1))}</span>`),
    ].join('');
    el.name.textContent = product.name;
    el.desc.textContent = product.description;

    const specs = [
      product.socket && ['Encaixe', product.socket],
      product.kelvin && ['Temperatura de cor', `${product.kelvin.toLocaleString('pt-BR')}K`],
      ['Vendido', product.unit],
    ].filter(Boolean);
    el.specs.innerHTML = specs.map(([k, v]) => `<dt>${escapeHTML(k)}</dt><dd>${escapeHTML(v)}</dd>`).join('');

    el.price.innerHTML = `<span class="price"><strong>${formatPrice(product.price)}</strong><small>${escapeHTML(product.unit)}</small></span>`;
    renderQty();
    renderInCart();
    openDialog(dialog);
    el.add.focus();
  }

  el.stepper.addEventListener('click', (event) => {
    const button = event.target.closest('[data-step]');
    if (!button || !current) return;
    qty = clamp(qty + Number(button.dataset.step), 1, MAX_QTY);
    renderQty();
  });

  el.add.addEventListener('click', () => {
    if (!current) return;
    const product = current;
    const amount = Math.min(qty, MAX_QTY - cart.qty(product.id));
    if (amount < 1) {
      showToast(`Limite de ${MAX_QTY} unidades por produto. Para mais, fale com a loja.`);
      return;
    }
    closeDialog(dialog).then(() => {
      cartUI.add(product.id, amount);
      showToast(`${plural(amount, 'unidade', 'unidades')} de ${product.name} no carrinho.`, {
        action: { label: 'Ver carrinho', onClick: () => document.querySelector('.cart-button')?.click() },
      });
    });
  });

  dialog.addEventListener('dialog:close', () => {
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  });

  return { open };
}
