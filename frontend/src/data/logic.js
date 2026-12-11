// Aturan bisnis SEMENTARA untuk mode data tiruan. Nantinya dikerjakan back-end.
import { INGREDIENTS, MENUS } from './catalog.js';
import { BASO_PORTION_PCS, BASO_VARIANTS, cleanOptions } from './options.js';

export const LATE_MINUTES = 10; // contoh, tunggu jawaban UMKM
export const menuById = Object.fromEntries(MENUS.map((m) => [m.id, m]));

export const initialState = () => ({
  stocks: Object.fromEntries(INGREDIENTS.map((i) => [i.id, i.initialStock])),
  orders: [],
});

// Resep per porsi. Baso Aci Komplit: 8 pcs dibagi rata ke varian yang dicentang,
// sisanya diberikan berurutan Original, Ayam, Keju (semua dicentang = 3-3-2).
export function recipeFor(menu, options = {}) {
  if (!options.baso) return menu.recipe;
  const recipe = { ...menu.recipe };
  for (const id of Object.values(BASO_VARIANTS)) delete recipe[id];
  const each = Math.floor(BASO_PORTION_PCS / options.baso.length);
  const extra = BASO_PORTION_PCS % options.baso.length;
  options.baso.forEach((name, i) => { recipe[BASO_VARIANTS[name]] = each + (i < extra ? 1 : 0); });
  return recipe;
}

// lines: [{ menuId, qty, options }]. Menu yang sama bisa muncul di beberapa baris.
export function ingredientNeeds(lines) {
  const needs = {};
  for (const { menuId, qty, options } of lines) {
    for (const [id, perPortion] of Object.entries(recipeFor(menuById[menuId], options))) {
      needs[id] = (needs[id] ?? 0) + perPortion * qty;
    }
  }
  return needs;
}

// Pesan kekurangan stok pertama, atau null jika cukup.
export function shortage(stocks, needs) {
  for (const [id, qty] of Object.entries(needs)) {
    if (stocks[id] < qty) {
      const name = INGREDIENTS.find((i) => i.id === id).name;
      return `Stok ${name} kurang: butuh ${qty}, tersisa ${stocks[id]}`;
    }
  }
  return null;
}

const BASO_SUBSETS = (() => {
  const names = Object.keys(BASO_VARIANTS);
  return Array.from({ length: 2 ** names.length - 1 }, (_, n) => names.filter((_, i) => (n + 1) & (1 << i)));
})();

// Sisa porsi menu setelah memperhitungkan isi keranjang. null = stok tidak dilacak.
// Baso Aci Komplit memakai kombinasi varian yang paling memungkinkan.
export function portionsLeft(menu, stocks, cart = []) {
  if (!Object.keys(menu.recipe).length) return null;
  const used = ingredientNeeds(cart);
  const recipes = menu.id === 'M001'
    ? BASO_SUBSETS.map((baso) => recipeFor(menu, { baso })) : [menu.recipe];
  return Math.max(...recipes.map((recipe) => Math.max(0, Math.min(...Object.entries(recipe).map(
    ([id, qty]) => Math.floor((stocks[id] - (used[id] ?? 0)) / qty))))));
}

const dayKey = (time) => new Date(time).toDateString();

export function createOrder(state, { requestId, cart }, now = Date.now()) {
  if (state.orders.some((o) => o.requestId === requestId)) return state;
  if (!cart.length) throw new Error('Pesanan masih kosong');
  const items = cart.map(({ menuId, qty, options }) => {
    const menu = menuById[menuId];
    if (!menu || !Number.isInteger(qty) || qty < 1) throw new Error('Isi pesanan tidak valid');
    return { menuId, qty, name: menu.name, price: menu.price, options: cleanOptions(menu, options) };
  });
  const needs = ingredientNeeds(items);
  const problem = shortage(state.stocks, needs);
  if (problem) throw new Error(problem);
  const stocks = { ...state.stocks };
  for (const [id, qty] of Object.entries(needs)) stocks[id] -= qty;
  const number = state.orders.filter((o) => dayKey(o.createdAt) === dayKey(now)).length + 1;
  const order = {
    id: requestId, requestId, number, status: 'new', createdAt: now, items, needs,
  };
  return { stocks, orders: [...state.orders, order] };
}

const NEXT = { new: ['processing', 'cancelled'], processing: ['completed', 'cancelled'] };

function findOrder(state, id) {
  const order = state.orders.find((o) => o.id === id);
  if (!order) throw new Error('Pesanan tidak ditemukan');
  return order;
}
const replace = (state, next) => state.orders.map((o) => (o.id === next.id ? next : o));

export function setStatus(state, id, status, now = Date.now()) {
  const order = findOrder(state, id);
  if (!NEXT[order.status]?.includes(status)) throw new Error('Status pesanan sudah berubah');
  const stocks = { ...state.stocks };
  // Stok hanya kembali jika batal sebelum dimasak.
  if (status === 'cancelled' && order.status === 'new') {
    for (const [ing, qty] of Object.entries(order.needs)) stocks[ing] += qty;
  }
  const next = { ...order, status, ...(status === 'completed' && { completedAt: now }) };
  return { stocks, orders: replace(state, next) };
}

export function markPickedUp(state, id) {
  const order = findOrder(state, id);
  if (order.status !== 'completed') throw new Error('Pesanan belum selesai');
  return { ...state, orders: replace(state, { ...order, pickedUp: true }) };
}

export function adjustStock(state, id, delta) {
  if (!(id in state.stocks) || !Number.isInteger(delta)) throw new Error('Koreksi stok tidak valid');
  return { ...state, stocks: { ...state.stocks, [id]: Math.max(0, state.stocks[id] + delta) } };
}

// Peringatan SIMULASI (bukan model AI). Ambang status mengikuti kode AE di repo.
export function stockAlerts(state) {
  return INGREDIENTS.map(({ id, name }) => {
    const recent = state.orders.filter((o) => o.needs[id] && o.status !== 'cancelled').slice(-30);
    const recipeUses = MENUS.map((m) => m.recipe[id]).filter(Boolean);
    const samples = recent.length ? recent.map((o) => o.needs[id]) : recipeUses;
    const average = samples.reduce((a, b) => a + b, 0) / samples.length;
    const stock = state.stocks[id];
    const ordersLeft = Math.floor(stock / average);
    const status = stock === 0 ? 'OUT_OF_STOCK'
      : ordersLeft <= 2 ? 'CRITICAL' : ordersLeft <= 5 ? 'WARNING' : 'SAFE';
    return { id, name, stock, ordersLeft, status };
  }).filter((a) => a.status !== 'SAFE');
}
