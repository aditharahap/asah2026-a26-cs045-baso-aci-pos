import { getPool, withTransaction } from '../config/db.js';
import { AppError } from '../middleware/errors.js';
import { alertStatus } from '../domain/recipes.js';
import { latestPredictions } from './earlyWarningService.js';
import { buildShoppingList } from '../domain/shopping.js';

export async function listStocks(db = getPool()) {
  const { rows } = await db.query('SELECT id, name, initial_stock, stock FROM ingredients ORDER BY id');
  return rows.map((r) => ({ id: r.id, name: r.name, initialStock: r.initial_stock, stock: r.stock }));
}

export const stockMap = (stocks) => Object.fromEntries(stocks.map((s) => [s.id, s.stock]));

export function adjustStock(id, delta) {
  return withTransaction(async (db) => {
    const { rows } = await db.query('SELECT stock FROM ingredients WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw new AppError(404, 'INGREDIENT_NOT_FOUND', 'Bahan tidak ditemukan');
    const { rows: [after] } = await db.query(
      'UPDATE ingredients SET stock = GREATEST(0, stock + $2) WHERE id = $1 RETURNING stock', [id, delta]);
    await recordMovement(db, { id, type: 'adjust', before: rows[0].stock, after: after.stock });
    return (await listStocks(db)).find((s) => s.id === id);
  });
}

// Riwayat stok: hanya dicatat jika stok benar-benar berubah.
async function recordMovement(db, { id, type, before, after, note = null }) {
  if (before === after) return null;
  const { rows } = await db.query(
    `INSERT INTO stock_movements (ingredient_id, type, qty, stock_before, stock_after, note)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`, [id, type, after - before, before, after, note]);
  return rows[0].id;
}

const toMovement = (r) => ({
  id: r.id, ingredientId: r.ingredient_id, name: r.name, type: r.type, qty: r.qty,
  stockBefore: r.stock_before, stockAfter: r.stock_after, note: r.note,
  createdAt: new Date(r.created_at).getTime(),
});

// Barang masuk dari belanja/pemasok. Stok bertambah dan tercatat di riwayat.
export function restockIngredient(id, qty, note) {
  return withTransaction(async (db) => {
    const { rows } = await db.query('SELECT stock FROM ingredients WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw new AppError(404, 'INGREDIENT_NOT_FOUND', 'Bahan tidak ditemukan');
    const { rows: [after] } = await db.query(
      'UPDATE ingredients SET stock = stock + $2 WHERE id = $1 RETURNING stock', [id, qty]);
    const movementId = await recordMovement(db, {
      id, type: 'restock', before: rows[0].stock, after: after.stock, note: note || null });
    const { rows: [movement] } = await db.query(
      `SELECT sm.*, i.name FROM stock_movements sm JOIN ingredients i ON i.id = sm.ingredient_id
       WHERE sm.id = $1`, [movementId]);
    return { stock: (await listStocks(db)).find((s) => s.id === id), movement: toMovement(movement) };
  });
}

// Riwayat terbaru dulu. Filter opsional: bahan, jenis, tanggal (WIB) dari-sampai.
export async function listMovements({ ingredientId, type, from, to, limit = 100 } = {}, db = getPool()) {
  const where = [];
  const params = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };
  if (ingredientId) add('sm.ingredient_id = ?', ingredientId);
  if (type) add('sm.type = ?', type);
  if (from) add("(sm.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ?::date", from);
  if (to) add("(sm.created_at AT TIME ZONE 'Asia/Jakarta')::date <= ?::date", to);
  params.push(limit);
  const { rows } = await db.query(
    `SELECT sm.*, i.name FROM stock_movements sm JOIN ingredients i ON i.id = sm.ingredient_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY sm.created_at DESC, sm.id DESC LIMIT $${params.length}`, params);
  return rows.map(toMovement);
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

// Daftar belanja otomatis dari peringatan stok (model AE / fallback / aturan).
export async function shoppingList(db = getPool()) {
  const [alerts, stocks] = await Promise.all([stockAlerts(db), listStocks(db)]);
  return { generatedAt: Date.now(), items: buildShoppingList(alerts, stocks) };
}

export async function resetDemo() {
  await withTransaction(async (db) => {
    await db.query('DELETE FROM orders');
    await db.query('UPDATE ingredients SET stock = initial_stock');
  });
}
