/** Dados da loja usados quando o banco não responde (e como ponto de partida). */
export const DEFAULT_SETTINGS = Object.freeze({
  whatsapp: '557488460249',
  phoneDisplay: '(74) 8846-0249',
  email: 'ilumicarcentroautomotivo@gmail.com',
  address: 'Rua das Margaridas, 105, Bosque das Mangueiras, Campo Formoso, BA',
  hours: '',
  notice: { text: '', active: false },
  media: {
    headlightBefore: 'img/farol-antes.webp',
    headlightAfter: 'img/farol-depois.webp',
    washBefore: 'img/lavagem-antes.webp',
    washAfter: 'img/lavagem-depois.webp',
  },
  washItems: [
    { label: 'Lavagem externa com shampoo automotivo', conv: true, prem: true },
    { label: 'Rodas e pneus', conv: true, prem: true },
    { label: 'Secagem com microfibra', conv: true, prem: true },
    { label: 'Aspiração de bancos, tapetes e porta-malas', conv: false, prem: true },
    { label: 'Limpeza do painel e das partes plásticas', conv: false, prem: true },
    { label: 'Vidros por dentro', conv: false, prem: true },
    { label: 'Pretinho nos pneus', conv: false, prem: true },
  ],
});
