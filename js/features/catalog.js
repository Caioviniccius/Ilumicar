/**
 * Tela do catálogo: filtros, busca, ordenação, paginação e cards.
 * O estado dos filtros fica na URL, então dá para compartilhar uma busca.
 */
import { $, escapeHTML, formatPrice, plural, debounce, prefersReducedMotion } from '../lib/dom.js';
import { createStore } from '../lib/store.js';
import { whatsappUrl } from '../lib/whatsapp.js';
import {
  CATALOG, CATEGORIES, SOCKETS, DEFAULT_FILTERS, PROMO_FILTER,
  applyFilters, facetCounts, filtersFromParams, filtersToParams,
} from './catalog-model.js';

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

/** "até 20/12" para promoções com prazo. */
export const saleUntil = (product) =>
  product.saleEndsAt ? `até ${shortDate.format(new Date(product.saleEndsAt))}` : '';

/** Preço com o "de" riscado quando o produto está em promoção. */
export function priceHTML(product) {
  const was = product.listPrice
    ? `<s class="price__was"><span class="visually-hidden">De </span>${formatPrice(product.listPrice)}</s>`
    : '';
  const now = product.listPrice ? `<span class="visually-hidden">por </span>` : '';
  return `<p class="price${product.listPrice ? ' price--sale' : ''}">${was}${now}<strong>${formatPrice(product.price)}</strong><small>${escapeHTML(product.unit)}</small></p>`;
}

/** Pergunta sobre um produto esgotado. */
const restockMessage = (product) =>
  `Olá, IlumiCar! O produto "${product.name}" está esgotado no site. Quando chega de novo?`;

const PAGE_SIZE = 12;

function cardHTML(product, inCartQty) {
  const badges = product.features
    .map((f) => `<span class="badge">${escapeHTML(f.charAt(0).toUpperCase() + f.slice(1))}</span>`)
    .join('');
  const temp = product.kelvin
    ? `<p class="product__temp"><i style="--swatch:${product.swatch}" aria-hidden="true"></i>${product.kelvin.toLocaleString('pt-BR')}K</p>`
    : '';
  const name = escapeHTML(product.name);
  const flags = [
    product.onSale && `<span class="flag flag--sale">-${product.discount}%</span>`,
    product.isNew && !product.onSale && '<span class="flag flag--new">Novo</span>',
    !product.inStock && '<span class="flag flag--out">Esgotado</span>',
  ].filter(Boolean).join('');
  const media = product.hasImage
    ? `<img src="${escapeHTML(product.thumb)}" srcset="${escapeHTML(product.thumb)} 480w, ${escapeHTML(product.image)} 1000w"
             sizes="(min-width: 960px) 280px, (min-width: 640px) 31vw, 47vw"
             alt="" width="480" height="480" loading="lazy" decoding="async">`
    : `<img src="${escapeHTML(product.image)}" alt="" width="480" height="480" loading="lazy" decoding="async" class="is-placeholder">`;
  const action = product.inStock
    ? `<button type="button" class="btn btn--primary" data-add="${product.id}" aria-label="Adicionar ${name} ao carrinho">
            <svg aria-hidden="true"><use href="#i-cart"/></svg><span data-add-label>Adicionar</span>
          </button>`
    : `<a class="btn btn--ghost" href="${escapeHTML(whatsappUrl(restockMessage(product)))}" target="_blank" rel="noopener"
             aria-label="${name} está esgotado. Perguntar no WhatsApp quando chega">Avise-me</a>`;
  const until = product.onSale && product.saleEndsAt ? `<p class="product__until">Promoção ${saleUntil(product)}</p>` : '';

  return `
    <article class="product${product.inStock ? '' : ' is-out'}" data-product="${product.id}">
      <button type="button" class="product__media" data-quickview="${product.id}" tabindex="-1" aria-hidden="true">
        ${media}
        ${flags ? `<span class="product__flags">${flags}</span>` : ''}
        <span class="product__incart" data-incart ${inCartQty ? '' : 'hidden'}>
          <svg aria-hidden="true"><use href="#i-check"/></svg><span data-incart-qty>${inCartQty}</span>
        </span>
      </button>
      <div class="product__body">
        <p class="product__cat">${escapeHTML(product.categoryLabels[0] ?? '')}${badges}</p>
        <h3 class="product__name"><button type="button" class="product__open" data-quickview="${product.id}">${name}</button></h3>
        ${temp}
        <p class="product__desc">${escapeHTML(product.description)}</p>
        <div class="product__foot">
          ${priceHTML(product)}
          ${until}
          ${action}
        </div>
      </div>
    </article>`;
}

