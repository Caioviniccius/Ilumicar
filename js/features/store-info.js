/**
 * Coloca na página os dados da loja que vêm do painel:
 * contato, aviso no topo, preços dos serviços, itens da lavagem e fotos de antes e depois.
 *
 * O index.html já traz os mesmos textos fixos (para quem está sem JavaScript
 * e para os buscadores); aqui eles só são atualizados.
 */
import { STORE } from '../config.js';
import { $, $$, escapeHTML, formatPrice } from '../lib/dom.js';
import { enhanceWhatsAppLinks } from '../lib/whatsapp.js';

/** "R$ 150 o par", ou "Sob consulta" quando o preço não foi definido. */
export const servicePriceLabel = (service) =>
  service && service.price != null
    ? `${formatPrice(service.price)}${service.unit ? ` ${service.unit}` : ''}`
    : 'Sob consulta';

function setText(selector, value) {
  $$(selector).forEach((el) => { el.textContent = value; });
}

function toggleRow(name, visible) {
  $$(`[data-store-row="${name}"]`).forEach((row) => { row.hidden = !visible; });
}

function applyContact(settings) {
  Object.assign(STORE, {
    whatsapp: settings.whatsapp,
    phoneDisplay: settings.phoneDisplay,
    email: settings.email,
    address: settings.address,
  });

  setText('[data-store="phone"]', settings.phoneDisplay);
  setText('[data-store="address"]', settings.address);
  $$('[data-store="map"]').forEach((link) => {
    link.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`;
  });

  setText('[data-store="email"]', settings.email);
  $$('a[data-store="email"]').forEach((link) => { link.href = `mailto:${settings.email}`; });
  toggleRow('email', Boolean(settings.email));

  setText('[data-store="hours"]', settings.hours);
  toggleRow('hours', Boolean(settings.hours));

  // Todos os links do WhatsApp passam a usar o número salvo no painel.
  enhanceWhatsAppLinks();
}

function applyNotice({ text, active }) {
  const notice = $('[data-notice]');
  if (!notice) return;
  notice.hidden = !(active && text);
  if (!notice.hidden) $('[data-notice-text]', notice).textContent = text;
}

function applyServices(services) {
  const byId = new Map(services.map((s) => [s.id, s]));

  $$('[data-service-price]').forEach((el) => {
    const service = byId.get(el.dataset.servicePrice);
    el.textContent = service ? servicePriceLabel(service) : 'Indisponível';
  });

  // Bloco grande de preço (clareamento): "R$ 150" em destaque e a unidade ao lado.
  $$('[data-service-price-block]').forEach((el) => {
    const service = byId.get(el.dataset.servicePriceBlock);
    if (!service) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.innerHTML = service.price != null
      ? `<strong>${escapeHTML(formatPrice(service.price))}</strong>${service.unit ? ` ${escapeHTML(service.unit)}` : ''}`
      : '<strong class="is-text">Sob consulta</strong>';
  });

  // Frase dentro de um parágrafo: " R$ 150 o par." ou " Valor sob consulta."
  $$('[data-service-inline]').forEach((el) => {
    const service = byId.get(el.dataset.serviceInline);
    el.textContent = service?.price != null ? ` ${servicePriceLabel(service)}.` : ' Valor sob consulta.';
  });

  // Serviço desativado no painel: some o botão de agendar.
  $$('[data-book]').forEach((button) => {
    button.hidden = !byId.has(button.dataset.book);
  });
}

function applyWashItems(items) {
  const body = $('[data-wash-items]');
  if (!body || !items.length) return;
  const cell = (included) => (included
    ? '<td><svg class="wash-check" role="img" aria-label="Incluído"><use href="#i-check"/></svg></td>'
    : '<td><span class="wash-no" role="img" aria-label="Não incluído"></span></td>');
  body.innerHTML = items
    .map((item) => `<tr><th scope="row">${escapeHTML(item.label)}</th>${cell(item.conv)}${cell(item.prem)}</tr>`)
    .join('');
}

function applyMedia(media) {
  $$('[data-media]').forEach((img) => {
    const src = media[img.dataset.media];
    if (src && img.getAttribute('src') !== src) img.src = src;
  });
}

export function applyStoreInfo({ settings, services }) {
  applyContact(settings);
  applyNotice(settings.notice);
  applyServices(services);
  applyWashItems(settings.washItems);
  applyMedia(settings.media);
}
