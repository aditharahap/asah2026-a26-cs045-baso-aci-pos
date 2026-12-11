// Keranjang kasir yang BELUM dikirim ke dapur disimpan di browser, supaya tidak hilang
// saat kasir pindah ke halaman Dapur, me-refresh, atau menutup tab.
import { menuById } from './logic.js';

const KEY = 'baso-aci-cart-v1';
const EVENT = 'baso-aci-cart-change';

export function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || !Array.isArray(saved.cart)) return null;
    // Buang menu yang sudah tidak ada di katalog.
    const cart = saved.cart.filter((l) => menuById[l.menuId] && Number.isInteger(l.qty) && l.qty > 0);
    return { cart, requestId: typeof saved.requestId === 'string' ? saved.requestId : null };
  } catch {
    return null;
  }
}

export function saveCart(cart, requestId) {
  try {
    if (cart.length) localStorage.setItem(KEY, JSON.stringify({ cart, requestId }));
    else localStorage.removeItem(KEY);
  } catch { /* penyimpanan tidak tersedia */ }
  window.dispatchEvent(new Event(EVENT));
}

// Jumlah item yang belum dikirim (untuk peringatan dan penanda di menu atas).
export const pendingCount = () => (loadCart()?.cart ?? []).reduce((sum, l) => sum + l.qty, 0);

export function onCartChange(fn) {
  const handler = (e) => { if (e.type === EVENT || e.key === KEY) fn(); };
  window.addEventListener(EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}
