# Panduan Pemakaian Baso Aci Classic POS

Untuk pemilik, kasir, dan dapur Kedai Baso Aci Classic Cileungsi. Panduan yang sama ada di aplikasi, menu **Panduan** (`#/panduan`).

Buka **Kasir** dan **Dapur** di perangkat berbeda (misalnya HP kasir dan tablet dapur). Keduanya tersinkron otomatis.

## Masuk (login)
Setiap perangkat masuk dengan akun sesuai tugasnya:
- Akun **kasir** hanya membuka halaman Kasir (dan Panduan).
- Akun **dapur** hanya membuka halaman Dapur (dan Panduan).
- Akun **pemilik** membuka semua halaman: Kasir, Dapur, Stok, Laporan (omzet), dan Dasbor.

Tombol **Keluar** ada di kanan atas. Ganti password akun awal sebelum kedai memakai aplikasi (minta tim pengembang).

## Alur harian
1. **Buka kedai.** Buka menu **Stok**. Lihat *Daftar Belanja Otomatis*, belanja bahan yang disarankan, lalu catat restock saat barang datang.
2. **Melayani.** Kasir memasukkan pesanan di menu **Kasir**. Pesanan langsung muncul di layar **Dapur**, dan stok bahan berkurang otomatis sesuai resep.
3. **Memasak.** Dapur menekan **MULAI MASAK**, lalu **SELESAI**. Nomor pesanan pindah ke "Siap Diambil" di layar Kasir.
4. **Tutup kedai.** Pemilik membuka menu **Laporan** untuk melihat omzet, menu terlaris, dan bahan yang terpakai hari itu.

## Kasir: mencatat pesanan
1. Pilih kategori atau ketik nama menu, lalu ketuk kartu menu.
2. Atur pilihan (tingkat pedas, panas/es, makan di tempat/bungkus), lalu ketuk **Simpan**. Pilihan bisa diubah lewat "Ubah pilihan".
3. Atur jumlah dengan tombol − dan +. Tombol + mati jika bahan tidak cukup untuk satu porsi lagi.
4. Ketuk **Kirim ke Dapur**. Tunggu tanda hijau "Berhasil". Jika merah "Gagal", baca pesannya lalu kirim ulang. Pesanan tidak akan tercatat dua kali.
5. Saat pesanan selesai, nomornya muncul di **Siap Diambil**. Ketuk nomornya setelah pesanan diserahkan ke pembeli.

Catatan:
- Label "Sisa: 3" di kartu menu = sisa porsi yang masih bisa dibuat dari stok. "HABIS" = menu tidak bisa dipesan.
- Kotak "Peringatan stok" menunjukkan bahan yang menipis beserta saran menu pengganti dari AI.
- Tombol **Asisten Kedai** di pojok kanan bawah bisa ditanya soal menu, harga, atau cara memakai aplikasi.

## Dapur: memproses pesanan
1. Pesanan baru muncul otomatis, urut dari yang paling lama. Ketuk **MULAI MASAK** saat mulai dibuat.
2. Ketuk **✓ SELESAI** setelah pesanan siap. Kasir langsung melihatnya.
3. Kartu berwarna merah dan bertulisan TERLAMBAT jika pesanan menunggu lebih dari 10 menit.
4. **Batalkan** hanya jika pembeli membatalkan. Stok bahan kembali jika pesanan belum mulai dimasak.

Panel "Koreksi Stok Bahan" dipakai jika jumlah fisik berbeda dengan aplikasi (misalnya ada yang jatuh atau rusak).

## Stok: belanja dan restock
1. *Daftar Belanja Otomatis* berisi bahan berstatus Habis, Kritis, atau Menipis menurut prediksi Early Warning, beserta saran jumlah beli.
2. Ketuk **Salin daftar** atau **Kirim via WhatsApp** untuk mengirim daftar ke orang yang belanja.
3. Saat barang datang, ketuk **Restock** pada bahan itu (form terisi otomatis), periksa jumlahnya, lalu ketuk **Simpan Restock**.
4. Bisa juga mengisi form *Catat Restock* secara manual: pilih bahan, isi jumlah (pcs), dan catatan bila perlu.
5. Semua restock dan koreksi tercatat di *Riwayat Stok*, lengkap dengan waktu dan stok sebelum/sesudah.

Satuan stok adalah pcs. Saran beli = jumlah untuk mengisi kembali sampai stok awal.

## Laporan: memantau penjualan
1. Pilih **Harian** (per jam) atau **Bulanan** (per tanggal), lalu pilih tanggal atau bulannya.
2. Omzet = total harga semua pesanan yang tidak dibatalkan, memakai harga saat pesanan dibuat.
3. Arahkan kursor (atau ketuk lama) ke batang grafik untuk melihat angka per jam/tanggal.
4. Tabel *Bahan utama* membandingkan bahan yang terpakai dengan restock yang masuk pada periode yang sama.

## Arti tanda di layar
| Tanda | Arti |
|---|---|
| Kuning "Diproses" | Aplikasi sedang menyimpan. Tunggu sebentar. |
| Hijau "Berhasil" | Data sudah tersimpan di server. |
| Merah "Gagal" | Data belum tersimpan. Baca pesannya, perbaiki, lalu coba lagi. |
| "Terhubung ke server" | Semua layar tersinkron. Jika tertulis "Terputus", periksa internet; aplikasi menyambung ulang sendiri. |

## Jika ada masalah
- **Pesanan ditolak "Stok … kurang"?** Bahan tidak cukup. Catat restock jika barang sudah ada, atau koreksi stok jika jumlah di aplikasi salah.
- **Layar Dapur tidak berubah?** Periksa tulisan di pojok kanan atas. Jika "Terputus", tunggu atau muat ulang halaman. Pesanan yang sudah berhasil dikirim tidak hilang.
- **Tidak ada bunyi bel saat pesanan masuk?** Ketuk tombol "Aktifkan suara" (browser butuh satu ketukan setelah halaman dibuka) dan pastikan tombolnya bertuliskan "🔔 Suara aktif". Volume perangkat juga harus menyala.
- **Pindah halaman saat keranjang belum dikirim?** Aplikasi akan bertanya dulu. Isi keranjang tetap tersimpan dan muncul lagi saat kembali ke Kasir.
- **Angka laporan berbeda dengan catatan kasir?** Laporan tidak menghitung pesanan yang dibatalkan. Pastikan pesanan yang batal memang dibatalkan di layar Dapur.
