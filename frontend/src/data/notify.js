// Logika murni notifikasi pesanan (tanpa React/DOM) supaya bisa dites dengan node --test.

// Catatan status terakhir setiap pesanan: { id → status }.
export const orderMarks = (orders) => new Map(orders.map((o) => [o.id, o.status]));

// Bandingkan catatan lama dengan daftar pesanan terbaru dari server/penyimpanan.
// arrived = pesanan yang baru muncul berstatus "new" (untuk Dapur).
// ready   = pesanan yang baru berubah menjadi "completed" dan belum diambil (untuk Kasir).
export function diffOrders(prev, orders) {
  const arrived = [];
  const ready = [];
  for (const o of orders) {
    const before = prev.get(o.id);
    if (before === undefined) {
      if (o.status === 'new') arrived.push(o);
    } else if (before !== 'completed' && o.status === 'completed' && !o.pickedUp) {
      ready.push(o);
    }
  }
  return { arrived, ready };
}

// Ringkasan item untuk pop-up: "2× Baso Aci Komplit, 1× Es Teh +2 lainnya".
export function summarize(items = [], max = 2) {
  const shown = items.slice(0, max).map((i) => `${i.qty}× ${i.name}`).join(', ');
  const rest = items.length - max;
  return rest > 0 ? `${shown} +${rest} lainnya` : shown;
}

// Aksi yang dilakukan dari tab ini sendiri tidak perlu dibunyikan di tab ini.
// Dipisah per jenis: 'created' (kirim pesanan dari Kasir) dan 'completed' (SELESAI dari Dapur).
// Pesanan yang dikirim Kasir tetap harus berbunyi di Kasir saat Dapur menyelesaikannya.
const local = { created: new Set(), completed: new Set() };
export const markLocal = (kind, id) => { if (id) local[kind].add(id); };
export const isLocal = (kind, id) => local[kind].has(id);
