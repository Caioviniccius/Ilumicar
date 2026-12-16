/**
 * Carrinho: estado, regras e persistência.
 * Não sabe nada de tela — a interface (cart-ui.js) só observa as mudanças.
 *
 * Formato salvo: { v: 2, items: [["prod-3", 2], ["prod-8", 1]] }
 * (lista de pares para manter a ordem em que os itens foram adicionados).
 */
import { CART_STORAGE_KEY, LEGACY_CART_KEY, MAX_QTY } from '../config.js';
import { createStore } from '../lib/store.js';
import { PRODUCT_MAP } from './catalog-model.js';

/** Mantém só produtos que ainda existem e quantidades inteiras entre 1 e MAX_QTY. */
function sanitize(entries) {
  const clean = new Map();
  for (const entry of entries) {
    if (!Array.isArray(entry)) continue;
    const [id, rawQty] = entry;
    const qty = Math.floor(Number(rawQty));
    if (!PRODUCT_MAP.has(id) || !Number.isFinite(qty) || qty < 1) continue;
    clean.set(id, Math.min(MAX_QTY, (clean.get(id) ?? 0) + qty));
  }
  return clean;
}

function readStorage() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && data.v === 2 && Array.isArray(data.items)) return sanitize(data.items);
    }
    // Carrinho do site antigo: { "prod-3": 2 }
    const legacy = localStorage.getItem(LEGACY_CART_KEY);
    if (legacy) {
      const items = sanitize(Object.entries(JSON.parse(legacy) ?? {}));
      localStorage.removeItem(LEGACY_CART_KEY);
      return items;
    }
  } catch {
    // JSON corrompido ou storage bloqueado (modo privado): começa vazio.
  }
  return new Map();
}

function writeStorage(items) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ v: 2, items: [...items] }));
  } catch {
    // Sem espaço ou storage bloqueado: o carrinho continua funcionando nesta aba.
  }
}

export function createCart() {
  const store = createStore(readStorage());

  const commit = (updater, meta) => store.set((current) => {
    const next = new Map(current);
    updater(next);
    return next;
  }, meta);

  store.subscribe((items, prev, meta) => {
    if (!meta.fromStorage) writeStorage(items);
  });

  // Outra aba mexeu no carrinho: acompanha sem regravar.
  window.addEventListener('storage', (event) => {
    if (event.key === CART_STORAGE_KEY) store.set(readStorage(), { fromStorage: true });
  });

  const cart = {
    subscribe: store.subscribe,
    items: () => store.get(),
    qty: (id) => store.get().get(id) ?? 0,
    count: () => [...store.get().values()].reduce((sum, qty) => sum + qty, 0),
    /** Soma só o que pode ser pedido (itens esgotados ficam de fora). */
    total: () => cart.lines().reduce((sum, line) => sum + (line.available ? line.subtotal : 0), 0),
    lines: () => [...store.get()].map(([id, qty]) => {
      const product = PRODUCT_MAP.get(id);
      return { product, qty, subtotal: product.price * qty, available: product.inStock !== false };
    }),

    add(id, qty = 1) {
      if (!PRODUCT_MAP.has(id)) return;
      commit((items) => {
        items.set(id, Math.min(MAX_QTY, (items.get(id) ?? 0) + Math.max(1, Math.floor(qty))));
      }, { type: 'add', id });
    },
    setQty(id, qty) {
      const value = Math.floor(qty);
      if (value < 1) return cart.remove(id);
      commit((items) => {
        if (items.has(id)) items.set(id, Math.min(MAX_QTY, value));
      }, { type: 'update', id });
      return null;
    },
    /** Remove e devolve uma "foto" do carrinho anterior, para desfazer. */
    remove(id) {
      const snapshot = store.get();
      commit((items) => items.delete(id), { type: 'remove', id });
      return snapshot;
    },
    clear() {
      const snapshot = store.get();
      store.set(new Map(), { type: 'clear' });
      return snapshot;
    },
    restore(snapshot) {
      store.set(new Map(snapshot), { type: 'restore' });
    },
  };
  return cart;
}
