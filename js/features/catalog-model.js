/**
 * Regras do catálogo, separadas da tela: enriquecer, filtrar, ordenar e contar.
 * Tudo aqui é função pura, fácil de testar.
 *
 * Os dados chegam em tempo de execução (banco ou catálogo embutido) por setCatalog().
 * CATALOG, PRODUCT_MAP, SOCKETS e CATEGORIES são "live bindings": quem importa
 * sempre enxerga o valor atual.
 */
import { normalize } from '../lib/dom.js';

const SOCKET_ORDER = ['H1', 'H3', 'H4', 'H7', 'H8', 'H11', 'H16', 'H27', 'HB3', 'HB4', '9005', '9006', 'D1S', 'D2S', 'D3S', 'D4S', 'T10', 'T15', 'T20', 'T25', '1156', '1157'];
const SOCKET_RE = new RegExp(`\\b(${SOCKET_ORDER.join('|')})\\b`, 'i');
const KELVIN_RE = /\b(\d{1,2})\.000K\b/i;
const NEW_FOR_MS = 15 * 24 * 60 * 60 * 1000;

export const PLACEHOLDER_IMAGE = 'img/sem-foto.svg';
/** Filtro especial: não é uma categoria do banco, mostra os produtos em promoção. */
export const PROMO_FILTER = 'promocoes';

export let CATALOG = Object.freeze([]);
export let PRODUCT_MAP = new Map();
export let SOCKETS = Object.freeze([]);
export let CATEGORIES = Object.freeze([]);

/** Cor aproximada da luz para a bolinha de temperatura no card. */
function kelvinSwatch(kelvin) {
  if (kelvin >= 8000) return '#bcd7ff';
  if (kelvin >= 6000) return '#f4f8ff';
  return '#ffe2b0';
}

/** Encaixe e temperatura lidos do nome ("Super LED H7 8.000K"). Usado também pelo painel. */
export function detectSpecs(name) {
  const socketMatch = String(name).match(SOCKET_RE);
  const kelvinMatch = String(name).match(KELVIN_RE);
  return {
    socket: socketMatch ? socketMatch[1].toUpperCase() : null,
    kelvin: kelvinMatch ? Number(kelvinMatch[1]) * 1000 : null,
  };
}

/** A promoção vale agora? (preço menor que o normal e ainda não terminou) */
export function saleIsActive(product, now = Date.now()) {
  const { salePrice, price, saleEndsAt } = product;
  if (salePrice == null || !(salePrice > 0) || !(salePrice < price)) return false;
  if (!saleEndsAt) return true;
  const end = Date.parse(saleEndsAt);
  return Number.isFinite(end) && end > now;
}

function enrich(product, rank, now, categoryLabel) {
  const { socket, kelvin } = detectSpecs(product.name);
  const categoryLabels = product.categories.map((key) => categoryLabel.get(key)).filter(Boolean);
  const onSale = saleIsActive(product, now);
  const created = Date.parse(product.createdAt ?? '');
  const image = product.image || PLACEHOLDER_IMAGE;

  return Object.freeze({
    ...product,
    rank,
    // price é sempre o que o cliente paga; listPrice é o "de", quando há promoção.
    price: onSale ? product.salePrice : product.price,
    listPrice: onSale ? product.price : null,
    discount: onSale ? Math.round((1 - product.salePrice / product.price) * 100) : 0,
    saleEndsAt: onSale ? product.saleEndsAt : null,
    onSale,
    isNew: Number.isFinite(created) && now - created < NEW_FOR_MS,
    socket,
    kelvin,
    swatch: kelvin ? kelvinSwatch(kelvin) : null,
    categoryLabels,
    image,
    thumb: product.thumb || image,
    hasImage: Boolean(product.image),
    searchText: normalize([
      product.name, product.description, product.unit,
      ...categoryLabels, ...product.features, socket ?? '',
      onSale ? 'promocao oferta desconto' : '',
    ].join(' ')),
  });
}

/**
 * Troca os dados do catálogo.
 * Ordem de "Destaques": produtos marcados como destaque primeiro, depois a ordem do painel.
 */
