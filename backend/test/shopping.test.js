import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helper.js';
import { buildShoppingList, shoppingText } from '../src/domain/shopping.js';

const ingredients = [{ id: 'B01', initialStock: 1000 }, { id: 'B07', initialStock: 600 }, { id: 'B09', initialStock: 400 }];

test('daftar belanja: urut Habis > Kritis > Menipis, jumlah = isi sampai stok awal', () => {
  const list = buildShoppingList([
    { id: 'B01', name: 'Baso Aci Original', stock: 40, ordersLeft: 5, status: 'WARNING', source: 'ai-model' },
    { id: 'B09', name: 'Pangsit', stock: 0, ordersLeft: 0, status: 'OUT_OF_STOCK', source: 'rule' },
    { id: 'B07', name: 'Baso Rangu', stock: 6, ordersLeft: 2, status: 'CRITICAL' },
    { id: 'B99', name: 'Tidak dikenal', stock: 0, ordersLeft: 0, status: 'OUT_OF_STOCK' },
    { id: 'B01', name: 'Aman', stock: 900, ordersLeft: 99, status: 'SAFE' },
  ], ingredients);
  assert.deepEqual(list.map((i) => [i.id, i.buyQty]), [['B09', 400], ['B07', 594], ['B01', 960]]);
  assert.equal(list[1].source, 'rule');
  assert.match(shoppingText(list, '16 Des'), /1\. Pangsit: 400 pcs \(Habis, sisa 0 pcs\)/);
  assert.match(shoppingText([], '16 Des'), /semua bahan masih aman/);
});

test('bahan dengan stok di atas kapasitas tidak masuk daftar', () => {
  assert.deepEqual(buildShoppingList([{ id: 'B07', name: 'Baso Rangu', stock: 700, ordersLeft: 3, status: 'WARNING' }], ingredients), []);
});

let app;
before(async () => { app = await startTestApp(); });
after(async () => { await app.stop(); });

test('GET /stocks/shopping-list mengikuti peringatan stok dan hilang setelah restock', async () => {
  const empty = (await app.call('GET', '/stocks/shopping-list')).body.data;
  assert.deepEqual(empty.items, []);
  // Baso Rangu (aturan, bukan model) dibuat tinggal 5 pcs.
  const stock = (await app.call('GET', '/stocks')).body.data.find((s) => s.id === 'B07').stock;
  await app.call('PATCH', '/stocks/B07/adjust', { delta: -(stock - 5) });
  const res = await app.call('GET', '/stocks/shopping-list');
  assert.equal(res.status, 200);
  const item = res.body.data.items.find((i) => i.id === 'B07');
  assert.equal(item.status, 'CRITICAL');
  assert.equal(item.buyQty, 595);
  assert.equal(item.target, 600);
  await app.call('POST', '/stocks/B07/restock', { qty: 595, note: 'dari daftar belanja' });
  assert.equal((await app.call('GET', '/stocks/shopping-list')).body.data.items.some((i) => i.id === 'B07'), false);
});
