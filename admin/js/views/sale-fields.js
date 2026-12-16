/**
 * Campos de promoção (desconto em % ou preço fixo + até quando),
 * usados no editor de produto e no assistente de promoção em lote.
 */
import { toISODate, fromISODate } from '../../../js/lib/dom.js';
import { esc, parseMoney, moneyInput, endOfDayIn, fieldError } from '../ui.js';

const DURATIONS = [
  { key: 'none', label: 'Sem data' },
  { key: '3', label: '3 dias' },
  { key: '7', label: '7 dias' },
  { key: '15', label: '15 dias' },
  { key: '30', label: '30 dias' },
  { key: 'date', label: 'Escolher data' },
];

let uid = 0;

/** Estado inicial a partir de um produto (ou vazio). */
export function saleDefaults(product) {
  if (product?.sale_price != null) {
    const ends = product.sale_ends_at ? new Date(product.sale_ends_at) : null;
    return {
      mode: 'price',
      value: moneyInput(product.sale_price),
      ends: ends ? 'date' : 'none',
      date: ends ? toISODate(ends) : '',
    };
  }
  return { mode: 'percent', value: '', ends: 'none', date: '' };
}

export function saleFieldsHTML(state, { allowPrice = true } = {}) {
  const id = `sale-${++uid}`;
  return `
    <div class="sale-fields" data-sale-fields>
      <div class="field">
        <span class="field__label" id="${id}-mode">Tipo de desconto</span>
        <div class="seg" role="group" aria-labelledby="${id}-mode">
          <button type="button" data-mode="percent" aria-pressed="${state.mode === 'percent'}">Desconto em %</button>
          <button type="button" data-mode="price" aria-pressed="${state.mode === 'price'}" ${allowPrice ? '' : 'disabled'}>Preço fixo</button>
        </div>
      </div>
      <div class="field">
        <label for="${id}-value" data-value-label>${state.mode === 'percent' ? 'Quanto de desconto?' : 'Preço na promoção'}</label>
        <div class="input-affix ${state.mode === 'percent' ? 'input-affix--right' : ''}" data-affix>
          <span aria-hidden="true">${state.mode === 'percent' ? '%' : 'R$'}</span>
          <input class="input" id="${id}-value" name="sale_value" inputmode="decimal" autocomplete="off"
                 value="${esc(state.value)}" placeholder="${state.mode === 'percent' ? 'Ex.: 10' : 'Ex.: 129,90'}" data-sale-value>
        </div>
      </div>
      <div class="field">
        <span class="field__label" id="${id}-ends">Até quando?</span>
        <div class="chips" role="radiogroup" aria-labelledby="${id}-ends">
          ${DURATIONS.map((d) => `<button type="button" class="chip" role="radio" data-ends="${d.key}" aria-checked="${state.ends === d.key}">${d.label}</button>`).join('')}
        </div>
        <input class="input" type="date" name="sale_date" value="${esc(state.date)}" min="${toISODate(new Date())}"
               aria-label="Último dia da promoção" data-sale-date ${state.ends === 'date' ? '' : 'hidden'}>
        <p class="field__hint" data-ends-hint></p>
      </div>
    </div>`;
}

/**
 * Liga os campos e devolve read(), que valida e converte.
 * @param {{basePrice?: () => number|null, onChange?: () => void}} options
 */
