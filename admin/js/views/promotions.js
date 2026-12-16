/** Promoções: o que está valendo agora, o que já terminou e o atalho para criar em lote. */
import { loadProducts, clearSale } from '../state.js';
import { saleState, thumbHTML, priceLine } from '../model.js';
import { esc, icon, toast, toastError, confirmSheet, busy, money } from '../ui.js';

export default {
  meta: { title: 'Promoções', tab: 'promos' },

  async mount(root, { isCurrent }) {
    root.innerHTML = '<div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div>';
    let products = await loadProducts();
    if (!isCurrent()) return;

    function render() {
      const active = products.filter((p) => saleState(p) === 'active');
      const expired = products.filter((p) => saleState(p) === 'expired');
      root.innerHTML = `
        <div class="page-head">
          <h2>Promoções</h2>
          <p>Coloque desconto em um ou vários produtos de uma vez. O site mostra o preço antigo riscado e a porcentagem.</p>
        </div>
        <a class="btn btn--primary btn--block" href="#promocoes/nova">${icon('plus')} Criar promoção</a>

        <div class="card__head" style="margin:26px 4px 10px">
          <h3 class="section-title" style="margin:0;flex:1">Valendo agora (${active.length})</h3>
          ${active.length > 1 ? `<button type="button" class="btn btn--ghost btn--sm" data-end-all>Encerrar todas</button>` : ''}
        </div>
        ${active.length ? `<ul class="list">${active.map((p) => rowHTML(p)).join('')}</ul>`
          : `<div class="empty">${icon('tag')}<strong>Nenhuma promoção ativa</strong><span>Toque em "Criar promoção" para começar.</span></div>`}

        ${expired.length ? `
          <div class="card__head" style="margin:26px 4px 10px">
            <h3 class="section-title" style="margin:0;flex:1">Já terminaram (${expired.length})</h3>
            <button type="button" class="btn btn--ghost btn--sm" data-clear-expired>Limpar</button>
          </div>
          <p class="field__hint" style="margin:-4px 4px 10px">Não aparecem mais no site. Limpar só arruma esta lista.</p>
          <ul class="list">${expired.map((p) => rowHTML(p, true)).join('')}</ul>` : ''}`;
    }

    function rowHTML(p, expired = false) {
      return `
        <li class="row" data-id="${esc(p.id)}">
          <a class="row__main" href="#produtos/${encodeURIComponent(p.id)}">
            ${thumbHTML(p)}
            <span class="row__body">
              <span class="row__title">${esc(p.name)}</span>
              <span class="row__meta">${expired ? `<strong>${money(p.price)}</strong> <span>promoção encerrada</span>` : priceLine(p)}</span>
            </span>
          </a>
          ${expired ? '' : `<button type="button" class="btn btn--ghost btn--sm" data-end="${esc(p.id)}" aria-label="Encerrar promoção de ${esc(p.name)}">Encerrar</button>`}
        </li>`;
    }

    async function end(ids, message) {
      await clearSale(ids);
      products = products.map((p) => (ids.includes(p.id) ? { ...p, sale_price: null, sale_ends_at: null } : p));
      render();
      toast(message);
    }

    root.addEventListener('click', async (event) => {
      const single = event.target.closest('[data-end]');
      if (single) {
        const product = products.find((p) => p.id === single.dataset.end);
        await busy(single, () => end([product.id], 'Promoção encerrada. O preço normal já voltou no site.').catch(toastError));
        return;
      }
      if (event.target.closest('[data-end-all]')) {
        const ids = products.filter((p) => saleState(p) === 'active').map((p) => p.id);
        const ok = await confirmSheet({
          title: `Encerrar ${ids.length} promoções?`,
          body: 'Todos os produtos voltam ao preço normal no site.',
          confirm: 'Encerrar todas',
          danger: true,
        });
        if (ok) await end(ids, 'Promoções encerradas.').catch(toastError);
        return;
      }
      const clear = event.target.closest('[data-clear-expired]');
      if (clear) {
        const ids = products.filter((p) => saleState(p) === 'expired').map((p) => p.id);
        await busy(clear, () => end(ids, 'Lista limpa.').catch(toastError));
      }
    });

    render();
  },
};
