/**
 * Interface do carrinho: contador no cabeçalho, gaveta, animação de
 * "voar para o carrinho" e envio do pedido pelo WhatsApp.
 */
import { $, $$, escapeHTML, formatBRL, formatPrice, plural, prefersReducedMotion } from '../lib/dom.js';
import { openDialog } from '../lib/dialog.js';
import { openWhatsApp } from '../lib/whatsapp.js';
import { MAX_QTY } from '../config.js';
import { showToast } from './toast.js';
import { prefillForm, saveCustomer } from './customer.js';

const DELIVERY_LABEL = {
  retirar: 'Retirar na loja',
  envio: 'Receber pelo correio (frete a combinar)',
};

/** Monta a mensagem do pedido. Exportada para poder ser testada. */
export function buildOrderMessage(lines, total, customer = {}) {
  const items = lines.map(({ product, qty, subtotal }, i) =>
    `${i + 1}. ${product.name} (${product.unit})\n   ${qty} × ${formatBRL(product.price)}${product.listPrice ? ' (promoção)' : ''} = ${formatBRL(subtotal)}`);

  const extra = [
    customer.name && `Nome: ${customer.name}`,
    customer.vehicle && `Veículo: ${customer.vehicle}`,
    customer.delivery && `Entrega: ${DELIVERY_LABEL[customer.delivery] ?? customer.delivery}`,
    customer.notes && `Observações: ${customer.notes}`,
  ].filter(Boolean);

  return [
    'Olá, IlumiCar! Quero fazer este pedido pelo site:',
    '',
    ...items,
    '',
    `Total: ${formatBRL(total)}`,
    ...(extra.length ? ['', ...extra] : []),
  ].join('\n');
}

function lineHTML({ product, qty, subtotal, available }) {
  const name = escapeHTML(product.name);
  const unit = available
    ? `${product.listPrice ? `<s>${formatPrice(product.listPrice)}</s> ` : ''}${formatPrice(product.price)} ${escapeHTML(product.unit)}`
    : '<span class="cart-item__out">Esgotado. Não entra no pedido.</span>';
  return `
    <li class="cart-item${available ? '' : ' is-out'}" data-line="${product.id}">
      <img src="${escapeHTML(product.thumb)}" alt="" width="64" height="64" loading="lazy" decoding="async">
      <div>
        <h3>${name}</h3>
        <p class="cart-item__unit">${unit}</p>
        <div class="cart-item__controls">
          <div class="stepper">
            <button type="button" data-qty-step="-1" aria-label="Diminuir quantidade de ${name}">
              <svg aria-hidden="true"><use href="#i-minus"/></svg>
            </button>
            <output aria-label="Quantidade">${qty}</output>
            <button type="button" data-qty-step="1" aria-label="Aumentar quantidade de ${name}" ${qty >= MAX_QTY ? 'disabled' : ''}>
              <svg aria-hidden="true"><use href="#i-plus"/></svg>
            </button>
          </div>
          <button type="button" class="cart-item__remove" data-remove aria-label="Remover ${name} do carrinho">
            <svg aria-hidden="true"><use href="#i-trash"/></svg>
          </button>
        </div>
      </div>
      <p class="cart-item__total">${available ? formatBRL(subtotal) : '—'}</p>
    </li>`;
}