export function setCatalog({ products, categories, now = Date.now() }) {
  const categoryLabel = new Map(categories.map((c) => [c.key, c.label]));
  const ordered = [...products].sort((a, b) =>
    (b.featured === true) - (a.featured === true) || a.sort - b.sort || a.id.localeCompare(b.id));

  CATALOG = Object.freeze(ordered.map((p, i) => enrich(p, i, now, categoryLabel)));
  PRODUCT_MAP = new Map(CATALOG.map((p) => [p.id, p]));
  const used = new Set(CATALOG.map((p) => p.socket).filter(Boolean));
  SOCKETS = Object.freeze(SOCKET_ORDER.filter((s) => used.has(s)));
  // Só mostra categorias que têm produto (uma categoria vazia viraria um filtro sem resultado).
  const usedCategories = new Set(CATALOG.flatMap((p) => p.categories));
  CATEGORIES = Object.freeze(categories.filter((c) => usedCategories.has(c.key)).map((c) => Object.freeze({ ...c })));
}

export const hasPromotions = () => CATALOG.some((p) => p.onSale);

export const SORTS = Object.freeze({
  relevancia: (a, b) => a.rank - b.rank,
  'menor-preco': (a, b) => a.price - b.price || a.rank - b.rank,
  'maior-preco': (a, b) => b.price - a.price || a.rank - b.rank,
  nome: (a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }),
});

export const DEFAULT_FILTERS = Object.freeze({ q: '', category: 'todos', socket: 'todos', sort: 'relevancia' });

/** Todas as palavras digitadas precisam aparecer (em qualquer ordem). */
function matchesQuery(product, query) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return terms.every((term) => product.searchText.includes(term));
}

const matchesCategory = (p, category) =>
  category === 'todos' || (category === PROMO_FILTER ? p.onSale : p.categories.includes(category));
const matchesSocket = (p, socket) => socket === 'todos' || p.socket === socket;

export function applyFilters(filters) {
  const sorter = SORTS[filters.sort] ?? SORTS.relevancia;
  return CATALOG
    .filter((p) => matchesQuery(p, filters.q)
      && matchesCategory(p, filters.category)
      && matchesSocket(p, filters.socket))
    .sort(sorter);
}

/**
 * Quantos produtos cada filtro mostraria, mantendo os outros filtros ativos.
 * Assim o número no botão é sempre o que a pessoa vai ver ao clicar.
 */
export function facetCounts(filters) {
  const byQuery = CATALOG.filter((p) => matchesQuery(p, filters.q));
  const forCategories = byQuery.filter((p) => matchesSocket(p, filters.socket));
  const forSockets = byQuery.filter((p) => matchesCategory(p, filters.category));

  const categories = {
    todos: forCategories.length,
    [PROMO_FILTER]: forCategories.filter((p) => p.onSale).length,
  };
  CATEGORIES.forEach(({ key }) => {
    categories[key] = forCategories.filter((p) => p.categories.includes(key)).length;
  });
  const sockets = { todos: forSockets.length };
  SOCKETS.forEach((s) => {
    sockets[s] = forSockets.filter((p) => p.socket === s).length;
  });
  return { categories, sockets };
}

const isCategory = (value) =>
  value === PROMO_FILTER ? hasPromotions() : CATEGORIES.some((c) => c.key === value);

/** Lê filtros da URL (?busca=&tipo=&encaixe=&ordem=), ignorando valores inválidos. */
export function filtersFromParams(params) {
  const category = params.get('tipo');
  const socket = params.get('encaixe');
  const sort = params.get('ordem');
  return {
    q: (params.get('busca') ?? '').slice(0, 60),
    category: isCategory(category) ? category : 'todos',
    socket: SOCKETS.includes(socket?.toUpperCase()) ? socket.toUpperCase() : 'todos',
    sort: sort && SORTS[sort] ? sort : 'relevancia',
  };
}

export function filtersToParams(filters, params) {
  const set = (key, value, fallback) => {
    if (value && value !== fallback) params.set(key, value);
    else params.delete(key);
  };
  set('busca', filters.q.trim(), '');
  set('tipo', filters.category, 'todos');
  set('encaixe', filters.socket, 'todos');
  set('ordem', filters.sort, 'relevancia');
  return params;
}
