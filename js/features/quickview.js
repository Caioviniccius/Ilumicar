/** Detalhes do produto em um modal, com escolha de quantidade. */
import { $, escapeHTML, clamp, plural } from '../lib/dom.js';
import { openDialog, closeDialog } from '../lib/dialog.js';
import { MAX_QTY } from '../config.js';
import { PRODUCT_MAP } from './catalog-model.js';
import { priceHTML, saleUntil } from './catalog.js';
import { whatsappUrl } from '../lib/whatsapp.js';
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
    buy: $('.quickview__buy', dialog),
    out: $('[data-qv-out]', dialog),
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
    el.image.alt = product.hasImage ? product.name : '';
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

    const until = product.onSale
      ? `<p class="quickview__sale">${product.discount}% de desconto${product.saleEndsAt ? `, ${saleUntil(product)}` : ''}</p>`
      : '';
    el.price.innerHTML = priceHTML(product) + until;

    el.buy.hidden = !product.inStock;
    el.out.hidden = product.inStock;
    if (!product.inStock) {
      el.out.querySelector('a').href = whatsappUrl(`Olá, IlumiCar! O produto "${product.name}" está esgotado no site. Quando chega de novo?`);
    }
    renderQty();
    renderInCart();
    openDialog(dialog);
    (product.inStock ? el.add : el.out.querySelector('a')).focus();
  }

  el.stepper.addEventListener('click', (event) => {
    const button = event.target.closest('[data-step]');
    if (!button || !current) return;
    qty = clamp(qty + Number(button.dataset.step), 1, MAX_QTY);
    renderQty();
  });

  el.add.addEventListener('click', () => {
    if (!current || !current.inStock) return;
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
