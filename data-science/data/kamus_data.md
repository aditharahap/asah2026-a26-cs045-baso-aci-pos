# Kamus Data – Dataset Sintetis Kedai Baso Aci Classic Cileungsi

Tim Doa Mamah (A26-CS045) – Data Science. Dokumen ini adalah acuan nama kolom, ID, dan satuan (single source of truth) untuk tim DS, FS, dan AE. **Seluruh data bersifat sintetis, bukan data asli kedai.**

## File

| File | Isi |
|---|---|
| `transaksi.csv` | 1 baris = 1 item menu dalam satu pesanan (`order_id` sama untuk item satu pesanan) |
| `stok_harian.csv` | Stok per hari per bahan |
| `ref_menu.csv` | Referensi `menu_id` ke nama menu dan kategori (73 menu) |
| `ref_bahan.csv` | Referensi `bahan_id` ke nama bahan, satuan, dan stok awal (9 bahan) |

Periode: 11 Agustus sampai 10 November 2026 (92 hari).

## `transaksi.csv`

| Kolom | Tipe | Keterangan |
|---|---|---|
| order_id | integer | ID pesanan, mulai 1001 |
| timestamp | datetime | Waktu pesanan (`YYYY-MM-DD HH:MM:SS`) |
| tanggal | date | Tanggal pesanan |
| hari | string | Nama hari (Senin sampai Minggu) |
| is_weekend | 0/1 | 1 jika Sabtu atau Minggu |
| jam | integer | Jam pesanan (0-23) |
| menu_id | string | ID menu (`M001`-`M073`), lihat `ref_menu.csv` |
| menu | string | Nama menu. Topping diawali "Topping " |
| kategori | string | Menu Utama, Seblak, Paket Nasi, Menu Baru, Minuman, Topping, Camilan |
| qty | integer | Jumlah item |
| harga_satuan | integer | Rupiah, mengikuti menu kedai |
| diskon | integer | Rupiah. Hanya promo gratis teh manis untuk Pecak Pindang dan Nasi Komplit Pindang Goreng |
| subtotal | integer | `qty * harga_satuan - diskon` (Rp) |
| channel | string | dine-in, takeaway, online |
| metode_bayar | string | Tunai, QRIS, Transfer, E-Wallet |
| baso_aci_original_pcs | integer | Pemakaian bahan (pcs) oleh baris ini |
| baso_aci_ayam_pcs | integer | idem |
| baso_aci_keju_pcs | integer | idem |
| cuangki_lidah_pcs | integer | idem |
| cuangki_tahu_pcs | integer | idem |
| tiktuk_cikur_pcs | integer | idem |
| baso_rangu_pcs | integer | idem |
| baso_urat_pcs | integer | idem |
| pangsit_pcs | integer | idem |

Kolom `*_pcs` adalah turunan dari resep, bukan kolom bawaan sistem POS. Menu yang tidak memakai bahan terlacak bernilai 0.

## `stok_harian.csv`

| Kolom | Tipe | Keterangan |
|---|---|---|
| tanggal | date | Tanggal |
| hari | string | Nama hari |
| is_weekend | 0/1 | 1 jika Sabtu atau Minggu |
| bahan_id | string | ID bahan (`B01`-`B09`), lihat `ref_bahan.csv` |
| bahan | string | Nama bahan (sama dengan nama kolom `*_pcs` tanpa `_pcs`) |
| satuan | string | Selalu `pcs` |
| stok_awal_hari | integer | Stok di awal hari setelah restock yang masuk |
| restock_masuk | integer | Jumlah restock yang masuk hari itu |
| pemakaian | integer | Total pemakaian hari itu (jumlah kolom `*_pcs` di `transaksi.csv`) |
| stok_akhir_hari | integer | `max(0, stok_awal_hari - pemakaian)` |
| stok_habis | 0/1 | 1 jika pemakaian melebihi stok pada hari itu |
| kekurangan_pcs | integer | Jumlah pemakaian yang tidak tertutup stok |

## ID bahan

| bahan_id | bahan | Stok awal (pcs) | Sumber |
|---|---|---|---|
| B01 | baso_aci_original | 1.000 | Keputusan tim |
| B02 | baso_aci_ayam | 1.000 | Keputusan tim |
| B03 | baso_aci_keju | 1.000 | Keputusan tim |
| B04 | cuangki_lidah | 4.200 | Owner |
| B05 | cuangki_tahu | 1.000 | Owner |
| B06 | tiktuk_cikur | 500 | Owner |
| B07 | baso_rangu | 600 | Asumsi tim |
| B08 | baso_urat | 600 | Asumsi tim |
| B09 | pangsit | 400 | Asumsi tim |

## Catatan untuk tim AE

- Kandidat label: `stok_habis`, `kekurangan_pcs`, `stok_akhir_hari` (di `stok_harian.csv`).
- `stok_akhir_hari` pada hari yang sama hampir identik dengan rasio sisa stok. Jika dipakai sebagai fitur sekaligus label, korelasinya mendekati 1 tanpa arti. Label sebaiknya berorientasi ke depan (misalnya habis dalam N hari), sepakati bersama tim AE.
- Simulasi restock: stok diisi kembali ke stok awal saat sisa di bawah 15%, dengan peluang 35% terlambat 3 sampai 6 hari (asumsi tim).
- Penjualan tetap tercatat di `transaksi.csv` walaupun stok simulasi sedang 0.
