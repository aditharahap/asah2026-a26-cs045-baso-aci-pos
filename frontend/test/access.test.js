import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedPage, canOpen, homePage, tokenExpired } from '../src/auth/access.js';

test('kasir hanya Kasir, dapur hanya Dapur, pemilik semua halaman', () => {
  assert.equal(canOpen('kasir', 'kasir'), true);
  assert.equal(canOpen('kasir', 'laporan'), false);
  assert.equal(canOpen('kasir', 'dapur'), false);
  assert.equal(canOpen('dapur', 'dapur'), true);
  assert.equal(canOpen('dapur', 'kasir'), false);
  assert.equal(canOpen('dapur', 'stok'), false);
  for (const p of ['kasir', 'dapur', 'stok', 'laporan', 'dasbor', 'panduan']) assert.equal(canOpen('pemilik', p), true);
  assert.equal(canOpen('tamu', 'kasir'), false);
});

test('halaman terlarang diarahkan ke halaman utama peran', () => {
  assert.equal(homePage('dapur'), 'dapur');
  assert.equal(allowedPage('dapur', 'laporan'), 'dapur');
  assert.equal(allowedPage('kasir', 'laporan'), 'kasir');
  assert.equal(allowedPage('pemilik', 'laporan'), 'laporan');
});

test('token kedaluwarsa atau rusak dianggap tidak berlaku', () => {
  const token = (exp) => `${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.sig`;
  assert.equal(tokenExpired(token(Date.now() + 60000)), false);
  assert.equal(tokenExpired(token(Date.now() - 1)), true);
  assert.equal(tokenExpired('rusak'), true);
});
