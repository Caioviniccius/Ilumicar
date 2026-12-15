/**
 * Intro do hero: tela escura, os faróis acendem piscando como xenônio,
 * a luz revela o carro, os tubos de luz da garagem ligam e o título acende.
 *
 * Tudo roda numa única linha do tempo (lib/timeline.js). Esc,
 * rolar a página ou preferir menos movimento levam direto ao estado final.
 * O estado final é exatamente o do CSS sem a classe .intro-pending, então
 * no fim os estilos inline são apagados sem nenhum salto visual.
 */
import { $, $$, prefersReducedMotion } from '../lib/dom.js';
import { createTimeline, ease, keyframes, lerp } from '../lib/timeline.js';

// Opacidades de repouso (iguais às do style.css).
const REST = { lamp: 0.55, bloom: 0.5, flare: 0.35 };
// Centro da luz entre os dois faróis, em % da foto.
const LIGHT_ORIGIN = '61% 58%';
const PHOTO_RATIO = 1672 / 940;
const INLINE_PROPS = ['opacity', 'transform', 'filter', 'mask-image', '-webkit-mask-image', 'text-shadow'];

/** Quebra o título em letras, mantendo o texto inteiro para leitores de tela. */
function splitTitle(title) {
  const text = title.textContent.trim();
  title.textContent = '';
  const sr = document.createElement('span');
  sr.className = 'visually-hidden';
  sr.textContent = text;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');

  const chars = [];
  text.split(' ').forEach((word, index, words) => {
    const w = document.createElement('span');
    w.className = 'word';
    [...word].forEach((ch) => {
      const c = document.createElement('span');
      c.className = 'char';
      c.textContent = ch;
      w.append(c);
      chars.push(c);
    });
    visual.append(w);
    if (index < words.length - 1) visual.append(' ');
  });
  title.append(sr, visual);
  return chars;
}

/** Espera a foto do carro estar pronta (com limite de tempo). */
function imageReady(img, timeout = 2500) {
  const loaded = img.complete && img.naturalWidth
    ? Promise.resolve()
    : new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    });
  const decoded = loaded.then(() => (img.decode ? img.decode().catch(() => {}) : null));
  return Promise.race([decoded, new Promise((resolve) => { setTimeout(resolve, timeout); })]);
}

/** Se a aba abriu em segundo plano, a intro espera a pessoa chegar nela. */
function pageVisible() {
  if (!document.hidden) return Promise.resolve();
  return new Promise((resolve) => {
    document.addEventListener('visibilitychange', function onChange() {
      if (!document.hidden) {
        document.removeEventListener('visibilitychange', onChange);
        resolve();
      }
    });
  });
}

/** A intro só faz sentido para quem abre a página no topo. */
function shouldSkip() {
  const { hash } = window.location;
  return prefersReducedMotion()
    || Boolean(hash && hash !== '#inicio' && hash !== '#topo')
    || window.scrollY > 80;
}

