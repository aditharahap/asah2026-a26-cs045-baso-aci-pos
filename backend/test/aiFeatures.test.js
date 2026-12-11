import test from 'node:test';
import assert from 'node:assert/strict';
import { RATA_GLOBAL, buildFeatures, rataRataPemakaian, waktuKedai } from '../src/services/aiFeatures.js';

const NOW = Date.parse('2026-12-12T05:30:00Z'); // Sabtu 12:30 WIB
const order = (needs, minutesAgo = 120) => ({ needs, createdAt: NOW - minutesAgo * 60000 });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('0 pesanan: memakai rata-rata global', () => {
  close(rataRataPemakaian('baso_aci_ayam', []), RATA_GLOBAL.baso_aci_ayam);
});

test('kurang dari 30 pesanan: dibagi jumlah yang ada, pesanan tanpa bahan dihitung 0', () => {
  // 5 pesanan: 8, 0, 0, 3, 0 pcs -> jendela 11/5
  const recent = [{ B02: 8 }, { B07: 3 }, {}, { B02: 3 }, { B01: 2 }].map((n) => order(n));
  const f = buildFeatures({ ingredientId: 'B02', stock: 40, recent, lastHour: [], now: NOW });
  close(f.rata_rata_pemakaian_per_pesanan, 0.7 * (11 / 5) + 0.3 * RATA_GLOBAL.baso_aci_ayam);
});

test('lebih dari 30 pesanan: hanya 30 terbaru yang dipakai, dibagi 30', () => {
  const recent = [...Array(30).fill({ B01: 1 }), ...Array(10).fill({ B01: 100 })].map((n) => order(n));
  const f = buildFeatures({ ingredientId: 'B01', stock: 100, recent, lastHour: [], now: NOW });
  close(f.rata_rata_pemakaian_per_pesanan, 0.7 * 1 + 0.3 * RATA_GLOBAL.baso_aci_original);
});

test('nilai minimum 0,05', () => {
  assert.equal(rataRataPemakaian('tiktuk_cikur', Array(30).fill(0)), Math.max(0.3 * RATA_GLOBAL.tiktuk_cikur, 0.05));
});

test('fitur 1 jam terakhir, jam WIB, dan akhir pekan', () => {
  const lastHour = [order({ B04: 2, B05: 2 }, 5), order({ B07: 3 }, 30), order({ B04: 4 }, 59)];
  const f = buildFeatures({ ingredientId: 'B04', stock: 12, recent: lastHour, lastHour, now: NOW });
  assert.equal(f.bahan, 'cuangki_lidah');
  assert.equal(f.stok_saat_ini_pcs, 12);
  assert.equal(f.pemakaian_1_jam_terakhir, 6);
  assert.equal(f.pesanan_1_jam_terakhir, 3);
  assert.equal(f.jam, 12);
  assert.equal(f.is_weekend, 1);
  assert.deepEqual(waktuKedai(Date.parse('2026-12-14T16:59:00Z')), { jam: 23, isWeekend: 0 }); // Senin 23:59 WIB
});

test('bahan yang tidak dikenal model ditolak', () => {
  assert.throws(() => buildFeatures({ ingredientId: 'B07', stock: 1, recent: [], lastHour: [], now: NOW }));
});
