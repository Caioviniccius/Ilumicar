/** Criar, editar, duplicar e excluir produto. Feito para o polegar: um campo por linha e o salvar sempre à mão. */
import {
  loadProduct, loadCategories, insertProduct, updateProduct, deleteProduct, topSort, imageInUse,
} from '../state.js';
import { uploadImages, removeImages, mediaURL } from '../supa.js';
import { cropImage, pickImageFile } from '../image.js';
import { navigate, setDirty } from '../router.js';
import {
  esc, icon, toast, toastError, busy, confirmSheet, parseMoney, moneyInput, slugify, randomSuffix,
  switchHTML, fieldError, focusFirstError, bindCounter, money, shortDate,
} from '../ui.js';
import { saleState, discountOf } from '../model.js';
import { saleDefaults, saleFieldsHTML, bindSaleFields } from './sale-fields.js';
import { detectSpecs } from '../../../js/features/catalog-model.js';

const UNITS = ['unidade', 'o par', 'kit'];
const MAX_FEATURES = 8;

export default {
  meta: (params, query) => {
    const isNew = !params.id;
    return {
      title: isNew ? (query.get('de') ? 'Duplicar produto' : 'Novo produto') : 'Editar produto',
      tab: 'products',
      back: '#produtos',
      editing: true,
    };
  },

  async mount(root, { params, query, isCurrent }) {
    const isNew = !params.id;
    root.innerHTML = '<div class="skeleton-row" style="height:320px"></div><div class="skeleton-row"></div><div class="skeleton-row"></div>';

    const sourceId = isNew ? query.get('de') : params.id;
    const [categories, source] = await Promise.all([
      loadCategories(),
      sourceId ? loadProduct(sourceId) : Promise.resolve(null),
    ]);
    if (!isCurrent()) return undefined;

    if (sourceId && !source) {
      root.innerHTML = `<div class="empty">${icon('box')}<strong>Produto não encontrado</strong>
        <span>Ele pode ter sido excluído.</span><a class="btn" href="#produtos">Ver produtos</a></div>`;
      return undefined;
    }

    // ----- Estado -----
    const product = source
      ? { ...source, ...(isNew ? { name: `${source.name} (cópia)`.slice(0, 120), featured: false, active: true, in_stock: true } : {}) }
      : {
          name: '', description: '', price: null, unit: 'unidade', categories: [], features: [],
          image: null, thumb: null, active: true, in_stock: true, featured: false, sale_price: null, sale_ends_at: null,
        };
    const original = { image: source?.image ?? null, thumb: source?.thumb ?? null };
    let image = product.image ? { image: product.image, thumb: product.thumb } : null;
    let pending = null; // foto nova, ainda não enviada: { blobs, preview }
    const selected = new Set(product.categories);
    const features = [...product.features];
    const sale = saleState(product);
    const saleOn = sale === 'active';

    root.innerHTML = `
      <form class="stack" novalidate data-form>
        <section class="card" aria-labelledby="foto-titulo">
          <div class="card__head"><h2 id="foto-titulo">Foto</h2></div>
          <div class="photo">
            <div data-photo-frame></div>
            <div class="photo__actions">
              <button type="button" class="btn" data-pick>${icon('camera')} <span data-pick-label></span></button>
              <button type="button" class="btn btn--danger" data-remove-photo aria-label="Remover foto">${icon('trash')}</button>
            </div>
            <p class="field__hint" style="text-align:center">Quadrada, de preferência com fundo limpo. Você ajusta o enquadramento depois de escolher.</p>
          </div>
        </section>

        <section class="card" aria-labelledby="info-titulo">
          <div class="card__head"><h2 id="info-titulo">Informações</h2></div>
          <div class="field">
            <label for="name">Nome do produto</label>
            <input class="input" id="name" name="name" maxlength="120" required autocomplete="off"
                   enterkeyhint="next" value="${esc(product.name)}" placeholder="Ex.: Super LED H7 6.000K">
            <div class="detected" data-detected></div>
          </div>
          <div class="field">
            <label for="description">Descrição</label>
            <textarea class="input" id="description" name="description" maxlength="600" rows="4"
                      placeholder="Para que serve, diferenciais, o que vem na caixa.">${esc(product.description)}</textarea>
            <span class="field__count" aria-hidden="true"></span>
          </div>
          <div class="field-row">
            <div class="field">
              <label for="price">Preço</label>
              <div class="input-affix"><span aria-hidden="true">R$</span>
                <input class="input" id="price" name="price" inputmode="decimal" autocomplete="off" required
                       value="${esc(moneyInput(product.price))}" placeholder="0,00"></div>
            </div>
            <div class="field">
              <label for="unit">Vendido por</label>
              <input class="input" id="unit" name="unit" maxlength="40" autocomplete="off" value="${esc(product.unit)}">
            </div>
          </div>
          <div class="chips" style="margin-top:10px" aria-label="Sugestões para 'vendido por'">
            ${UNITS.map((u) => `<button type="button" class="chip" data-unit="${esc(u)}">${esc(u)}</button>`).join('')}
          </div>
        </section>

        <section class="card" aria-labelledby="cat-titulo">
          <div class="card__head"><h2 id="cat-titulo">Categorias</h2></div>
          ${categories.length ? `
            <div class="chips" role="group" aria-labelledby="cat-titulo" data-categories>
              ${categories.map((c) => `<button type="button" class="chip" data-category="${esc(c.key)}" aria-pressed="${selected.has(c.key)}">${esc(c.label)}</button>`).join('')}
            </div>
            <p class="field__hint" style="margin-top:10px">Escolha uma ou mais. É por elas que o cliente filtra na loja.</p>`
          : '<p class="muted">Nenhuma categoria criada. Crie em <a href="#loja">Loja</a>.</p>'}
        </section>

        <section class="card" aria-labelledby="feat-titulo">
          <div class="card__head"><h2 id="feat-titulo">Etiquetas</h2></div>
          <p class="field__hint" style="margin:-6px 0 12px">Aparecem no detalhe do produto. Ex.: plug-and-play, garantia de 1 ano.</p>
          <div class="chips" data-features></div>
          <div class="add-row">
            <input class="input" maxlength="40" autocomplete="off" enterkeyhint="done" aria-label="Nova etiqueta"
                   placeholder="Nova etiqueta" data-feature-input>
            <button type="button" class="btn" data-feature-add>${icon('plus')} Adicionar</button>
          </div>
        </section>

        <section class="card" aria-labelledby="promo-titulo">
          <div class="card__head"><h2 id="promo-titulo">Promoção</h2></div>
          ${switchHTML({ name: 'sale_on', label: 'Produto em promoção', hint: 'Mostra o preço antigo riscado e a etiqueta de desconto.', checked: saleOn })}
          ${sale === 'expired' ? `<p class="field__hint">A última promoção terminou em ${esc(shortDate(product.sale_ends_at))}.</p>` : ''}
          <div data-sale-box ${saleOn ? '' : 'hidden'} style="margin-top:8px">
            ${saleFieldsHTML(saleOn ? saleDefaults(product) : saleDefaults(null))}
            <div class="price-preview" data-sale-preview hidden></div>
          </div>
        </section>

        <section class="card" aria-labelledby="vis-titulo">
          <div class="card__head"><h2 id="vis-titulo">No site</h2></div>
          ${switchHTML({ name: 'active', label: 'Visível no site', hint: 'Desligado, o produto some da loja, mas continua salvo aqui.', checked: product.active })}
          ${switchHTML({ name: 'in_stock', label: 'Em estoque', hint: 'Esgotado: aparece com "Avise-me" no lugar do botão de comprar.', checked: product.in_stock })}
          ${switchHTML({ name: 'featured', label: 'Destaque', hint: 'Aparece entre os primeiros da loja.', checked: product.featured })}
        </section>

        ${isNew ? '' : `
        <section class="card card--danger" aria-label="Outras ações">
          <div class="danger-zone">
            <a class="btn" href="#produtos/novo?de=${encodeURIComponent(product.id)}" data-duplicate>${icon('copy')} Duplicar</a>
            <button type="button" class="btn btn--danger" data-delete>${icon('trash')} Excluir</button>
          </div>
        </section>`}
        <button type="submit" hidden></button>
      </form>`;

    const savebar = document.createElement('div');
    savebar.className = 'savebar';
    savebar.innerHTML = `<button type="button" class="btn btn--primary" data-save>${icon('check')} ${isNew ? 'Criar produto' : 'Salvar alterações'}</button>`;
    document.body.append(savebar);
    const saveButton = savebar.querySelector('[data-save]');

    const form = root.querySelector('[data-form]');
    const $ = (sel) => form.querySelector(sel);
    const nameInput = $('#name');
    const priceInput = $('#price');
    const unitInput = $('#unit');
    let dirty = isNew && Boolean(source);
    const markDirty = () => {
      dirty = true;
      setDirty(true);
    };
    if (dirty) setDirty(true);

    // ----- Foto -----
    function renderPhoto() {
      const src = pending ? pending.preview : image ? mediaURL(image.image) : null;
      const discount = saleOn ? discountOf(product) : 0;
      $('[data-photo-frame]').innerHTML = src
        ? `<div class="photo__frame"><img src="${esc(src)}" alt="Foto do produto" width="360" height="360">${discount ? `<span class="photo__badge">-${discount}%</span>` : ''}</div>`
        : `<div class="photo__frame photo__frame--empty">${icon('camera')}</div>`;
      $('[data-pick-label]').textContent = src ? 'Trocar foto' : 'Adicionar foto';
      $('[data-remove-photo]').hidden = !src;
    }
    renderPhoto();

    $('[data-pick]').addEventListener('click', async () => {
      const file = await pickImageFile();
      if (!file) return;
      const result = await cropImage(file, {
        aspect: 1,
        title: 'Enquadrar foto',
        outputs: [{ width: 1000, suffix: '' }, { width: 480, suffix: '-480' }],
      });
      if (!result) return;
      if (pending) URL.revokeObjectURL(pending.preview);
      pending = { blobs: result, preview: URL.createObjectURL(result[0].blob) };
      renderPhoto();
      markDirty();
    });
    $('[data-remove-photo]').addEventListener('click', () => {
      if (pending) URL.revokeObjectURL(pending.preview);
      pending = null;
      image = null;
      renderPhoto();
      markDirty();
    });

    // ----- Nome, preço, unidade -----
    function renderDetected() {
      const { socket, kelvin } = detectSpecs(nameInput.value);
      const parts = [];
      if (socket) parts.push(`<span class="pill pill--ok">Encaixe ${esc(socket)}</span>`);
      if (kelvin) parts.push(`<span class="pill pill--ok">${kelvin.toLocaleString('pt-BR')}K</span>`);
      $('[data-detected]').innerHTML = parts.length
        ? `${parts.join('')}<span class="field__hint">o site usa isso nos filtros</span>`
        : '';
    }
    renderDetected();
    nameInput.addEventListener('input', () => { fieldError(nameInput, ''); renderDetected(); });
    bindCounter($('#description'));
    priceInput.addEventListener('input', () => fieldError(priceInput, ''));
    priceInput.addEventListener('blur', () => {
      const n = parseMoney(priceInput.value);
      if (n > 0) priceInput.value = moneyInput(n);
    });
    form.querySelectorAll('[data-unit]').forEach((chip) => {
      chip.addEventListener('click', () => { unitInput.value = chip.dataset.unit; fieldError(unitInput, ''); markDirty(); });
    });

    // ----- Categorias -----
    $('[data-categories]')?.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-category]');
      if (!chip) return;
      const key = chip.dataset.category;
      if (selected.has(key)) selected.delete(key); else selected.add(key);
      chip.setAttribute('aria-pressed', String(selected.has(key)));
      markDirty();
    });

    // ----- Etiquetas -----
    const featureInput = $('[data-feature-input]');
    function renderFeatures() {
      $('[data-features]').innerHTML = features.length
        ? features.map((f, i) => `<span class="chip chip--tag">${esc(f)}<button type="button" data-feature-remove="${i}" aria-label="Remover etiqueta ${esc(f)}">${icon('close')}</button></span>`).join('')
        : '<span class="muted small">Nenhuma etiqueta.</span>';
      const full = features.length >= MAX_FEATURES;
      featureInput.disabled = full;
      featureInput.placeholder = full ? `Máximo de ${MAX_FEATURES} etiquetas` : 'Nova etiqueta';
    }
    function addFeature() {
      const value = featureInput.value.trim().replace(/\s+/g, ' ');
      if (!value) return;
      if (features.some((f) => f.toLowerCase() === value.toLowerCase())) {
        toast('Essa etiqueta já está no produto.', { type: 'error' });
        return;
      }
      if (features.length >= MAX_FEATURES) return;
      features.push(value);
      featureInput.value = '';
      renderFeatures();
      markDirty();
    }
    renderFeatures();
    $('[data-feature-add]').addEventListener('click', addFeature);
    featureInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); addFeature(); }
    });
    $('[data-features]').addEventListener('click', (event) => {
      const button = event.target.closest('[data-feature-remove]');
      if (!button) return;
      features.splice(Number(button.dataset.featureRemove), 1);
      renderFeatures();
      markDirty();
    });

    // ----- Promoção -----
    const saleSwitch = form.querySelector('[name="sale_on"]');
    const saleBox = $('[data-sale-box]');
    const preview = $('[data-sale-preview]');
    const saleFields = bindSaleFields(saleBox, {
      basePrice: () => { const n = parseMoney(priceInput.value); return n > 0 ? n : null; },
      onChange: () => { markDirty(); renderPreview(); },
    });
    function renderPreview() {
      const base = parseMoney(priceInput.value);
      const { mode, value, endsAt } = saleFields.peek();
      if (!saleSwitch.checked || !(base > 0) || !value) { preview.hidden = true; return; }
      const salePrice = mode === 'percent' ? Math.round(base * (100 - value)) / 100 : value;
      if (!(salePrice > 0) || salePrice >= base) { preview.hidden = true; return; }
      const pct = Math.round((1 - salePrice / base) * 100);
      preview.hidden = false;
      preview.innerHTML = `<span class="muted">No site:</span> <s>${money(base)}</s> <strong>${money(salePrice)}</strong>
        <em>-${pct}%${endsAt ? ` até ${shortDate(endsAt)}` : ''}</em>`;
    }
    saleSwitch.addEventListener('change', () => {
      saleBox.hidden = !saleSwitch.checked;
      if (saleSwitch.checked) saleBox.querySelector('[data-sale-value]').focus();
      renderPreview();
    });
    priceInput.addEventListener('input', renderPreview);
    renderPreview();

    // Qualquer mudança nos campos marca como não salvo.
    form.addEventListener('input', markDirty);
    form.addEventListener('change', markDirty);

    // ----- Validação e gravação -----
    function collect() {
      let ok = true;
      const name = nameInput.value.trim().replace(/\s+/g, ' ');
      if (!name) ok = fieldError(nameInput, 'Dê um nome ao produto.');
      const price = parseMoney(priceInput.value);
      if (price == null) ok = fieldError(priceInput, 'Informe o preço, por exemplo 150 ou 149,90.');
      else if (Number.isNaN(price) || price <= 0) ok = fieldError(priceInput, 'Preço inválido. Use só números, por exemplo 149,90.');
      else if (price >= 1_000_000) ok = fieldError(priceInput, 'Preço alto demais. Confira o valor.');
      const unit = unitInput.value.trim() || 'unidade';

      let salePrice = null;
      let saleEndsAt = null;
      if (saleSwitch.checked) {
        const result = ok && price > 0 ? saleFields.read([price]) : saleFields.read([]);
        if (!result) ok = false;
        else {
          salePrice = result.price ?? Math.round(price * (100 - result.percent)) / 100;
          saleEndsAt = result.endsAt;
          if (ok && !(salePrice > 0 && salePrice < price)) {
            ok = fieldError(saleBox.querySelector('[data-sale-value]'), 'O preço da promoção precisa ser menor que o preço normal.');
          }
        }
      }
      if (!ok) return null;
      return {
        name,
        description: $('#description').value.trim(),
        price,
        unit,
        categories: categories.map((c) => c.key).filter((key) => selected.has(key)),
        features: [...features],
        active: form.querySelector('[name="active"]').checked,
        in_stock: form.querySelector('[name="in_stock"]').checked,
        featured: form.querySelector('[name="featured"]').checked,
        sale_price: salePrice,
        sale_ends_at: saleEndsAt,
      };
    }

    async function cleanupOldImages(savedId, keep) {
      const old = [original.image, original.thumb].filter((url) => url && !keep.includes(url));
      for (const url of old) {
        if (!(await imageInUse(url, savedId))) await removeImages([url]);
      }
    }

    async function save() {
      const row = collect();
      if (!row) {
        focusFirstError(form);
        toast('Confira os campos marcados.', { type: 'error' });
        return;
      }
      if (!navigator.onLine) {
        toast('Sem internet. Conecte e tente de novo.', { type: 'error' });
        return;
      }
      await busy(saveButton, async () => {
        let uploaded = [];
        try {
          if (pending) {
            uploaded = await uploadImages('produtos', pending.blobs);
            row.image = uploaded[0];
            row.thumb = uploaded[1] ?? uploaded[0];
          } else {
            row.image = image?.image ?? null;
            row.thumb = image?.thumb ?? image?.image ?? null;
          }

          let saved;
          if (isNew) {
            row.id = `${slugify(row.name, 48) || 'produto'}-${randomSuffix()}`;
            row.sort = await topSort();
            saved = await insertProduct(row);
          } else {
            saved = await updateProduct(product.id, row);
            await cleanupOldImages(saved.id, [saved.image, saved.thumb]);
          }
          if (pending) URL.revokeObjectURL(pending.preview);
          pending = null;
          dirty = false;
          setDirty(false);
          toast(isNew
            ? saved.active ? 'Produto criado. Já está no site.' : 'Produto criado (escondido do site).'
            : 'Alterações salvas.');
          navigate('#produtos');
        } catch (error) {
          // Se a foto subiu mas o produto não salvou, não deixa arquivo sobrando.
          if (uploaded.length) await removeImages(uploaded);
          toastError(error);
        }
      });
    }

    saveButton.addEventListener('click', save);
    form.addEventListener('submit', (event) => { event.preventDefault(); save(); });

    // ----- Excluir -----
    $('[data-delete]')?.addEventListener('click', async () => {
      const ok = await confirmSheet({
        title: 'Excluir produto?',
        body: `"${product.name}" sai do site na hora e não dá para desfazer. Se for só por um tempo, desligue "Visível no site".`,
        confirm: 'Excluir produto',
        danger: true,
      });
      if (!ok) return;
      try {
        await deleteProduct(product.id);
        await cleanupOldImages(product.id, []);
        setDirty(false);
        toast('Produto excluído.');
        navigate('#produtos');
      } catch (error) {
        toastError(error);
      }
    });

    $('[data-duplicate]')?.addEventListener('click', (event) => {
      if (dirty) {
        event.preventDefault();
        toast('Salve as alterações antes de duplicar.', { type: 'error' });
      }
    });

    if (isNew && !source) nameInput.focus();

    return () => {
      savebar.remove();
      if (pending) URL.revokeObjectURL(pending.preview);
    };
  },
};