function chipHTML({ value, label, count, pressed, promo = false }) {
  return `<button type="button" class="chip${promo ? ' chip--promo' : ''}" data-value="${escapeHTML(value)}" aria-pressed="${pressed}">
    ${escapeHTML(label)} <span class="chip__count" aria-hidden="true">${count}</span>
    <span class="visually-hidden">(${plural(count, 'produto', 'produtos')})</span>
  </button>`;
}

/** Troca o conteúdo com View Transitions quando o navegador suporta. */
function withTransition(update, animate) {
  if (animate && document.startViewTransition && !prefersReducedMotion()) {
    document.startViewTransition(update);
  } else {
    update();
  }
}

export function initCatalog({ cart, onAdd, onOpenProduct }) {
  const grid = $('[data-catalog-grid]');
  if (!grid) return;
  const searchInput = $('[data-catalog-search]');
  const sortSelect = $('[data-catalog-sort]');
  const categoryBar = $('[data-catalog-categories]');
  const socketBar = $('[data-catalog-sockets]');
  const status = $('[data-catalog-status]');
  const moreButton = $('[data-catalog-more]');
  const section = $('#produtos');

  const params = new URLSearchParams(window.location.search);
  const filters = createStore(filtersFromParams(params));
  let visible = PAGE_SIZE;
  let results = [];

  searchInput.value = filters.get().q;
  sortSelect.value = filters.get().sort;

  function syncUrl() {
    const url = new URL(window.location.href);
    filtersToParams(filters.get(), url.searchParams);
    window.history.replaceState(window.history.state, '', url);
  }

  function renderChips() {
    const f = filters.get();
    const counts = facetCounts(f);
    const promoChip = counts.categories[PROMO_FILTER] > 0 || f.category === PROMO_FILTER
      ? [{ value: PROMO_FILTER, label: 'Promoções', promo: true }]
      : [];
    categoryBar.innerHTML = [
      { value: 'todos', label: 'Todos' },
      ...promoChip,
      ...CATEGORIES.map((c) => ({ value: c.key, label: c.label })),
    ].map((c) => chipHTML({ ...c, count: counts.categories[c.value] ?? 0, pressed: f.category === c.value })).join('');

    socketBar.innerHTML = `<span class="chips__label" aria-hidden="true">Encaixe</span>${[
      { value: 'todos', label: 'Todos' },
      ...SOCKETS.map((s) => ({ value: s, label: s })),
    ].map((c) => chipHTML({ ...c, count: counts.sockets[c.value], pressed: f.socket === c.value })).join('')}`;
  }

  function renderStatus() {
    const f = filters.get();
    const total = results.length;
    if (!total) {
      status.textContent = 'Nenhum produto encontrado.';
      return;
    }
    const filtered = f.q || f.category !== 'todos' || f.socket !== 'todos';
    const shown = Math.min(visible, total);
    status.innerHTML = filtered
      ? `<strong>${plural(total, 'produto encontrado', 'produtos encontrados')}</strong>${shown < total ? `, mostrando ${shown}` : ''}.`
      : `<strong>${plural(total, 'produto', 'produtos')}</strong> no catálogo${shown < total ? `, mostrando ${shown}` : ''}.`;
  }

  function renderGrid() {
    if (!results.length) {
      const q = filters.get().q.trim();
      const ask = q
        ? `Olá, IlumiCar! Procurei "${q}" no site e não encontrei. Vocês têm?`
        : 'Olá, IlumiCar! Não encontrei no site o produto que procuro. Podem me ajudar?';
      grid.innerHTML = `
        <div class="catalog__empty">
          <p>${q ? `Nada encontrado para <strong>“${escapeHTML(q)}”</strong> com esses filtros.` : 'Nenhum produto com esses filtros.'}
          A gente pode ter a peça fora do site.</p>
          <button type="button" class="btn btn--ghost" data-clear-filters>Limpar filtros</button>
          <a class="btn btn--whatsapp" href="${escapeHTML(whatsappUrl(ask))}" target="_blank" rel="noopener">Perguntar no WhatsApp</a>
        </div>`;
    } else {
      grid.innerHTML = results.slice(0, visible).map((p) => cardHTML(p, cart.qty(p.id))).join('');
    }
    moreButton.hidden = visible >= results.length;
    if (!moreButton.hidden) {
      moreButton.textContent = `Mostrar mais produtos (${results.length - visible} restantes)`;
    }
    renderStatus();
  }

  function render({ animate = false } = {}) {
    results = applyFilters(filters.get());
    renderChips();
    withTransition(renderGrid, animate);
  }

  filters.subscribe((next, prev, meta) => {
    visible = PAGE_SIZE;
    syncUrl();
    render({ animate: meta.animate });
  });

  const update = (patch, meta = {}) => filters.set((f) => ({ ...f, ...patch }), meta);

  // ---- eventos ----
  searchInput.addEventListener('input', debounce(() => update({ q: searchInput.value }), 160));
  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      section.querySelector('.catalog__status')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    }
  });
  sortSelect.addEventListener('change', () => update({ sort: sortSelect.value }, { animate: true }));

  categoryBar.addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (chip) update({ category: chip.dataset.value }, { animate: true });
  });
  socketBar.addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    // Clicar de novo no encaixe ativo desmarca.
    const value = chip.dataset.value === filters.get().socket ? 'todos' : chip.dataset.value;
    update({ socket: value }, { animate: true });
  });

  moreButton.addEventListener('click', () => {
    const firstNew = visible;
    visible += PAGE_SIZE;
    renderGrid();
    // Leva o foco para o primeiro card novo (quem usa teclado não se perde).
    grid.children[firstNew]?.querySelector('.product__open')?.focus({ preventScroll: true });
  });

  grid.addEventListener('click', (event) => {
    const addButton = event.target.closest('[data-add]');
    if (addButton) {
      onAdd(addButton.dataset.add, addButton);
      return;
    }
    const opener = event.target.closest('[data-quickview]');
    if (opener) {
      onOpenProduct(opener.dataset.quickview, opener.closest('.product')?.querySelector('.product__open'));
      return;
    }
    if (event.target.closest('[data-clear-filters]')) {
      searchInput.value = '';
      sortSelect.value = DEFAULT_FILTERS.sort;
      filters.set({ ...DEFAULT_FILTERS }, { animate: true });
      searchInput.focus();
    }
  });

  // Marca "no carrinho" nos cards sem redesenhar a grade.
  cart.subscribe(() => {
    grid.querySelectorAll('[data-product]').forEach((card) => {
      const qty = cart.qty(card.dataset.product);
      const badge = card.querySelector('[data-incart]');
      badge.hidden = qty === 0;
      badge.querySelector('[data-incart-qty]').textContent = qty;
    });
  });

  // Quem chegou com filtros na URL vê o catálogo já filtrado.
  render();

  return {
    total: CATALOG.length,
    /** Filtra pela categoria e rola até o catálogo (usado por links externos). */
    showCategory(category) {
      update({ category }, { animate: true });
      section.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    },
  };
}
