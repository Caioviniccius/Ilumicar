/**
 * Lembra nome e veículo do cliente neste navegador, para não precisar
 * digitar de novo no carrinho e no agendamento.
 */
const KEY = 'ilumicar:customer:v1';
const FIELDS = ['name', 'vehicle'];

export function loadCustomer() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return Object.fromEntries(FIELDS.map((f) => [f, typeof data[f] === 'string' ? data[f].slice(0, 60) : '']));
  } catch {
    return { name: '', vehicle: '' };
  }
}

export function saveCustomer(partial) {
  const next = { ...loadCustomer() };
  FIELDS.forEach((f) => {
    if (typeof partial[f] === 'string' && partial[f].trim()) next[f] = partial[f].trim().slice(0, 60);
  });
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage indisponível: só não lembra.
  }
}

/** Preenche campos vazios de um formulário com o que foi salvo. */
export function prefillForm(form) {
  const saved = loadCustomer();
  FIELDS.forEach((f) => {
    const input = form.elements.namedItem(f);
    if (input && !input.value && saved[f]) input.value = saved[f];
  });
}
