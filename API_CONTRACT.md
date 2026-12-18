# Kontrak API

Dokumen ini disepakati bersama tim Full-Stack, Data Science, dan AI Engineer sebelum integrasi.
Bagian yang belum terisi diisi oleh divisi yang bertanggung jawab.

Alur: **Front-end → Back-end (Express) → AI Engine (FastAPI) / Groq API**.
Front-end tidak pernah memanggil AI Engine atau Groq secara langsung.

---

## 1. AI Engine (FastAPI), dipanggil oleh Back-end

Base URL lokal: `http://localhost:8000` (diisi di `FASTAPI_URL` pada `.env` back-end).
Dokumentasi interaktif (Swagger): `<base-url>/docs`.

### `GET /health`
```json
{ "status": "healthy", "model_ready": true, "model_name": "Extra Trees Regressor (Tuned + Critical Weight)", "chatbot_ready": true }
```
`status` bernilai `degraded` jika file model gagal dimuat. API tetap menjawab dengan perhitungan cadangan (`is_fallback: true`).

### `POST /api/v1/predict-stock`
Dipanggil setiap kali pesanan memotong stok sebuah bahan utama.

Request:
```json
{
  "bahan": "baso_aci_ayam",
  "stok_saat_ini_pcs": 40,
  "pemakaian_1_jam_terakhir": 10,
  "pesanan_1_jam_terakhir": 12,
  "rata_rata_pemakaian_per_pesanan": 0.9,
  "jam": 12,
  "is_weekend": 0
}
```

| Field | Tipe | Cara back-end menghitung |
| :--- | :--- | :--- |
| `bahan` | string | Salah satu: `baso_aci_original`, `baso_aci_ayam`, `baso_aci_keju`, `cuangki_lidah`, `cuangki_tahu`, `tiktuk_cikur` |
| `stok_saat_ini_pcs` | int ≥ 0 | Sisa stok bahan setelah pesanan ini dipotong |
| `pemakaian_1_jam_terakhir` | int ≥ 0 | Total pcs bahan ini terpakai dalam 60 menit terakhir |
| `pesanan_1_jam_terakhir` | int ≥ 0 | Jumlah pesanan (semua menu) dalam 60 menit terakhir |
| `rata_rata_pemakaian_per_pesanan` | float > 0 | `0.7 × (total pcs bahan ini di 30 pesanan terakhir ÷ 30) + 0.3 × RATA_GLOBAL[bahan]`, minimal 0.05. Pesanan yang tidak memakai bahan ini dihitung 0 (tidak di-skip); pesanan terbaru ikut dihitung; jika belum ada 30 pesanan, bagi dengan jumlah yang ada. `RATA_GLOBAL`: baso_aci_original 0.9911, baso_aci_ayam 0.9866, baso_aci_keju 0.9893, cuangki_lidah 0.7426, cuangki_tahu 0.7339, tiktuk_cikur 0.3861 |
| `jam` | int 0-23 | Jam pesanan |
| `is_weekend` | int 0/1 | 1 jika Sabtu atau Minggu |

Response `200`:
```json
{
  "bahan": "baso_aci_ayam",
  "nama_tampil": "Baso Aci Ayam",
  "stok_saat_ini_pcs": 5,
  "estimasi_sisa_pesanan": 4,
  "status": "WARNING",
  "pesan_peringatan": "PERINGATAN: Baso Aci Ayam menipis, perkiraan cukup untuk sekitar 4 pesanan lagi.",
  "trigger_genai_recommendation": true,
  "is_fallback": false
}
```

| `status` | Arti | Saran tampilan di kasir |
| :--- | :--- | :--- |
| `SAFE` | Lebih dari 5 pesanan lagi | Tidak perlu peringatan |
| `WARNING` | 3 sampai 5 pesanan lagi | Banner kuning + saran menu dari AI generatif (Groq) |
| `CRITICAL` | 0 sampai 2 pesanan lagi | Banner merah + saran menu dari AI generatif (Groq) |
| `OUT_OF_STOCK` | Stok 0 | Menu terkait digelapkan |

Error `422`: input tidak valid (bahan tidak dikenal, angka negatif, jam di luar 0-23, field hilang). Format bawaan FastAPI: `{"detail": [ ... ]}`.

### `POST /api/v1/predict-stock/batch`
Request: `{ "items": [ <request predict-stock>, ... ] }` (1 sampai 20 item).
Response: `{ "total_items": 2, "perlu_perhatian": 1, "predictions": [ <response predict-stock>, ... ] }`.

