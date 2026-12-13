import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { line, rid, startTestApp } from './helper.js';

// FastAPI tiruan: menyimpan body yang diterima supaya isi stok live bisa diperiksa.
let app;
let fake;
let received = [];
let deadUrl;

before(async () => {
  app = await startTestApp();
  fake = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      received.push(JSON.parse(body));
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({
        intent: 'cek_stok', keyakinan_intent: 0.9, jawaban: 'jawaban tiruan', sumber: [],
        source: 'groq-api', is_fallback: false,
      }));
    });
  });
  await new Promise((resolve) => fake.listen(0, resolve));
  deadUrl = process.env.FASTAPI_URL;
});

after(async () => {
  process.env.FASTAPI_URL = deadUrl;
  fake.close();
  await app.stop();
});

test('chat meneruskan pertanyaan beserta stok live dari database', async () => {
  process.env.FASTAPI_URL = `http://127.0.0.1:${fake.address().port}`;
  received = [];
  await app.call('POST', '/orders', { requestId: rid(), items: [line('M002', 2, { spice: 'Pedas' })] });
  await app.idle();

  const res = await app.call('POST', '/ai/chat', { pertanyaan: '  bahan apa yang hampir habis?  ' });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.jawaban, 'jawaban tiruan');

  const sent = received[0];
  assert.equal(sent.pertanyaan, 'bahan apa yang hampir habis?');
  assert.equal(sent.stok.length, 9, 'semua bahan dikirim');
  const rangu = sent.stok.find((s) => s.nama === 'Baso Rangu');
  assert.equal(rangu.stok, 600 - 6, 'stok sudah terpotong pesanan');
  assert.ok(['SAFE', 'WARNING', 'CRITICAL', 'OUT_OF_STOCK'].includes(rangu.status));
});

test('chat tetap menjawab dengan pesan jelas saat AI Engine tidak bisa dihubungi', async () => {
  process.env.FASTAPI_URL = deadUrl;
  const res = await app.call('POST', '/ai/chat', { pertanyaan: 'harga seblak berapa' });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.is_fallback, true);
  assert.match(res.body.data.jawaban, /tidak bisa dihubungi/);
});

test('pertanyaan kosong atau terlalu panjang ditolak', async () => {
  assert.equal((await app.call('POST', '/ai/chat', { pertanyaan: ' ' })).status, 400);
  assert.equal((await app.call('POST', '/ai/chat', { pertanyaan: 'x'.repeat(501) })).status, 400);
  assert.equal((await app.call('POST', '/ai/chat', {})).status, 400);
});
