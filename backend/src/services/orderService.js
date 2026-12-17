import { withTransaction } from '../config/db.js';
import { AppError } from '../middleware/errors.js';
import { cleanOptions } from '../domain/options.js';
import { ingredientNeeds } from '../domain/recipes.js';
import { loadMenus } from './catalogService.js';

const ADVISORY_LOCK = 4242; // memastikan pesanan diproses satu per satu (nomor antrean + stok)

export const toOrder = (row, items = []) => ({
  id: row.id,
  requestId: row.id,
  number: row.number,
  status: row.status,
  pickedUp: row.picked_up,
  createdAt: new Date(row.created_at).getTime(),
  completedAt: row.completed_at ? new Date(row.completed_at).getTime() : undefined,
  items,
  needs: row.needs,
});

async function itemsOf(db, orderIds) {
  if (!orderIds.length) return new Map();
  const { rows } = await db.query(
    `SELECT oi.order_id, oi.menu_id, oi.qty, oi.options, m.name, m.price
     FROM order_items oi LEFT JOIN menus m ON m.id = oi.menu_id
     WHERE oi.order_id = ANY($1) ORDER BY oi.id`, [orderIds]);
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.order_id)) map.set(r.order_id, []);
    // Nama & harga ikut dikirim agar layar dapur/kasir tahu menu apa yang dipesan.
    map.get(r.order_id).push({ menuId: r.menu_id, name: r.name ?? r.menu_id, price: r.price, qty: r.qty, options: r.options });
  }
  return map;
}

export async function getOrder(db, id) {
  const { rows } = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
  if (!rows[0]) return null;
  return toOrder(rows[0], (await itemsOf(db, [id])).get(id) ?? []);
}

// Pesanan hari ini (WIB) untuk layar kasir dan dapur. Nomor antrean mulai dari 1 setiap hari,
// jadi pesanan kemarin tidak ditampilkan agar nomornya tidak kembar. Pengecualian: pesanan kemarin
// yang masih baru/diproses (misal masuk menjelang tengah malam) tetap tampil sampai selesai.
export async function listRecentOrders(db) {
  const { rows } = await db.query(
    `SELECT * FROM orders
      WHERE business_date = (now() AT TIME ZONE 'Asia/Jakarta')::date
         OR (status IN ('new', 'processing') AND created_at > now() - interval '24 hours')
      ORDER BY created_at, number`);
  const items = await itemsOf(db, rows.map((r) => r.id));
  return rows.map((r) => toOrder(r, items.get(r.id) ?? []));
}

function prepareItems(menus, rawItems) {
  return rawItems.map(({ menuId, qty, options }) => {
    const menu = menus.get(menuId);
    if (!menu) throw new AppError(422, 'UNKNOWN_MENU', `Menu ${menuId} tidak ditemukan`);
    try {
      return { menu, menuId, qty, options: cleanOptions(menu, options) };
    } catch (error) {
      throw new AppError(422, 'INVALID_OPTIONS', error.message);
    }
  });
}

// Idempoten: requestId yang sama mengembalikan pesanan yang sama tanpa memotong stok dua kali.
export function createOrder({ requestId, items: rawItems }) {
  return withTransaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock($1)', [ADVISORY_LOCK]);
    const existing = await getOrder(db, requestId);
    if (existing) return { order: existing, duplicate: true };

    const items = prepareItems(await loadMenus(db), rawItems);
    const needs = ingredientNeeds(items);
    const ids = Object.keys(needs);
    if (ids.length) {
      const { rows } = await db.query(
        'SELECT id, name, stock FROM ingredients WHERE id = ANY($1) ORDER BY id FOR UPDATE', [ids]);
      for (const row of rows) {
        if (row.stock < needs[row.id]) {
          throw new AppError(409, 'STOCK_INSUFFICIENT',
            `Stok ${row.name} kurang: butuh ${needs[row.id]}, tersisa ${row.stock}`,
            { ingredientId: row.id, needed: needs[row.id], available: row.stock });
        }
      }
      for (const id of ids) {
        await db.query('UPDATE ingredients SET stock = stock - $2 WHERE id = $1', [id, needs[id]]);
      }
    }
    const { rows } = await db.query(
      `WITH day AS (SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date AS d)
       INSERT INTO orders (id, business_date, number, status, needs)
       SELECT $1, day.d, COALESCE((SELECT MAX(number) FROM orders WHERE business_date = day.d), 0) + 1, 'new', $2
       FROM day RETURNING *`, [requestId, JSON.stringify(needs)]);
    for (const item of items) {
      await db.query('INSERT INTO order_items (order_id, menu_id, qty, options, unit_price) VALUES ($1, $2, $3, $4, $5)',
        [requestId, item.menuId, item.qty, JSON.stringify(item.options), item.menu.price]);
    }
    return { order: toOrder(rows[0], items.map(({ menu, menuId, qty, options }) => ({ menuId, name: menu.name, price: menu.price, qty, options }))), duplicate: false };
  });
}

const NEXT = { new: ['processing', 'cancelled'], processing: ['completed', 'cancelled'] };

export function setStatus(id, status) {
  return withTransaction(async (db) => {
    const { rows } = await db.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id]);
    const order = rows[0];
    if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
    if (!NEXT[order.status]?.includes(status)) {
      throw new AppError(409, 'STATUS_CONFLICT', 'Status pesanan sudah berubah, muat ulang layar',
        { current: order.status });
    }
    // Stok hanya kembali jika batal sebelum dimasak.
    if (status === 'cancelled' && order.status === 'new') {
      for (const [ingredient, qty] of Object.entries(order.needs)) {
        await db.query('UPDATE ingredients SET stock = stock + $2 WHERE id = $1', [ingredient, qty]);
      }
    }
    await db.query(
      `UPDATE orders SET status = $2, completed_at = CASE WHEN $2 = 'completed' THEN now() ELSE completed_at END
       WHERE id = $1`, [id, status]);
    return getOrder(db, id);
  });
}

export function markPickedUp(id) {
  return withTransaction(async (db) => {
    const { rows } = await db.query('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
    if (rows[0].status !== 'completed') throw new AppError(409, 'NOT_COMPLETED', 'Pesanan belum selesai');
    await db.query('UPDATE orders SET picked_up = TRUE WHERE id = $1', [id]);
    return getOrder(db, id);
  });
}
