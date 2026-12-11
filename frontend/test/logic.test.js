import test from 'node:test';
import assert from 'node:assert/strict';
import { MENUS, INGREDIENTS } from '../src/data/catalog.js';
import * as L from '../src/data/logic.js';
import { optionGroups, cleanOptions, lineKey, toggleChecklist } from '../src/data/options.js';

const valid = (id) => cleanOptions(L.menuById[id] ?? L.menuById.M001, { spice: 'Sedang' });
const toLines = (map) => Object.entries(map).map(([menuId, qty]) => ({ menuId, qty, options: valid(menuId) }));
const order = (state, map, requestId = 'a') => L.createOrder(state, { requestId, cart: toLines(map) });
const fresh = L.initialState;

test('katalog: 73 menu, 9 bahan, Komplit memakai 8 baso aci', () => {
  assert.equal(MENUS.length, 73);
  assert.equal(INGREDIENTS.length, 9);
  const r = L.menuById.M001.recipe;
  assert.equal(r.B01 + r.B02 + r.B03, 8);
});
test('stok terpotong sesuai resep, kirim ulang tidak dobel', () => {
  let s = order(fresh(), { M001: 2 });
  assert.equal(s.stocks.B01, 994);
  assert.equal(s.stocks.B04, 4196);
  assert.equal(order(s, { M001: 2 }), s);
  assert.equal(s.orders[0].number, 1);
  s = order(s, { M002: 1 }, 'b');
  assert.equal(s.orders[1].number, 2);
});
test('stok kurang ditolak tanpa mengubah data', () => {
  const s = fresh();
  s.stocks.B07 = 2;
  assert.throws(() => order(s, { M002: 1 }), /Stok Baso Rangu kurang/);
  assert.equal(s.stocks.B07, 2);
  assert.equal(L.portionsLeft(L.menuById.M002, s.stocks), 0);
});
test('bahan bersama ikut dihitung dari isi keranjang', () => {
  const s = fresh();
  s.stocks.B07 = 6;
  assert.equal(L.portionsLeft(L.menuById.M002, s.stocks, toLines({ M006: 1 })), 0);
});
test('input tidak valid ditolak', () => {
  for (const cart of [{}, { M001: 0 }, { M001: -1 }, { M001: 1.5 }, { X: 1 }]) {
    assert.throws(() => order(fresh(), cart));
  }
});
test('alur status dan pengembalian stok', () => {
  let s = order(fresh(), { M002: 1 });
  assert.throws(() => L.setStatus(s, 'a', 'completed'));
  assert.equal(L.setStatus(s, 'a', 'cancelled').stocks.B07, 600);
  s = L.setStatus(s, 'a', 'processing');
  assert.equal(L.setStatus(s, 'a', 'cancelled').stocks.B07, 597);
  s = L.markPickedUp(L.setStatus(s, 'a', 'completed'), 'a');
  assert.equal(s.orders[0].pickedUp, true);
});
test('peringatan dan koreksi stok', () => {
  assert.deepEqual(L.stockAlerts(fresh()), []);
  const s = L.adjustStock(fresh(), 'B07', -10000);
  assert.equal(s.stocks.B07, 0);
  assert.equal(L.stockAlerts(s)[0].status, 'OUT_OF_STOCK');
});

const byName = (name) => MENUS.find((m) => m.name === name);
const keys = (name, selected) => optionGroups(byName(name), selected).map((g) => g.key);

