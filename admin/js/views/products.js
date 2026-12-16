/** Lista de produtos: busca, filtros e o liga/desliga "visível no site" com um toque. */
import { loadProducts, loadCategories, updateProduct, cached } from '../state.js';
import { saleState, thumbHTML, priceLine, pillsHTML } from '../model.js';
import { esc, icon, toast, toastError, switchHTML } from '../ui.js';
import { normalize, debounce } from '../../../js/lib/dom.js';

const FILTERS = [
  { key: 'todos', label: 'Todos', test: () => true },
  { key: 'promocao', label: 'Em promoção', test: (p) => saleState(p) === 'active' },
  { key: 'esgotados', label: 'Esgotados', test: (p) => !p.in_stock },
  { key: 'ocultos', label: 'Ocultos', test: (p) => !p.active },
  { key: 'destaques', label: 'Destaques', test: (p) => p.featured },
];

// Busca e filtro continuam iguais ao voltar do editor.
const memory = { search: '', filter: 'todos' };

export default {
  meta: { title: 'Produtos', tab: 'products' },

  async mount(root, { query, isCurrent }) {
    if (query.get('filtro')) memory.filter = query.get('filtro');

    root.innerHTML = `
      <div class="searchbar">
        <div class="search">
          ${icon('search')}
          <input class="input" type="search" placeholder="Buscar produto" aria-label="Buscar produto"
                 enterkeyhint="search" autocomplete="off" data-search>
        </div>
        <div class="chips chips--scroll" role="toolbar" aria-label="Filtrar" data-filters></div>
      </div>
      <p class="list-count" aria-live="polite" data-count></p>
      <ul class="list" data-list>${'<li class="skeleton-row"></li>'.repeat(6)}</ul>`;

    const fab = document.createElement('a');
    fab.className = 'fab';
    fab.href = '#produtos/novo';
    fab.innerHTML = `${icon('plus')} Novo produto`;
    document.body.append(fab);

    const search = root.querySelector('[data-search]');
    const filtersEl = root.querySelector('[data-filters]');
    const list = root.querySelector('[data-list]');
    const count = root.querySelector('[data-count]');
    search.value = memory.search;

    let products = cached('products') ?? [];
    let categories = cached('categories') ?? [];

    const allFilters = () => [
      ...FILTERS,
      ...categories.map((c) => ({ key: `cat:${c.key}`, label: c.label, test: (p) => p.categories.includes(c.key) })),
    ];

    function renderFilters() {
      const filters = allFilters();
      if (!filters.some((f) => f.key === memory.filter)) memory.filter = 'todos';
      filtersEl.innerHTML = filters.map((f) => {
        const n = products.filter(f.test).length;
        if (n === 0 && f.key !== 'todos' && f.key !== memory.filter) return '';
        return `<button type="button" class="chip" data-filter="${esc(f.key)}" aria-pressed="${f.key === memory.filter}">
          ${esc(f.label)} <span class="chip__count">${n}</span></button>`;
      }).join('');
    }

    function renderList() {
      const filter = allFilters().find((f) => f.key === memory.filter) ?? FILTERS[0];
      const terms = normalize(memory.search).split(/\s+/).filter(Boolean);
      const shown = products.filter((p) => {
        if (!filter.test(p)) return false;
        if (!terms.length) return true;
        const text = normalize(`${p.name} ${p.description} ${p.id}`);
        return terms.every((t) => text.includes(t));
      });
      count.textContent = `${shown.length} ${shown.length === 1 ? 'produto' : 'produtos'}`;
      if (!shown.length) {
        list.innerHTML = `<li class="empty">${icon('search')}<strong>Nenhum produto encontrado</strong>
          <span>Tente outra palavra ou outro filtro.</span></li>`;
        return;
      }
      list.innerHTML = shown.map((p) => `
        <li class="row ${p.active ? '' : 'is-hidden'}" data-id="${esc(p.id)}">
          <a class="row__main" href="#produtos/${encodeURIComponent(p.id)}">
            ${thumbHTML(p)}
            <span class="row__body">
              <span class="row__title">${esc(p.name)}</span>
              <span class="row__meta">${priceLine(p)}</span>
              ${pillsHTML(p) ? `<span class="row__meta">${pillsHTML(p)}</span>` : ''}
            </span>
          </a>
          ${switchHTML({ label: `Mostrar ${p.name} no site`, checked: p.active, compact: true, attrs: 'data-visible' })}
        </li>`).join('');
    }

    function renderAll() {
      renderFilters();
      renderList();
    }

    if (products.length) renderAll();

    search.addEventListener('input', debounce(() => {
      memory.search = search.value;
      renderList();
    }, 120));

    filtersEl.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-filter]');
      if (!chip) return;
      memory.filter = chip.dataset.filter;
      renderFilters();
      renderList();
      chip.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
    });

    list.addEventListener('change', async (event) => {
      const input = event.target.closest('[data-visible]');
      if (!input) return;
      const row = input.closest('[data-id]');
      const id = row.dataset.id;
      const active = input.checked;
      input.disabled = true;
      row.classList.toggle('is-hidden', !active);
      try {
        const saved = await updateProduct(id, { active });
        products = products.map((p) => (p.id === id ? saved : p));
        toast(active ? 'Produto visível no site' : 'Produto escondido do site');
        renderFilters();
        // Só atualiza as etiquetas da linha, sem tirar o item do lugar enquanto a pessoa mexe.
        const meta = row.querySelectorAll('.row__meta')[1];
        if (meta) meta.innerHTML = pillsHTML(saved);
        else if (pillsHTML(saved)) row.querySelector('.row__body').insertAdjacentHTML('beforeend', `<span class="row__meta">${pillsHTML(saved)}</span>`);
      } catch (error) {
        input.checked = !active;
        row.classList.toggle('is-hidden', active);
        toastError(error);
      } finally {
        input.disabled = false;
      }
    });

    [products, categories] = await Promise.all([loadProducts(), loadCategories()]);
    if (isCurrent()) renderAll();

    return () => fab.remove();
  },
};
