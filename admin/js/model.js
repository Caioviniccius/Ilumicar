/** Regras de produto usadas por várias telas do painel (dados como vêm do banco). */
import { mediaURL } from './supa.js';
import { esc, icon, money, shortDate } from './ui.js';

/** 'active' (valendo agora), 'expired' (já terminou) ou 'none'. */
export function saleState(product, now = Date.now()) {
  if (product.sale_price == null) return 'none';
  const sale = Number(product.sale_price);
  if (!(sale > 0) || !(sale < Number(product.price))) return 'none';
  if (!product.sale_ends_at) return 'active';
  return Date.parse(product.sale_ends_at) > now ? 'active' : 'expired';
}

export const discountOf = (product) =>
  Math.round((1 - Number(product.sale_price) / Number(product.price)) * 100);

/** Linha de preço curta para listas. */
export function priceLine(product) {
  if (saleState(product) === 'active') {
    const until = product.sale_ends_at ? ` · até ${shortDate(product.sale_ends_at)}` : '';
    return `<s>${money(product.price)}</s> <strong class="sale">${money(product.sale_price)}</strong> <span class="sale">-${discountOf(product)}%${until}</span>`;
  }
  return `<strong>${money(product.price)}</strong> <span>${esc(product.unit)}</span>`;
}

export function thumbHTML(product, size = 60) {
  const src = product.thumb || product.image;
  if (!src) return `<span class="row__thumb row__thumb--empty" aria-hidden="true">${icon('camera')}</span>`;
  return `<img class="row__thumb" src="${esc(mediaURL(src))}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`;
}

export function pillsHTML(product) {
  const pills = [];
  if (!product.active) pills.push(`<span class="pill pill--hidden">Oculto</span>`);
  if (!product.in_stock) pills.push(`<span class="pill pill--out">Esgotado</span>`);
  if (product.featured) pills.push(`<span class="pill pill--star">${icon('star')}Destaque</span>`);
  if (saleState(product) === 'active') pills.push(`<span class="pill pill--sale">Promoção</span>`);
  return pills.join('');
}
