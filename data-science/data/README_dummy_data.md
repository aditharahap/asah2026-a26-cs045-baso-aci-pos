# Dataset Sintetis Transaksi – Kedai Baso Aci Classic Cileungsi

Tim Doa Mamah (A26-CS045) – Data Science

## Latar Belakang

Pihak UMKM (Ibu Intan) tidak memberikan izin akses terhadap data riwayat transaksi Moka POS dan data keuangan. Sesuai rencana cadangan pada Project Plan, saya membuat dataset sintetis menggunakan Python (Pandas) sebagai pengganti data transaksi. Dataset ini dipakai untuk EDA, dasbor Streamlit, dan pelatihan model Early Warning oleh tim AE.

**Dataset ini bukan data asli kedai.** Pola penjualan, jumlah pesanan, dan perilaku pelanggan adalah hasil simulasi berdasarkan asumsi tim.

## File

| File                                | Isi                                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| `../scripts/generate_dummy.py`    | Script pembuat dataset (seed tetap, hasil reproducible), menulis hasil ke folder ini              |
| `transaksi.csv`                   | 1 baris = 1 item menu dalam suatu pesanan. Item dalam satu pesanan memakai `order_id` yang sama |
| `stok_harian.csv`                 | Simulasi stok per hari per bahan, beserta kejadian restock dan stok habis                         |
| `ref_menu.csv`, `ref_bahan.csv` | Tabel referensi `menu_id` dan `bahan_id` (acuan ID untuk tim FS)                              |
| `kamus_data.md`                   | Kamus data: nama kolom, tipe, satuan, dan ID                                                      |

## Ringkasan Dataset

- Periode: 92 hari, sampai 10 November 2026
- Sekitar 5.070 pesanan dan sekitar 11.960 baris item, rata-rata sekitar 55 pesanan per hari
- Menu utama mendominasi pesanan makanan (sekitar 84%), sedangkan seblak, paket nasi, dan menu baru hanya sebagian kecil. Sekitar 86% pesanan menyertakan minuman
- Omset simulasi rata-rata sekitar Rp1,66 juta per hari (hanya sebagai pemeriksaan kewajaran, bukan omset asli kedai)
- Tidak ada nilai kosong

## Kolom `transaksi.csv`

`order_id`, `timestamp`, `tanggal`, `hari`, `is_weekend`, `jam`, `menu_id`, `menu`, `kategori`, `qty`, `harga_satuan`, `diskon`, `subtotal`, `channel`, `metode_bayar`, serta sembilan kolom pemakaian stok: `baso_aci_original_pcs`, `baso_aci_ayam_pcs`, `baso_aci_keju_pcs`, `cuangki_lidah_pcs`, `cuangki_tahu_pcs`, `tiktuk_cikur_pcs`, `baso_rangu_pcs`, `baso_urat_pcs`, `pangsit_pcs`.

Catatan: kolom pemakaian stok merupakan turunan dari resep, bukan kolom bawaan sistem POS.

Tidak semua item menu muncul di transaksi: menu utama dibuat dominan, dan hanya sebagian menu seblak, paket nasi, menu baru, serta camilan yang dipakai agar lebih realistis.

## Kolom `stok_harian.csv`

`tanggal`, `hari`, `is_weekend`, `bahan_id`, `bahan`, `satuan`, `stok_awal_hari`, `restock_masuk`, `pemakaian`, `stok_akhir_hari`, `stok_habis`, `kekurangan_pcs`.

## Sumber Data

### Dari UMKM (Ibu Intan)

- Daftar menu dan harga (termasuk promo gratis teh manis untuk Pecak Pindang dan Nasi Komplit Pindang Goreng)
- Takaran resep per porsi: Baso Aci 8 pcs, Cuangki Lidah 2 pcs, Cuangki Tahu 2 pcs, Tiktuk Cikur 1 pcs
- Stok awal: Cuangki Lidah 4.200 pcs (2 bal x 2.100), Cuangki Tahu 1.000 pcs (2 bal x 500)
- Stok awal Baso Aci 1.000 pcs (total, tanpa pembagian varian) dan Tiktuk Cikur 5 bal. Pada resep, pemilik menyebut varian Baso Aci keju, ayam, dan tetelan

