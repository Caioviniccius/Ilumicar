/**
 * Configuração do site.
 *
 * Os dados da loja (telefone, endereço, preços, produtos...) vêm do banco
 * e são editados pelo painel em /admin. Os valores abaixo são o padrão,
 * usados enquanto o banco carrega ou se ele estiver fora do ar.
 */

/** Projeto Supabase. A chave é pública por natureza: quem protege os dados são as regras do banco. */
export const SUPABASE = Object.freeze({
  url: 'https://gogwszxjazzsyawhfqjy.supabase.co',
  key: 'sb_publishable_GwFL5lq36aZy_3404gcG-A_7rCPA7Ea',
});

/** Contato da loja. É atualizado com o que estiver salvo no painel (veja store-info.js). */
export const STORE = {
  name: 'IlumiCar Centro Automotivo',
  whatsapp: '557488460249',          // só dígitos: país + DDD + número
  phoneDisplay: '(74) 8846-0249',
  email: 'ilumicarcentroautomotivo@gmail.com',
  address: 'Rua das Margaridas, 105, Bosque das Mangueiras, Campo Formoso, BA',
};

/** Chave do carrinho salvo no navegador. Mude o sufixo só se o formato mudar. */
export const CART_STORAGE_KEY = 'ilumicar:cart:v2';
/** Formato antigo (site anterior). Lido uma vez para não perder carrinhos abertos. */
export const LEGACY_CART_KEY = 'ilumicar_cart_v1';

export const MAX_QTY = 99;
