/**
 * Serviços que podem ser agendados.
 * price: número em reais, ou null quando o valor é passado no WhatsApp.
 */
export const SERVICES = Object.freeze([
  { id: 'clareamento', name: 'Clareamento de faróis', price: 150, unit: 'o par' },
  { id: 'lavagem-simples', name: 'Lavagem simples', price: null, unit: null },
  { id: 'lavagem-completa', name: 'Lavagem completa', price: null, unit: null },
]);

