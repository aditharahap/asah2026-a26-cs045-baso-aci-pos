// Fitur untuk model Early Warning (FastAPI milik tim AE).
// Rumus disepakati dengan AE (Maulana), harus SAMA dengan cara fitur dihitung saat training.
import { getPool } from '../config/db.js';

// Kode bahan di database FS -> nama bahan yang dikenal model AE.
// Baso Rangu (B07), Baso Urat (B08), dan Pangsit (B09) tidak dikenal model: tetap memakai hitungan aturan.
export const BAHAN_MODEL = {
  B01: 'baso_aci_original',
  B02: 'baso_aci_ayam',
  B03: 'baso_aci_keju',
  B04: 'cuangki_lidah',
  B05: 'cuangki_tahu',
  B06: 'tiktuk_cikur',
};

// Rata-rata pemakaian global per bahan (angka tetap dari AE).
export const RATA_GLOBAL = {
  baso_aci_original: 0.9911, baso_aci_ayam: 0.9866, baso_aci_keju: 0.9893,
  cuangki_lidah: 0.7426, cuangki_tahu: 0.7339, tiktuk_cikur: 0.3861,
};

export const JENDELA_PESANAN = 30;
const SATU_JAM_MS = 60 * 60 * 1000;

// pcsTerakhir: pcs bahan ini per pesanan, maks. 30 pesanan terakhir, TERMASUK yang 0.
// Kode dari AE, jangan diubah tanpa menyamakan dengan training.
export function rataRataPemakaian(bahan, pcsTerakhir) {
  const n = pcsTerakhir.length;
  const jendela = n ? pcsTerakhir.reduce((a, b) => a + b, 0) / n : RATA_GLOBAL[bahan];
  return Math.max(0.7 * jendela + 0.3 * RATA_GLOBAL[bahan], 0.05);
}

// Jam dan akhir pekan menurut waktu kedai (WIB), bukan waktu server.
export function waktuKedai(now) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta', hour: 'numeric', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(new Date(now));
  const get = (type) => parts.find((p) => p.type === type).value;
  return { jam: Number(get('hour')) % 24, isWeekend: ['Sat', 'Sun'].includes(get('weekday')) ? 1 : 0 };
}

// Murni (tanpa database), supaya mudah dites.
// recent: maks. 30 pesanan terakhir (terbaru dulu), lastHour: semua pesanan 60 menit terakhir.
// Setiap pesanan: { needs: { B01: 8, ... }, createdAt: ms }. needs sudah dijumlah per pesanan (per order_id).
export function buildFeatures({ ingredientId, stock, recent, lastHour, now }) {
  const bahan = BAHAN_MODEL[ingredientId];
  if (!bahan) throw new Error(`Bahan ${ingredientId} tidak dikenal model`);
  const pcs = (order) => Number(order.needs?.[ingredientId] ?? 0);
  const { jam, isWeekend } = waktuKedai(now);
  return {
    bahan,
    stok_saat_ini_pcs: stock,
    pemakaian_1_jam_terakhir: lastHour.reduce((sum, o) => sum + pcs(o), 0),
    pesanan_1_jam_terakhir: lastHour.length,
    rata_rata_pemakaian_per_pesanan: rataRataPemakaian(bahan, recent.slice(0, JENDELA_PESANAN).map(pcs)),
    jam,
    is_weekend: isWeekend,
  };
}

// Pesanan yang dibatalkan tidak dihitung.
export async function loadFeatureInputs(db = getPool(), now = Date.now()) {
  const toInput = (r) => ({ needs: r.needs, createdAt: new Date(r.created_at).getTime() });
  const [recent, lastHour] = await Promise.all([
    db.query(`SELECT needs, created_at FROM orders WHERE status <> 'cancelled'
              ORDER BY created_at DESC, number DESC LIMIT $1`, [JENDELA_PESANAN]),
    db.query(`SELECT needs, created_at FROM orders WHERE status <> 'cancelled' AND created_at > $1`,
      [new Date(now - SATU_JAM_MS)]),
  ]);
  return { recent: recent.rows.map(toInput), lastHour: lastHour.rows.map(toInput) };
}
