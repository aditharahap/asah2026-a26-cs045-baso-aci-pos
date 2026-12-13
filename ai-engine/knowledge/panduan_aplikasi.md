# Panduan Aplikasi Kasir-Dapur Baso Aci Classic

## Halaman aplikasi
Aplikasi punya dua halaman yang dibuka dari menu atas: halaman Kasir untuk mencatat pesanan dan halaman Dapur untuk memproses pesanan serta mengoreksi stok. Kedua halaman tersambung secara real-time, jadi pesanan yang dikirim kasir langsung muncul di layar dapur tanpa perlu memuat ulang halaman.

## Cara membuat pesanan di halaman Kasir
Cari menu lewat kolom "Cari nama menu" atau pilih kategori. Ketuk kartu menu, pilih opsinya (tingkat pedas, isi baso aci, panas atau es, takaran es, makan di tempat atau bungkus), lalu menu masuk ke daftar Pesanan Baru. Jumlah porsi bisa diubah dengan tombol tambah dan kurang, dan pilihan bisa diganti lewat tombol "Ubah pilihan". Setelah lengkap, tekan tombol kirim agar pesanan terkirim ke dapur.

## Opsi isi Baso Aci Komplit
Satu porsi Baso Aci Komplit berisi 8 pcs baso aci. Kasir bisa mencentang varian Original, Ayam, dan Keju (minimal satu). Jumlah 8 pcs dibagi rata ke varian yang dicentang, dan sisanya diberikan berurutan. Stok bahan dipotong sesuai varian yang dipilih.

## Menu tidak tersedia atau menggelap
Kartu menu di halaman Kasir otomatis ditandai tidak tersedia (menggelap) jika stok salah satu bahannya tidak cukup untuk satu porsi. Kasir juga tidak bisa menambah jumlah porsi melebihi stok bahan yang tersisa. Ini mencegah pelanggan membayar menu yang ternyata bahannya sudah habis.

## Status pesanan di dapur
Pesanan baru muncul di halaman Dapur bagian Pesanan Masuk. Staf dapur menekan tombol "MULAI MASAK" saat mulai memasak, lalu "SELESAI" saat pesanan siap. Status ini langsung terlihat di halaman Kasir bagian "Status di dapur". Pesanan yang selesai muncul di bagian "Siap Diambil", dan kasir mengetuknya setelah pesanan diambil pelanggan.

## Membatalkan pesanan
Pesanan bisa dibatalkan dari halaman Dapur dengan tombol "Batalkan" lalu konfirmasi. Jika pesanan dibatalkan sebelum mulai dimasak (status baru), stok bahannya dikembalikan otomatis. Pesanan yang dibatalkan tidak dihitung dalam perkiraan pemakaian bahan.

## Koreksi stok bahan
Di halaman Dapur ada bagian "Koreksi Stok Bahan". Isi jumlah lalu tekan tombol tambah untuk menambah stok (misalnya setelah restock dari pasar) atau tombol kurang untuk mengurangi stok (misalnya bahan rusak). Setelah stok dikoreksi, peringatan stok dihitung ulang otomatis.

## Arti status peringatan stok
Peringatan stok memakai empat status. SAFE berarti stok aman, cukup untuk lebih dari 5 pesanan lagi. WARNING berarti stok menipis, cukup untuk 3 sampai 5 pesanan lagi. CRITICAL berarti stok kritis, hanya cukup untuk 0 sampai 2 pesanan lagi. OUT_OF_STOCK berarti stok habis (0 pcs) dan menu terkait dinonaktifkan.

## Cara kerja peringatan dini stok
Setiap kali pesanan masuk, dibatalkan, atau stok dikoreksi, sistem menghitung ulang perkiraan berapa pesanan lagi sebelum tiap bahan utama habis. Untuk Baso Aci Original, Ayam, Keju, Cuangki Lidah, Cuangki Tahu, dan Tiktuk Cikur, perkiraan dibuat oleh model machine learning (Extra Trees) berdasarkan sisa stok, pemakaian satu jam terakhir, rata-rata pemakaian 30 pesanan terakhir, jam, dan hari. Untuk Baso Rangu, Baso Urat, dan Pangsit dipakai hitungan sederhana sisa stok dibagi rata-rata pemakaian. Jika layanan model tidak bisa dihubungi, sistem otomatis memakai hitungan cadangan sehingga kasir tidak ikut menunggu.

## Saran menu pengganti dari AI
Saat sebuah bahan berstatus WARNING, CRITICAL, atau OUT_OF_STOCK, AI generatif (Groq) membuat satu kalimat saran menu pengganti yang bisa langsung dibacakan kasir ke pelanggan, misalnya menawarkan Baso Rangu Komplit saat Baso Aci Ayam menipis. Jika layanan AI sedang sibuk atau kuotanya habis, aplikasi menampilkan saran standar yang sudah disiapkan.

## Reset data demo
Tombol "Reset data demo" di halaman Dapur menghapus semua pesanan dan mengembalikan stok ke stok awal. Tombol ini hanya untuk demonstrasi dan sebaiknya dimatikan saat aplikasi dipakai untuk operasional sungguhan.

## Tentang chatbot asisten
Chatbot ini membantu pemilik dan kasir menanyakan sisa stok, menu dan harga, resep bahan per menu, temuan penjualan dari data simulasi, dan cara memakai aplikasi. Chatbot tidak menjawab pertanyaan di luar urusan kedai, tidak bisa membuat atau membatalkan pesanan, dan tidak bisa mengubah stok.
