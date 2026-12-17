// Daftar belanja dari peringatan stok (Early Warning). Murni; SALINAN dari back-end
// (backend/src/domain/shopping.js), ubah keduanya bersamaan. Hanya bahan berstatus Habis/Kritis/Menipis yang masuk.
// Saran beli = isi kembali sampai stok awal (kapasitas) bahan itu, sama seperti simulasi restock tim DS.
export const PRIORITY = { OUT_OF_STOCK: 0, CRITICAL: 1, WARNING: 2 };
export const STATUS_LABEL = { OUT_OF_STOCK: 'Habis', CRITICAL: 'Kritis', WARNING: 'Menipis' };

// alerts: [{ id, name, stock, ordersLeft, status, source }], ingredients: [{ id, initialStock }]
export function buildShoppingList(alerts, ingredients) {
  const capacity = new Map(ingredients.map((i) => [i.id, i.initialStock]));
  return alerts
    .filter((a) => a.status in PRIORITY && capacity.has(a.id))
    .map((a) => ({
      id: a.id,
      name: a.name,
      status: a.status,
      stock: a.stock,
      ordersLeft: a.ordersLeft ?? null,
      target: capacity.get(a.id),
      buyQty: Math.max(capacity.get(a.id) - a.stock, 0),
      source: a.source ?? 'rule',
    }))
    .filter((item) => item.buyQty > 0)
    .sort((x, y) => PRIORITY[x.status] - PRIORITY[y.status]
      || (x.ordersLeft ?? 0) - (y.ordersLeft ?? 0) || x.id.localeCompare(y.id));
}

// Teks siap kirim (WhatsApp/catatan), satuan pcs.
export function shoppingText(items, dateLabel) {
  if (!items.length) return `Daftar belanja Baso Aci Classic (${dateLabel}): semua bahan masih aman.`;
  return [`Daftar belanja Baso Aci Classic (${dateLabel}):`,
    ...items.map((i, n) => `${n + 1}. ${i.name}: ${i.buyQty} pcs (${STATUS_LABEL[i.status]}, sisa ${i.stock} pcs)`),
  ].join('\n');
}
