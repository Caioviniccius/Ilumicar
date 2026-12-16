/** Serviços: preço do clareamento e das lavagens, o que cada lavagem inclui e as fotos de antes/depois. */
import { loadServices, updateService, loadSettings, updateSettings } from '../state.js';
import { uploadImages, removeImages, mediaURL } from '../supa.js';
import { pickAndCrop } from '../image.js';
import { setDirty } from '../router.js';
import {
  esc, icon, toast, toastError, busy, parseMoney, moneyInput, switchHTML, fieldError, focusFirstError,
} from '../ui.js';

const MAX_ITEMS = 12;

const MEDIA = [
  { group: 'Clareamento de farol', key: 'headlight_before', label: 'Antes', aspect: 16 / 7, width: 1280 },
  { group: 'Clareamento de farol', key: 'headlight_after', label: 'Depois', aspect: 16 / 7, width: 1280 },
  { group: 'Lavagem', key: 'wash_before', label: 'Antes', aspect: 3 / 4, width: 900 },
  { group: 'Lavagem', key: 'wash_after', label: 'Depois', aspect: 3 / 4, width: 900 },
];

export default {
  meta: { title: 'Serviços', tab: 'services' },

  async mount(root, { isCurrent }) {
    root.innerHTML = '<div class="skeleton-row" style="height:220px"></div><div class="skeleton-row" style="height:220px"></div>';
    const [services, settings] = await Promise.all([loadServices(), loadSettings()]);
    if (!isCurrent()) return;

    const dirtyCards = new Set();
    const syncDirty = () => setDirty(dirtyCards.size > 0);
    let items = (Array.isArray(settings.wash_items) ? settings.wash_items : []).map((item) => ({
      label: String(item.label ?? ''), conv: Boolean(item.conv), prem: Boolean(item.prem),
    }));
    let media = Object.fromEntries(MEDIA.map((m) => [m.key, settings[m.key]]));

    root.innerHTML = `
      <div class="page-head"><h2>Serviços</h2><p>Preços e textos das seções de clareamento e lavagem do site.</p></div>

      ${services.map((s) => `
        <form class="card" novalidate data-service="${esc(s.id)}" aria-labelledby="svc-${esc(s.id)}">
          <div class="card__head"><h2 id="svc-${esc(s.id)}">${esc(s.name)}</h2></div>
          <div class="field">
            <label for="name-${esc(s.id)}">Nome no site</label>
            <input class="input" id="name-${esc(s.id)}" name="name" maxlength="60" value="${esc(s.name)}" autocomplete="off">
          </div>
          <div class="field-row">
            <div class="field">
              <label for="price-${esc(s.id)}">Preço</label>
              <div class="input-affix"><span aria-hidden="true">R$</span>
                <input class="input" id="price-${esc(s.id)}" name="price" inputmode="decimal" autocomplete="off"
                       value="${esc(moneyInput(s.price))}" placeholder="Sob consulta"></div>
            </div>
            <div class="field">
              <label for="unit-${esc(s.id)}">Cobrado por</label>
              <input class="input" id="unit-${esc(s.id)}" name="unit" maxlength="40" value="${esc(s.unit ?? '')}"
                     placeholder="${s.id === 'clareamento' ? 'o par' : 'Ex.: carro'}" autocomplete="off">
            </div>
          </div>
          <p class="field__hint" style="margin-top:8px">Deixe o preço vazio para mostrar "Sob consulta".</p>
          ${switchHTML({ name: 'active', label: 'Aceitar agendamento', hint: 'Desligado, o serviço sai das opções de agendamento do site.', checked: s.active })}
          <div class="card__foot"><button type="submit" class="btn btn--primary" disabled>${icon('check')} Salvar</button></div>
        </form>`).join('')}

      <form class="card" novalidate data-wash-card aria-labelledby="wash-title">
        <div class="card__head"><h2 id="wash-title">O que cada lavagem inclui</h2></div>
        <p class="field__hint" style="margin:-6px 0 14px">É a tabela de comparação do site. Marque em qual lavagem cada item entra.</p>
        <div data-items></div>
        <button type="button" class="btn btn--block" style="margin-top:14px" data-add-item>${icon('plus')} Adicionar item</button>
        <div class="card__foot"><button type="submit" class="btn btn--primary" disabled>${icon('check')} Salvar tabela</button></div>
      </form>

      <section class="card" aria-labelledby="media-title">
        <div class="card__head"><h2 id="media-title">Fotos de antes e depois</h2></div>
        <p class="field__hint" style="margin:-6px 0 14px">A troca vale no site assim que você confirmar a foto.</p>
        <div data-media></div>
      </section>`;

    // ---------- Serviços ----------
    root.querySelectorAll('[data-service]').forEach((form) => {
      const id = form.dataset.service;
      const submit = form.querySelector('[type="submit"]');
      const mark = () => { dirtyCards.add(id); submit.disabled = false; syncDirty(); };
      form.addEventListener('input', mark);
      form.addEventListener('change', mark);
      const priceInput = form.elements.price;
      priceInput.addEventListener('blur', () => {
        const n = parseMoney(priceInput.value);
        if (n > 0) priceInput.value = moneyInput(n);
      });
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const name = form.elements.name.value.trim().replace(/\s+/g, ' ');
        const price = parseMoney(priceInput.value);
        let ok = fieldError(form.elements.name, name ? '' : 'O nome não pode ficar vazio.');
        ok = fieldError(priceInput, price === null || price > 0 ? (price >= 1_000_000 ? 'Preço alto demais.' : '') : 'Preço inválido. Ex.: 150 ou 149,90.') && ok;
        if (!ok) { focusFirstError(form); return; }
        await busy(submit, async () => {
          try {
            const saved = await updateService(id, {
              name,
              price,
              unit: form.elements.unit.value.trim() || null,
              active: form.elements.active.checked,
            });
            form.querySelector('h2').textContent = saved.name;
            dirtyCards.delete(id);
            syncDirty();
            toast(`${saved.name}: salvo.`);
          } catch (error) {
            toastError(error);
          }
        });
        if (!dirtyCards.has(id)) submit.disabled = true;
      });
    });

    // ---------- Tabela da lavagem ----------
    const washForm = root.querySelector('[data-wash-card]');
    const washSubmit = washForm.querySelector('[type="submit"]');
    const itemsBox = washForm.querySelector('[data-items]');
    const addButton = washForm.querySelector('[data-add-item]');
    const markWash = () => { dirtyCards.add('wash'); washSubmit.disabled = false; syncDirty(); };

    function renderItems(focusIndex) {
      itemsBox.innerHTML = items.length ? items.map((item, i) => `
        <div class="item-row" data-index="${i}">
          <input class="input" maxlength="80" value="${esc(item.label)}" aria-label="Item ${i + 1}" placeholder="Descreva o item" data-label>
          <div class="item-row__tools">
            <button type="button" class="icon-btn" data-move="-1" aria-label="Subir item" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
            <button type="button" class="icon-btn" data-move="1" aria-label="Descer item" ${i === items.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
            <button type="button" class="icon-btn" data-remove aria-label="Remover item">${icon('trash')}</button>
          </div>
          <div class="item-row__toggles">
            <button type="button" class="toggle-pill" data-flag="conv" aria-pressed="${item.conv}">${icon('check')} Convencional</button>
            <button type="button" class="toggle-pill" data-flag="prem" aria-pressed="${item.prem}">${icon('check')} Premium</button>
          </div>
        </div>`).join('') : '<p class="muted">Nenhum item. Adicione o primeiro.</p>';
      addButton.disabled = items.length >= MAX_ITEMS;
      if (focusIndex != null) itemsBox.querySelector(`[data-index="${focusIndex}"] [data-label]`)?.focus();
    }
    renderItems();

    itemsBox.addEventListener('input', (event) => {
      const input = event.target.closest('[data-label]');
      if (!input) return;
      items[Number(input.closest('[data-index]').dataset.index)].label = input.value;
      fieldError(input, '');
      markWash();
    });
    itemsBox.addEventListener('click', (event) => {
      const row = event.target.closest('[data-index]');
      if (!row) return;
      const i = Number(row.dataset.index);
      const flag = event.target.closest('[data-flag]');
      if (flag) {
        const key = flag.dataset.flag;
        items[i][key] = !items[i][key];
        flag.setAttribute('aria-pressed', String(items[i][key]));
        markWash();
        return;
      }
      const move = event.target.closest('[data-move]');
      if (move) {
        const j = i + Number(move.dataset.move);
        if (j < 0 || j >= items.length) return;
        [items[i], items[j]] = [items[j], items[i]];
        renderItems();
        // Mantém o foco no item que andou (bom para quem usa teclado ou leitor de tela).
        const again = itemsBox.querySelector(`[data-index="${j}"] [data-move="${move.dataset.move}"]`);
        (again && !again.disabled ? again : itemsBox.querySelector(`[data-index="${j}"] [data-label]`))?.focus();
        markWash();
        return;
      }
      if (event.target.closest('[data-remove]')) {
        items.splice(i, 1);
        renderItems();
        markWash();
      }
    });
    addButton.addEventListener('click', () => {
      if (items.length >= MAX_ITEMS) return;
      items.push({ label: '', conv: false, prem: true });
      renderItems(items.length - 1);
      markWash();
    });
    washForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      let ok = true;
      const clean = [];
      items.forEach((item, i) => {
        const label = item.label.trim().replace(/\s+/g, ' ');
        const input = itemsBox.querySelector(`[data-index="${i}"] [data-label]`);
        if (!label) { ok = fieldError(input, 'Escreva o item ou remova a linha.') && ok; return; }
        if (!item.conv && !item.prem) { ok = fieldError(input, 'Marque em qual lavagem este item entra.') && ok; return; }
        clean.push({ label, conv: item.conv, prem: item.prem });
      });
      // fieldError precisa de um .field em volta para mostrar a mensagem: avisa também por toast.
      if (!ok) {
        focusFirstError(washForm);
        toast('Confira os itens marcados em vermelho.', { type: 'error' });
        return;
      }
      await busy(washSubmit, async () => {
        try {
          await updateSettings({ wash_items: clean });
          items = clean.map((item) => ({ ...item }));
          renderItems();
          dirtyCards.delete('wash');
          syncDirty();
          toast('Tabela da lavagem salva.');
        } catch (error) {
          toastError(error);
        }
      });
      if (!dirtyCards.has('wash')) washSubmit.disabled = true;
    });

    // ---------- Fotos ----------
    const mediaBox = root.querySelector('[data-media]');
    function renderMedia() {
      const groups = [...new Set(MEDIA.map((m) => m.group))];
      mediaBox.innerHTML = groups.map((group) => {
        const entries = MEDIA.filter((m) => m.group === group);
        return `
          <h3 class="section-title" style="margin:6px 0 10px">${esc(group)}</h3>
          <div class="media-grid" ${entries[0].aspect > 1 ? 'style="grid-template-columns:1fr"' : ''}>
            ${entries.map((m) => `
              <div class="media-tile">
                <div class="media-tile__img" style="aspect-ratio:${m.aspect}">
                  ${media[m.key] ? `<img src="${esc(mediaURL(media[m.key]))}" alt="${esc(`${group}: ${m.label.toLowerCase()}`)}" loading="lazy">` : ''}
                  <span>${esc(m.label)}</span>
                </div>
                <button type="button" class="btn btn--sm" data-media-key="${m.key}">${icon('camera')} Trocar <span class="visually-hidden">foto de ${esc(m.label.toLowerCase())} (${esc(group)})</span></button>
              </div>`).join('')}
          </div>`;
      }).join('<div style="height:18px"></div>');
    }
    renderMedia();

    mediaBox.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-media-key]');
      if (!button) return;
      const spec = MEDIA.find((m) => m.key === button.dataset.mediaKey);
      const result = await pickAndCrop({
        aspect: spec.aspect,
        title: `${spec.group}: ${spec.label.toLowerCase()}`,
        outputs: [{ width: spec.width, suffix: '' }],
      });
      if (!result) return;
      await busy(button, async () => {
        let uploaded = [];
        try {
          uploaded = await uploadImages('servicos', result);
          const old = media[spec.key];
          await updateSettings({ [spec.key]: uploaded[0] });
          media = { ...media, [spec.key]: uploaded[0] };
          if (old) await removeImages([old]);
          toast('Foto trocada. Já está no site.');
        } catch (error) {
          if (uploaded.length) await removeImages(uploaded);
          toastError(error);
        }
      });
      renderMedia();
    });
  },
};
