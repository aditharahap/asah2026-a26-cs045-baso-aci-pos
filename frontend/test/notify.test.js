import test from 'node:test';
import assert from 'node:assert/strict';
import { diffOrders, orderMarks, summarize, markLocal, isLocal } from '../src/data/notify.js';

const o = (id, status, extra = {}) => ({ id, number: 1, status, items: [], ...extra });

test('notifikasi: pemuatan awal tidak memicu apa pun, pesanan baru terdeteksi', () => {
  const prev = orderMarks([o('a', 'new'), o('b', 'processing')]);
  const { arrived, ready } = diffOrders(prev, [o('a', 'new'), o('b', 'processing'), o('c', 'new')]);
  assert.deepEqual(arrived.map((x) => x.id), ['c']);
  assert.equal(ready.length, 0);
});
test('notifikasi: selesai dari dapur → siap diambil, sekali saja', () => {
  const prev = orderMarks([o('a', 'processing'), o('b', 'completed')]);
  const now = [o('a', 'completed'), o('b', 'completed')];
  assert.deepEqual(diffOrders(prev, now).ready.map((x) => x.id), ['a']);
  assert.equal(diffOrders(orderMarks(now), now).ready.length, 0);
});
test('notifikasi: batal / sudah diambil / pesanan lama tidak memicu', () => {
  const prev = orderMarks([o('a', 'processing'), o('b', 'new')]);
  const { arrived, ready } = diffOrders(prev, [
    o('a', 'completed', { pickedUp: true }), o('b', 'cancelled'), o('z', 'completed')]);
  assert.equal(arrived.length + ready.length, 0);
});
test('notifikasi: ringkasan item dan penanda tab sendiri', () => {
  const items = [{ qty: 2, name: 'Komplit' }, { qty: 1, name: 'Es Teh' }, { qty: 1, name: 'Cireng' }];
  assert.equal(summarize(items), '2× Komplit, 1× Es Teh +1 lainnya');
  assert.equal(summarize(items.slice(0, 1)), '2× Komplit');
  markLocal('created', 'x');
  assert.ok(isLocal('created', 'x'));
  assert.ok(!isLocal('created', 'y'));
  // Pesanan yang dikirim dari Kasir tetap dianggap "dari luar" saat diselesaikan Dapur.
  assert.ok(!isLocal('completed', 'x'));
});