### `POST /api/v1/predict-sentiment`
Mengklasifikasikan satu ulasan menjadi `Positif`, `Negatif`, atau `Campuran`.

Request: `{ "catatan": "Kuahnya enak dan porsinya pas" }`.

Response `200`:
```json
{
  "catatan": "Kuahnya enak dan porsinya pas",
  "sentimen": "Positif",
  "confidence_score": 0.81,
  "is_fallback": false
}
```
`confidence_score` adalah skor ternormalisasi dari keluaran LinearSVC, bukan probabilitas yang dikalibrasi.

### `POST /api/v1/predict-sentiment/batch`
Request: `{ "ulasan": ["Rasanya enak", "Pesanan datang terlambat"] }` (1 sampai 100 ulasan).

Response `200` berisi `total_ulasan`, rekap jumlah prediksi per label pada `ringkasan`, dan daftar `predictions`. Error `422` jika input kosong, terlalu pendek, atau melebihi batas.

### `POST /api/v1/chat`
Chatbot asisten owner dan kasir. Dipanggil oleh back-end, yang menambahkan data stok live.

Request:
```json
{
  "pertanyaan": "bahan apa yang hampir habis?",
  "stok": [
    { "nama": "Baso Rangu", "stok": 12, "status": "WARNING", "estimasi_sisa_pesanan": 4 }
  ]
}
```
`pertanyaan` 2 sampai 500 karakter. `stok` opsional (maks. 30 item), tetapi tanpa `stok` pertanyaan intent `cek_stok` dijawab "data stok live belum tersedia".

Response `200`:
```json
{
  "intent": "cek_stok",
  "keyakinan_intent": 0.87,
  "jawaban": "Baso Rangu tinggal 12 pcs dan statusnya WARNING, Kak...",
  "sumber": [ { "judul": "Data stok live", "sumber": "database aplikasi", "skor": null } ],
  "source": "groq-api",
  "is_fallback": false
}
```
`intent`: `cek_stok`, `info_menu`, `analisis_penjualan`, `panduan_aplikasi`, atau `di_luar_konteks`. `source`: `groq-api`, `static-fallback` (Groq gagal, jawaban disusun dari konteks), atau `rule` (ditolak atau data tidak ada, tanpa LLM). Error `422` jika input tidak valid.

---

## 2. Endpoint AI di Back-end (Express), dipanggil oleh Front-end

Prefix: `/api/v1/ai`.

### `POST /api/v1/ai/early-warning`
Body sama dengan request `predict-stock` di atas. Back-end memanggil AI Engine (timeout 3 detik, fallback rumus jika gagal), lalu memanggil Groq jika `trigger_genai_recommendation` bernilai `true`.

Response `200`:
```json
{
  "success": true,
  "data": {
    "prediction": { "...": "response predict-stock" },
    "recommendation": {
      "source": "groq-api",
      "recommendation": "Baso Aci Ayam tinggal sedikit, Kak. Bagaimana kalau coba Baso Rangu Komplit yang sama gurihnya?",
      "isFallback": false
    }
  }
}
```
`recommendation` bernilai `null` jika status `SAFE`. Jika Groq gagal atau kuota habis, `source` bernilai `static-fallback` dan `isFallback` bernilai `true`.

### `POST /api/v1/ai/daily-summary`
Request:
```json
{
  "tanggal": "2026-12-07",
  "ringkasanStok": [
    { "bahan": "baso_aci_ayam", "stok_awal": 1000, "terpakai": 960, "sisa_stok": 40, "status": "WARNING" }
  ]
}
```
Response `200`: `{ "success": true, "data": { "source": "groq-api", "summary": "...", "isFallback": false } }`.

### `POST /api/v1/ai/chat`
Request: `{ "pertanyaan": "bahan apa yang hampir habis?" }` (2 sampai 500 karakter). Back-end mengambil stok semua bahan dan status peringatannya dari database, lalu meneruskan ke `POST /api/v1/chat` di AI Engine (timeout 15 detik).
Response `200`: `{ "success": true, "data": <response /api/v1/chat> }`. Jika AI Engine tidak bisa dihubungi, `data.is_fallback` bernilai `true` dengan jawaban yang meminta pengguna mencoba lagi.

Error `400` (validasi Joi): `{ "success": false, "message": "Input tidak valid", "errors": ["..."] }`.

---

## 3. Endpoint pesanan dan stok (Full-Stack)

