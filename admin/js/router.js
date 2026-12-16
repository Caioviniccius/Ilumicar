/**
 * Rotas pelo "#" do endereço (funciona em qualquer hospedagem, sem configuração).
 * Também protege alterações não salvas: ao sair de uma tela com mudanças, pergunta antes.
 */

const routes = [];
let current = null;
let lastHash = null;
let ignoreNext = false;
let dirtyMessage = '';
let onChange = () => {};

/** Registra uma rota: "produtos/:id" captura params.id. */
export function route(pattern, view) {
  const keys = [];
  const regex = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, key) => { keys.push(key); return '([^/]+)'; })}$`);
  routes.push({ regex, keys, view });
}

function parse(hash) {
  const clean = hash.replace(/^#\/?/, '');
  const [path, query = ''] = clean.split('?');
  const normalized = path.replace(/\/+$/, '');
  for (const { regex, keys, view } of routes) {
    const match = regex.exec(normalized);
    if (match) {
      const params = Object.fromEntries(keys.map((key, i) => [key, decodeURIComponent(match[i + 1])]));
      return { view, params, query: new URLSearchParams(query), path: normalized };
    }
  }
  return null;
}

export const isDirty = () => Boolean(dirtyMessage);

/** A tela atual tem mudanças não salvas? (passe false quando salvar ou descartar) */
export function setDirty(dirty, message = 'Você tem alterações não salvas. Sair mesmo assim?') {
  dirtyMessage = dirty ? message : '';
}

export function navigate(hash, { replace = false } = {}) {
  const target = hash.startsWith('#') ? hash : `#${hash}`;
  if (target === window.location.hash) {
    render();
    return;
  }
  if (replace) {
    // Troca o endereço sem deixar a tela anterior no histórico.
    window.history.replaceState(null, '', target);
    render();
  } else {
    window.location.hash = target;
  }
}

function render() {
  const hash = window.location.hash;
  const match = parse(hash) ?? parse('');
  lastHash = hash;
  setDirty(false);
  current = match;
  onChange(match);
}

function handleHashChange() {
  if (ignoreNext) {
    ignoreNext = false;
    return;
  }
  if (dirtyMessage && !window.confirm(dirtyMessage)) {
    // Desfaz a navegação e continua na tela com as alterações.
    ignoreNext = true;
    window.location.hash = lastHash ?? '';
    return;
  }
  render();
}

window.addEventListener('beforeunload', (event) => {
  if (!dirtyMessage) return;
  event.preventDefault();
  event.returnValue = '';
});

export function startRouter(handler) {
  onChange = handler;
  window.removeEventListener('hashchange', handleHashChange);
  window.addEventListener('hashchange', handleHashChange);
  render();
}

export function stopRouter() {
  window.removeEventListener('hashchange', handleHashChange);
  setDirty(false);
  current = null;
}

export const currentRoute = () => current;
