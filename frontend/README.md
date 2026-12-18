# Front-end Baso Aci Classic POS (mode data tiruan)

Butuh Node.js 22.12 atau lebih baru.

    npm install
    npm run dev      # buka http://localhost:5173/#/kasir dan #/dapur di dua tab
    npm test         # tes aturan bisnis

## Batasan
- Data disimpan di browser (localStorage). Sinkron hanya antartab di browser yang sama.
- Belum tersambung ke back-end, model AI, atau AI generatif. `axiosClient` belum dipakai.
- Data dari file DUMMY tim DS (`src/data/catalog.js`), termasuk harga dan stok awal.
- Halaman Stok (`#/stok`, restock + riwayat) dan Laporan (`#/laporan`, `OwnerAnalyticsPage`) butuh back-end;
  di mode demo hanya tampil pemberitahuan. Daftar Belanja Otomatis di halaman Stok tetap tampil di mode demo
  (hitungan sederhana). Login belum ada.
- Menu Dasbor (`#/dasbor`) menyematkan dasbor Streamlit tim DS (`?embed=true`), dengan tombol "Buka di tab baru"
  sebagai cadangan. Alamatnya diatur lewat `VITE_DASHBOARD_URL` (bawaan: https://baso-aci-dashboard.streamlit.app) dan ditampilkan dengan tema terang (`embed_options=light_theme`).
- Panduan pengguna ada di menu Panduan (`#/panduan`) dan di `PANDUAN_PENGGUNA.md` (root repo).

## Pilihan per menu (`src/data/options.js`, daftar menu = USULAN)
- Makanan dan camilan: Pedas / Sedang / Tidak Pedas (wajib), Makan di Tempat / Bungkus.
- Topping: hanya penyajian.
- Minuman: tanpa pilihan pedas. Panas/Es dan takaran es sesuai jenis minuman.
- Penyajian dipilih per item; bawaan "Makan di Tempat".

## Asumsi sementara (perlu dikonfirmasi)
- Jenis minuman (panas/es, hanya es, air mineral tanpa pilihan es) ditentukan dari nama.
  Kopi Kapal Api / ABC / Oplet dianggap bisa panas atau es.
- Baso Aci Komplit: original 3, ayam 3, keju 2.
- Menu tanpa resep di data tidak melacak stok.
- Pesanan terlambat setelah 10 menit sejak dibuat.
- Stok dipotong saat pesanan dikirim; kembali hanya jika batal saat status "Baru".
- Pesanan ditolak jika stok kurang.
- Nomor pesanan mulai dari 1 setiap hari.
- Peringatan stok adalah hitungan sederhana: sisa stok / rata-rata pemakaian per pesanan
  yang memakai bahan itu. BUKAN model AI dan bukan rumus fitur milik tim AE.

## Menyambungkan ke back-end
Ganti `src/api/orderApi.js` dengan panggilan `axiosClient` dan Socket.IO. Halaman juga
mengimpor `data/catalog.js` serta fungsi `portionsLeft`/`stockAlerts` dari `data/logic.js`;
menu, sisa porsi, dan peringatan itu nantinya perlu diambil dari server.

## Baso Aci Komplit
Isi baso aci berupa checklist (Original, Ayam, Keju; minimal satu, bawaan semua). 8 pcs dibagi rata ke
varian yang dicentang; sisanya diberikan berurutan Original, Ayam, Keju. Semua dicentang = 3-3-2.
Ini ASUMSI tafsir "checklist": tanyakan ke pemilik apakah pembagiannya memang rata.

## Melacak stok menu lain
56 dari 73 menu belum punya resep. Isi `docs/template_resep_menu_lain.csv` dari pemilik kedai, lalu
pindahkan ke `src/data/extraRecipes.js`. Menu tanpa resep tetap bisa dipesan tanpa pemotongan stok.

## Menyambung ke back-end
Salin `.env.example` menjadi `.env` dan isi `VITE_API_BASE_URL` (misal `http://localhost:5000/api/v1`), lalu `npm run dev`.
Kosong = mode demo (data tiruan di browser). Perintah lewat Axios, pembaruan layar lewat Socket.IO.
Tanpa ubah halaman: hanya `src/api/orderApi.js` yang memilih mode.