Base URL: `/api/v1`. Respons sukses `{ "success": true, "data": ... }`.
Respons error rute FS: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`.

### Login dan peran
| Method | Rute | Keterangan |
|---|---|---|
| POST | `/auth/login` | `{ "username": "kasir", "password": "..." }` → `{ token, user: { id, username, name, role } }`. Salah = 401 `INVALID_LOGIN` |
| GET | `/auth/me` | Data akun dari token |

Semua rute di bagian 3 (kecuali `/auth/login`) wajib header `Authorization: Bearer <token>`.
Token berlaku `AUTH_TOKEN_HOURS` jam (bawaan 12). Peran: `kasir`, `dapur`, `pemilik`.
Kolom **Peran** di tabel bawah: *semua* = peran apa pun yang sudah login.
Rute AI (`/api/v1/ai/...`, bagian 2) dan semua rute FastAPI (bagian 1) **tidak** memakai login.

### Pesanan
| Method | Rute | Peran | Keterangan |
|---|---|---|---|
| GET | `/orders` | semua | Pesanan hari ini (WIB), ditambah pesanan kemarin yang masih `new`/`processing` |
| POST | `/orders` | kasir, pemilik | Buat pesanan. 201 baru, 200 jika `requestId` sudah ada (`duplicate: true`) |
| PATCH | `/orders/:id/status` | dapur, pemilik | `{ "status": "processing" \| "completed" \| "cancelled" }` |
| PATCH | `/orders/:id/picked-up` | kasir, pemilik | Tandai sudah diambil (hanya jika `completed`) |

Body `POST /orders`:
```json
{ "requestId": "req-abc12345",
  "items": [ { "menuId": "M001", "qty": 2,
    "options": { "spice": "Pedas", "baso": ["Original", "Ayam"], "serve": "Bungkus" } } ] }
```
`requestId` 8–64 karakter `A-Za-z0-9_-`. `qty` bilangan bulat 1–100. Maksimal 50 baris.
Opsi per menu: `spice` (Pedas/Sedang/Tidak Pedas), `baso` (checklist Original/Ayam/Keju, khusus M001),
`temperature` (Panas/Es), `ice` (Es Normal/Es Sedikit, hanya jika Es), `serve` (Makan di Tempat/Bungkus).
Setiap item di respons berisi `menuId`, `name`, `price`, `qty`, `options`.

Status: `new → processing → completed`; `new/processing → cancelled`. Batal saat `new` mengembalikan stok.

### Stok dan menu
| Method | Rute | Peran | Keterangan |
|---|---|---|---|
| GET | `/menus` | semua | Menu + resep per porsi (`recipe: { "B01": 3 }`) |
| GET | `/stocks` | semua | Stok bahan (pcs) |
| PATCH | `/stocks/:id/adjust` | dapur, pemilik | `{ "delta": -5 }` koreksi manual, bilangan bulat bukan nol (ikut tercatat di riwayat) |
| POST | `/stocks/:id/restock` | pemilik | `{ "qty": 200, "note": "Belanja pagi" }` barang masuk. `qty` bulat 1–100000, `note` opsional ≤ 200 karakter. 201: `{ stock, movement }` |
| GET | `/stocks/shopping-list` | pemilik | Daftar belanja otomatis dari peringatan stok (lihat di bawah) |
| GET | `/stocks/movements` | pemilik | Riwayat restock/koreksi, terbaru dulu. Query opsional: `ingredientId`, `type` (`restock`\|`adjust`), `from`, `to` (YYYY-MM-DD, WIB), `limit` (1–500, bawaan 100) |
| GET | `/stocks/alerts` | semua | Peringatan stok (lihat di bawah) |
| GET | `/state` | semua | Gabungan stok, pesanan, peringatan |
| POST | `/demo/reset` | pemilik | Hanya demo (`ALLOW_DEMO_RESET=true`) |

Setiap item `/stocks/alerts`: `{ id, name, stock, ordersLeft, status, source, message, recommendation, recommendationSource }`.
`source`: `ai-model` (model FastAPI), `ai-fallback` (cadangan AE saat FastAPI gagal), atau `rule`
(bahan yang tidak dikenal model: Baso Rangu, Baso Urat, Pangsit).

Setiap item riwayat: `{ id, ingredientId, name, type, qty, stockBefore, stockAfter, note, createdAt }`.
`qty` adalah perubahan nyata (+ masuk, − keluar). Pemakaian dari pesanan tidak masuk riwayat ini (lihat laporan).

Daftar belanja `GET /stocks/shopping-list`: `{ generatedAt, items: [{ id, name, status, stock, ordersLeft, target, buyQty, source }] }`.
Hanya bahan berstatus `OUT_OF_STOCK`/`CRITICAL`/`WARNING` dari `/stocks/alerts` (model AE, fallback, atau aturan),
urut dari paling mendesak. `buyQty = target − stock`, dengan `target` = stok awal bahan (`initialStock`).

### Laporan penjualan (pemilik)
Hanya peran `pemilik` (kasir/dapur mendapat 403). `GET /reports/sales?period=daily&date=2026-12-16` atau `?period=monthly&month=2026-12`.
Tanpa `date`/`month` = hari/bulan ini (WIB). `date` hanya untuk `daily`, `month` hanya untuk `monthly`.
Pesanan `cancelled` tidak dihitung. Omzet memakai `order_items.unit_price` (harga saat pesanan dibuat).
```json
{ "period": "daily", "start": "2026-12-16", "end": "2026-12-16",
  "summary": { "orders": 3, "completedOrders": 1, "cancelledOrders": 1, "itemsSold": 7, "revenue": 122000, "averageOrderValue": 40667 },
  "breakdown": [ { "key": 0, "orders": 0, "revenue": 0 } ],
  "topMenus": [ { "menuId": "M002", "name": "Baso Rangu Komplit", "qty": 3, "revenue": 51000 } ],
  "categories": [ { "category": "Menu Utama", "qty": 7, "revenue": 122000 } ],
  "ingredients": [ { "id": "B07", "name": "Baso Rangu", "used": 15, "restocked": 120 } ] }
