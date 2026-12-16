// Laporan penjualan untuk pemilik (harian per jam, bulanan per hari). Waktu kedai = WIB.
// "Terjual" = pesanan yang tidak dibatalkan (pembayaran tidak dicatat aplikasi ini).
// Harga memakai order_items.unit_price (harga saat pesanan dibuat), cadangan harga menu sekarang.
import { getPool } from '../config/db.js';

const TODAY = "(now() AT TIME ZONE 'Asia/Jakarta')::date";
const LOCAL = "(o.created_at AT TIME ZONE 'Asia/Jakarta')";
const PRICE = 'COALESCE(oi.unit_price, m.price, 0)';

// Rentang tanggal [start, end] (inklusif) sesuai periode.
async function range(db, { period, date, month }) {
  if (period === 'monthly') {
    const { rows: [r] } = await db.query(
      `SELECT to_char(s, 'YYYY-MM-DD') AS start, to_char(s + interval '1 month' - interval '1 day', 'YYYY-MM-DD') AS "end"
       FROM (SELECT COALESCE(to_date($1, 'YYYY-MM'), date_trunc('month', ${TODAY})::date) AS s) x`, [month ?? null]);
    return r;
  }
  const { rows: [r] } = await db.query(
    `SELECT to_char(d, 'YYYY-MM-DD') AS start, to_char(d, 'YYYY-MM-DD') AS "end"
     FROM (SELECT COALESCE($1::date, ${TODAY}) AS d) x`, [date ?? null]);
  return r;
}

export async function salesReport({ period = 'daily', date, month } = {}, db = getPool()) {
  const { start, end } = await range(db, { period, date, month });
  const inRange = 'o.business_date BETWEEN $1::date AND $2::date';
  const sold = `${inRange} AND o.status <> 'cancelled'`;
  const p = [start, end];

  const [summary, items, breakdown, menus, categories, ingredients] = await Promise.all([
    db.query(
      `SELECT COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS orders,
              COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
              COUNT(*) FILTER (WHERE status = 'completed')::int AS completed
       FROM orders o WHERE ${inRange}`, p),
    db.query(
      `SELECT COALESCE(SUM(oi.qty), 0)::int AS items, COALESCE(SUM(oi.qty * ${PRICE}), 0)::bigint AS revenue
       FROM orders o JOIN order_items oi ON oi.order_id = o.id LEFT JOIN menus m ON m.id = oi.menu_id
       WHERE ${sold}`, p),
    period === 'monthly'
      ? db.query(
        `SELECT to_char(d, 'YYYY-MM-DD') AS key, COUNT(DISTINCT o.id)::int AS orders,
                COALESCE(SUM(oi.qty * ${PRICE}), 0)::bigint AS revenue
         FROM generate_series($1::date, $2::date, interval '1 day') d
         LEFT JOIN orders o ON o.business_date = d::date AND o.status <> 'cancelled'
         LEFT JOIN order_items oi ON oi.order_id = o.id LEFT JOIN menus m ON m.id = oi.menu_id
         GROUP BY d ORDER BY d`, p)
      : db.query(
        `SELECT h AS key, COUNT(DISTINCT o.id)::int AS orders, COALESCE(SUM(oi.qty * ${PRICE}), 0)::bigint AS revenue
         FROM generate_series(0, 23) h
         LEFT JOIN orders o ON ${sold} AND EXTRACT(HOUR FROM ${LOCAL})::int = h
         LEFT JOIN order_items oi ON oi.order_id = o.id LEFT JOIN menus m ON m.id = oi.menu_id
         GROUP BY h ORDER BY h`, p),
    db.query(
      `SELECT oi.menu_id, COALESCE(m.name, oi.menu_id) AS name, SUM(oi.qty)::int AS qty,
              SUM(oi.qty * ${PRICE})::bigint AS revenue
       FROM orders o JOIN order_items oi ON oi.order_id = o.id LEFT JOIN menus m ON m.id = oi.menu_id
       WHERE ${sold} GROUP BY oi.menu_id, m.name ORDER BY qty DESC, revenue DESC LIMIT 10`, p),
    db.query(
      `SELECT COALESCE(m.category, 'Lainnya') AS category, SUM(oi.qty)::int AS qty,
              SUM(oi.qty * ${PRICE})::bigint AS revenue
       FROM orders o JOIN order_items oi ON oi.order_id = o.id LEFT JOIN menus m ON m.id = oi.menu_id
       WHERE ${sold} GROUP BY 1 ORDER BY revenue DESC`, p),
    // Bahan terpakai (dari needs pesanan) dan restock masuk pada periode yang sama.
    db.query(
      `SELECT i.id, i.name,
              COALESCE((SELECT SUM((o.needs ->> i.id)::int) FROM orders o WHERE ${sold}), 0)::int AS used,
              COALESCE((SELECT SUM(sm.qty) FROM stock_movements sm WHERE sm.ingredient_id = i.id AND sm.type = 'restock'
                AND (sm.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN $1::date AND $2::date), 0)::int AS restocked
       FROM ingredients i ORDER BY i.id`, p),
  ]);

  const s = summary.rows[0];
  const revenue = Number(items.rows[0].revenue);
  const money = (rows) => rows.map((r) => ({ ...r, revenue: Number(r.revenue) }));
  return {
    period, start, end,
    summary: {
      orders: s.orders, completedOrders: s.completed, cancelledOrders: s.cancelled,
      itemsSold: items.rows[0].items, revenue,
      averageOrderValue: s.orders ? Math.round(revenue / s.orders) : 0,
    },
    breakdown: money(breakdown.rows).map((r) => ({ key: r.key, orders: r.orders, revenue: r.revenue })),
    topMenus: money(menus.rows).map((r) => ({ menuId: r.menu_id, name: r.name, qty: r.qty, revenue: r.revenue })),
    categories: money(categories.rows),
    ingredients: ingredients.rows,
  };
}
