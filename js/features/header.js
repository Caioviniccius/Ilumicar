/**
 * Cabeçalho: fundo sólido depois de rolar, menu do celular,
 * link da seção atual destacado e botão flutuante do WhatsApp
 * escondido quando a seção de contato já está na tela.
 */
import { $, $$ } from '../lib/dom.js';

const DESKTOP = window.matchMedia('(min-width: 960px)');

function initSolidOnScroll(header) {
  let ticking = false;
  const update = () => {
    ticking = false;
    header.classList.toggle('is-solid', window.scrollY > 24 || header.classList.contains('menu-open'));
  };
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  update();
  return update;
}

function initMobileMenu(header, refreshSolid) {
  const toggle = $('[data-menu-toggle]', header);
  const menu = $('[data-menu]', header);
  if (!toggle || !menu) return;

  const setOpen = (open, { focus = false } = {}) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.visually-hidden').textContent = open ? 'Fechar menu' : 'Menu';
    menu.classList.toggle('is-open', open);
    header.classList.toggle('menu-open', open);
    refreshSolid();
    if (open && focus) menu.querySelector('a')?.focus();
  };
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

  toggle.addEventListener('click', () => setOpen(!isOpen(), { focus: true }));
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (isOpen() && !header.contains(event.target)) setOpen(false);
  });
  DESKTOP.addEventListener('change', () => setOpen(false));
}

function initScrollSpy(header) {
  const links = $$('.site-nav a[href^="#"]', header);
  const sections = links
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);
  if (!sections.length || !('IntersectionObserver' in window)) return;

  const visible = new Set();
  const setCurrent = () => {
    // A seção ativa é a mais alta entre as que cruzam a faixa do meio da tela.
    const current = sections.find((s) => visible.has(s));
    links.forEach((link) => {
      const active = current && link.getAttribute('href') === `#${current.id}`;
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    });
    setCurrent();
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => observer.observe(s));
}

/**
 * O botão flutuante some quando já existe um chamado para ação na tela:
 * os botões do topo e a seção de contato (que tem o próprio botão do WhatsApp).
 */
function initFloatingWhatsApp() {
  const button = $('.wa-float');
  const targets = [$('.hero__actions'), $('#contato')].filter(Boolean);
  if (!button || !targets.length || !('IntersectionObserver' in window)) return;
  const onScreen = new Set();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) onScreen.add(entry.target);
      else onScreen.delete(entry.target);
    });
    button.classList.toggle('is-hidden', onScreen.size > 0);
  }, { threshold: 0.25 });
  targets.forEach((target) => observer.observe(target));
}

export function initHeader() {
  const header = $('[data-header]');
  if (!header) return;
  const refreshSolid = initSolidOnScroll(header);
  initMobileMenu(header, refreshSolid);
  initScrollSpy(header);
  initFloatingWhatsApp();
}