export async function runIntro() {
  const root = document.documentElement;
  const hero = $('[data-hero]');
  const reveal = () => {
    clearTimeout(window.__introFallback);
    root.classList.remove('intro-pending');
  };
  if (!hero || shouldSkip()) {
    reveal();
    return;
  }

  const car = $('[data-hero-car]', hero);
  const lamps = $$('[data-hero-lamp]', hero);
  const bloom = $('[data-hero-bloom]', hero);
  const flare = $('[data-hero-flare]', hero);
  const tubes = $$('[data-hero-tubes]', hero);
  const title = $('[data-hero-title]', hero);
  const fades = $$('[data-hero-fade]', hero);

  const chars = splitTitle(title);
  await Promise.all([imageReady(car), pageVisible()]);
  clearTimeout(window.__introFallback); // daqui em diante, quem controla é a intro

  // Se o fallback de 4 s já mostrou tudo, não volta a escurecer a tela.
  if (!root.classList.contains('intro-pending')) return;

  const touched = [car, ...lamps, bloom, flare, ...tubes, title, ...fades, ...chars];

  // ---------- estado inicial explícito ----------
  car.style.opacity = '0';
  lamps.forEach((lamp) => { lamp.style.opacity = '0'; });
  bloom.style.opacity = '0';
  flare.style.opacity = '0';
  tubes.forEach((tube) => { tube.style.opacity = '1'; });
  title.style.opacity = '1';
  chars.forEach((c) => { c.style.opacity = '0'; });
  fades.forEach((el) => { el.style.opacity = '0'; });

  const tl = createTimeline();

  // 1) Faróis: partida do xenônio (pisca, falha, firma). O direito atrasa um pouco.
  const ignition = keyframes([
    [0, 0], [0.07, 0.85], [0.13, 0.05], [0.22, 0.95], [0.3, 0.25],
    [0.4, 1], [0.52, 0.7], [0.62, 1], [1, 1],
  ]);
  lamps.forEach((lamp, i) => {
    tl.add(350 + i * 150, 950, (p) => { lamp.style.opacity = ignition(p).toFixed(3); });
    tl.add(2700, 900, (p) => { lamp.style.opacity = lerp(1, REST.lamp, p).toFixed(3); }, ease.inOutCubic);
  });

  // 2) Clarão horizontal e brilho ao redor.
  tl.add(1050, 700, (p) => {
    flare.style.opacity = p.toFixed(3);
    flare.style.transform = `scaleX(${lerp(0.08, 1, p).toFixed(3)})`;
  }, ease.outExpo);
  tl.add(2700, 900, (p) => { flare.style.opacity = lerp(1, REST.flare, p).toFixed(3); }, ease.inOutCubic);

  tl.add(1050, 1000, (p) => {
    bloom.style.opacity = p.toFixed(3);
    bloom.style.transform = `scale(${lerp(0.55, 1, p).toFixed(3)})`;
  }, ease.outCubic);
  tl.add(2700, 900, (p) => { bloom.style.opacity = lerp(1, REST.bloom, p).toFixed(3); }, ease.inOutCubic);

  // 3) A luz revela o carro: máscara circular que cresce a partir dos faróis.
  tl.add(1450, 1900, (p) => {
    const r = lerp(0, 140, p);
    const mask = `radial-gradient(ellipse ${r.toFixed(2)}% ${(r * PHOTO_RATIO).toFixed(2)}% at ${LIGHT_ORIGIN}, #000 55%, transparent 100%)`;
    car.style.webkitMaskImage = mask;
    car.style.maskImage = mask;
    car.style.opacity = Math.min(1, p * 4).toFixed(3);
    car.style.filter = `brightness(${lerp(0.3, 1, p).toFixed(3)})`;
  }, ease.inOutCubic);

  // 4) Tubos de luz da garagem ligam como fluorescente.
  const fluorescent = keyframes([
    [0, 1], [0.1, 0.3], [0.17, 1], [0.3, 0.1], [0.38, 0.85],
    [0.5, 0], [0.58, 0.45], [0.68, 0], [1, 0],
  ]);
  tubes.forEach((tube, i) => {
    tl.add(2450 + i * 130, 750, (p) => { tube.style.opacity = fluorescent(p).toFixed(3); });
  });

  // 5) Título acende letra por letra.
  const glow = keyframes([[0, 0], [0.3, 0.95], [0.45, 0.25], [0.7, 1], [1, 1]]);
  chars.forEach((c, i) => {
    tl.add(2950 + i * 18, 420, (p) => {
      c.style.opacity = glow(p).toFixed(3);
      c.style.textShadow = p < 1
        ? `0 0 ${(18 * (1 - p)).toFixed(1)}px rgba(207, 227, 255, ${(0.9 * (1 - p)).toFixed(2)})`
        : '';
    });
  });

  // 6) Texto de apoio e botões.
  fades.forEach((el, i) => {
    tl.add(3450 + i * 120, 650, (p) => {
      el.style.opacity = p.toFixed(3);
      el.style.transform = `translateY(${lerp(14, 0, p).toFixed(2)}px)`;
    }, ease.outCubic);
  });
  // Cabeçalho e botão do WhatsApp entram pela transição do próprio CSS.
  tl.call(3450, () => root.classList.remove('intro-pending'));

  // ---------- pular (Esc ou rolar a página) ----------
  const controller = new AbortController();
  const { signal } = controller;
  const skipNow = () => { tl.finish(); };
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') skipNow(); }, { signal });
  window.addEventListener('wheel', skipNow, { signal, passive: true });
  window.addEventListener('touchmove', skipNow, { signal, passive: true });

  await tl.play();

  // ---------- limpeza: volta tudo para o CSS ----------
  controller.abort();
  root.classList.remove('intro-pending');
  touched.forEach((node) => {
    INLINE_PROPS.forEach((prop) => node.style.removeProperty(prop));
    if (!node.getAttribute('style')) node.removeAttribute('style');
  });
}
