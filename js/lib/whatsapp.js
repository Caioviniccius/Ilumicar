import { STORE } from '../config.js';
import { $$ } from './dom.js';

/** Link do WhatsApp da loja com a mensagem já escrita. */
export const whatsappUrl = (text = '') =>
  `https://wa.me/${STORE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

/** Abre a conversa numa nova aba (ou no app, no celular). */
export function openWhatsApp(text) {
  const url = whatsappUrl(text);
  // Sem a flag "noopener" aqui: com ela, window.open sempre devolve null
  // e não daria para saber se a aba foi bloqueada. O opener é cortado logo abaixo.
  const win = window.open(url, '_blank');
  if (win) {
    win.opener = null;
  } else {
    // Bloqueador de pop-up: abre na mesma aba.
    window.location.href = url;
  }
}

/** Links com data-wa="mensagem" ganham a mensagem pronta no href. */
export function enhanceWhatsAppLinks(root = document) {
  $$('[data-wa]', root).forEach((link) => {
    link.href = whatsappUrl(link.dataset.wa);
  });
}
