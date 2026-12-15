/**
 * Comparador antes/depois do clareamento.
 * Um <input type="range"> invisível cobre a imagem: arrastar com o mouse,
 * tocar no celular e usar as setas do teclado funcionam sem código extra.
 * Na primeira vez que aparece na tela, a divisória balança uma vez para
 * mostrar que dá para arrastar.
 */
import { $$, prefersReducedMotion } from '../lib/dom.js';
import { createTimeline, ease, keyframes } from '../lib/timeline.js';

function hint(range, apply) {
  const sway = keyframes([[0, 50], [0.35, 28], [0.75, 70], [1, 50]]);
  const tl = createTimeline().add(0, 1600, (p) => {
    const value = Math.round(sway(p));
    range.value = String(value);
    apply(value);
  }, ease.inOutCubic);
  // Se a pessoa mexer antes de acabar, a animação é encerrada e o controle passa a ser dela.
  const stop = () => tl.finish();
  range.addEventListener('pointerdown', stop, { once: true });
  range.addEventListener('keydown', stop, { once: true });
  tl.play().then(() => {
    range.removeEventListener('pointerdown', stop);
    range.removeEventListener('keydown', stop);
  });
  return tl;
}

export function initCompare() {
  $$('[data-compare]').forEach((figure) => {
    const viewport = figure.querySelector('.compare__viewport');
    const range = figure.querySelector('[data-compare-range]');
    if (!viewport || !range) return;

    const apply = (value) => {
      viewport.style.setProperty('--pos', `${value}%`);
      range.setAttribute('aria-valuetext', `${value}% antes, ${100 - value}% depois`);
    };
    let hinting = null;
    range.addEventListener('input', () => {
      if (hinting && !hinting.finished) hinting.finish();
      apply(Number(range.value));
    });
    apply(Number(range.value));

    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      hinting = hint(range, apply);
    }, { threshold: 0.6 });
    observer.observe(viewport);
  });
}
