/**
 * Leitura e escrita no banco, com uma cópia em memória para as telas abrirem na hora.
 * Cada tela pede os dados de novo ao abrir (o que aparece é sempre o atual).
 */
import { sb } from './supa.js';

const cache = {
  products: null,
  categories: null,
  services: null,
  settings: null,
};

export const cached = (key) => cache[key];

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

/* ---------- Produtos ---------- */

export async function loadProducts() {
  cache.products = unwrap(await sb.from('products').select('*').order('sort').order('id'));
  return cache.products;
}

export async function loadProduct(id) {
  const row = unwrap(await sb.from('products').select('*').eq('id', id).maybeSingle());
  return row;
}

export async function insertProduct(row) {
  const saved = unwrap(await sb.from('products').insert(row).select().single());
  if (cache.products) cache.products = [saved, ...cache.products];
  return saved;
}

export async function updateProduct(id, patch) {
  const saved = unwrap(await sb.from('products').update(patch).eq('id', id).select().maybeSingle());
  if (!saved) throw new Error('Produto não encontrado. Ele pode ter sido excluído.');
  if (cache.products) cache.products = cache.products.map((p) => (p.id === id ? saved : p));
  return saved;
}

export async function deleteProduct(id) {
  unwrap(await sb.from('products').delete().eq('id', id));
  if (cache.products) cache.products = cache.products.filter((p) => p.id !== id);
}

/** Menor "sort" atual: produtos novos entram antes dele (no topo da loja). */
export async function topSort() {
  const rows = unwrap(await sb.from('products').select('sort').order('sort').limit(1));
  return rows.length ? rows[0].sort - 10 : 0;
}

/** Algum produto (além do informado) ainda usa esta foto? */
export async function imageInUse(url, exceptId) {
  if (!url) return false;
  const [byImage, byThumb] = await Promise.all([
    sb.from('products').select('id').eq('image', url).neq('id', exceptId ?? '').limit(1),
    sb.from('products').select('id').eq('thumb', url).neq('id', exceptId ?? '').limit(1),
  ]);
  // Na dúvida (erro de rede), considera em uso para não apagar nada por engano.
  if (byImage.error || byThumb.error) return true;
  return byImage.data.length > 0 || byThumb.data.length > 0;
}

export async function setSale(ids, { percent = null, price = null, endsAt = null }) {
  return unwrap(await sb.rpc('set_sale', {
    p_ids: ids, p_percent: percent, p_price: price, p_ends_at: endsAt,
  }));
}

export async function clearSale(ids) {
  return unwrap(await sb.rpc('clear_sale', { p_ids: ids }));
}

/* ---------- Categorias ---------- */

export async function loadCategories() {
  cache.categories = unwrap(await sb.from('categories').select('*').order('sort').order('key'));
  return cache.categories;
}

export async function insertCategory(row) {
  return unwrap(await sb.from('categories').insert(row).select().single());
}

export async function updateCategory(key, patch) {
  return unwrap(await sb.from('categories').update(patch).eq('key', key).select().single());
}

export async function deleteCategory(key) {
  unwrap(await sb.from('categories').delete().eq('key', key));
}

/** Quantos produtos usam cada categoria. */
export async function categoryUsage() {
  const rows = unwrap(await sb.from('products').select('categories'));
  const usage = new Map();
  for (const { categories } of rows) for (const key of categories) usage.set(key, (usage.get(key) ?? 0) + 1);
  return usage;
}

/* ---------- Serviços e dados da loja ---------- */

export async function loadServices() {
  cache.services = unwrap(await sb.from('services').select('*').order('sort').order('id'));
  return cache.services;
}

export async function updateService(id, patch) {
  return unwrap(await sb.from('services').update(patch).eq('id', id).select().single());
}

export async function loadSettings() {
  cache.settings = unwrap(await sb.from('settings').select('*').eq('id', 1).single());
  return cache.settings;
}

export async function updateSettings(patch) {
  cache.settings = unwrap(await sb.from('settings').update(patch).eq('id', 1).select().single());
  return cache.settings;
}

/* ---------- Acesso e pessoa fantasma ---------- */

export async function loadAdmins() {
  return unwrap(await sb.from('admin_emails').select('*').order('created_at'));
}

export async function addAdmin(email) {
  return unwrap(await sb.from('admin_emails').insert({ email }).select().single());
}

export async function removeAdmin(email) {
  const rows = unwrap(await sb.from('admin_emails').delete().eq('email', email).select());
  if (!rows.length) throw new Error('Não foi possível remover este acesso.');
}

export async function loadHeartbeat() {
  return unwrap(await sb.from('heartbeat').select('beat_at, beats, source').eq('id', 1).maybeSingle());
}
