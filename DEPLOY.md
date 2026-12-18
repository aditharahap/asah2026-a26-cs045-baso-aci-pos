# Panduan Deploy Baso Aci (Free Tier)

Panduan ini untuk tim FS yang belum pernah deploy. Ikuti urutannya dari atas ke bawah.
Semua perintah dijalankan sendiri di terminal laptop. **Jangan pernah menulis nilai rahasia
(password, connection string, API key) di file yang di-commit, di grup chat, atau di README.**

## Gambaran

| Bagian | Layanan | Alamat (contoh) | Diatur oleh |
| --- | --- | --- | --- |
| Database PostgreSQL | Neon | (connection string rahasia) | dashboard Neon |
| Back-end Express + Socket.IO | Render (Web Service) | `https://baso-aci-backend.onrender.com` | `render.yaml` |
| Front-end React + Vite | Vercel | `https://baso-aci.vercel.app` | `frontend/vercel.json` |
| AI engine FastAPI (tim AE) | Render | `https://baso-aci-ai-engine.onrender.com` | sudah online, jangan diubah |
| Dasbor Streamlit (tim DS) | Streamlit Cloud | `https://baso-aci-dashboard.streamlit.app` | sudah online, jangan diubah |

Urutan kerja: **Neon → Render → Vercel → perbarui CORS di Render → ganti password → cek.**

Alamat Render dan Vercel di atas hanya contoh. Jika nama sudah dipakai orang lain, layanan
memberi akhiran acak (mis. `baso-aci-backend-x7k2.onrender.com`). Selalu salin alamat asli dari dashboard.

### Yang perlu diketahui tentang free tier

- **Render free tidur setelah 15 menit tanpa akses.** Akses pertama setelah tidur butuh sekitar 1 menit.
  Selama itu front-end bisa menampilkan "Server terlalu lama menjawab" atau "Terputus, mencoba menyambung ulang…".
  Tunggu sebentar lalu muat ulang. Sebelum UAT atau demo, buka `https://<alamat-render>/health` dan
  `https://baso-aci-ai-engine.onrender.com/docs` 1 sampai 2 menit sebelumnya agar keduanya sudah bangun.
- **AI engine juga bisa sedang tidur.** Back-end hanya menunggu FastAPI 3 detik; jika belum bangun, back-end
  memakai fallback berbasis aturan (pesan diawali "[Mode Cadangan]"). Ini normal, bukan error.
- **Neon free mematikan database saat tidak dipakai** dan menyalakannya lagi otomatis dalam beberapa detik.
  Back-end sudah dibuat tahan terhadap koneksi yang diputus Neon.
- **Render free tidak punya Shell.** Ganti password dilakukan dari laptop (langkah 5).

---

## 0. Persiapan