```
`breakdown`: harian = 24 baris per jam (`key` 0–23), bulanan = satu baris per tanggal (`key` YYYY-MM-DD).

### Integrasi Early Warning (dikerjakan back-end, bukan front-end)
Setelah transaksi pesanan di-commit (juga setelah batal, koreksi stok, dan restock), back-end menghitung fitur untuk
setiap bahan utama yang terpakai, memanggil `POST /api/v1/predict-stock` (timeout 3 detik, fallback AE),
lalu memanggil Groq jika `trigger_genai_recommendation` bernilai `true` dan status berubah.
Saran AI generatif disimpan di tabel `ai_recommendations`. Kode: `backend/src/services/aiFeatures.js` dan
`backend/src/services/earlyWarningService.js`.

| Fitur | Cara back-end menghitung |
|---|---|
| `rata_rata_pemakaian_per_pesanan` | Maks. 30 pesanan terakhir (termasuk pesanan baru, tanpa yang dibatalkan). pcs bahan per pesanan, pesanan tanpa bahan = 0, dibagi jumlah pesanan yang ada (n ≤ 30). Hasil: `max(0.7 × jendela + 0.3 × RATA_GLOBAL[bahan], 0.05)`; tanpa pesanan memakai `RATA_GLOBAL` |
| `pemakaian_1_jam_terakhir` / `pesanan_1_jam_terakhir` | Pesanan 60 menit terakhir (termasuk pesanan baru, tanpa yang dibatalkan) |
| `jam` / `is_weekend` | Waktu kedai (WIB) |

### Real-time (Socket.IO)
Klien wajib mengirim token login saat menyambung: `io(URL, { auth: { token } })`. Tanpa token yang sah,
sambungan ditolak dengan `connect_error` bermesej `UNAUTHORIZED`.
Event `state:update` dikirim ke semua klien yang sudah login saat tersambung dan setiap ada perubahan:
`{ stocks: [{id,name,initialStock,stock}], orders: [...], alerts: [...], serverTime }`.

### Kode error
| HTTP | code | Arti |
|---|---|---|
| 401 | UNAUTHORIZED | Belum login, token palsu, atau token kedaluwarsa |
| 401 | INVALID_LOGIN | Username atau password salah |
| 403 | FORBIDDEN | Peran akun tidak boleh memakai rute ini |
| 403 | RESET_DISABLED | Reset demo dimatikan |
| 404 | ORDER_NOT_FOUND, INGREDIENT_NOT_FOUND | Tidak ditemukan |
| 409 | STOCK_INSUFFICIENT | Stok kurang (`details`: ingredientId, needed, available) |
| 409 | STATUS_CONFLICT, NOT_COMPLETED | Perpindahan status tidak boleh |
| 422 | VALIDATION_ERROR, UNKNOWN_MENU, INVALID_OPTIONS | Input tidak valid |
| 500 | INTERNAL | Kesalahan server |
