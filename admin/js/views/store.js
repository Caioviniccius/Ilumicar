/** Loja: contato, aviso no topo do site, categorias, quem acessa o painel e a própria conta. */
import {
  loadSettings, updateSettings, loadCategories, insertCategory, updateCategory, deleteCategory, categoryUsage,
  loadAdmins, addAdmin, removeAdmin,
} from '../state.js';
import { sb, friendlyError } from '../supa.js';
import { setDirty } from '../router.js';
import {
  esc, icon, toast, toastError, busy, confirmSheet, switchHTML, fieldError, focusFirstError, bindCounter,
  formatPhone, nationalDigits, slugify, randomSuffix,
} from '../ui.js';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default {
  meta: { title: 'Loja', tab: 'store' },

  async mount(root, { isCurrent }) {
    root.innerHTML = '<div class="skeleton-row" style="height:300px"></div><div class="skeleton-row" style="height:160px"></div>';
    const [settings, categories, usage, admins, { data: auth }] = await Promise.all([
      loadSettings(), loadCategories(), categoryUsage(), loadAdmins(), sb.auth.getSession(),
    ]);
    if (!isCurrent()) return;
    const me = (auth.session?.user?.email ?? '').toLowerCase();
    let cats = categories.map((c) => ({ ...c }));
    let emails = admins.map((a) => a.email);
    const dirtyCards = new Set();
    const syncDirty = () => setDirty(dirtyCards.size > 0);

    root.innerHTML = `
      <div class="page-head"><h2>Loja</h2><p>Contato, aviso no site, categorias e acesso ao painel.</p></div>

      <form class="card" novalidate data-contact aria-labelledby="contact-title">
        <div class="card__head"><h2 id="contact-title">Contato</h2></div>
        <div class="field">
          <label for="whatsapp">WhatsApp da loja</label>
          <input class="input" id="whatsapp" name="whatsapp" type="tel" inputmode="tel" autocomplete="off"
                 value="${esc(formatPhone(settings.whatsapp))}" placeholder="(74) 98846-0249">
          <p class="field__hint" data-phone-hint>Recebe os pedidos e agendamentos do site.</p>
        </div>
        <div class="field">
          <label for="email">E-mail</label>
          <input class="input" id="email" name="email" type="email" inputmode="email" autocapitalize="off"
                 maxlength="120" value="${esc(settings.email)}" autocomplete="off">
        </div>
        <div class="field">
          <label for="address">Endereço</label>
          <textarea class="input" id="address" name="address" rows="2" maxlength="200">${esc(settings.address)}</textarea>
          <span class="field__count" aria-hidden="true"></span>
        </div>
        <div class="field">
          <label for="hours">Horário de funcionamento</label>
          <textarea class="input" id="hours" name="hours" rows="2" maxlength="200"
                    placeholder="Ex.: Seg a sex, 8h às 18h · Sáb, 8h às 12h">${esc(settings.hours)}</textarea>
          <p class="field__hint">Vazio: o horário não aparece no site.</p>
        </div>
        <div class="card__foot"><button type="submit" class="btn btn--primary" disabled>${icon('check')} Salvar contato</button></div>
      </form>

      <form class="card" novalidate data-notice id="aviso" aria-labelledby="notice-title">
        <div class="card__head"><h2 id="notice-title">Aviso no site</h2></div>
        <p class="field__hint" style="margin:-6px 0 6px">Uma frase em destaque no topo do site. Ex.: "Fechado no feriado" ou "Promoção de fim de semana".</p>
        ${switchHTML({ name: 'notice_active', label: 'Mostrar aviso', checked: settings.notice_active })}
        <div class="field">
          <label for="notice_text">Texto do aviso</label>
          <input class="input" id="notice_text" name="notice_text" maxlength="140" value="${esc(settings.notice_text)}" autocomplete="off">
          <span class="field__count" aria-hidden="true"></span>
        </div>
        <div data-notice-preview></div>
        <div class="card__foot"><button type="submit" class="btn btn--primary" disabled>${icon('check')} Salvar aviso</button></div>
      </form>

      <section class="card" aria-labelledby="cats-title">
        <div class="card__head"><h2 id="cats-title">Categorias</h2></div>
        <p class="field__hint" style="margin:-6px 0 14px">São os filtros da loja. Mudanças de nome e de ordem valem na hora.</p>
        <div data-cats></div>
        <form class="add-row" novalidate data-cat-add>
          <input class="input" name="label" maxlength="40" placeholder="Nova categoria" aria-label="Nome da nova categoria" autocomplete="off" enterkeyhint="done">
          <button type="submit" class="btn">${icon('plus')} Criar</button>
        </form>
      </section>

      <section class="card" aria-labelledby="admins-title">
        <div class="card__head"><h2 id="admins-title">Quem acessa o painel</h2></div>
        <ul class="list" data-admins></ul>
        <form class="add-row" novalidate data-admin-add>
          <input class="input" name="email" type="email" inputmode="email" autocapitalize="off" placeholder="email@exemplo.com"
                 aria-label="E-mail para dar acesso" autocomplete="off">
          <button type="submit" class="btn">${icon('plus')} Liberar</button>
        </form>
        <p class="field__hint" style="margin-top:10px">A pessoa também precisa de um login. Peça a quem cuida do site para criar a conta com uma senha provisória.</p>
      </section>

      <section class="card" aria-labelledby="account-title">
        <div class="card__head"><h2 id="account-title">Sua conta</h2></div>
        <div class="account">
          <span class="account__avatar" aria-hidden="true">${esc(me.charAt(0) || '?')}</span>
          <div><strong>${esc(me)}</strong><span class="muted small">Administrador</span></div>
        </div>
        <form novalidate data-password style="margin-top:18px">
          <div class="field">
            <label for="pw1">Nova senha</label>
            <input class="input" id="pw1" type="password" autocomplete="new-password" minlength="8">
          </div>
          <div class="field">
            <label for="pw2">Repita a nova senha</label>
            <input class="input" id="pw2" type="password" autocomplete="new-password" minlength="8">
          </div>
          <div class="card__foot"><button type="submit" class="btn">Trocar senha</button></div>
        </form>
        <button type="button" class="btn btn--danger btn--block" style="margin-top:8px" data-signout>${icon('logout')} Sair do painel</button>
      </section>`;

    // ---------- Contato ----------
    const contact = root.querySelector('[data-contact]');
    const contactSubmit = contact.querySelector('[type="submit"]');
    const phone = contact.elements.whatsapp;
    const phoneHint = contact.querySelector('[data-phone-hint]');
    bindCounter(contact.elements.address);

    function phoneAdvice() {
      const d = nationalDigits(phone.value);
      // Celular com 8 dígitos (sem o 9 na frente) costuma ser número antigo digitado incompleto.
      if (d.length === 10 && /[6-9]/.test(d[2])) {
        phoneHint.innerHTML = `Parece celular sem o <strong>9</strong> na frente. Se for, digite assim: (${esc(d.slice(0, 2))}) 9${esc(d.slice(2, 6))}-${esc(d.slice(6))}.`;
        phoneHint.style.color = 'var(--amber)';
      } else {
        phoneHint.textContent = 'Recebe os pedidos e agendamentos do site.';
        phoneHint.style.color = '';
      }
    }
    phoneAdvice();
    phone.addEventListener('input', () => { fieldError(phone, ''); phoneAdvice(); });
    phone.addEventListener('blur', () => {
      const d = nationalDigits(phone.value);
      if (d.length === 10 || d.length === 11) phone.value = formatPhone(d);
    });
    const markContact = () => { dirtyCards.add('contact'); contactSubmit.disabled = false; syncDirty(); };
    contact.addEventListener('input', markContact);

    contact.addEventListener('submit', async (event) => {
      event.preventDefault();
      const digits = nationalDigits(phone.value);
      const email = contact.elements.email.value.trim().toLowerCase();
      let ok = fieldError(phone, digits.length === 10 || digits.length === 11 ? '' : 'Digite o número com DDD. Ex.: (74) 98846-0249.');
      ok = fieldError(contact.elements.email, !email || EMAIL_RE.test(email) ? '' : 'E-mail inválido.') && ok;
      if (!ok) { focusFirstError(contact); return; }
      await busy(contactSubmit, async () => {
        try {
          await updateSettings({
            whatsapp: `55${digits}`,
            phone_display: formatPhone(digits),
            email,
            address: contact.elements.address.value.trim(),
            hours: contact.elements.hours.value.trim(),
          });
          phone.value = formatPhone(digits);
          dirtyCards.delete('contact');
          syncDirty();
          toast('Contato salvo. O site já usa o novo número.');
        } catch (error) {
          toastError(error);
        }
      });
      if (!dirtyCards.has('contact')) contactSubmit.disabled = true;
    });

    // ---------- Aviso ----------
    const notice = root.querySelector('[data-notice]');
    const noticeSubmit = notice.querySelector('[type="submit"]');
    const noticeText = notice.elements.notice_text;
    const noticeOn = notice.elements.notice_active;
    bindCounter(noticeText);
    function renderNoticePreview() {
      const text = noticeText.value.trim();
      notice.querySelector('[data-notice-preview]').innerHTML = noticeOn.checked && text
        ? `<span class="notice-preview"><i></i>${esc(text)}</span>`
        : `<p class="field__hint" style="margin-top:10px">${noticeOn.checked ? 'Escreva o texto do aviso.' : 'O aviso está desligado.'}</p>`;
    }
    renderNoticePreview();
    const markNotice = () => { dirtyCards.add('notice'); noticeSubmit.disabled = false; syncDirty(); renderNoticePreview(); };
    notice.addEventListener('input', markNotice);
    notice.addEventListener('change', markNotice);
    notice.addEventListener('submit', async (event) => {
      event.preventDefault();
      const text = noticeText.value.trim().replace(/\s+/g, ' ');
      if (!fieldError(noticeText, noticeOn.checked && !text ? 'Escreva o aviso ou desligue a opção.' : '')) {
        focusFirstError(notice);
        return;
      }
      await busy(noticeSubmit, async () => {
        try {
          await updateSettings({ notice_text: text, notice_active: noticeOn.checked && Boolean(text) });
          dirtyCards.delete('notice');
          syncDirty();
          toast(noticeOn.checked ? 'Aviso publicado no site.' : 'Aviso desligado.');
        } catch (error) {
          toastError(error);
        }
      });
      if (!dirtyCards.has('notice')) noticeSubmit.disabled = true;
    });

    // ---------- Categorias ----------
    const catsBox = root.querySelector('[data-cats]');
    function renderCats(focusKey) {
      catsBox.innerHTML = cats.length ? cats.map((c, i) => {
        const n = usage.get(c.key) ?? 0;
        return `
          <div class="cat-row" data-key="${esc(c.key)}">
            <input class="input" maxlength="40" value="${esc(c.label)}" aria-label="Nome da categoria ${esc(c.label)}" data-cat-label autocomplete="off" enterkeyhint="done">
            <div class="item-row__tools">
              <button type="button" class="icon-btn" data-cat-move="-1" aria-label="Subir ${esc(c.label)}" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
              <button type="button" class="icon-btn" data-cat-move="1" aria-label="Descer ${esc(c.label)}" ${i === cats.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
              <button type="button" class="icon-btn" data-cat-delete aria-label="Excluir ${esc(c.label)}">${icon('trash')}</button>
            </div>
            <small>${n ? `${n} ${n === 1 ? 'produto' : 'produtos'}` : 'Sem produtos (não aparece na loja)'}</small>
          </div>`;
      }).join('') : '<p class="muted">Nenhuma categoria.</p>';
      if (focusKey) catsBox.querySelector(`[data-key="${CSS.escape(focusKey)}"] [data-cat-label]`)?.focus();
    }
    renderCats();

    catsBox.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target.matches('[data-cat-label]')) { event.preventDefault(); event.target.blur(); }
    });
    catsBox.addEventListener('change', async (event) => {
      const input = event.target.closest('[data-cat-label]');
      if (!input) return;
      const key = input.closest('[data-key]').dataset.key;
      const cat = cats.find((c) => c.key === key);
      const label = input.value.trim().replace(/\s+/g, ' ');
      if (!label) { input.value = cat.label; toast('O nome não pode ficar vazio.', { type: 'error' }); return; }
      if (label === cat.label) return;
      try {
        await updateCategory(key, { label });
        cat.label = label;
        toast('Categoria renomeada.');
      } catch (error) {
        input.value = cat.label;
        toastError(error);
      }
    });
    catsBox.addEventListener('click', async (event) => {
      const row = event.target.closest('[data-key]');
      if (!row) return;
      const key = row.dataset.key;
      const index = cats.findIndex((c) => c.key === key);
      const move = event.target.closest('[data-cat-move]');
      if (move) {
        const j = index + Number(move.dataset.catMove);
        if (j < 0 || j >= cats.length) return;
        const reordered = [...cats];
        [reordered[index], reordered[j]] = [reordered[j], reordered[index]];
        const changes = reordered
          .map((c, i) => ({ c, sort: i * 10 }))
          .filter(({ c, sort }) => c.sort !== sort);
        try {
          await Promise.all(changes.map(({ c, sort }) => updateCategory(c.key, { sort })));
          changes.forEach(({ c, sort }) => { c.sort = sort; });
          cats = reordered;
          renderCats();
          catsBox.querySelector(`[data-key="${CSS.escape(key)}"] [data-cat-move="${move.dataset.catMove}"]`)?.focus();
        } catch (error) {
          toastError(error);
          cats = await loadCategories().catch(() => cats);
          renderCats();
        }
        return;
      }
      if (event.target.closest('[data-cat-delete]')) {
        const cat = cats[index];
        const n = usage.get(key) ?? 0;
        if (n) {
          toast(`"${cat.label}" está em ${n} ${n === 1 ? 'produto' : 'produtos'}. Tire a categoria deles antes de excluir.`, { type: 'error' });
          return;
        }
        const ok = await confirmSheet({ title: `Excluir "${cat.label}"?`, confirm: 'Excluir categoria', danger: true });
        if (!ok) return;
        try {
          await deleteCategory(key);
          cats = cats.filter((c) => c.key !== key);
          renderCats();
          toast('Categoria excluída.');
        } catch (error) {
          toastError(error);
        }
      }
    });

    const catAdd = root.querySelector('[data-cat-add]');
    catAdd.addEventListener('submit', async (event) => {
      event.preventDefault();
      const input = catAdd.elements.label;
      const label = input.value.trim().replace(/\s+/g, ' ');
      if (!label) { input.focus(); return; }
      if (cats.some((c) => c.label.toLowerCase() === label.toLowerCase())) {
        toast('Já existe uma categoria com esse nome.', { type: 'error' });
        return;
      }
      let key = slugify(label, 32) || 'categoria';
      if (cats.some((c) => c.key === key)) key = `${key}-${randomSuffix(3)}`;
      const sort = cats.reduce((max, c) => Math.max(max, c.sort), -10) + 10;
      await busy(catAdd.querySelector('[type="submit"]'), async () => {
        try {
          const saved = await insertCategory({ key, label, sort });
          cats.push(saved);
          input.value = '';
          renderCats();
          toast('Categoria criada. Escolha ela nos produtos.');
        } catch (error) {
          toastError(error);
        }
      });
    });

    // ---------- Acesso ----------
    const adminsList = root.querySelector('[data-admins]');
    function renderAdmins() {
      adminsList.innerHTML = emails.map((email) => `
        <li class="row" data-email="${esc(email)}">
          <span class="account__avatar" aria-hidden="true">${esc(email.charAt(0))}</span>
          <span class="row__body" style="flex:1">
            <span class="row__title" style="word-break:break-all">${esc(email)}</span>
            ${email === me ? '<span class="row__meta">você</span>' : ''}
          </span>
          ${email === me ? '' : `<button type="button" class="icon-btn" data-admin-remove aria-label="Tirar acesso de ${esc(email)}">${icon('trash')}</button>`}
        </li>`).join('');
    }
    renderAdmins();
    adminsList.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-admin-remove]');
      if (!button) return;
      const email = button.closest('[data-email]').dataset.email;
      const ok = await confirmSheet({
        title: 'Tirar o acesso?',
        body: `${email} não vai mais conseguir mexer na loja.`,
        confirm: 'Tirar acesso',
        danger: true,
      });
      if (!ok) return;
      try {
        await removeAdmin(email);
        emails = emails.filter((e) => e !== email);
        renderAdmins();
        toast('Acesso removido.');
      } catch (error) {
        toastError(error);
      }
    });
    const adminAdd = root.querySelector('[data-admin-add]');
    adminAdd.addEventListener('submit', async (event) => {
      event.preventDefault();
      const input = adminAdd.elements.email;
      const email = input.value.trim().toLowerCase();
      if (!EMAIL_RE.test(email)) { toast('Digite um e-mail válido.', { type: 'error' }); input.focus(); return; }
      if (emails.includes(email)) { toast('Esse e-mail já tem acesso.', { type: 'error' }); return; }
      await busy(adminAdd.querySelector('[type="submit"]'), async () => {
        try {
          await addAdmin(email);
          emails.push(email);
          input.value = '';
          renderAdmins();
          toast('Acesso liberado.');
        } catch (error) {
          toastError(error);
        }
      });
    });

    // ---------- Conta ----------
    const passwordForm = root.querySelector('[data-password]');
    passwordForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const pw1 = passwordForm.querySelector('#pw1');
      const pw2 = passwordForm.querySelector('#pw2');
      let ok = fieldError(pw1, pw1.value.length >= 8 ? '' : 'Use pelo menos 8 caracteres.');
      ok = fieldError(pw2, pw1.value === pw2.value ? '' : 'As senhas não são iguais.') && ok;
      if (!ok) { focusFirstError(passwordForm); return; }
      await busy(passwordForm.querySelector('[type="submit"]'), async () => {
        const { error } = await sb.auth.updateUser({ password: pw1.value });
        if (error) { toast(friendlyError(error), { type: 'error' }); return; }
        pw1.value = '';
        pw2.value = '';
        toast('Senha trocada.');
      });
    });

    root.querySelector('[data-signout]').addEventListener('click', async () => {
      if (dirtyCards.size && !(await confirmSheet({ title: 'Sair sem salvar?', body: 'Há alterações não salvas nesta tela.', confirm: 'Sair', danger: true }))) return;
      setDirty(false);
      await sb.auth.signOut().catch(() => {});
      window.location.replace(window.location.pathname);
    });
  },
};
