/**
 * Painel da loja: entrada, verificação de acesso e estrutura (barra de abas + telas).
 */
import { sb } from './supa.js';
import { icon } from './ui.js';
import { route, startRouter, stopRouter } from './router.js';
import { renderLogin, renderSetPassword, renderNoAccess, renderFatal } from './views/auth.js';
import dashboard from './views/dashboard.js';
import productList from './views/products.js';
import productEditor from './views/product-editor.js';
import promotions from './views/promotions.js';
import promotionWizard from './views/promotion-wizard.js';
import services from './views/services.js';
import store from './views/store.js';

const app = document.getElementById('app');

const TABS = [
  { id: 'home', hash: '#', label: 'Início', icon: 'home' },
  { id: 'products', hash: '#produtos', label: 'Produtos', icon: 'box' },
  { id: 'promos', hash: '#promocoes', label: 'Promoções', icon: 'tag' },
  { id: 'services', hash: '#servicos', label: 'Serviços', icon: 'wrench' },
  { id: 'store', hash: '#loja', label: 'Loja', icon: 'store' },
];

route('', dashboard);
route('produtos', productList);
route('produtos/novo', productEditor);
route('produtos/:id', productEditor);
route('promocoes', promotions);
route('promocoes/nova', promotionWizard);
route('servicos', services);
route('loja', store);

export const session = { user: null };

let cleanup = null;
let shellMounted = false;
let renderToken = 0;

function mountShell() {
  app.innerHTML = `
    <div class="shell" data-shell>
      <header class="topbar">
        <a class="icon-btn topbar__back" data-back hidden aria-label="Voltar">${icon('back')}</a>
        <h1 data-title>Painel</h1>
        <a class="btn btn--ghost btn--sm topbar__site" href="../" target="_blank" rel="noopener" data-site-link>
          Ver site ${icon('external', 'ico ico--sm')}
        </a>
      </header>
      <main class="view" id="conteudo" data-view tabindex="-1"></main>
      <nav class="tabbar" aria-label="Seções do painel">
        <div class="tabbar__brand"><img src="../img/logo.png" alt="IlumiCar" width="150" height="47"></div>
        ${TABS.map((tab) => `
          <a href="${tab.hash}" data-tab="${tab.id}">${icon(tab.icon)}<span>${tab.label}</span></a>`).join('')}
      </nav>
    </div>`;
  shellMounted = true;
}

/** Renderiza a tela da rota atual dentro da estrutura. */
async function show(match) {
  const token = ++renderToken;
  if (typeof cleanup === 'function') {
    try { cleanup(); } catch (error) { console.error(error); }
  }
  cleanup = null;
  document.querySelectorAll('.savebar, .fab').forEach((el) => el.remove());

  const { view, params, query } = match;
  const shell = app.querySelector('[data-shell]');
  // Elemento novo a cada tela: nenhum ouvinte de eventos da tela anterior sobra.
  const previous = app.querySelector('[data-view]');
  const root = previous.cloneNode(false);
  previous.replaceWith(root);
  const title = app.querySelector('[data-title]');
  const backLink = app.querySelector('[data-back]');

  const meta = typeof view.meta === 'function' ? view.meta(params, query) : view.meta;
  title.textContent = meta.title;
  document.title = `${meta.title} · Painel IlumiCar`;
  backLink.hidden = !meta.back;
  if (meta.back) backLink.setAttribute('href', meta.back);
  document.body.classList.toggle('is-editing', Boolean(meta.editing));
  app.querySelector('[data-site-link]').hidden = Boolean(meta.editing);
  app.querySelectorAll('[data-tab]').forEach((tab) => {
    if (tab.dataset.tab === meta.tab) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });

  root.classList.add('view-enter');
  window.scrollTo(0, 0);

  try {
    const result = await view.mount(root, { params, query, isCurrent: () => token === renderToken });
    if (token !== renderToken) {
      if (typeof result === 'function') result();
      return;
    }
    cleanup = result;
  } catch (error) {
    if (token !== renderToken) return;
    console.error(error);
    root.innerHTML = `
      <div class="empty">
        ${icon('wifi-off')}
        <strong>Não foi possível abrir esta tela</strong>
        <p>Confira a internet e tente de novo.</p>
        <button class="btn btn--primary" type="button" data-retry>Tentar de novo</button>
      </div>`;
    root.querySelector('[data-retry]').addEventListener('click', () => show(match));
  }
  if (shell && document.activeElement === document.body) root.focus({ preventScroll: true });
}

/** Confere se a conta é administradora e abre o painel. */
async function enter(user) {
  session.user = user;
  if (user.user_metadata?.must_change_password) {
    renderSetPassword(app, { user, forced: true, onDone: (updated) => enter(updated) });
    return;
  }
  const { data, error } = await sb.from('admin_emails').select('email').limit(1);
  if (error) {
    renderFatal(app, {
      title: 'Sem conexão com o banco',
      text: 'Confira a internet e tente de novo.',
      action: 'Tentar de novo',
      onAction: () => enter(user),
    });
    return;
  }
  // Quem não é administrador não enxerga nenhuma linha (regras do banco).
  if (!data.length) {
    renderNoAccess(app, { email: user.email, onSignOut: signOut });
    return;
  }
  if (!shellMounted) mountShell();
  startRouter(show);
}

export async function signOut() {
  stopRouter();
  shellMounted = false;
  await sb.auth.signOut().catch(() => {});
  showLogin();
}

function showLogin() {
  stopRouter();
  shellMounted = false;
  session.user = null;
  document.body.classList.remove('is-editing');
  document.querySelectorAll('.savebar, .fab').forEach((el) => el.remove());
  renderLogin(app, { onSignedIn: (user) => enter(user) });
}

function watchConnection() {
  const bar = document.querySelector('[data-offline]');
  const update = () => { bar.hidden = navigator.onLine; };
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}

async function boot() {
  watchConnection();
  if (!sb) {
    renderFatal(app, {
      title: 'O painel não carregou',
      text: 'Um arquivo do painel não foi baixado. Confira a internet e recarregue a página.',
      action: 'Recarregar',
      onAction: () => window.location.reload(),
    });
    return;
  }

  sb.auth.onAuthStateChange((event) => {
    // A sessão expirou ou a pessoa saiu em outra aba: volta para a entrada.
    // (setTimeout: o Supabase pede para não chamar o cliente dentro deste aviso.)
    if (event === 'SIGNED_OUT' && session.user) setTimeout(showLogin, 0);
  });

  const { data, error } = await sb.auth.getSession();
  if (error || !data.session) {
    showLogin();
    return;
  }
  // Confirma no servidor que a conta ainda existe e é válida.
  const { data: fresh, error: userError } = await sb.auth.getUser();
  if (userError || !fresh.user) {
    if (userError && /fetch|network/i.test(userError.message)) {
      renderFatal(app, {
        title: 'Sem internet',
        text: 'O painel precisa de conexão para mostrar os dados da loja.',
        action: 'Tentar de novo',
        onAction: () => window.location.reload(),
      });
      return;
    }
    await sb.auth.signOut().catch(() => {});
    showLogin();
    return;
  }
  enter(fresh.user);
}

boot();
