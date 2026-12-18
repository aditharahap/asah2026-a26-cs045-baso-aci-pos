# Back-end Baso Aci Classic (A26-CS045)

Express + Joi + Socket.IO + PostgreSQL (Supabase/Neon/Render). Semua rute di bawah `/api/v1`.
Rute AI (`/api/v1/ai/...`, `fastApiClient.js`, `genAiService.js`) milik tim AE.

## Menjalankan
Tanpa memasang PostgreSQL (database lokal otomatis di `.pgdata/`, port default `5434`; ubah `LOCAL_DB_PORT` di `.env` jika port itu bentrok):
```bash
cp .env.example .env      # isi FASTAPI_URL dan GROQ_API_KEY jika ada; DATABASE_URL diabaikan
npm install
npm run dev:local         # http://localhost:5000
```
Dengan database sendiri (Supabase/Neon):
```bash
cp .env.example .env      # isi DATABASE_URL (dan DATABASE_SSL=true)
npm install
npm run migrate           # buat tabel + samakan katalog menu/resep (stok yang ada tidak diubah)
npm run dev               # http://localhost:5000
```
`npm test` menjalankan 42 tes dengan PostgreSQL sementara dan fallback AI (tidak perlu database, FastAPI, atau API key).

**Pengguna Mac:** port 5000 dipakai AirPlay Receiver. Isi `PORT=5001` di `.env` (dan
`VITE_API_BASE_URL=http://localhost:5001/api/v1` di front-end), atau matikan AirPlay Receiver di System Settings.
Server juga menjalankan migrasi saat `npm start`. Deploy (Neon + Render + Vercel): ikuti [DEPLOY.md](../DEPLOY.md); konfigurasi Render ada di `render.yaml`.

## Yang sudah ada
- Pesanan dari kasir disimpan dan disiarkan ke semua layar lewat Socket.IO (event `state:update`).
- Stok bahan dipotong otomatis sesuai resep dalam satu transaksi database. Pesanan ditolak (409) bila stok kurang.
- `requestId` membuat pesanan idempoten: kirim ulang tidak memotong stok dua kali.
- Batal saat status `new` mengembalikan stok; batal saat `processing` tidak.
- Validasi Joi: pesanan kosong, jumlah nol/negatif/desimal, field asing, menu tidak dikenal, pilihan tidak sesuai.
- Pilihan per item (pedas, panas/es, penyajian) dan checklist isi Baso Aci Komplit (8 pcs dibagi rata).

- Early Warning: setelah pesanan di-commit, back-end menghitung fitur (`src/services/aiFeatures.js`, rumus dari AE),
  memanggil FastAPI, lalu Groq (AI generatif) saat stok menipis (`src/services/earlyWarningService.js`). Gagal = fallback AE,
  kasir tidak ikut menunggu. Saran AI generatif disimpan di tabel `ai_recommendations`. Detail di `API_CONTRACT.md` bagian 3.
- Restock dan riwayat stok: `POST /stocks/:id/restock` menambah stok dan mencatatnya di tabel `stock_movements`
  (koreksi manual `PATCH /stocks/:id/adjust` juga ikut tercatat sebagai `adjust`). Riwayat di `GET /stocks/movements`.
- Laporan penjualan pemilik: `GET /reports/sales` (harian per jam, bulanan per tanggal, menu terlaris, kategori,
  bahan terpakai vs restock). Harga disimpan di `order_items.unit_price` saat pesanan dibuat; pesanan lama diisi
  harga menu saat migrasi.
- Daftar belanja otomatis: `GET /stocks/shopping-list` dari peringatan stok Early Warning (bahan Habis/Kritis/Menipis,
  saran beli = isi kembali sampai stok awal). Logika murni di `src/domain/shopping.js` (salinannya di front-end).

- Login berbasis peran: `POST /auth/login` memberi token (berlaku 12 jam). Kasir hanya pesanan dan ambil pesanan,
  dapur hanya status pesanan dan koreksi stok, pemilik semua (termasuk laporan omzet, restock, riwayat, daftar belanja).
  Socket.IO juga menolak layar yang belum login. Rute `/ai/...` milik AE tidak memakai login. Detail di `API_CONTRACT.md` bagian 3.

## Akun login
Akun awal dibuat otomatis saat migrasi/start jika belum ada (password disimpan sebagai hash scrypt di tabel `users`):

| Username | Peran | Password awal |
|---|---|---|
| `pemilik` | pemilik | `pemilik123` (atau isi `SEED_PASSWORD_PEMILIK` di `.env` sebelum start pertama) |
| `kasir` | kasir | `kasir123` (atau `SEED_PASSWORD_KASIR`) |
| `dapur` | dapur | `dapur123` (atau `SEED_PASSWORD_DAPUR`) |

**Ganti password sebelum dipakai sungguhan** (minimal 8 karakter):
```bash
npm run set-password -- pemilik PasswordBaruPemilik    # database dari DATABASE_URL (.env), mis. Supabase/Neon
npm run set-password:local -- kasir PasswordBaruKasir  # database lokal; biarkan npm run dev:local tetap menyala
```
Isi `AUTH_SECRET` di `.env` (dan di Render) dengan teks acak panjang, misalnya hasil
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Tanpa `AUTH_SECRET`,
server memakai kunci pengembangan (di `NODE_ENV=production` server menolak start). Mengganti `AUTH_SECRET`
membuat semua perangkat harus login ulang.

## Belum ada
- Ringkasan stok harian AI generatif belum dipanggil otomatis dari data harian (endpoint `/ai/daily-summary` sudah ada).
- Batas percobaan login (rate limit) dan menu ganti password di aplikasi. `POST /demo/reset` hanya aktif jika
  `ALLOW_DEMO_RESET=true` dan hanya untuk pemilik; matikan di produksi.

## Menambah resep menu lain
Isi `src/domain/extraRecipes.js` (sama dengan file di front-end), lalu jalankan ulang `npm run migrate`
atau restart server. Stok bahan baru dimulai dari `initialStock`; stok bahan lama tidak berubah.

## Catatan
`src/domain/` (katalog, pilihan, resep) adalah salinan dari front-end. Jika diubah di satu sisi, ubah juga sisi lain.
Rencana: front-end mengambil daftar pilihan dari API agar tidak ganda.
