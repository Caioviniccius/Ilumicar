/**
 * Regras do catálogo, separadas da tela: enriquecer, filtrar, ordenar e contar.
 * Tudo aqui é função pura, fácil de testar.
 */
import { PRODUCTS, CATEGORIES } from '../data/products.js';
import { normalize } from '../lib/dom.js';

const SOCKET_ORDER = ['H1', 'H4', 'H7', 'H11', 'H27', '9005', '9006', 'T10'];
const SOCKET_RE = /\b(H1|H4|H7|H11|H27|9005|9006|T10)\b/i;
const KELVIN_RE = /\b(\d{1,2})\.000K\b/i;

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));

/** Cor aproximada da luz para a bolinha de temperatura no card. */
function kelvinSwatch(kelvin) {
  if (kelvin >= 8000) return '#bcd7ff';
  if (kelvin >= 6000) return '#f4f8ff';
  return '#ffe2b0';
}

function enrich(product, index) {
  const socketMatch = product.name.match(SOCKET_RE);
  const kelvinMatch = product.name.match(KELVIN_RE);
  const socket = socketMatch ? socketMatch[1].toUpperCase() : null;
  const kelvin = kelvinMatch ? Number(kelvinMatch[1]) * 1000 : null;
  const categoryLabels = product.categories.map((key) => CATEGORY_LABEL[key]).filter(Boolean);

  return Object.freeze({
    ...product,
    rank: index,
    socket,
    kelvin,
    swatch: kelvin ? kelvinSwatch(kelvin) : null,
    categoryLabels,
    image: `img/produtos/${product.id}.webp`,
    thumb: `img/produtos/${product.id}-480.webp`,
    searchText: normalize([
      product.name, product.description, product.unit,
      ...categoryLabels, ...product.features, socket ?? '',
    ].join(' ')),
  });
}

export const CATALOG = Object.freeze(PRODUCTS.map(enrich));
export const PRODUCT_MAP = new Map(CATALOG.map((p) => [p.id, p]));

export const SOCKETS = SOCKET_ORDER.filter((s) => CATALOG.some((p) => p.socket === s));
export { CATEGORIES };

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

const matchesCategory = (p, category) => category === 'todos' || p.categories.includes(category);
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

  const categories = { todos: forCategories.length };
  CATEGORIES.forEach(({ key }) => {
    categories[key] = forCategories.filter((p) => p.categories.includes(key)).length;
  });
  const sockets = { todos: forSockets.length };
  SOCKETS.forEach((s) => {
    sockets[s] = forSockets.filter((p) => p.socket === s).length;
  });
  return { categories, sockets };
}

/** Lê filtros da URL (?busca=&tipo=&encaixe=&ordem=), ignorando valores inválidos. */
export function filtersFromParams(params) {
  const category = params.get('tipo');
  const socket = params.get('encaixe');
  const sort = params.get('ordem');
  return {
    q: (params.get('busca') ?? '').slice(0, 60),
    category: CATEGORIES.some((c) => c.key === category) ? category : 'todos',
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
