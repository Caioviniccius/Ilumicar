/**
 * Dados da loja usados em todo o site.
 * Para trocar telefone, endereço ou e-mail, altere só aqui
 * (e os textos fixos do index.html, que existem para quem está sem JavaScript).
 */
export const STORE = Object.freeze({
  name: 'IlumiCar Centro Automotivo',
  whatsapp: '557488460249',          // só dígitos: país + DDD + número
  phoneDisplay: '(74) 8846-0249',
  email: 'ilumicarcentroautomotivo@gmail.com',
  address: 'Rua das Margaridas, 105, Bosque das Mangueiras, Campo Formoso, BA',
});

/** Chave do carrinho salvo no navegador. Mude o sufixo só se o formato mudar. */
export const CART_STORAGE_KEY = 'ilumicar:cart:v2';
/** Formato antigo (site anterior). Lido uma vez para não perder carrinhos abertos. */
export const LEGACY_CART_KEY = 'ilumicar_cart_v1';

export const MAX_QTY = 99;
