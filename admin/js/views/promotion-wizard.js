/** Assistente de promoção em 2 passos: escolher os produtos, depois o desconto e o prazo. */
import { loadProducts, loadCategories, setSale } from '../state.js';
import { saleState, thumbHTML, priceLine } from '../model.js';
import { navigate, setDirty } from '../router.js';
import { esc, icon, toast, toastError, busy, money, shortDate, focusFirstError } from '../ui.js';
import { saleDefaults, saleFieldsHTML, bindSaleFields } from './sale-fields.js';
import { normalize, debounce } from '../../../js/lib/dom.js';

export default {
  meta: { title: 'Criar promoção', tab: 'promos', back: '#promocoes', editing: true },

  async mount(root, { isCurrent }) {
    root.innerHTML = '<div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div>';
    const [all, categories] = await Promise.all([loadProducts(), loadCategories()]);
    if (!isCurrent()) return undefined;

    const products = all.filter((p) => p.active);
    const chosen = new Set();
    let step = 1;
    let search = '';
    let filter = 'todos';

    const savebar = document.createElement('div');
    savebar.className = 'savebar';
    document.body.append(savebar);

    const filters = [
      { key: 'todos', label: 'Todos', test: () => true },
      ...categories.map((c) => ({ key: c.key, label: c.label, test: (p) => p.categories.includes(c.key) })),
    ].filter((f) => f.key === 'todos' || products.some(f.test));

    function visible() {
      const f = filters.find((x) => x.key === filter) ?? filters[0];
      const terms = normalize(search).split(/\s+/).filter(Boolean);
      return products.filter((p) => f.test(p) && terms.every((t) => normalize(p.name).includes(t)));
    }

    // ---------- Passo 1 ----------
    function renderStep1() {
      step = 1;
      root.innerHTML = `
        <div class="steps" aria-hidden="true"><span class="is-done"></span><span></span></div>
        <div class="page-head"><h2>Quais produtos?</h2><p>Toque para marcar. Pode escolher quantos quiser.</p></div>
        <div class="searchbar" style="top:calc(56px + var(--safe-t))">
          <div class="search">${icon('search')}
            <input class="input" type="search" placeholder="Buscar produto" aria-label="Buscar produto" enterkeyhint="search" data-search value="${esc(search)}">
          </div>
          <div class="chips chips--scroll" data-filters>
            ${filters.map((f) => `<button type="button" class="chip" data-filter="${esc(f.key)}" aria-pressed="${f.key === filter}">${esc(f.label)}</button>`).join('')}
          </div>
        </div>
        <div class="card__head" style="margin:8px 2px">
          <p class="list-count" style="flex:1;margin:0" data-count></p>
          <button type="button" class="btn btn--ghost btn--sm" data-toggle-all></button>
        </div>
        <ul class="list" data-list></ul>`;
      root.querySelector('[data-search]').addEventListener('input', debounce((event) => {
        search = event.target.value;
        renderList();
      }, 120));
      root.querySelector('[data-filters]').addEventListener('click', (event) => {
        const chip = event.target.closest('[data-filter]');
        if (!chip) return;
        filter = chip.dataset.filter;
        root.querySelectorAll('[data-filter]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        renderList();
      });
      root.querySelector('[data-toggle-all]').addEventListener('click', () => {
        const shown = visible();
        const allChosen = shown.every((p) => chosen.has(p.id));
        shown.forEach((p) => (allChosen ? chosen.delete(p.id) : chosen.add(p.id)));
        renderList();
        renderBar();
      });
      root.querySelector('[data-list]').addEventListener('change', (event) => {
        const box = event.target.closest('[data-pick]');
        if (!box) return;
        if (box.checked) chosen.add(box.value); else chosen.delete(box.value);
        setDirty(chosen.size > 0, 'Sair sem criar a promoção?');
        renderBar();
        updateToggleAll();
      });
      renderList();
      renderBar();
    }

    function updateToggleAll() {
      const shown = visible();
      const button = root.querySelector('[data-toggle-all]');
      button.hidden = !shown.length;
      button.textContent = shown.length && shown.every((p) => chosen.has(p.id)) ? 'Desmarcar todos' : 'Marcar todos';
    }

    function renderList() {
      const shown = visible();
      root.querySelector('[data-count]').textContent = `${shown.length} ${shown.length === 1 ? 'produto' : 'produtos'}`;
      root.querySelector('[data-list]').innerHTML = shown.length
        ? shown.map((p) => `
          <li><label class="row">
            <input type="checkbox" class="row__check" value="${esc(p.id)}" data-pick ${chosen.has(p.id) ? 'checked' : ''}>
            <span class="row__main">
              ${thumbHTML(p, 52)}
              <span class="row__body">
                <span class="row__title">${esc(p.name)}</span>
                <span class="row__meta">${priceLine(p)}</span>
              </span>
            </span>
          </label></li>`).join('')
        : `<li class="empty">${icon('search')}<strong>Nenhum produto encontrado</strong></li>`;
      updateToggleAll();
    }

    // ---------- Passo 2 ----------
    let saleFields = null;
    function chosenProducts() {
      return products.filter((p) => chosen.has(p.id));
    }

    function renderStep2() {
      step = 2;
      const items = chosenProducts();
      const replacing = items.filter((p) => saleState(p) === 'active').length;
      root.innerHTML = `
        <div class="steps" aria-hidden="true"><span class="is-done"></span><span class="is-done"></span></div>
        <div class="page-head"><h2>Qual desconto?</h2>
          <p>${items.length} ${items.length === 1 ? 'produto escolhido' : 'produtos escolhidos'}.
          ${replacing ? `${replacing} já ${replacing === 1 ? 'estava' : 'estavam'} em promoção e ${replacing === 1 ? 'vai' : 'vão'} ficar com o novo desconto.` : ''}</p></div>
        <section class="card">
          ${saleFieldsHTML(saleDefaults(null))}
        </section>
        <h3 class="section-title">Como fica no site</h3>
        <section class="card"><ul class="preview-list" data-preview></ul></section>`;
      saleFields = bindSaleFields(root, {
        basePrice: () => (items.length === 1 ? Number(items[0].price) : null),
        onChange: renderPreview,
      });
      renderPreview();
      renderBar();
      root.querySelector('[data-sale-value]').focus();
    }

    function renderPreview() {
      const list = root.querySelector('[data-preview]');
      const { mode, value, endsAt } = saleFields.peek();
      const until = endsAt ? ` até ${shortDate(endsAt)}` : '';
      list.innerHTML = chosenProducts().map((p) => {
        const base = Number(p.price);
        let after = null;
        if (value) after = mode === 'percent' ? Math.round(base * (100 - value)) / 100 : value;
        const valid = after != null && after > 0 && after < base;
        return `<li><span>${esc(p.name)}</span>
          <b>${valid ? `<s>${money(base)}</s>${money(after)}` : after != null ? '<span style="color:var(--danger)">inválido</span>' : money(base)}</b></li>`;
      }).join('');
      list.insertAdjacentHTML('beforeend', value ? `<li><span class="muted">Validade</span><b style="color:var(--text)">${until ? until.trim() : 'até você encerrar'}</b></li>` : '');
    }

    // ---------- Barra inferior ----------
    function renderBar() {
      if (step === 1) {
        savebar.innerHTML = `<button type="button" class="btn btn--primary" data-next ${chosen.size ? '' : 'disabled'}>
          ${chosen.size ? `Continuar com ${chosen.size}` : 'Escolha os produtos'}</button>`;
        savebar.querySelector('[data-next]').addEventListener('click', () => {
          renderStep2();
          window.scrollTo(0, 0);
        });
      } else {
        savebar.innerHTML = `
          <button type="button" class="btn btn--ghost" data-prev style="flex:0 0 auto">${icon('back')} Voltar</button>
          <button type="button" class="btn btn--primary" data-apply>${icon('check')} Ativar promoção</button>`;
        savebar.querySelector('[data-prev]').addEventListener('click', () => {
          renderStep1();
          window.scrollTo(0, 0);
        });
        savebar.querySelector('[data-apply]').addEventListener('click', (event) => apply(event.currentTarget));
      }
    }

    async function apply(button) {
      const items = chosenProducts();
      const result = saleFields.read(items.map((p) => Number(p.price)));
      if (!result) {
        focusFirstError(root);
        return;
      }
      await busy(button, async () => {
        try {
          const count = await setSale(items.map((p) => p.id), result);
          setDirty(false);
          toast(`Promoção ativada em ${count} ${count === 1 ? 'produto' : 'produtos'}.`);
          navigate('#promocoes');
        } catch (error) {
          toastError(error);
        }
      });
    }

    renderStep1();
    return () => savebar.remove();
  },
};