### Dari referensi eksternal

- Jam operasional dan bentuk pola keramaian per jam dan per hari diambil dari Google Popular Times kedai ([informasi Google Maps tentang area ramai dan Popular Times](https://support.google.com/maps/answer/11323117?hl=en)). Grafik tersebut berskala relatif (bukan jumlah pengunjung sebenarnya) dan dibaca secara visual, sehingga bobot jam pada script merupakan perkiraan saya. Snapshot, tanggal observasi, dan URL kedai yang dipakai tidak dicatat pada dataset awal; jangan menganggap bobot ini sebagai pengukuran presisi.

### Asumsi tim (bukan fakta dari UMKM)

- Rata-rata sekitar 55 pesanan per hari, dengan variasi harian
- Stok Baso Aci pada dataset 1.000 pcs per varian (original/gajih, ayam, keju), sehingga total 3.000 pcs dan lebih besar dari angka pemilik (1.000 pcs total). Hal ini mengikuti keputusan ketua tim
- Tetelan tidak dihitung sebagai varian Baso Aci dan tidak dilacak stoknya
- "Gajih" diasumsikan sama dengan varian original
- Pembagian 8 pcs Baso Aci per porsi: 3-3-2, urutan diacak per pesanan
- 1 qty topping = 1 pcs stok. Topping Baso Aci Ayam/Gajih/Keju dan topping Cuangki Lidah, Cuangki Tahu, serta Tiktuk Cikur memotong stok bahan masing-masing
- Baso Aci Komplit memakai Baso Aci, Cuangki Lidah, Cuangki Tahu, dan Tiktuk Cikur sesuai resep owner; menu signature lain memakai bahan tambahan di atas; menu yang tidak disebut pemakaian stoknya 0
- Tiktuk Cikur: 1 bal = 100 pcs (konversi ini tidak dikonfirmasi pemilik), sehingga stok awal 5 bal dari pemilik dihitung 500 pcs
- Bahan utama tambahan untuk menu signature, seluruhnya asumsi tim: Baso Rangu (stok awal 600 pcs), Baso Urat (600 pcs), dan Pangsit (400 pcs). Pemakaian per porsi: Baso Rangu Komplit 3 pcs rangu, Baso Urat Komplit 3 pcs urat, Baso Rangu Dan Urat 2+2, Baso Campur 2+2, Baso Full Rangu 6 rangu, Baso Full Urat 6 urat, Paket Lengkap 2 rangu + 2 urat + 2 pangsit, Pangsit Kuah 4 pangsit. Topping Baso Rangu dan Baso Urat masing-masing 1 pcs per qty
- Sekitar 86% pesanan menyertakan minuman, dan proporsi menu (menu utama dominan) merupakan asumsi tim
- Proporsi menu yang dipesan, jumlah item per pesanan, kanal pesanan (dine-in, takeaway, online), dan metode pembayaran
- Simulasi restock: stok diisi kembali ke level awal saat sisa di bawah 15%; dengan peluang 35% restock terlambat 3 sampai 6 hari sehingga muncul kejadian stok habis

## Keterbatasan

- Karena seluruh pola adalah hasil simulasi, model yang dilatih dari dataset ini mempelajari pola buatan, bukan perilaku pelanggan sebenarnya. Hasil model perlu dinilai sebagai prototipe.
- Pada `transaksi.csv`, penjualan tetap tercatat meskipun stok pada simulasi sedang 0. Stok hanya dihitung di `stok_harian.csv` dan tidak membatasi transaksi.
- Bobot jam dari Google Popular Times bersifat perkiraan visual.

## Cara Menjalankan

```bash
python data-science/scripts/generate_dummy.py
```
