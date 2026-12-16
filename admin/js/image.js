/**
 * Fotos: escolher no celular (câmera ou galeria), ajustar o enquadramento
 * com o dedo (arrastar e pinçar) e gerar versões leves em WebP.
 * A foto original nunca sobe: só o recorte já reduzido.
 */
import { esc, icon, toast } from './ui.js';

/** Abre o seletor do aparelho. Resolve com o arquivo ou null se a pessoa desistir. */
export function pickImageFile() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    let settled = false;
    const done = (file) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener('change', () => done(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => done(null));
    document.body.append(input);
    input.click();
  });
}

/** Abre a imagem respeitando a rotação gravada pela câmera. */
async function decode(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch { /* tenta pelo <img> */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // O <img> já decodificado continua desenhável depois de liberar o link.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

const sizeOf = (source) => ({
  width: source.naturalWidth || source.width,
  height: source.naturalHeight || source.height,
});

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

/** Gira 90° no sentido horário (para fotos que vieram deitadas). */
function rotate90(source) {
  const { width, height } = sizeOf(source);
  const { canvas, ctx } = makeCanvas(height, width);
  ctx.translate(height, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(source, 0, 0);
  return canvas;
}

/** Reduz em etapas de metade (fica bem mais nítido que reduzir de uma vez). */
function resample(source, sx, sy, sw, sh, width, height) {
  let src = source;
  let x = sx; let y = sy; let w = sw; let h = sh;
  while (w / 2 >= width && h / 2 >= height) {
    const nw = Math.round(w / 2);
    const nh = Math.round(h / 2);
    const step = makeCanvas(nw, nh);
    step.ctx.drawImage(src, x, y, w, h, 0, 0, nw, nh);
    src = step.canvas; x = 0; y = 0; w = nw; h = nh;
  }
  const out = makeCanvas(width, height);
  out.ctx.drawImage(src, x, y, w, h, 0, 0, width, height);
  return out.canvas;
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** WebP quando o navegador sabe gerar; senão JPEG (com fundo, já que JPEG não tem transparência). */
async function encode(canvas) {
  const webp = await toBlob(canvas, 'image/webp', 0.82);
  if (webp && webp.type === 'image/webp') return webp;
  const { canvas: flat, ctx } = makeCanvas(canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, flat.width, flat.height);
  ctx.drawImage(canvas, 0, 0);
  const jpeg = await toBlob(flat, 'image/jpeg', 0.86);
  if (!jpeg) throw new Error('Não foi possível preparar a foto.');
  return jpeg;
}

/**
 * Tela cheia para enquadrar a foto.
 * @param {File} file
 * @param {{aspect: number, title?: string, outputs: {width: number, suffix: string}[]}} options
 * @returns {Promise<{blob: Blob, suffix: string, width: number, height: number}[] | null>}
 */
export async function cropImage(file, { aspect, title = 'Ajustar foto', outputs }) {
  if (!file.type.startsWith('image/') && !/\.(heic|heif|jpe?g|png|webp|gif|avif)$/i.test(file.name)) {
    toast('Escolha um arquivo de imagem (JPG, PNG ou WebP).', { type: 'error' });
    return null;
  }
  let source;
  try {
    source = await decode(file);
  } catch {
    toast('Não consegui abrir essa foto. Tente outra, em JPG ou PNG.', { type: 'error' });
    return null;
  }

  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'cropper';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', title);
    root.innerHTML = `
      <div class="cropper__head">
        <h2>${esc(title)}</h2>
        <button type="button" class="icon-btn" data-crop-rotate aria-label="Girar foto">${icon('rotate')}</button>
        <button type="button" class="icon-btn" data-crop-cancel aria-label="Cancelar">${icon('close')}</button>
      </div>
      <div class="cropper__stage" data-crop-stage>
        <div class="cropper__box" data-crop-box>
          <canvas data-crop-canvas></canvas>
          <div class="cropper__grid" aria-hidden="true"></div>
        </div>
      </div>
      <div class="cropper__foot">
        <p class="cropper__hint">Arraste para posicionar. Pince ou use a barra para dar zoom.</p>
        <label class="cropper__zoom">
          <span>Zoom</span>
          <input type="range" min="1" max="4" step="0.01" value="1" data-crop-zoom aria-label="Zoom">
        </label>
        <button type="button" class="btn btn--primary btn--block" data-crop-done>${icon('check')} Usar esta foto</button>
      </div>`;
    document.body.append(root);
    document.body.style.overflow = 'hidden';

    const stage = root.querySelector('[data-crop-stage]');
    const box = root.querySelector('[data-crop-box]');
    const view = root.querySelector('[data-crop-canvas]');
    const zoomInput = root.querySelector('[data-crop-zoom]');
    const doneButton = root.querySelector('[data-crop-done]');

    // Estado: zoom relativo (1 = foto cobrindo o quadro) e posição do centro da foto, em px do quadro.
    let img = source;
    let natural = sizeOf(img);
    let boxW = 0; let boxH = 0;
    let baseScale = 1;
    let zoom = 1;
    let cx = 0; let cy = 0; // deslocamento do centro da foto em relação ao centro do quadro
    // Prévia: a foto reduzida uma vez num canvas, para o arraste ficar leve no celular.
    let preview = null;

    const scale = () => baseScale * zoom;

    function clampPosition() {
      const w = natural.width * scale();
      const h = natural.height * scale();
      const maxX = Math.max(0, (w - boxW) / 2);
      const maxY = Math.max(0, (h - boxH) / 2);
      cx = Math.min(maxX, Math.max(-maxX, cx));
      cy = Math.min(maxY, Math.max(-maxY, cy));
    }

    function draw() {
      clampPosition();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const ctx = view.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, boxW, boxH);
      const w = natural.width * scale();
      const h = natural.height * scale();
      const x = boxW / 2 + cx - w / 2;
      const y = boxH / 2 + cy - h / 2;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(preview, 0, 0, preview.width, preview.height, x, y, w, h);
    }

    function buildPreview() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Resolução suficiente para o zoom máximo sem pesar na memória.
      const target = Math.min(1, (Math.max(boxW, boxH) * dpr * 2.5) / Math.max(natural.width, natural.height));
      const pw = Math.max(1, Math.round(natural.width * target));
      const ph = Math.max(1, Math.round(natural.height * target));
      preview = resample(img, 0, 0, natural.width, natural.height, pw, ph);
    }

    function layout() {
      const rect = stage.getBoundingClientRect();
      const pad = 20;
      const availW = Math.max(100, rect.width - pad * 2);
      const availH = Math.max(100, rect.height - pad * 2);
      if (availW / availH > aspect) {
        boxH = availH; boxW = availH * aspect;
      } else {
        boxW = availW; boxH = availW / aspect;
      }
      boxW = Math.floor(boxW); boxH = Math.floor(boxH);
      box.style.width = `${boxW}px`;
      box.style.height = `${boxH}px`;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      view.width = Math.round(boxW * dpr);
      view.height = Math.round(boxH * dpr);
      view.style.width = `${boxW}px`;
      view.style.height = `${boxH}px`;
      const oldBase = baseScale;
      baseScale = Math.max(boxW / natural.width, boxH / natural.height);
      if (oldBase && oldBase !== baseScale) { cx *= baseScale / oldBase; cy *= baseScale / oldBase; }
      buildPreview();
      draw();
    }

    function setZoom(next, originX = 0, originY = 0) {
      const clamped = Math.min(4, Math.max(1, next));
      const ratio = clamped / zoom;
      // Mantém parado o ponto sob os dedos (origem relativa ao centro do quadro).
      cx = originX - (originX - cx) * ratio;
      cy = originY - (originY - cy) * ratio;
      zoom = clamped;
      zoomInput.value = String(zoom);
      draw();
    }

    // ----- Gestos -----
    const pointers = new Map();
    let pinch = null;

    const boxPoint = (event) => {
      const rect = box.getBoundingClientRect();
      return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
    };

    stage.addEventListener('pointerdown', (event) => {
      stage.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
      }
    });
    stage.addEventListener('pointermove', (event) => {
      const prev = pointers.get(event.pointerId);
      if (!prev) return;
      const nextPoint = { x: event.clientX, y: event.clientY };
      pointers.set(event.pointerId, nextPoint);
      if (pointers.size === 1) {
        cx += nextPoint.x - prev.x;
        cy += nextPoint.y - prev.y;
        draw();
      } else if (pointers.size === 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = boxPoint({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
        setZoom(pinch.zoom * (dist / pinch.dist), mid.x, mid.y);
      }
    });
    const release = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
    };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    stage.addEventListener('wheel', (event) => {
      event.preventDefault();
      const point = boxPoint(event);
      setZoom(zoom * Math.exp(-event.deltaY * 0.0015), point.x, point.y);
    }, { passive: false });
    zoomInput.addEventListener('input', () => setZoom(Number(zoomInput.value)));

    root.querySelector('[data-crop-rotate]').addEventListener('click', () => {
      img = rotate90(img);
      natural = sizeOf(img);
      cx = 0; cy = 0; zoom = 1; zoomInput.value = '1';
      layout();
    });

    const onResize = () => layout();
    window.addEventListener('resize', onResize);

    const onKey = (event) => { if (event.key === 'Escape') finish(null); };
    document.addEventListener('keydown', onKey);

    function finish(result) {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      root.remove();
      if (typeof source.close === 'function') source.close();
      resolve(result);
    }

    root.querySelector('[data-crop-cancel]').addEventListener('click', () => finish(null));

    doneButton.addEventListener('click', async () => {
      doneButton.disabled = true;
      doneButton.classList.add('is-busy');
      try {
        clampPosition();
        // Área recortada, em pixels da foto original.
        const s = scale();
        const sw = boxW / s;
        const sh = boxH / s;
        const sx = Math.max(0, Math.min(natural.width - sw, natural.width / 2 - cx / s - sw / 2));
        const sy = Math.max(0, Math.min(natural.height - sh, natural.height / 2 - cy / s - sh / 2));
        const results = [];
        for (const { width, suffix } of outputs) {
          // Sem aumentar foto pequena além do que ela tem.
          const outW = Math.max(1, Math.round(Math.min(width, sw)));
          const outH = Math.max(1, Math.round(outW / aspect));
          const canvas = resample(img, sx, sy, sw, sh, outW, outH);
          results.push({ blob: await encode(canvas), suffix, width: outW, height: outH });
        }
        finish(results);
      } catch (error) {
        console.error(error);
        doneButton.disabled = false;
        doneButton.classList.remove('is-busy');
        toast('Não foi possível preparar a foto. Tente outra.', { type: 'error' });
      }
    });

    requestAnimationFrame(layout);
    doneButton.focus();
  });
}

/** Escolhe e enquadra numa tacada só. */
export async function pickAndCrop(options) {
  const file = await pickImageFile();
  if (!file) return null;
  return cropImage(file, options);
}