1. Akun GitHub yang punya akses ke repo tim.
2. Node.js 20 atau lebih baru di laptop (`node -v`).
3. Kode yang akan di-deploy sudah ada di GitHub. Fitur login (PR #24) dan tema (PR #25) **harus ikut**,
   karena back-end sekarang menolak layar yang belum login.
   - **Pilihan utama:** merge PR #24, #25, lalu PR konfigurasi deploy ini ke `main`, kemudian deploy dari `main`.
   - **Jika belum sempat merge sebelum tanggal deploy:** deploy dari branch `feat/deploy-config`
     (sudah berisi login + tema + konfigurasi ini). Pilih branch itu di Render (langkah 2) dan di Vercel
     (Settings → Environments → Production → Branch Tracking) lalu kembalikan ke `main` setelah merge.
4. Pastikan tes lulus di laptop sebelum deploy:
   ```bash
   cd backend && npm install && npm test
   cd ../frontend && npm install && npm test && npm run build
   ```

---

## 1. Database di Neon

1. Buka https://neon.com lalu **Sign up** (paling mudah pakai akun GitHub).
2. **Create project**:
   - Project name: `baso-aci`
   - Postgres version: biarkan bawaan
   - Region: **AWS Asia Pacific (Singapore)**, supaya dekat dengan Render Singapore
   - Database name: `baso_aci` (atau biarkan `neondb`, sama saja)
3. Setelah project jadi, klik **Connect** (di halaman Dashboard project).
   - Pastikan **Connection pooling** menyala (alamat host mengandung `-pooler`).
   - Salin connection string. Bentuknya:
     `postgresql://<user>:<password>@<host>-pooler.<region>.aws.neon.tech/<database>?sslmode=require&channel_binding=require`
4. Ubah `sslmode=require` menjadi `sslmode=verify-full` (sama amannya, hanya menghilangkan peringatan
   "SECURITY WARNING" dari library `pg`). Simpan string ini di password manager atau catatan pribadi,
   **bukan** di repo atau grup chat. Ini nilai `DATABASE_URL`.

Tabel tidak perlu dibuat manual. Back-end menjalankan migrasi sendiri setiap kali start (lihat langkah 4).

---

## 2. Back-end di Render

1. Buka https://render.com lalu **Get Started** dan login dengan GitHub.
   Jika diminta, izinkan Render membaca repo tim (Configure GitHub App → pilih repo tersebut).
2. Klik **New +** → **Blueprint**.
3. Pilih repo tim. Render membaca `render.yaml` di root repo. Isi:
   - **Blueprint Name:** `baso-aci`
   - **Branch:** `main` (atau `feat/deploy-config`, lihat langkah 0)
4. Render menampilkan service `baso-aci-backend` dan meminta nilai variabel yang bertanda rahasia.
   Isi seperti tabel di bawah (nilai ditulis langsung di form Render, tidak di file mana pun):

   | Variabel | Isi |
   | --- | --- |
   | `DATABASE_URL` | connection string Neon dari langkah 1 |
   | `GROQ_API_KEY` | API key Groq tim AE (minta ke AE lewat jalur pribadi, sama dengan yang dipakai AI engine) |
   | `CORS_ORIGIN` | alamat Vercel yang direncanakan, mis. `https://baso-aci.vercel.app` (akan dicek lagi di langkah 4) |
   | `SEED_PASSWORD_PEMILIK` | password awal akun `pemilik`, minimal 8 karakter, buat sendiri |
   | `SEED_PASSWORD_KASIR` | password awal akun `kasir` |
   | `SEED_PASSWORD_DAPUR` | password awal akun `dapur` |

   Variabel lain sudah diisi otomatis dari `render.yaml`:

   | Variabel | Nilai | Keterangan |
   | --- | --- | --- |
   | `NODE_ENV` | `production` | back-end menolak start jika `AUTH_SECRET` kosong |
   | `NODE_VERSION` | `22` | versi Node di Render |
   | `AUTH_SECRET` | dibuat acak oleh Render | kunci tanda tangan token login. Jangan diganti setelah dipakai, semua orang akan ter-logout |
   | `DATABASE_SSL` | `true` | wajib untuk Neon |
   | `ALLOW_DEMO_RESET` | `false` | tombol reset data demo dimatikan di produksi |
   | `AUTH_TOKEN_HOURS` | `12` | lama sesi login (jam) |
   | `FASTAPI_URL` | `https://baso-aci-ai-engine.onrender.com` | AI engine tim AE |
   | `GROQ_MODEL` | `openai/gpt-oss-20b` | model untuk rekomendasi dan ringkasan |

   > Password `SEED_PASSWORD_*` hanya dipakai saat akun **pertama kali** dibuat. Jika dikosongkan, akun dibuat
   > dengan password bawaan `pemilik123` / `kasir123` / `dapur123` yang diketahui semua orang. Jadi isi ketiganya.

5. Klik **Apply**. Render memasang dependency (`npm ci --omit=dev`) lalu menjalankan `npm start`.
6. Buka service `baso-aci-backend` → tab **Logs**. Deploy berhasil jika muncul baris
   `Back-end berjalan di http://localhost:10000` (port dari Render) dan status di atas menjadi **Live**.
7. Salin alamat service di bagian atas halaman, mis. `https://baso-aci-backend.onrender.com`.
   Buka `https://<alamat-render>/health` di browser. Harus muncul `{"status":"ok"}`.

Setelah ini, setiap push ke branch yang dipilih otomatis di-deploy ulang.

---

## 3. Front-end di Vercel

1. Buka https://vercel.com lalu **Sign Up** dengan GitHub (pilih paket Hobby).
2. **Add New…** → **Project** → pilih repo tim → **Import**.
3. Atur:
   - **Project Name:** `baso-aci` (menentukan alamat `baso-aci.vercel.app`; jika dipakai orang, pilih nama lain
     dan ingat untuk menyesuaikan `CORS_ORIGIN`)
   - **Root Directory:** klik **Edit** → pilih folder `frontend`
   - **Framework Preset:** Vite (terdeteksi otomatis; build dan output sudah diatur di `frontend/vercel.json`)
4. Buka **Environment Variables** dan tambahkan:

   | Variabel | Isi |
   | --- | --- |
   | `VITE_API_BASE_URL` | `https://<alamat-render>/api/v1` (pakai `https`, tanpa `/` di akhir) |
   | `VITE_DASHBOARD_URL` | `https://baso-aci-dashboard.streamlit.app` |

   Kedua nilai ini **bukan rahasia**: variabel `VITE_` ikut masuk ke JavaScript yang dikirim ke browser.
   Karena itu jangan pernah menaruh API key atau password di variabel berawalan `VITE_`.
5. Klik **Deploy**. Setelah selesai, salin alamat produksi dari halaman project (mis. `https://baso-aci.vercel.app`).

> Variabel `VITE_` dibaca saat build. Jika nanti nilainya diubah, buka tab **Deployments** → deployment teratas →
> menu **⋯** → **Redeploy** agar perubahan ikut terpakai.

Aplikasi memakai routing `#/` (mis. `/#/dapur`), jadi tidak perlu aturan rewrite tambahan di Vercel.

---

## 4. Samakan CORS di Render

Back-end hanya menerima panggilan API dan Socket.IO dari alamat di `CORS_ORIGIN`.

1. Di Render → `baso-aci-backend` → **Environment**.
2. Ubah `CORS_ORIGIN` menjadi alamat Vercel yang asli dari langkah 3, tanpa `/` di akhir.
   Beberapa alamat dipisah koma. Contoh:
   ```
   https://baso-aci.vercel.app
   ```
   Jika ingin URL preview Vercel (dibuat untuk tiap PR) juga bisa memakai back-end produksi, tambahkan pola
   dengan `*`, mis. `https://baso-aci.vercel.app,https://baso-aci-*.vercel.app`. Untuk UAT cukup alamat produksi.
3. Klik **Save, rebuild, and deploy** (atau **Save and deploy**). Tunggu status kembali **Live**.

### Migrasi dan data awal

Tidak ada langkah manual. Setiap kali back-end start, `npm start` menjalankan migrasi (`backend/src/db/migrate.js`):
membuat tabel jika belum ada, menyamakan daftar menu, bahan, dan resep dengan `backend/src/domain/catalog.js`,
memberi stok awal hanya untuk bahan baru, dan membuat akun `pemilik`, `kasir`, `dapur` jika belum ada.
Stok yang sudah berjalan dan password yang sudah diganti **tidak** ditimpa.

Untuk memeriksa isi database, buka Neon → project → **SQL Editor** lalu jalankan:
```sql
SELECT username, role FROM users;      -- harus ada pemilik, kasir, dapur
SELECT count(*) FROM menus;            -- jumlah menu sesuai katalog
SELECT id, name, stock FROM ingredients ORDER BY id;
```

---

## 5. Ganti password akun awal

Lakukan ini setelah deploy pertama, dan setiap kali password perlu diganti (mis. setelah UAT dengan pemilik).
Render free tidak punya Shell, jadi perintah dijalankan dari laptop dengan menunjuk ke database Neon.

1. Di laptop, buka `backend/.env` (file ini tidak ikut ke Git). Catat dulu nilai `DATABASE_URL` dan
   `DATABASE_SSL` yang lama agar bisa dikembalikan.
2. Sementara ganti menjadi:
   ```
   DATABASE_URL=<connection string Neon>
   DATABASE_SSL=true
   ```
3. Jalankan dari folder `backend` (password minimal 8 karakter):
   ```bash
   npm run set-password -- pemilik <password-baru-pemilik>
   npm run set-password -- kasir <password-baru-kasir>
   npm run set-password -- dapur <password-baru-dapur>
   ```
   Berhasil jika muncul `Password "pemilik" berhasil diganti.` (dan seterusnya).
4. **Kembalikan** `DATABASE_URL` dan `DATABASE_SSL` di `backend/.env` ke nilai lokal, supaya `npm test`
   dan pengembangan lokal tidak menyentuh database produksi.
5. Berikan password ke pemilik (Ibu Intan) secara langsung atau lewat pesan pribadi, bukan di grup.

Mengganti password tidak memutus sesi yang sedang login. Sesi lama berakhir sendiri setelah 12 jam.

---

## 6. Cek bahwa deploy berhasil

Lakukan berurutan. Centang semuanya sebelum UAT.

- [ ] `https://<alamat-render>/health` menampilkan `{"status":"ok"}`.
- [ ] Alamat Vercel terbuka dan menampilkan halaman **login** (bukan tulisan "Mode demo").
      Jika ada tulisan "Mode demo", berarti `VITE_API_BASE_URL` kosong: isi lalu Redeploy.
- [ ] Login sebagai `pemilik`, `kasir`, dan `dapur` berhasil dengan password baru;
      password bawaan (`kasir123` dan lainnya) **ditolak**.
- [ ] Di pojok atas tertulis **Terhubung ke server** (Socket.IO tersambung lewat Render).
- [ ] Buka layar kasir di satu perangkat dan layar dapur di perangkat lain (atau dua jendela browser,
      satu jendela biasa dan satu jendela samaran/incognito). Buat pesanan di kasir:
      pesanan muncul di dapur **tanpa refresh**.
- [ ] Stok bahan berkurang sesuai resep setelah pesanan dibuat, dan tetap sama setelah halaman dimuat ulang
      (artinya tersimpan di Neon).
- [ ] Ubah status pesanan di dapur: status ikut berubah di kasir.
- [ ] Peringatan stok (Early Warning) muncul ketika stok menipis. Pesan "[Mode Cadangan]" boleh muncul jika
      AI engine sedang tidur.
- [ ] Rekomendasi menu alternatif dan ringkasan stok harian (Groq) tampil, atau fallback aman jika AI tidak tersedia.
- [ ] Menu **Dasbor** (akun pemilik) menampilkan dasbor Streamlit tim DS.
- [ ] Di browser tekan F12 → tab **Console**: tidak ada error merah bertuliskan `CORS`.

---

## 7. Masalah yang sering terjadi

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| Deploy Render gagal dengan `AUTH_SECRET belum diisi` | `AUTH_SECRET` terhapus | Render → Environment → tambah `AUTH_SECRET`, klik **Generate**, simpan |
| Log Render: `DATABASE_URL belum diisi` | variabel kosong | isi `DATABASE_URL` dengan string Neon |
| Log Render: `password authentication failed` | password di connection string salah / sudah di-reset di Neon | salin ulang dari Neon → Connect |
| Log Render menyebut `channel_binding` | library tidak mendukung parameter itu | hapus `&channel_binding=require` dari `DATABASE_URL` |
| Console browser: `blocked by CORS policy` | `CORS_ORIGIN` tidak sama persis dengan alamat Vercel | samakan (pakai `https`, tanpa `/` di akhir), lalu deploy ulang Render |
| Console browser: `Mixed Content` | `VITE_API_BASE_URL` memakai `http://` | ganti ke `https://`, lalu Redeploy Vercel |
| Halaman menampilkan "Mode demo" | `VITE_API_BASE_URL` kosong saat build | isi, lalu Redeploy Vercel |
| "Server terlalu lama menjawab" / "Terputus, mencoba menyambung ulang…" | back-end Render sedang bangun dari tidur | tunggu sekitar 1 menit, muat ulang |
| Login selalu kembali ke halaman login | `AUTH_SECRET` berubah atau jam token habis | login ulang; jangan ubah `AUTH_SECRET` |
| Tombol reset data demo menolak | `ALLOW_DEMO_RESET=false` di produksi | memang disengaja; ubah ke `true` hanya untuk sesi demo lalu kembalikan |
| Perubahan `.env.example` tidak berpengaruh di server | file contoh tidak dibaca server | ubah variabel di dashboard Render / Vercel |

---

## Ringkasan file konfigurasi

- `render.yaml` (root repo): Blueprint Render untuk `backend/`, region Singapore, paket free,
  health check `/health`, daftar variabel lingkungan (nilai rahasia diisi di dashboard).
- `frontend/vercel.json`: preset Vite, build `npm run build`, output `dist`, cache panjang untuk file `assets/`.
- `backend/src/config/env.js`: `CORS_ORIGIN` dipakai bersama oleh Express dan Socket.IO, mendukung beberapa
  alamat dan pola `*` untuk URL preview Vercel.
- `backend/src/config/db.js`: koneksi yang diputus Neon saat idle tidak lagi mematikan back-end.
