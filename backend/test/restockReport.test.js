import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { line, rid, startTestApp } from './helper.js';
import { getPool } from '../src/config/db.js';

let app;
before(async () => { app = await startTestApp(); });
after(async () => { await app.stop(); });

const stockOf = async (id) => (await app.call('GET', '/stocks')).body.data.find((s) => s.id === id).stock;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

test('restock menambah stok dan tercatat di riwayat', async () => {
  const before1 = await stockOf('B07');
  const res = await app.call('POST', '/stocks/B07/restock', { qty: 50, note: 'Belanja pagi' });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.stock.stock, before1 + 50);
  assert.deepEqual(
    { type: res.body.data.movement.type, qty: res.body.data.movement.qty, note: res.body.data.movement.note,
      before: res.body.data.movement.stockBefore, after: res.body.data.movement.stockAfter },
    { type: 'restock', qty: 50, note: 'Belanja pagi', before: before1, after: before1 + 50 });
  const history = (await app.call('GET', '/stocks/movements?ingredientId=B07&type=restock')).body.data;
  assert.equal(history[0].qty, 50);
  assert.equal(history[0].name, 'Baso Rangu');
});

test('koreksi stok lama tetap jalan dan ikut tercatat sebagai adjust', async () => {
  const before1 = await stockOf('B08');
  const res = await app.call('PATCH', '/stocks/B08/adjust', { delta: -5 });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.stock, before1 - 5);
  const [last] = (await app.call('GET', '/stocks/movements?type=adjust&limit=1')).body.data;
  assert.equal(last.ingredientId, 'B08');
  assert.equal(last.qty, -5);
});

test('input restock dan filter riwayat yang tidak valid ditolak 422', async () => {
  for (const body of [{}, { qty: 0 }, { qty: -3 }, { qty: 1.5 }, { qty: '10' }, { qty: 5, note: 'x'.repeat(201) }, { qty: 5, extra: 1 }]) {
    const res = await app.call('POST', '/stocks/B01/restock', body);
    assert.equal(res.status, 422, JSON.stringify(body));
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  }
  assert.equal((await app.call('POST', '/stocks/B99/restock', { qty: 5 })).status, 404);
  for (const q of ['type=hapus', 'limit=0', 'from=2026-02-30', 'asing=1']) {
    assert.equal((await app.call('GET', `/stocks/movements?${q}`)).status, 422, q);
  }
});

test('laporan harian menghitung omzet dari harga saat pesanan dibuat', async () => {
  // M002 Rp17.000 x2, M010 Rp17.000 x1; satu pesanan batal tidak dihitung.
  await app.call('POST', '/orders', { requestId: rid(), items: [line('M002', 2, { spice: 'Pedas' })] });
  await app.call('POST', '/orders', { requestId: rid(), items: [line('M010', 1, { spice: 'Pedas' })] });
  const batal = await app.call('POST', '/orders', { requestId: rid(), items: [line('M002', 1, { spice: 'Pedas' })] });
  await app.call('PATCH', `/orders/${batal.body.data.id}/status`, { status: 'cancelled' });
  // Harga menu naik setelah pesanan dibuat: laporan tetap memakai harga lama.
  await getPool().query("UPDATE menus SET price = 99000 WHERE id = 'M002'");

  const res = await app.call('GET', `/reports/sales?period=daily&date=${today()}`);
  assert.equal(res.status, 200);
  const r = res.body.data;
  assert.equal(r.start, today());
  assert.equal(r.summary.orders, 2);
  assert.equal(r.summary.cancelledOrders, 1);
  assert.equal(r.summary.itemsSold, 3);
  assert.equal(r.summary.revenue, 51000);
  assert.equal(r.summary.averageOrderValue, 25500);
  assert.equal(r.breakdown.length, 24);
  assert.equal(r.breakdown.reduce((a, b) => a + b.revenue, 0), 51000);
  assert.deepEqual(r.topMenus[0], { menuId: 'M002', name: 'Baso Rangu Komplit', qty: 2, revenue: 34000 });
  assert.equal(r.ingredients.find((i) => i.id === 'B07').used, 6);
  assert.equal(r.ingredients.find((i) => i.id === 'B07').restocked, 50);
});

test('laporan bulanan berisi semua tanggal di bulan itu', async () => {
  const month = today().slice(0, 7);
  const r = (await app.call('GET', `/reports/sales?period=monthly&month=${month}`)).body.data;
  assert.equal(r.start, `${month}-01`);
  assert.equal(r.breakdown[0].key, `${month}-01`);
  assert.equal(r.breakdown.at(-1).key, r.end);
  assert.equal(r.summary.revenue, 51000);
  const empty = (await app.call('GET', '/reports/sales?period=monthly&month=2025-02')).body.data;
  assert.equal(empty.breakdown.length, 28);
  assert.equal(empty.summary.revenue, 0);
});

test('parameter laporan yang tidak valid ditolak 422', async () => {
  for (const q of ['period=tahunan', 'period=daily&date=2026-13-01', 'period=monthly&month=2026-13',
    'period=monthly&date=2026-01-01', 'period=daily&month=2026-01']) {
    assert.equal((await app.call('GET', `/reports/sales?${q}`)).status, 422, q);
  }
});
