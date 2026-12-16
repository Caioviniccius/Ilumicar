/** Início: números da loja, atalhos e se a "pessoa fantasma" está funcionando. */
import { loadProducts, loadSettings, loadHeartbeat } from '../state.js';
import { saleState, thumbHTML, priceLine } from '../model.js';
import { esc, icon, relativeTime, shortDate } from '../ui.js';

const HOUR = 60 * 60 * 1000;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function heartbeatCard(beat) {
  const age = beat ? Date.now() - Date.parse(beat.beat_at) : Infinity;
  const ok = age < 36 * HOUR;
  const text = beat
    ? ok
      ? `Último acesso automático ${relativeTime(beat.beat_at)}. O banco gratuito continua ativo.`
      : `O acesso automático não roda ${relativeTime(beat.beat_at)}. Sem ele, o Supabase pausa o banco depois de 7 dias sem uso. Avise quem cuida do site.`
    : 'Ainda não houve nenhum acesso automático.';
  return `
    <section class="card status ${ok ? '' : 'status--warn'}" aria-live="polite">
      <span class="status__icon">${icon('ghost')}</span>
      <div>
        <strong>Pessoa fantasma ${ok ? 'ativa' : 'parada'}</strong>
        <p>${esc(text)}</p>
      </div>
    </section>`;
}

export default {
  meta: { title: 'Início', tab: 'home' },

  async mount(root, { isCurrent }) {
    root.innerHTML = `
      <div class="hello"><h2>${greeting()}!</h2><p>O que você muda aqui aparece no site na hora.</p></div>
      <div class="stats">${'<div class="skeleton-row"></div>'.repeat(4)}</div>`;

    const [products, settings, beat] = await Promise.all([
      loadProducts(),
      loadSettings(),
      loadHeartbeat().catch(() => null),
    ]);
    if (!isCurrent()) return;

    const visible = products.filter((p) => p.active);
    const onSale = products.filter((p) => saleState(p) === 'active');
    const out = products.filter((p) => !p.in_stock);
    const hidden = products.filter((p) => !p.active);
    const soon = onSale
      .filter((p) => p.sale_ends_at && Date.parse(p.sale_ends_at) - Date.now() < 3 * 24 * HOUR)
      .sort((a, b) => Date.parse(a.sale_ends_at) - Date.parse(b.sale_ends_at));

    root.innerHTML = `
      <div class="hello"><h2>${greeting()}!</h2><p>O que você muda aqui aparece no site na hora.</p></div>

      <div class="stats">
        <a class="stat" href="#produtos"><strong>${visible.length}</strong><span>produtos no site</span></a>
        <a class="stat ${onSale.length ? 'stat--sale' : ''}" href="#promocoes"><strong>${onSale.length}</strong><span>em promoção</span></a>
        <a class="stat ${out.length ? 'stat--out' : ''}" href="#produtos?filtro=esgotados"><strong>${out.length}</strong><span>esgotados</span></a>
        <a class="stat" href="#produtos?filtro=ocultos"><strong>${hidden.length}</strong><span>ocultos</span></a>
      </div>

      <h3 class="section-title">Atalhos</h3>
      <div class="quick">
        <a class="btn" href="#produtos/novo">${icon('plus')} Novo produto ${icon('back')}</a>
        <a class="btn" href="#promocoes/nova">${icon('tag')} Criar promoção ${icon('back')}</a>
        <a class="btn" href="#loja">${icon('store')} Aviso e contato ${icon('back')}</a>
      </div>

      ${settings.notice_active && settings.notice_text ? `
        <h3 class="section-title">Aviso no site</h3>
        <a class="card status" href="#loja" style="text-decoration:none;color:inherit">
          <span class="notice-preview" style="margin:0"><i></i>${esc(settings.notice_text)}</span>
        </a>` : ''}

      ${soon.length ? `
        <h3 class="section-title">Promoções terminando</h3>
        <ul class="list">
          ${soon.map((p) => `
            <li class="row">
              <a class="row__main" href="#produtos/${encodeURIComponent(p.id)}">
                ${thumbHTML(p)}
                <span class="row__body">
                  <span class="row__title">${esc(p.name)}</span>
                  <span class="row__meta">${priceLine(p)}</span>
                  <span class="row__meta">Termina ${esc(shortDate(p.sale_ends_at))}</span>
                </span>
              </a>
            </li>`).join('')}
        </ul>` : ''}

      <h3 class="section-title">Sistema</h3>
      ${heartbeatCard(beat)}`;
  },
};
