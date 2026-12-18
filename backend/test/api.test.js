import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { io as connect } from 'socket.io-client';
import { line, rid, startTestApp } from './helper.js';
import { getPool } from '../src/config/db.js';

let app;
before(async () => { app = await startTestApp(); });
after(async () => { await app.stop(); });

const order = (items, requestId = rid()) => app.call('POST', '/orders', { requestId, items });
const stocks = async () => Object.fromEntries((await app.call('GET', '/stocks')).body.data.map((s) => [s.id, s.stock]));
const komplit = (baso, qty = 1) => line('M001', qty, { spice: 'Pedas', baso });

test('health dan daftar menu', async () => {
  assert.equal((await (await fetch(`${app.base}/health`)).json()).status, 'ok');
  const menus = (await app.call('GET', '/menus')).body.data;
  assert.equal(menus.length, 73);
  assert.equal(menus.find((m) => m.id === 'M002').recipe.B07, 3);
});

test('pesanan baru memotong stok sesuai resep dan diberi nomor antrean', async () => {
  const before1 = await stocks();
  const res = await order([line('M002', 2, { spice: 'Pedas' })]);
  assert.equal(res.status, 201);
  assert.equal(res.body.data.status, 'new');
  assert.equal(res.body.data.number, 1);
  assert.equal((await stocks()).B07, before1.B07 - 6);
});

test('requestId yang sama tidak memotong stok dua kali', async () => {
  const requestId = rid();
  const first = await order([line('M002', 1, { spice: 'Pedas' })], requestId);
  const mid = await stocks();
  const second = await order([line('M002', 1, { spice: 'Pedas' })], requestId);
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.body.duplicate, true);
  assert.equal(second.body.data.id, first.body.data.id);
  assert.deepEqual(await stocks(), mid);
});

test('input anomali ditolak dengan 422', async () => {
  for (const items of [[], [line('M002', 0)], [line('M002', -1)], [line('M002', 1.5)], [line('X1', 1)]]) {
    const res = await order(items);
    assert.equal(res.status, 422, JSON.stringify(items));
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  }
  assert.equal((await app.call('POST', '/orders', { items: [line('M002')] })).status, 422);
  assert.equal((await order([line('M999')])).body.error.code, 'UNKNOWN_MENU');
});

test('pilihan wajib dan pilihan yang tidak sesuai ditolak', async () => {
  const noSpice = await order([line('M002')]);
  assert.equal(noSpice.status, 422);
  assert.equal(noSpice.body.error.code, 'INVALID_OPTIONS');
  assert.equal((await order([line('M037', 1, { spice: 'Pedas' })])).status, 422);
  assert.equal((await order([komplit([])])).status, 422);
});

test('Baso Aci Komplit: hanya varian yang dicentang yang terpotong', async () => {
  const b = await stocks();
  const res = await order([komplit(['Original', 'Ayam'], 2)]);
  assert.equal(res.status, 201);
  const a = await stocks();
  assert.equal(b.B01 - a.B01, 8);
  assert.equal(b.B02 - a.B02, 8);
  assert.equal(b.B03 - a.B03, 0);
});

test('stok kurang ditolak 409 dan tidak ada yang terpotong', async () => {
  const b = await stocks();
  const res = await order([line('M002', 1, { spice: 'Pedas' }), ...Array.from({ length: 12 }, () => line('M002', 100, { spice: 'Sedang' }))]);
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'STOCK_INSUFFICIENT');
  assert.match(res.body.error.message, /Stok Baso Rangu kurang/);
  assert.deepEqual(await stocks(), b);
});

test('status berjalan new, processing, completed; loncat atau mundur ditolak', async () => {
  const { id } = (await order([line('M002', 1, { spice: 'Pedas' })])).body.data;
  assert.equal((await app.call('PATCH', `/orders/${id}/status`, { status: 'completed' })).status, 409);
  assert.equal((await app.call('PATCH', `/orders/${id}/status`, { status: 'processing' })).body.data.status, 'processing');
  const done = await app.call('PATCH', `/orders/${id}/status`, { status: 'completed' });
  assert.equal(done.body.data.status, 'completed');
  assert.ok(done.body.data.completedAt);
  assert.equal((await app.call('PATCH', `/orders/${id}/status`, { status: 'processing' })).status, 409);
  assert.equal((await app.call('PATCH', `/orders/${id}/status`, { status: 'selesai' })).status, 422);
  assert.equal((await app.call('PATCH', '/orders/tidak-ada/status', { status: 'processing' })).status, 404);
  assert.equal((await app.call('PATCH', `/orders/${id}/picked-up`)).body.data.pickedUp, true);
});

test('batal saat baru mengembalikan stok, batal saat diproses tidak', async () => {
  const b = await stocks();
  const one = (await order([line('M002', 1, { spice: 'Pedas' })])).body.data.id;
  await app.call('PATCH', `/orders/${one}/status`, { status: 'cancelled' });
  assert.deepEqual(await stocks(), b);

  const two = (await order([line('M002', 1, { spice: 'Pedas' })])).body.data.id;
  await app.call('PATCH', `/orders/${two}/status`, { status: 'processing' });
  await app.call('PATCH', `/orders/${two}/status`, { status: 'cancelled' });
  assert.equal((await stocks()).B07, b.B07 - 3);
  assert.equal((await app.call('PATCH', `/orders/${two}/picked-up`)).status, 409);
});

