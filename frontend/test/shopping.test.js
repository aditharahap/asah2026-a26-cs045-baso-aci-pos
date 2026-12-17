import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as logic from '../src/data/logic.js';
import { INGREDIENTS } from '../src/data/catalog.js';
import { buildShoppingList } from '../src/data/shopping.js';

test('daftar belanja mode demo: bahan habis masuk dengan saran isi sampai stok awal', () => {
  const state = logic.initialState();
  state.stocks.B09 = 0;
  const [item] = buildShoppingList(logic.stockAlerts(state), INGREDIENTS);
  assert.deepEqual([item.id, item.status, item.buyQty], ['B09', 'OUT_OF_STOCK', 400]);
});

test('salinan shopping.js sama dengan milik back-end (selain komentar pembuka)', () => {
  const body = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').split('\n').slice(2).join('\n');
  assert.equal(body('../src/data/shopping.js'), body('../../backend/src/domain/shopping.js'));
});
