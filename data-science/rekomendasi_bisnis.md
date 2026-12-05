# Temuan & Rekomendasi Bisnis — Kedai Baso Aci Classic Cileungsi

> **Catatan penting:** seluruh angka di bawah berasal dari **data simulasi** (92 hari, 11 Agustus – 10 November 2026; 5.066 pesanan unik, omzet Rp153.008.000), bukan data transaksi asli kedai. Rekomendasi bersifat arah awal dan perlu divalidasi dengan data kasir asli sebelum dijadikan keputusan operasional.

Dokumen ini menjawab 4 pertanyaan bisnis pada `notebooks/01_eda_business_analysis.ipynb`.

## 1. Menu apa yang paling laris dan menyumbang omzet terbesar?

**Temuan**
- **Baso Aci Komplit** terlaris: 1.799 porsi terjual dan sekitar **20,0% omzet**, jauh di atas menu kedua (Baso Urat Komplit, 4,7%).
- Teh Manis Panas/Es menjadi menu kedua tersering dibeli (1.217 porsi), sehingga kategori Minuman menyumbang sekitar 21,0% omzet.
- Kategori Menu Utama menyumbang sekitar 57,2% omzet.

**Rekomendasi**
- Jadikan Baso Aci Komplit menu andalan: jaga ketersediaannya setiap hari dan tampilkan paling menonjol.
- Tawarkan paket bundling **Baso Aci Komplit + Teh Manis** untuk menaikkan nilai per pesanan (rata-rata saat ini sekitar Rp30.203 per pesanan).

## 2. Kapan hari dan jam paling sibuk?

**Temuan**
- Rata-rata pesanan per hari: **Sabtu 63,9**, Jumat 59,8, Minggu 59,0; Senin 49,0 dan Selasa 48,7 paling sepi.
- Jam tersibuk **19.00–21.59** (sekitar 42% pesanan), puncak pukul **20.00**. Rentang 18.00–21.59 mencakup sekitar 54% pesanan.

**Rekomendasi**
- Siapkan staf dan stok ekstra pada **Jumat–Minggu**, terutama mulai pukul 18.00.
- Selesaikan persiapan bahan sebelum pukul 18.00 agar tidak kehabisan saat jam puncak.
- Hari Senin–Selasa dapat dipakai untuk restock dan promo ringan.

## 3. Bahan apa yang paling sering habis?

**Temuan** (jumlah hari stok habis dari 92 hari)
- `baso_rangu` **8 hari**, `baso_aci_ayam` **7 hari**, `baso_urat` **7 hari**, `baso_aci_keju` 5 hari, `baso_aci_original` 3 hari, `cuangki_tahu` dan `tiktuk_cikur` masing-masing 2 hari; `cuangki_lidah` dan `pangsit` tidak pernah habis.
- Total 34 kejadian stok habis dari 828 baris stok harian (sekitar 4,1%).
- Data keluhan ulasan hanya dipakai sebagai konteks, bukan bukti hubungan sebab-akibat.

**Rekomendasi**
- Prioritaskan restock `baso_rangu`, `baso_aci_ayam`, dan `baso_urat`, terutama sebelum Jumat.
- Naikkan stok awal bahan tersebut pada hari ramai.
- Bahan yang tidak pernah habis tidak perlu ditambah stoknya.

## 4. Seberapa akurat model prediksi stok habis?

**Temuan**
- Klasifikasi risiko stok habis: Logistic Regression akurasi 0,995, Random Forest 0,981. Regresi pemakaian harian: R² sekitar 0,422.
- **Keterbatasan:** kejadian stok habis sedikit (hanya 18 kasus positif pada data uji), dan fitur `stok_awal_hari` bernilai 0 otomatis berarti stok habis, sehingga skor tinggi berpotensi dipengaruhi kebocoran informasi (*leakage*), bukan semata kemampuan model.

**Rekomendasi**
- Gunakan prediksi sebagai **peringatan dini** untuk memandu pengecekan stok, bukan sebagai keputusan otomatis.
- Latih ulang dan evaluasi model dengan data kasir asli begitu tersedia.
