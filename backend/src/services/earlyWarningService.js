// Menjalankan Early Warning setelah stok berubah (pesanan masuk, batal, koreksi stok).
// Urutan: transaksi pesanan di-commit -> fitur dihitung dari database -> model AE dipanggil
// -> jika perlu, Groq (AI generatif) membuat saran menu -> hasil disiarkan ke layar kasir.
// Dijalankan di belakang (tidak ditunggu kasir); jika AI gagal, fastApiClient/genAiService
// milik AE sudah memakai fallback sehingga alur kasir-dapur tidak berhenti.
import { getPool } from '../config/db.js';
import { publish } from '../realtime.js';
import { BAHAN_MODEL, buildFeatures, loadFeatureInputs } from './aiFeatures.js';
import { predictStockEarlyWarning } from './fastApiClient.js';
import { generateMenuRecommendation } from './genAiService.js';

const latest = new Map(); // B01 -> { payload, prediction, recommendation, updatedAt }
let queue = Promise.resolve();

export const latestPredictions = () => latest;

// Antre satu per satu agar hasil lama tidak menimpa hasil baru.
export function refreshEarlyWarning(ingredientIds = Object.keys(BAHAN_MODEL)) {
  const ids = [...new Set(ingredientIds)].filter((id) => BAHAN_MODEL[id]);
  if (!ids.length) return queue;
  queue = queue.then(() => run(ids)).catch((error) => console.error('[Early Warning]', error.message));
  return queue;
}

export function resetEarlyWarning() {
  latest.clear();
  return refreshEarlyWarning();
}

// Untuk tes: tunggu sampai antrean selesai.
export const earlyWarningIdle = () => queue;

async function run(ids) {
  const db = getPool();
  const now = Date.now();
  const inputs = await loadFeatureInputs(db, now);
  const { rows } = await db.query('SELECT id, stock FROM ingredients WHERE id = ANY($1) ORDER BY id', [ids]);

  const results = await Promise.all(rows.map(async (row) => {
    const payload = buildFeatures({ ingredientId: row.id, stock: row.stock, ...inputs, now });
    return { id: row.id, payload, prediction: await predictStockEarlyWarning(payload) };
  }));

  for (const { id, payload, prediction } of results) {
    const previous = latest.get(id);
    let recommendation = null;
    if (prediction.trigger_genai_recommendation) {
      // AI generatif hanya dipanggil saat status berubah, supaya kuota gratis tidak cepat habis.
      const same = previous?.recommendation && previous.prediction.status === prediction.status;
      recommendation = same ? previous.recommendation : await recommend(db, id, payload, prediction);
    }
    latest.set(id, { payload, prediction, recommendation, updatedAt: now });
  }
  await publish();
}

async function recommend(db, id, payload, prediction) {
  const recommendation = await generateMenuRecommendation({
    bahan: payload.bahan,
    namaTampil: prediction.nama_tampil,
    estimasiSisaPesanan: prediction.estimasi_sisa_pesanan,
    status: prediction.status,
  });
  // Riwayat hasil Gen AI disimpan di database (checklist FS).
  await db.query(
    `INSERT INTO ai_recommendations (ingredient_id, bahan, status, estimated_orders_left, source, text, is_fallback)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, payload.bahan, prediction.status, prediction.estimasi_sisa_pesanan, recommendation.source,
      recommendation.recommendation, recommendation.isFallback],
  ).catch((error) => console.error('[Early Warning] gagal menyimpan riwayat AI generatif:', error.message));
  return recommendation;
}