/** Miniatura que sai do card e cai no botão do carrinho. */
function flyToCart(sourceImg, target) {
  if (!sourceImg || !target || prefersReducedMotion() || !Element.prototype.animate) return Promise.resolve();
  const from = sourceImg.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !to.width) return Promise.resolve();

  const size = Math.min(from.width, 120);
  const clone = document.createElement('img');
  clone.src = sourceImg.currentSrc || sourceImg.src;
  clone.alt = '';
  clone.className = 'fly-thumb';
  Object.assign(clone.style, {
    width: `${size}px`, height: `${size}px`,
    left: `${from.left + (from.width - size) / 2}px`,
    top: `${from.top + (from.height - size) / 2}px`,
  });
  document.body.append(clone);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const animation = clone.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 70}px) scale(0.55)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.12)`, opacity: 0.3 },
  ], { duration: 680, easing: 'cubic-bezier(.45,0,.25,1)' });

  return animation.finished.catch(() => {}).then(() => clone.remove());
}

export function initCartUI({ cart }) {
  const dialog = $('[data-cart-dialog]');
  const list = $('[data-cart-list]');
  const empty = $('[data-cart-empty]');
  const foot = $('[data-cart-foot]');
  const form = $('[data-checkout]');
  const totalEl = $('[data-cart-total]');
  const itemsLabel = $('[data-cart-items-label]');
  const headerButton = $('.cart-button');
  const countBadges = $$('[data-cart-count]');

  function renderBadge() {
    const count = cart.count();
    countBadges.forEach((badge) => {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = count === 0;
    });
    headerButton?.setAttribute('aria-label', `Abrir carrinho, ${plural(count, 'item', 'itens')}`);
  }

  function renderDrawer() {
    const lines = cart.lines();
    const hasItems = lines.length > 0;
    empty.hidden = hasItems;
    form.hidden = !hasItems;
    foot.hidden = !hasItems;

    // Mantém o foco no mesmo botão depois de redesenhar a lista.
    const active = document.activeElement;
    const focusLine = active?.closest?.('[data-line]')?.dataset.line;
    const focusStep = active?.dataset?.qtyStep;

    list.innerHTML = lines.map(lineHTML).join('');
    totalEl.textContent = formatBRL(cart.total());
    itemsLabel.textContent = plural(cart.count(), 'item', 'itens');

    if (focusLine && focusStep) {
      const btn = list.querySelector(`[data-line="${focusLine}"] [data-qty-step="${focusStep}"]`);
      if (btn && !btn.disabled) btn.focus();
      else list.querySelector(`[data-line="${focusLine}"] [data-remove]`)?.focus();
    }
  }

  function bump() {
    if (!headerButton) return;
    headerButton.classList.remove('is-bumped');
    void headerButton.offsetWidth; // reinicia a animação
    headerButton.classList.add('is-bumped');
  }

  const render = () => { renderBadge(); renderDrawer(); };
  cart.subscribe(render);
  render();

  // ---- abrir ----
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-cart-open]')) {
      event.preventDefault();
      prefillForm(form);
      openDialog(dialog);
    }
  });

  // ---- mudar quantidade / remover ----
  list.addEventListener('click', (event) => {
    const line = event.target.closest('[data-line]');
    if (!line) return;
    const id = line.dataset.line;
    const step = event.target.closest('[data-qty-step]');
    if (step) {
      const next = cart.qty(id) + Number(step.dataset.qtyStep);
      if (next < 1) removeWithUndo(id);
      else cart.setQty(id, next);
      return;
    }
    if (event.target.closest('[data-remove]')) removeWithUndo(id);
  });

  function removeWithUndo(id) {
    const name = cart.lines().find((l) => l.product.id === id)?.product.name ?? 'Item';
    const snapshot = cart.remove(id);
    showToast(`${name} removido do carrinho.`, {
      action: { label: 'Desfazer', onClick: () => cart.restore(snapshot) },
    });
    if (!cart.count()) dialog.querySelector('.cart-empty .btn')?.focus();
  }

  $('[data-cart-clear]')?.addEventListener('click', () => {
    const snapshot = cart.clear();
    showToast('Carrinho esvaziado.', {
      action: { label: 'Desfazer', onClick: () => cart.restore(snapshot) },
    });
  });

  // ---- enviar pedido ----
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!cart.count()) return;
    const orderLines = cart.lines().filter((line) => line.available);
    if (!orderLines.length) {
      showToast('Os itens do carrinho estão esgotados no momento. Fale com a loja pelo WhatsApp.');
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    const customer = {
      name: (data.name ?? '').trim(),
      vehicle: (data.vehicle ?? '').trim(),
      delivery: data.delivery,
      notes: (data.notes ?? '').trim(),
    };
    saveCustomer(customer);
    openWhatsApp(buildOrderMessage(orderLines, cart.total(), customer));
    showToast('Pedido aberto no WhatsApp. Depois de enviar, quer esvaziar o carrinho?', {
      duration: 9000,
      action: { label: 'Esvaziar', onClick: () => { cart.clear(); form.elements.namedItem('notes').value = ''; } },
    });
  });

  return {
    /** Chamado pelo catálogo e pelos detalhes do produto. */
    add(id, qty = 1, sourceEl) {
      cart.add(id, qty);
      // Só anima a partir de um card da grade (dentro de um modal o clone ficaria por baixo dele).
      const img = sourceEl?.closest('.product')?.querySelector('.product__media img');
      flyToCart(img, headerButton).then(bump);
    },
  };
}
