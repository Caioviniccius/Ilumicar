/**
 * Carrega os dados da loja: produtos, categorias, serviços e contato.
 *
 * Ordem de tentativa:
 *   1. Banco (Supabase), numa requisição só (função get_store).
 *   2. Cópia da última visita salva neste aparelho.
 *   3. Catálogo embutido no site (js/data/products.js).
 * Assim o site nunca fica sem produtos, mesmo com o banco fora do ar.
 */
import { SUPABASE } from '../config.js';
import { PRODUCTS, CATEGORIES } from './products.js';
import { DEFAULT_SERVICES } from './services.js';
import { DEFAULT_SETTINGS } from './defaults.js';

const CACHE_KEY = 'ilumicar:store:v1';
const TIMEOUT_MS = 6000;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v, fallback = '') => (typeof v === 'string' ? v : fallback);
const toNumber = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : []);

function normalizeProduct(raw) {
  if (!isObject(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const price = Number(raw.price);
  if (!Number.isFinite(price) || price <= 0) return null;
  const salePrice = toNumber(raw.sale_price);
  return {
    id: raw.id,
    name: text(raw.name).trim() || 'Produto',
    description: text(raw.description),
    price,
    unit: text(raw.unit).trim() || 'unidade',
    categories: strings(raw.categories),
    features: strings(raw.features),
    image: text(raw.image) || null,
    thumb: text(raw.thumb) || text(raw.image) || null,
    inStock: raw.in_stock !== false,
    featured: raw.featured === true,
    sort: Number(raw.sort) || 0,
    salePrice: Number.isFinite(salePrice) ? salePrice : null,
    saleEndsAt: text(raw.sale_ends_at) || null,
    createdAt: text(raw.created_at) || null,
  };
}

function normalizeService(raw) {
  if (!isObject(raw) || typeof raw.id !== 'string') return null;
  const price = toNumber(raw.price);
  return {
    id: raw.id,
    name: text(raw.name, raw.id),
    price: Number.isFinite(price) && price > 0 ? price : null,
    unit: text(raw.unit) || null,
  };
}

function normalizeWashItems(raw) {
  if (!Array.isArray(raw)) return DEFAULT_SETTINGS.washItems;
  return raw
    .filter((item) => isObject(item) && typeof item.label === 'string' && item.label.trim())
    .map((item) => ({ label: item.label.trim(), conv: item.conv === true, prem: item.prem === true }));
}

function normalizeSettings(raw) {
  const d = DEFAULT_SETTINGS;
  if (!isObject(raw)) return d;
  const whatsapp = /^55\d{10,11}$/.test(raw.whatsapp ?? '') ? raw.whatsapp : d.whatsapp;
  return {
    whatsapp,
    phoneDisplay: text(raw.phone_display).trim() || d.phoneDisplay,
    email: text(raw.email).trim(),
    address: text(raw.address).trim() || d.address,
    hours: text(raw.hours).trim(),
    notice: { text: text(raw.notice_text).trim(), active: raw.notice_active === true },
    media: {
      headlightBefore: text(raw.headlight_before) || d.media.headlightBefore,
      headlightAfter: text(raw.headlight_after) || d.media.headlightAfter,
      washBefore: text(raw.wash_before) || d.media.washBefore,
      washAfter: text(raw.wash_after) || d.media.washAfter,
    },
    washItems: normalizeWashItems(raw.wash_items),
  };
}

/** Converte a resposta do banco para o formato usado pelo site. */
export function fromRemote(raw, source) {
  if (!isObject(raw) || !Array.isArray(raw.products)) throw new Error('Resposta do banco em formato inesperado.');
  const serverNow = Date.parse(raw.now);
  return {
    source,
    // Diferença entre o relógio do servidor e o do aparelho (para o fim das promoções).
    clockOffset: source === 'remote' && Number.isFinite(serverNow) ? serverNow - Date.now() : 0,
    products: raw.products.map(normalizeProduct).filter(Boolean),
    categories: (Array.isArray(raw.categories) ? raw.categories : [])
      .filter((c) => isObject(c) && typeof c.key === 'string' && typeof c.label === 'string')
      .map((c) => ({ key: c.key, label: c.label })),
    services: (Array.isArray(raw.services) ? raw.services : []).map(normalizeService).filter(Boolean),
    settings: normalizeSettings(raw.settings),
  };
}

function staticData() {
  return {
    source: 'static',
    clockOffset: 0,
    products: PRODUCTS.map((p, i) => ({
      ...p,
      image: `img/produtos/${p.id}.webp`,
      thumb: `img/produtos/${p.id}-480.webp`,
      inStock: true, featured: false, sort: i * 10,
      salePrice: null, saleEndsAt: null, createdAt: null,
    })),
    categories: CATEGORIES.map((c) => ({ ...c })),
    services: DEFAULT_SERVICES.map((s) => ({ ...s })),
    settings: DEFAULT_SETTINGS,
  };
}

async function fetchRemote() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${SUPABASE.url}/rest/v1/rpc/get_store`, {
      headers: { apikey: SUPABASE.key, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Banco respondeu ${response.status}.`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function readCache() {
  try {
    const data = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    return isObject(data) && isObject(data.raw) ? data.raw : null;
  } catch {
    return null;
  }
}

function writeCache(raw) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: new Date().toISOString(), raw }));
  } catch {
    // Sem espaço ou storage bloqueado: só não guarda a cópia.
  }
}

export async function loadStoreData() {
  if (SUPABASE.url && SUPABASE.key) {
    try {
      const raw = await fetchRemote();
      const data = fromRemote(raw, 'remote');
      writeCache(raw);
      return data;
    } catch (error) {
      console.warn('[IlumiCar] Banco indisponível, usando a última cópia salva.', error);
      const cached = readCache();
      if (cached) {
        try {
          return fromRemote(cached, 'cache');
        } catch {
          // cópia corrompida: segue para o catálogo embutido
        }
      }
    }
  }
  return staticData();
}
