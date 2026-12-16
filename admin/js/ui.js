/** Peças de interface do painel: avisos, confirmação, formatação de dinheiro e telefone. */
import { escapeHTML } from '../../js/lib/dom.js';
import { friendlyError } from './supa.js';

export { escapeHTML as esc };

export const icon = (name, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/* ---------- Avisos (toasts) ---------- */

const toastRoot = () => document.querySelector('[data-toasts]');

export function toast(message, { type = 'ok', timeout = 3200 } = {}) {
  const root = toastRoot();
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = `${icon(type === 'error' ? 'close' : 'check')}<span>${escapeHTML(message)}</span>`;
  root.append(el);
  while (root.children.length > 3) root.firstElementChild.remove();
  const leave = () => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 220);
  };
  const timer = setTimeout(leave, type === 'error' ? Math.max(timeout, 5200) : timeout);
  el.addEventListener('click', () => { clearTimeout(timer); leave(); });
}

export const toastError = (error) => toast(friendlyError(error), { type: 'error' });

/* ---------- Confirmação (folha que sobe de baixo) ---------- */

export function confirmSheet({ title, body = '', confirm = 'Confirmar', cancel = 'Cancelar', danger = false }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'sheet';
    dialog.innerHTML = `
      <form method="dialog" class="sheet__body">
        <h2>${escapeHTML(title)}</h2>
        ${body ? `<p>${escapeHTML(body)}</p>` : ''}
        <div class="sheet__actions">
          <button class="btn ${danger ? 'btn--danger-solid' : 'btn--primary'} btn--block" value="ok">${escapeHTML(confirm)}</button>
          <button class="btn btn--ghost btn--block" value="cancel">${escapeHTML(cancel)}</button>
        </div>
      </form>`;
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'ok');
      dialog.remove();
    });
    // Toque fora da folha fecha.
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close('cancel');
    });
    dialog.showModal();
    dialog.querySelector('[value="cancel"]').focus();
  });
}

/* ---------- Botão ocupado ---------- */

/** Desabilita o botão e mostra o carregando enquanto a tarefa roda. */
export async function busy(button, task) {
  if (!button || button.classList.contains('is-busy')) return undefined;
  const label = button.innerHTML;
  button.classList.add('is-busy');
  button.setAttribute('aria-busy', 'true');
  button.disabled = true;
  try {
    return await task();
  } finally {
    if (button.isConnected) {
      button.classList.remove('is-busy');
      button.removeAttribute('aria-busy');
      button.disabled = false;
      button.innerHTML = label;
    }
  }
}

/* ---------- Dinheiro ---------- */

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const money = (value) => brl.format(value).replace(/ /g, ' ');

/** Valor para preencher um campo: 150 -> "150,00". */
export const moneyInput = (value) =>
  value == null || value === '' ? '' : Number(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Lê o que a pessoa digitou: "150", "150,5", "1.500", "1.500,90", "R$ 99,90", "99.90".
 * @returns {number|null} null se vazio; NaN se inválido
 */
export function parseMoney(text) {
  const original = String(text ?? '').trim();
  if (!original) return null;
  // Só aceita números, ponto, vírgula, espaço e "R$".
  if (/[^\d.,\sR$]/i.test(original.replace(/^R\$/i, ''))) return NaN;
  const raw = original.replace(/[^\d.,]/g, '');
  if (!raw) return NaN;
  let normalized;
  if (raw.includes(',')) {
    normalized = raw.replace(/\./g, '').replace(',', '.');
    if (normalized.includes(',')) return NaN;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(raw)) {
    normalized = raw.replace(/\./g, ''); // "1.500" = mil e quinhentos
  } else {
    normalized = raw;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Math.round(Number(normalized) * 100) / 100;
}

/* ---------- Telefone ---------- */

/** "557488460249" ou "74 8846-0249" -> só os dígitos nacionais (DDD + número). */
export function nationalDigits(value) {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
  return digits.replace(/^0+/, '');
}

/** "74988460249" -> "(74) 98846-0249"; "7488460249" -> "(74) 8846-0249". */
export function formatPhone(digits) {
  const d = nationalDigits(digits);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

/* ---------- Datas ---------- */

const day = 24 * 60 * 60 * 1000;

export function relativeTime(value, now = Date.now()) {
  const time = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(time)) return '';
  const diff = Math.max(0, now - time);
  if (diff < 60_000) return 'agora há pouco';
  if (diff < 3_600_000) return `há ${Math.floor(diff / 60_000)} min`;
  if (diff < day) return `há ${Math.floor(diff / 3_600_000)} h`;
  if (diff < 2 * day) return 'ontem';
  return `há ${Math.floor(diff / day)} dias`;
}

/** "20/12" (ou "20/12/2027" se for de outro ano). */
export function shortDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('pt-BR', sameYear ? { day: '2-digit', month: '2-digit' } : undefined);
}

/** Fim do dia (23:59:59) daqui a N dias, no fuso de quem está usando. */
export function endOfDayIn(days, from = new Date()) {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days, 23, 59, 59, 0);
  return date;
}

/* ---------- Texto ---------- */

export function slugify(text, max = 40) {
  return String(text)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
}

export function randomSuffix(length = 4) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}

/* ---------- Formulário ---------- */

/** Interruptor acessível (checkbox com aparência de chave). */
export function switchHTML({ name, label, hint = '', checked = false, compact = false, attrs = '' }) {
  if (compact) {
    return `<label class="switch switch--compact">
      <input type="checkbox" ${name ? `name="${name}"` : ''} ${checked ? 'checked' : ''} ${attrs} aria-label="${escapeHTML(label)}">
      <span class="switch__track" aria-hidden="true"></span>
    </label>`;
  }
  return `<label class="switch">
    <span class="switch__text"><strong>${escapeHTML(label)}</strong>${hint ? `<small>${escapeHTML(hint)}</small>` : ''}</span>
    <input type="checkbox" ${name ? `name="${name}"` : ''} ${checked ? 'checked' : ''} ${attrs}>
    <span class="switch__track" aria-hidden="true"></span>
  </label>`;
}

/** Mostra (ou limpa) o erro de um campo e devolve se está válido. */
export function fieldError(input, message) {
  const field = input.closest('.field');
  let error = field?.querySelector('.field__error');
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    if (field && !error) {
      error = document.createElement('p');
      error.className = 'field__error';
      error.id = `${input.id || input.name || 'campo'}-erro`;
      field.append(error);
    }
    if (error) {
      error.textContent = message;
      input.setAttribute('aria-describedby', error.id);
    }
    return false;
  }
  input.removeAttribute('aria-invalid');
  input.removeAttribute('aria-describedby');
  error?.remove();
  return true;
}

/** Leva a pessoa até o primeiro campo com erro (com o teclado aberto, no celular). */
export function focusFirstError(root) {
  const input = root.querySelector('[aria-invalid="true"]');
  if (!input) return;
  input.scrollIntoView({ block: 'center', behavior: 'smooth' });
  input.focus({ preventScroll: true });
}

/** Mostra a contagem de caracteres de um campo com maxlength. */
export function bindCounter(input) {
  const field = input.closest('.field');
  const counter = field?.querySelector('.field__count');
  if (!counter) return;
  const max = Number(input.maxLength);
  const update = () => { counter.textContent = `${input.value.length}/${max}`; };
  input.addEventListener('input', update);
  update();
}