test('pilihan sesuai jenis menu', () => {
  assert.deepEqual(keys('Baso Aci Komplit'), ['spice', 'baso', 'serve']);
  assert.deepEqual(keys('Kentang Goreng'), ['serve']);
  assert.deepEqual(keys('Topping Telur Rebus'), ['serve']);
  assert.deepEqual(keys('Seblak Baso'), ['spice', 'serve']);
  assert.deepEqual(keys('Teh Manis Panas / Es'), ['temperature', 'serve']);
  assert.deepEqual(keys('Teh Manis Panas / Es', { temperature: 'Es' }), ['temperature', 'ice', 'serve']);
  assert.deepEqual(keys('Lemon Tea'), ['ice', 'serve']);
  assert.deepEqual(keys('Mineral'), ['serve']);
  for (const m of MENUS.filter((x) => x.category !== 'Minuman')) {
    assert.ok(!optionGroups(m, { temperature: 'Es' }).some((g) => g.key === 'ice'), m.name);
  }
});
test('pilihan wajib diisi dan pilihan yang tidak sesuai ditolak', () => {
  assert.throws(() => cleanOptions(L.menuById.M001, {}), /tingkat pedas/);
  assert.throws(() => cleanOptions(L.menuById.M001, { spice: 'Pedas', ice: 'Es Sedikit' }), /tidak sesuai/);
  assert.throws(() => cleanOptions(byName('Teh Manis Panas / Es'), { temperature: 'Panas', ice: 'Es Sedikit' }));
});
test('menu sama dengan pilihan berbeda: baris terpisah, stok dijumlahkan', () => {
  const cart = ['Pedas', 'Tidak Pedas'].map((spice) => {
    const options = cleanOptions(L.menuById.M002, { spice });
    return { key: lineKey('M002', options), menuId: 'M002', qty: 1, options };
  });
  assert.notEqual(cart[0].key, cart[1].key);
  const s = L.createOrder(fresh(), { requestId: 'z', cart });
  assert.equal(s.stocks.B07, 594);
  assert.equal(s.orders[0].items.length, 2);
});

const komplit = (baso) => ({ ...cleanOptions(L.menuById.M001, { spice: 'Pedas', baso }) });
test('Baso Aci Komplit: 8 pcs dibagi rata ke varian yang dicentang', () => {
  const need = (baso) => L.recipeFor(L.menuById.M001, komplit(baso));
  assert.deepEqual([need(['Original', 'Ayam', 'Keju']).B01, need(['Original', 'Ayam', 'Keju']).B02, need(['Original', 'Ayam', 'Keju']).B03], [3, 3, 2]);
  assert.deepEqual([need(['Ayam', 'Keju']).B01, need(['Ayam', 'Keju']).B02, need(['Ayam', 'Keju']).B03], [undefined, 4, 4]);
  assert.equal(need(['Keju']).B03, 8);
  assert.equal(need(['Keju']).B04, 2);
  assert.throws(() => komplit([]), /minimal satu/);
  assert.throws(() => komplit(['Rangu']), /minimal satu/);
});
test('Baso Aci Komplit: stok varian yang tidak dipilih tidak terpotong', () => {
  const s = L.createOrder(fresh(), { requestId: 'k', cart: [{ menuId: 'M001', qty: 2, options: komplit(['Original', 'Ayam']) }] });
  assert.equal(s.stocks.B01, 992);
  assert.equal(s.stocks.B03, 1000);
});
test('Baso Aci Komplit: kombinasi yang stoknya cukup tetap bisa dipesan', () => {
  const s = fresh();
  s.stocks.B03 = 0;
  assert.ok(L.portionsLeft(L.menuById.M001, s.stocks) > 0);
  assert.throws(() => L.createOrder(s, { requestId: 'x', cart: [{ menuId: 'M001', qty: 1, options: komplit(['Original', 'Ayam', 'Keju']) }] }), /Keju/);
  assert.ok(L.createOrder(s, { requestId: 'y', cart: [{ menuId: 'M001', qty: 1, options: komplit(['Original', 'Ayam']) }] }));
  s.stocks.B01 = 0; s.stocks.B02 = 0;
  assert.equal(L.portionsLeft(L.menuById.M001, s.stocks), 0);
});
test('resep tambahan merujuk ke menu dan bahan yang ada', async () => {
  const { EXTRA_RECIPES } = await import('../src/data/extraRecipes.js');
  const ingredientIds = new Set(INGREDIENTS.map((i) => i.id));
  for (const [menuId, recipe] of Object.entries(EXTRA_RECIPES)) {
    assert.ok(L.menuById[menuId], menuId);
    for (const [id, qty] of Object.entries(recipe)) assert.ok(ingredientIds.has(id) && qty > 0, id);
  }
});

test('checklist: setiap ketukan mencentang atau menghapus centang, termasuk yang terakhir', () => {
  assert.deepEqual(toggleChecklist(['Ayam'], 'Keju'), ['Ayam', 'Keju']);
  assert.deepEqual(toggleChecklist(['Ayam'], 'Ayam'), []);
  assert.deepEqual(toggleChecklist(['Original', 'Ayam', 'Keju'], 'Keju'), ['Original', 'Ayam']);
  assert.throws(() => cleanOptions(L.menuById.M001, { spice: 'Pedas', baso: [] }));
});
