/** Utilitários de DOM e formatação, sem dependências. */

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapa texto antes de colocá-lo dentro de innerHTML. */
export const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** "R$ 1.234,50" (com espaço comum, para funcionar bem em mensagens). */
export const formatBRL = (value) => brl.format(value).replace(/ /g, ' ');

/** Igual a formatBRL, mas sem ",00" em valores redondos: "R$ 150" e "R$ 249,90". */
export const formatPrice = (value) =>
  Number.isInteger(value) ? formatBRL(value).replace(/,00$/, '') : formatBRL(value);

/** Minúsculas e sem acentos, para buscas: "Faróis" -> "farois". */
export const normalize = (value) =>
  String(value).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** plural(1, 'item', 'itens') -> "1 item"; plural(3, ...) -> "3 itens". */
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function debounce(fn, wait) {
  let timer = 0;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
/** Consultado na hora (a preferência pode mudar com a página aberta). */
export const prefersReducedMotion = () => motionQuery.matches;

/** Data local no formato do <input type="date"> (YYYY-MM-DD), sem erro de fuso. */
export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "2026-12-18" -> Date local (meia-noite no fuso do usuário). */
export function fromISODate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}
