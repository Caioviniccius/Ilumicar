/** Telas fora do painel: entrar, criar senha, sem acesso e erro geral. */
import { sb, friendlyError } from '../supa.js';
import { esc, icon } from '../ui.js';

const LOGO = '<img class="auth__logo" src="../img/logo.png" alt="IlumiCar" width="190" height="60">';

function passwordField({ id, label, autocomplete, hint = '' }) {
  return `
    <div class="field">
      <label for="${id}">${label}</label>
      <div class="password">
        <input class="input" id="${id}" name="${id}" type="password" autocomplete="${autocomplete}" required
               minlength="${autocomplete === 'new-password' ? 8 : 1}" autocapitalize="off" spellcheck="false">
        <button type="button" data-reveal aria-label="Mostrar senha" aria-pressed="false">${icon('eye')}</button>
      </div>
      ${hint ? `<p class="field__hint">${hint}</p>` : ''}
    </div>`;
}

function bindReveal(root) {
  root.querySelectorAll('[data-reveal]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = button.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(show));
      button.setAttribute('aria-label', show ? 'Esconder senha' : 'Mostrar senha');
    });
  });
}

function showError(form, message) {
  let box = form.querySelector('.auth__error');
  if (!message) { box?.remove(); return; }
  if (!box) {
    box = document.createElement('p');
    box.className = 'auth__error';
    box.setAttribute('role', 'alert');
    form.prepend(box);
  }
  box.textContent = message;
}

async function withButton(button, task) {
  const label = button.innerHTML;
  button.disabled = true;
  button.classList.add('is-busy');
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.classList.remove('is-busy');
    button.innerHTML = label;
  }
}

export function renderLogin(app, { onSignedIn }) {
  document.title = 'Entrar · Painel IlumiCar';
  app.innerHTML = `
    <main class="auth">
      <div class="auth__box">
        ${LOGO}
        <h1>Painel da loja</h1>
        <p class="lead">Entre para mudar produtos, preços, fotos e promoções do site.</p>
        <form novalidate data-login>
          <div class="field">
            <label for="email">E-mail</label>
            <input class="input" id="email" name="email" type="email" autocomplete="username" inputmode="email"
                   autocapitalize="off" spellcheck="false" required>
          </div>
          ${passwordField({ id: 'password', label: 'Senha', autocomplete: 'current-password' })}
          <button class="btn btn--primary btn--block" type="submit">Entrar</button>
        </form>
        <p class="auth__foot">Esqueceu a senha? Peça uma senha provisória a quem cuida do site.<br>
          <a href="../">Voltar para o site</a></p>
      </div>
    </main>`;

  const form = app.querySelector('[data-login]');
  bindReveal(form);
  const email = form.querySelector('#email');
  email.value = localStorage.getItem('ilumicar-painel:email') ?? '';
  (email.value ? form.querySelector('#password') : email).focus();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const emailValue = email.value.trim().toLowerCase();
    const password = form.querySelector('#password').value;
    if (!emailValue || !password) {
      showError(form, 'Preencha o e-mail e a senha.');
      return;
    }
    showError(form, '');
    await withButton(form.querySelector('[type="submit"]'), async () => {
      const { data, error } = await sb.auth.signInWithPassword({ email: emailValue, password });
      if (error) {
        showError(form, friendlyError(error));
        return;
      }
      localStorage.setItem('ilumicar-painel:email', emailValue);
      onSignedIn(data.user);
    });
  });
}

/** Nova senha. Obrigatória no primeiro acesso (senha provisória). */
export function renderSetPassword(app, { user, forced, onDone }) {
  document.title = 'Criar senha · Painel IlumiCar';
  app.innerHTML = `
    <main class="auth">
      <div class="auth__box">
        ${LOGO}
        <h1>${forced ? 'Crie sua senha' : 'Nova senha'}</h1>
        <p class="lead">${forced
          ? 'Você entrou com uma senha provisória. Escolha uma senha só sua para continuar.'
          : 'Escolha a nova senha.'}</p>
        <form novalidate data-set-password>
          ${passwordField({ id: 'new-password', label: 'Nova senha', autocomplete: 'new-password', hint: 'Pelo menos 8 caracteres.' })}
          ${passwordField({ id: 'confirm-password', label: 'Repita a nova senha', autocomplete: 'new-password' })}
          <button class="btn btn--primary btn--block" type="submit">Salvar senha e entrar</button>
        </form>
        <p class="auth__foot">Entrando como <strong>${esc(user.email)}</strong>.<br>
          <button class="link-btn" type="button" data-signout>Sair</button></p>
      </div>
    </main>`;

  const form = app.querySelector('[data-set-password]');
  bindReveal(form);
  form.querySelector('#new-password').focus();
  app.querySelector('[data-signout]').addEventListener('click', async () => {
    await sb.auth.signOut().catch(() => {});
    window.location.reload();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = form.querySelector('#new-password').value;
    const confirm = form.querySelector('#confirm-password').value;
    if (password.length < 8) { showError(form, 'A senha precisa ter pelo menos 8 caracteres.'); return; }
    if (password !== confirm) { showError(form, 'As duas senhas não são iguais.'); return; }
    showError(form, '');
    await withButton(form.querySelector('[type="submit"]'), async () => {
      const { data, error } = await sb.auth.updateUser({ password, data: { must_change_password: false } });
      if (error) {
        showError(form, friendlyError(error));
        return;
      }
      onDone(data.user);
    });
  });
}

export function renderNoAccess(app, { email, onSignOut }) {
  document.title = 'Sem acesso · Painel IlumiCar';
  app.innerHTML = `
    <main class="auth">
      <div class="auth__box">
        ${LOGO}
        <h1>Sem acesso ao painel</h1>
        <p class="lead">A conta <strong>${esc(email)}</strong> não tem permissão para mexer na loja.
          Peça a um administrador para liberar este e-mail em <em>Loja → Quem acessa o painel</em>.</p>
        <button class="btn btn--block" type="button" data-signout>${icon('logout')} Entrar com outra conta</button>
        <p class="auth__foot"><a href="../">Voltar para o site</a></p>
      </div>
    </main>`;
  app.querySelector('[data-signout]').addEventListener('click', onSignOut);
}

export function renderFatal(app, { title, text, action, onAction }) {
  app.innerHTML = `
    <main class="auth">
      <div class="auth__box">
        ${LOGO}
        <h1>${esc(title)}</h1>
        <p class="lead">${esc(text)}</p>
        <button class="btn btn--primary btn--block" type="button" data-action>${esc(action)}</button>
      </div>
    </main>`;
  app.querySelector('[data-action]').addEventListener('click', onAction);
}