export function bindSaleFields(root, { basePrice = () => null, onChange = () => {} } = {}) {
  const box = root.querySelector('[data-sale-fields]');
  const valueInput = box.querySelector('[data-sale-value]');
  const dateInput = box.querySelector('[data-sale-date]');
  const hint = box.querySelector('[data-ends-hint]');
  const state = {
    mode: box.querySelector('[data-mode][aria-pressed="true"]')?.dataset.mode ?? 'percent',
    ends: box.querySelector('[data-ends][aria-checked="true"]')?.dataset.ends ?? 'none',
  };

  function endsAt() {
    if (state.ends === 'none') return null;
    if (state.ends === 'date') {
      const date = fromISODate(dateInput.value);
      return date ? endOfDayIn(0, date) : undefined;
    }
    return endOfDayIn(Number(state.ends));
  }

  function updateHint() {
    const end = endsAt();
    if (end === null) hint.textContent = 'A promoção fica valendo até você encerrar.';
    else if (end === undefined) hint.textContent = 'Escolha o último dia da promoção.';
    else hint.textContent = `Termina ${end.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}, às 23h59.`;
  }

  box.addEventListener('click', (event) => {
    const modeButton = event.target.closest('[data-mode]');
    if (modeButton && modeButton.dataset.mode !== state.mode) {
      // Troca o tipo convertendo o valor, quando dá: 20% de R$ 150 vira R$ 120.
      const base = basePrice();
      const current = parseMoney(valueInput.value);
      state.mode = modeButton.dataset.mode;
      box.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b === modeButton)));
      const percent = state.mode === 'percent';
      box.querySelector('[data-value-label]').textContent = percent ? 'Quanto de desconto?' : 'Preço na promoção';
      const affix = box.querySelector('[data-affix]');
      affix.classList.toggle('input-affix--right', percent);
      affix.querySelector('span').textContent = percent ? '%' : 'R$';
      valueInput.placeholder = percent ? 'Ex.: 10' : 'Ex.: 129,90';
      if (base && current > 0) {
        valueInput.value = percent
          ? String(Math.round((1 - current / base) * 100))
          : moneyInput(Math.round(base * (100 - current)) / 100);
        if (percent && !(Number(valueInput.value) > 0)) valueInput.value = '';
      } else {
        valueInput.value = '';
      }
      fieldError(valueInput, '');
      onChange();
      return;
    }
    const endsButton = event.target.closest('[data-ends]');
    if (endsButton) {
      state.ends = endsButton.dataset.ends;
      box.querySelectorAll('[data-ends]').forEach((b) => b.setAttribute('aria-checked', String(b === endsButton)));
      dateInput.hidden = state.ends !== 'date';
      if (state.ends === 'date') {
        if (!dateInput.value) dateInput.value = toISODate(endOfDayIn(7));
        dateInput.focus();
      }
      fieldError(dateInput, '');
      updateHint();
      onChange();
    }
  });
  valueInput.addEventListener('input', () => { fieldError(valueInput, ''); onChange(); });
  dateInput.addEventListener('input', () => { fieldError(dateInput, ''); updateHint(); onChange(); });
  updateHint();

  return {
    get mode() { return state.mode; },
    /** Lê sem marcar erros (para a prévia). */
    peek() {
      const n = state.mode === 'percent' ? Number(String(valueInput.value).replace(',', '.')) : parseMoney(valueInput.value);
      return { mode: state.mode, value: Number.isFinite(n) && n > 0 ? n : null, endsAt: endsAt() };
    },
    /**
     * Valida e devolve { percent, price, endsAt } ou null (com o erro marcado no campo).
     * @param {number[]} prices preços normais dos produtos que vão entrar na promoção
     */
    read(prices = []) {
      let ok = true;
      let percent = null;
      let price = null;
      if (state.mode === 'percent') {
        const raw = String(valueInput.value).replace('%', '').replace(',', '.').trim();
        const n = Number(raw);
        if (!raw || !Number.isFinite(n)) ok = fieldError(valueInput, 'Informe o desconto, por exemplo 10.');
        else if (n < 1 || n > 90) ok = fieldError(valueInput, 'O desconto precisa ficar entre 1% e 90%.');
        else percent = Math.round(n * 100) / 100;
      } else {
        const n = parseMoney(valueInput.value);
        if (n == null || Number.isNaN(n) || n <= 0) ok = fieldError(valueInput, 'Informe o preço da promoção, por exemplo 129,90.');
        else if (prices.some((p) => n >= p)) {
          ok = fieldError(valueInput, prices.length > 1
            ? 'O preço fixo precisa ser menor que o preço normal de todos os produtos escolhidos.'
            : 'O preço da promoção precisa ser menor que o preço normal.');
        } else price = n;
      }
      const end = endsAt();
      if (end === undefined) ok = fieldError(dateInput, 'Escolha a data.') && false;
      else if (end && end.getTime() <= Date.now()) ok = fieldError(dateInput, 'Essa data já passou.') && false;
      if (ok && percent != null && prices.some((p) => Math.round(p * (100 - percent)) / 100 <= 0)) {
        ok = fieldError(valueInput, 'O desconto deixaria algum produto de graça.');
      }
      return ok ? { percent, price, endsAt: end ? end.toISOString() : null } : null;
    },
  };
}
