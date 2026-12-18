import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { io as connect } from 'socket.io-client';
import { line, rid, startTestApp } from './helper.js';
import { getPool } from '../src/config/db.js';
import { hashPassword, setPassword, signToken, verifyPassword, verifyToken } from '../src/services/authService.js';

let app;
let kasir;
let dapur;
before(async () => {
  app = await startTestApp();
  kasir = await app.login('kasir');
  dapur = await app.login('dapur');
});
after(async () => { await app.stop(); });

const order = (token) => app.callAs(token, 'POST', '/orders', { requestId: rid(), items: [line('M002', 1, { spice: 'Pedas' })] });

test('akun awal dibuat saat migrasi dan password disimpan sebagai hash', async () => {
  const { rows } = await getPool().query('SELECT username, role, password_hash FROM users ORDER BY id');
  assert.deepEqual(rows.map((r) => [r.username, r.role]), [['pemilik', 'pemilik'], ['kasir', 'kasir'], ['dapur', 'dapur']]);
  for (const r of rows) {
    assert.ok(r.password_hash.startsWith('scrypt$'));
    assert.ok(!r.password_hash.includes(`${r.username}123`));
  }
});

test('login benar mengembalikan token dan peran; login salah ditolak 401', async () => {
  const ok = await app.callAs(null, 'POST', '/auth/login', { username: 'Kasir', password: 'kasir123' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.user.role, 'kasir');
  assert.ok(ok.body.data.token);
  assert.equal(ok.body.data.user.password_hash, undefined);
  const wrong = await app.callAs(null, 'POST', '/auth/login', { username: 'kasir', password: 'salah' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error.code, 'INVALID_LOGIN');
  const unknown = await app.callAs(null, 'POST', '/auth/login', { username: 'siapa', password: 'kasir123' });
  assert.equal(unknown.status, 401);
  assert.equal((await app.callAs(null, 'POST', '/auth/login', { username: 'kasir' })).status, 422);
  const me = await app.callAs(dapur, 'GET', '/auth/me');
  assert.equal(me.body.data.role, 'dapur');
});

test('tanpa login atau dengan token palsu/kedaluwarsa ditolak 401', async () => {
  for (const path of ['/orders', '/stocks', '/state', '/reports/sales', '/auth/me']) {
    const res = await app.callAs(null, 'GET', path);
    assert.equal(res.status, 401, path);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  }
  const forged = `${kasir.split('.')[0]}.tandatanganpalsu`;
  assert.equal((await app.callAs(forged, 'GET', '/stocks')).status, 401);
  const expired = signToken({ id: 1, username: 'pemilik', role: 'pemilik', name: 'P' }, Date.now() - 13 * 3600 * 1000);
  assert.equal(verifyToken(expired), null);
  assert.equal((await app.callAs(expired, 'GET', '/reports/sales')).status, 401);
});

test('kasir dan dapur tidak bisa melihat laporan omzet, riwayat stok, daftar belanja, atau restock', async () => {
  for (const token of [kasir, dapur]) {
    for (const [method, path, body] of [
      ['GET', '/reports/sales'], ['GET', '/stocks/movements'], ['GET', '/stocks/shopping-list'],
      ['POST', '/stocks/B07/restock', { qty: 5 }], ['POST', '/demo/reset'],
    ]) {
      const res = await app.callAs(token, method, path, body);
      assert.equal(res.status, 403, `${method} ${path}`);
      assert.equal(res.body.error.code, 'FORBIDDEN');
    }
  }
  assert.equal((await app.call('GET', '/reports/sales')).status, 200); // pemilik boleh
});

test('kasir membuat pesanan, dapur memproses; tidak boleh saling tukar tugas', async () => {
  assert.equal((await order(dapur)).status, 403);
  const created = await order(kasir);
  assert.equal(created.status, 201);
  const { id } = created.body.data;
  assert.equal((await app.callAs(kasir, 'PATCH', `/orders/${id}/status`, { status: 'processing' })).status, 403);
  assert.equal((await app.callAs(dapur, 'PATCH', `/orders/${id}/status`, { status: 'processing' })).status, 200);
  assert.equal((await app.callAs(dapur, 'PATCH', `/orders/${id}/status`, { status: 'completed' })).status, 200);
  assert.equal((await app.callAs(dapur, 'PATCH', `/orders/${id}/picked-up`)).status, 403);
  assert.equal((await app.callAs(kasir, 'PATCH', `/orders/${id}/picked-up`)).status, 200);
  assert.equal((await app.callAs(kasir, 'PATCH', '/stocks/B07/adjust', { delta: 1 })).status, 403);
  assert.equal((await app.callAs(dapur, 'PATCH', '/stocks/B07/adjust', { delta: 1 })).status, 200);
  for (const token of [kasir, dapur]) {
    for (const path of ['/orders', '/stocks', '/stocks/alerts', '/menus', '/state']) {
      assert.equal((await app.callAs(token, 'GET', path)).status, 200, path);
    }
  }
  await app.idle();
});

test('socket menolak layar tanpa login dan menerima layar yang sudah login', async () => {
  const anon = connect(app.base, { reconnection: false });
  const err = await new Promise((resolve) => anon.on('connect_error', resolve));
  assert.equal(err.message, 'UNAUTHORIZED');
  anon.close();
  const screen = connect(app.base, { auth: { token: dapur }, reconnection: false });
  const state = await new Promise((resolve) => screen.on('state:update', resolve));
  assert.ok(Array.isArray(state.orders));
  screen.close();
});

test('ganti password: password lama tidak berlaku lagi', async () => {
  assert.equal(await setPassword(getPool(), 'dapur', 'DapurBaru2026'), true);
  assert.equal(await setPassword(getPool(), 'tidakada', 'apapun123'), false);
  assert.equal(await app.login('dapur', 'dapur123'), undefined);
  assert.ok(await app.login('dapur', 'DapurBaru2026'));
  assert.equal(await verifyPassword('x', await hashPassword('y')), false);
});
