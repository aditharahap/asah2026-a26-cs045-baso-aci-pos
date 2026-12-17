# Front-end Baso Aci Classic POS

Butuh Node.js 22.12 atau lebih baru.

```bash
npm install
npm run dev      # http://localhost:5173/#/kasir atau #/dapur
npm test         # tes aturan bisnis
npm run build    # build produksi dengan Vite
```

## Mode aplikasi
- Jika `VITE_API_BASE_URL` kosong, aplikasi berjalan dalam **mode demo** dengan data tiruan di browser (`localStorage`). Mode demo bukan penyimpanan produksi dan tidak memanggil model AI.
- Jika `VITE_API_BASE_URL` diisi, pesanan dan stok memakai Express/PostgreSQL melalui Axios, sedangkan pembaruan kasir-dapur diterima lewat Socket.IO. Peringatan stok menampilkan apakah sumbernya model AI, fallback, atau hitungan aturan.
- Jika server belum dapat dihubungi, aplikasi menampilkan status koneksi dan tombol untuk mencoba lagi. Kegagalan pada aksi ditampilkan melalui notifikasi.
- Antarmuka kasir dan dapur responsif untuk layar ponsel. Login/otorisasi belum tersedia; gunakan hanya data demo sampai autentikasi produksi disiapkan.

## Batasan dan sumber data
- Mode demo menyimpan data di `localStorage` browser; sinkronisasi hanya antartab pada browser yang sama.
- Katalog, harga, dan stok awal berasal dari data contoh (`src/data/catalog.js`), bukan catatan operasional.
- Halaman Stok (`#/stok`, restock + riwayat) dan Laporan (`#/laporan`) memerlukan back-end untuk data operasional; login/otorisasi belum tersedia.

## Pilihan dan asumsi menu
- Makanan dan camilan: Pedas / Sedang / Tidak Pedas (wajib), serta Makan di Tempat / Bungkus.
- Topping hanya memiliki pilihan penyajian. Minuman memiliki pilihan suhu/es sesuai jenis minuman.
- Baso Aci Komplit menggunakan checklist Original, Ayam, Keju; minimal satu pilihan. Delapan pcs dibagi rata dan sisa diberikan berurutan Original, Ayam, Keju (semua dipilih = 3-3-2).
- Menu tanpa resep pada katalog belum mengurangi stok. Resep dan pilihan menu perlu dikonfirmasi pemilik usaha sebelum dipakai sebagai data operasional.
- Mode demo menyimpan data di browser; gunakan back-end dengan database untuk persistensi dan sinkronisasi antarperangkat.

## Menyambungkan ke back-end
Salin `.env.example` menjadi `.env` dan isi `VITE_API_BASE_URL` (misalnya `http://localhost:5000/api/v1`), lalu jalankan `npm run dev`. Atur URL AI Engine, database, dan kunci API hanya di back-end; jangan menaruh rahasia pada front-end atau variabel `VITE_*`.
