import { getPool, withTransaction } from '../config/db.js';
import { AppError } from '../middleware/errors.js';
import { alertStatus } from '../domain/recipes.js';
import { latestPredictions } from './earlyWarningService.js';

export async function listStocks(db = getPool()) {
  const { rows } = await db.query('SELECT id, name, initial_stock, stock FROM ingredients ORDER BY id');
  return rows.map((r) => ({ id: r.id, name: r.name, initialStock: r.initial_stock, stock: r.stock }));
}

export const stockMap = (stocks) => Object.fromEntries(stocks.map((s) => [s.id, s.stock]));

export function adjustStock(id, delta) {
  return withTransaction(async (db) => {
    const { rows } = await db.query('SELECT stock FROM ingredients WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw new AppError(404, 'INGREDIENT_NOT_FOUND', 'Bahan tidak ditemukan');
    await db.query('UPDATE ingredients SET stock = GREATEST(0, stock + $2) WHERE id = $1', [id, delta]);
    return (await listStocks(db)).find((s) => s.id === id);
  });
}

// Peringatan stok: bahan yang dikenal model AE memakai hasil Early Warning (model FastAPI, atau
// fallback AE jika API gagal). Bahan lain (Baso Rangu, Baso Urat, Pangsit) dan bahan yang belum
// diprediksi memakai hitungan aturan dari pemakaian rata-rata 30 pesanan terakhir.
export async function stockAlerts(db = getPool()) {
  const stocks = await listStocks(db);
  const { rows: recent } = await db.query(
    `SELECT needs FROM orders WHERE status <> 'cancelled' ORDER BY created_at DESC LIMIT 30`);
  const { rows: recipes } = await db.query('SELECT ingredient_id, qty FROM recipes');
  const predictions = latestPredictions();
  return stocks.map(({ id, name, stock }) => {
    const ai = predictions.get(id);
    if (ai) {
      const p = ai.prediction;
      return {
        id, name, stock, ordersLeft: p.estimasi_sisa_pesanan, status: p.status,
        source: p.is_fallback ? 'ai-fallback' : 'ai-model', message: p.pesan_peringatan,
        recommendation: ai.recommendation?.recommendation ?? null,
        recommendationSource: ai.recommendation?.source ?? null,
      };
    }
    const used = recent.map((o) => o.needs[id]).filter(Boolean);
    const samples = used.length ? used : recipes.filter((r) => r.ingredient_id === id).map((r) => r.qty);
    const average = samples.reduce((a, b) => a + b, 0) / (samples.length || 1);
    const status = average ? alertStatus(stock, average) : 'SAFE';
    return {
      id, name, stock, ordersLeft: average ? Math.floor(stock / average) : null, status,
      source: 'rule', message: null, recommendation: null, recommendationSource: null,
    };
  }).filter((a) => a.status !== 'SAFE');
}

export async function resetDemo() {
  await withTransaction(async (db) => {
    await db.query('DELETE FROM orders');
    await db.query('UPDATE ingredients SET stock = initial_stock');
  });
}
