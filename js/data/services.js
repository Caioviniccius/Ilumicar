/**
 * Serviços que podem ser agendados (padrão, usado se o banco não responder).
 * price: número em reais, ou null quando o valor é passado no WhatsApp.
 */
export const DEFAULT_SERVICES = Object.freeze([
  { id: 'clareamento', name: 'Clareamento de faróis', price: 150, unit: 'o par' },
  { id: 'lavagem-convencional', name: 'Lavagem Convencional', price: null, unit: null },
  { id: 'lavagem-premium', name: 'Lavagem Premium', price: null, unit: null },
]);

/** Serviços em uso (troca quando os dados do banco chegam). */
export let SERVICES = DEFAULT_SERVICES;

export function setServices(list) {
  SERVICES = Object.freeze(list.map((s) => Object.freeze({ ...s })));
}