test('pesanan serentak tidak membuat stok minus dan nomor antrean unik', async () => {
  await app.call('PATCH', '/stocks/B07/adjust', { delta: -((await stocks()).B07 - 9) }); // cukup untuk 3 porsi
  const results = await Promise.all(Array.from({ length: 6 }, () => order([line('M002', 1, { spice: 'Pedas' })])));
  const ok = results.filter((r) => r.status === 201);
  assert.equal(ok.length, 3);
  assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 409));
  assert.equal((await stocks()).B07, 0);
  const numbers = ok.map((r) => r.body.data.number);
  assert.equal(new Set(numbers).size, 3);
});

test('koreksi stok valid, tidak boleh nol atau minus', async () => {
  const b = await stocks();
  assert.equal((await app.call('PATCH', '/stocks/B03/adjust', { delta: 5 })).body.data.stock, b.B03 + 5);
  assert.equal((await app.call('PATCH', '/stocks/B03/adjust', { delta: -999999 })).status, 422);
  assert.equal((await app.call('PATCH', '/stocks/B03/adjust', { delta: 0 })).status, 422);
  assert.equal((await app.call('PATCH', '/stocks/B99/adjust', { delta: 1 })).status, 404);
  assert.equal((await app.call('PATCH', '/stocks/B03/adjust', { delta: -(b.B03 + 5 + 100) })).body.data.stock, 0);
});

test('peringatan stok mengikuti sisa bahan', async () => {
  await app.call('PATCH', '/stocks/B09/adjust', { delta: -100000 });
  const alerts = (await app.call('GET', '/stocks/alerts')).body;
  const pangsit = alerts.data.find((a) => a.id === 'B09');
  assert.equal(pangsit.status, 'OUT_OF_STOCK');
  assert.equal(pangsit.source, 'rule'); // Pangsit tidak dikenal model AE
});

test('socket: layar menerima pembaruan saat pesanan masuk dan berubah status', async () => {
  await app.call('PATCH', '/stocks/B07/adjust', { delta: 100 });
  const socket = connect(app.base, { auth: { token: app.token } });
  const updates = [];
  socket.on('state:update', (s) => updates.push(s));
  await new Promise((r) => socket.on('state:update', r)); // keadaan awal saat terhubung
  const started = Date.now();
  const { id } = (await order([line('M002', 1, { spice: 'Pedas' })])).body.data;
  const statusOf = () => updates.at(-1)?.orders.find((o) => o.id === id)?.status;
  const until = (status) => new Promise((resolve) => { const t = setInterval(() => { if (statusOf() === status) { clearInterval(t); resolve(); } }, 20); });
  await until('new');
  assert.ok(Date.now() - started < 3000, 'harus sampai kurang dari 3 detik');
  await app.call('PATCH', `/orders/${id}/status`, { status: 'processing' });
  await until('processing');
  socket.close();
});

test('rute tidak dikenal mengembalikan 404 dengan pesan jelas', async () => {
  const res = await app.call('GET', '/tidak-ada');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
});

test('item pesanan membawa nama menu agar dapur tahu apa yang dipesan', async () => {
  const res = await order([line('M002', 2, { spice: 'Pedas' })]);
  const menu = (await app.call('GET', '/menus')).body.data.find((m) => m.id === 'M002');
  assert.equal(res.body.data.items[0].name, menu.name);
  const listed = (await app.call('GET', '/state')).body.data.orders.find((o) => o.id === res.body.data.id);
  assert.equal(listed.items[0].name, menu.name);
  assert.equal(listed.items[0].qty, 2);
});

test('early warning: pesanan memicu prediksi untuk bahan yang dikenal model (fallback saat FastAPI mati)', async () => {
  await app.call('PATCH', '/stocks/B02/adjust', { delta: 5 - (await stocks()).B02 }); // sisa 5 pcs Baso Aci Ayam
  await app.idle();
  const alert = (await app.call('GET', '/stocks/alerts')).body.data.find((a) => a.id === 'B02');
  assert.equal(alert.source, 'ai-fallback');
  assert.ok(['WARNING', 'CRITICAL'].includes(alert.status), JSON.stringify(alert));
  assert.ok(alert.recommendation, 'saran menu (fallback statis AI generatif) ikut dikirim');
  assert.equal(alert.recommendationSource, 'static-fallback');
});

test('daftar pesanan hanya hari ini agar nomor antrean tidak kembar, kecuali pesanan kemarin yang belum selesai', async () => {
  const selesaiKemarin = (await order([line('M002', 1, { spice: 'Pedas' })])).body.data;
  const aktifKemarin = (await order([line('M002', 1, { spice: 'Pedas' })])).body.data;
  const hariIni = (await order([line('M002', 1, { spice: 'Pedas' })])).body.data;
  await app.idle();
  const kemarin = "(now() AT TIME ZONE 'Asia/Jakarta')::date - 1";
  await getPool().query(
    `UPDATE orders SET business_date = ${kemarin}, status = 'completed', created_at = now() - interval '2 hours' WHERE id = $1`,
    [selesaiKemarin.id]);
  await getPool().query(
    `UPDATE orders SET business_date = ${kemarin}, created_at = now() - interval '1 hour' WHERE id = $1`, [aktifKemarin.id]);

  const ids = (await app.call('GET', '/orders')).body.data.map((o) => o.id);
  assert.ok(!ids.includes(selesaiKemarin.id), 'pesanan selesai kemarin tidak tampil');
  assert.ok(ids.includes(aktifKemarin.id), 'pesanan kemarin yang masih baru tetap tampil');
  assert.ok(ids.includes(hariIni.id));
});
