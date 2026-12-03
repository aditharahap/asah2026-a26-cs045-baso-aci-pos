# Modul Data Science — Kedai Baso Aci Classic Cileungsi

Direktori `data-science/` berisi seluruh alur analisis data bisnis (*Exploratory Data Analysis*), pembersihan data (*data wrangling*), pemodelan *machine learning* untuk prediksi kebutuhan dan risiko kehabisan stok (*stockout*), serta aplikasi dasbor interaktif berbasis **Streamlit**.

---

## 1. Struktur Direktori

```text
data-science/
├── dashboard/
│   └── app.py                           # Aplikasi dasbor interaktif Streamlit (6 tab analitik & simulasi ML)
├── data/
│   ├── transaksi.csv                    # Data transaksi kasir kedai (92 hari operasional)
│   ├── stok_harian.csv                  # Log pergerakan stok harian 9 bahan baku utama
│   ├── dataRiset.csv                    # Hasil riset 200 ulasan pelanggan (GoFood, ShopeeFood, GrabFood)
│   ├── ref_menu.csv                     # Master referensi 73 SKU menu
│   └── ref_bahan.csv                    # Master referensi 9 bahan baku dapur
├── notebooks/
│   └── 01_eda_business_analysis.ipynb   # Notebook EDA lengkap, evaluasi model ML, & ekspor CSV bersih
├── generate_dummy.py                    # Skrip pembangkit data simulasi terkalibrasi
├── README.md                            # Dokumentasi modul Data Science & Kamus Data
└── requirements.txt                     # Daftar dependensi Python
```

---

## 2. Sumber Data, Keterbukaan Metodologi, & Keterbatasan

Sesuai standar etika dan ketentuan proyek:

1. **Karakteristik & Sumber Dataset:**
   * **`dataRiset.csv`** merupakan kumpulan **200 entri ulasan publik** yang dikumpulkan dari 3 platform pesan-antar (*GoFood*: 120, *ShopeeFood*: 56, *GrabFood*: 24) untuk memetakan keluhan aktual pelanggan Kedai Baso Aci Classic Cileungsi.
   * **`transaksi.csv`** dan **`stok_harian.csv`** merupakan dataset simulasi operasional 92 hari (11 Agustus – 10 November 2026) yang dikalibrasi mengikuti pola menu, jam sibuk, dan kendala kehabisan *topping* yang ditemukan pada riset lapangan UMKM. Dataset ini digunakan untuk pengembangan prototipe analitik dan pemodelan *machine learning* sebelum terhubung langsung dengan basis data POS produksi.
2. **Keterbatasan Data & Model:**
   * Kejadian kehabisan stok (`stok_habis = 1`) hanya mencakup sekitar **4,1% dari total observasi** (34 dari 828 baris), sehingga distribusi kelas target tergolong tidak seimbang (*imbalanced*).
   * Variabel eksternal seperti hari libur nasional, cuaca ekstrem, maupun kampanye promo besar dari aplikasi pesan-antar belum tercatat di dalam dataset. Model perlu dilatih ulang (*retraining*) secara berkala seiring bertambahnya data transaksi aktual di aplikasi POS.

---

## 3. Cara Menjalankan di Lokal

Pastikan Python 3.9+ sudah terpasang, lalu jalankan perintah berikut dari folder `data-science/`:

```bash
# 1. Masuk ke direktori data-science
cd data-science

# 2. Pasang seluruh pustaka yang dibutuhkan
pip install -r requirements.txt

# 3. Jalankan aplikasi dasbor interaktif Streamlit
streamlit run dashboard/app.py
```

Setelah server aktif, buka browser pada alamat `http://localhost:8501`. Pengguna juga dapat memperbarui data secara langsung melalui fitur **Upload File CSV Manual** pada panel samping (*sidebar*) dasbor.

---

## 4. Ringkasan Hasil Analisis & Pemodelan Machine Learning

### A. Temuan Kunci Bisnis

* **Kinerja Penjualan:** Dari **11.955 baris transaksi bersih** (setelah menghapus 6 duplikat), tercatat **5.066 pesanan unik** dengan total omzet kotor **Rp 153.043.500** dan *Average Order Value* (AOV) **Rp 30.210**. Menu utama **Baso Aci Komplit (`M001`)** menyumbang **19,98%** dari total omzet.
* **Pola Waktu Puncak:** Transaksi melonjak pada akhir pekan (**Sabtu** mencapai rata-rata 63,9 order/hari) dan jam makan malam (**pukul 19.00–21.59 WIB**, puncak pukul 20.00 WIB).
* **Korelasi *Stockout* dengan Keluhan Pelanggan:** 7 dari 9 bahan baku mengalami kehabisan stok berulang—tertinggi pada **`baso_rangu` (8 hari)**, **`baso_urat` (7 hari)**, dan **`baso_aci_ayam` (7 hari)**. Temuan ini selaras dengan **41,7% keluhan non-positif** di `dataRiset.csv` terkait item/*topping* yang tertinggal atau diganti tanpa konfirmasi.

### B. Perbandingan Model Prediksi Stok

Pembagian data dilakukan berbasis urutan waktu (*time-based split*: **75% tanggal awal untuk *training*** dan **25% tanggal akhir untuk *testing***) guna mencegah kebocoran data (*data leakage*):

| Tugas Prediksi | Algoritma | Metrik Evaluasi | Keterangan |
| :--- | :--- | :--- | :--- |
| **Klasifikasi Risiko Stok Habis** (`stok_habis`) | **Logistic Regression** *(Terpilih)* | Akurasi: **0,986** \| F1-Score: **0,973** | Lebih sensitif menangkap batas linear antara stok awal, *restock*, dan rata-rata pemakaian. |
|  | Random Forest Classifier | Akurasi: 0,977 \| F1-Score: 0,875 | Cenderung lebih konservatif pada kelas minoritas (`stok_habis = 1`). |
| **Regresi Pemakaian Harian** (`pemakaian`) | **Random Forest Regressor** *(Terpilih)* | MAE: **10,21 pcs** \| $R^2$: **0,514** | Kesalahan rata-rata lebih rendah dalam menangkap lonjakan pemakaian akhir pekan. |
|  | Linear Regression | MAE: 11,64 pcs \| $R^2$: 0,418 | Kesalahan prediksi lebih tinggi saat terjadi lonjakan non-linear. |

---

## 5. Kamus Data (*Data Dictionary*)

### A. `transaksi.csv`

| Kolom | Tipe Data | Deskripsi |
| :--- | :--- | :--- |
| `order_id` | String | Pengenal unik untuk setiap transaksi/pesanan pelanggan. |
| `tanggal` | Date (`YYYY-MM-DD`) | Tanggal terjadinya transaksi. |
| `hari` | String | Nama hari dalam bahasa Indonesia (`Senin` – `Minggu`). |
| `jam` | Integer | Jam transaksi berlangsung dalam format 24 jam (WIB). |
| `is_weekend` | Integer (`0`/`1`) | Penanda akhir pekan (`1` = Sabtu/Minggu, `0` = Senin–Jumat). |
| `channel` | String | Saluran pemesanan (`Dine-in`, `Takeaway`, atau `Online`). |
| `metode_bayar` | String | Metode pembayaran (`QRIS`, `Tunai`, `E-Wallet`, atau `Transfer`). |
| `menu_id` | String | Kode unik SKU menu (`M001` – `M073`). |
| `menu` | String | Nama item menu yang dipesan. |
| `kategori` | String | Kelompok kategori menu (`Menu Utama`, `Minuman`, `Topping`, dll.). |
| `qty` | Integer | Jumlah porsi/unit yang dibeli. |
| `subtotal` | Integer | Total nilai transaksi item dalam satuan Rupiah (`Rp`). |

### B. `stok_harian.csv`

| Kolom | Tipe Data | Deskripsi |
| :--- | :--- | :--- |
| `tanggal` | Date (`YYYY-MM-DD`) | Tanggal pencatatan inventori dapur. |
| `hari` | String | Nama hari operasional. |
| `is_weekend` | Integer (`0`/`1`) | Penanda hari akhir pekan (`1` = Sabtu/Minggu). |
| `bahan_id` | String | Kode unik bahan baku (`B01` – `B09`). |
| `bahan` | String | Nama bahan baku utama dapur (misal: `baso_rangu`, `cuangki_tahu`). |
| `satuan` | String | Satuan perhitungan inventori (`pcs`). |
| `stok_awal_hari` | Integer | Jumlah stok fisik yang tersedia saat kedai mulai buka. |
| `restock_masuk` | Integer | Jumlah pasokan bahan baku tambahan yang masuk pada hari tersebut. |
| `pemakaian` | Integer | Jumlah unit bahan baku yang terpakai selama operasional hari itu. |
| `stok_akhir_hari` | Integer | Sisa stok di akhir hari setelah dikurangi pemakaian. |
| `stok_habis` | Integer (`0`/`1`) | Target klasifikasi: `1` jika bahan mengalami kehabisan stok, `0` jika aman. |
| `kekurangan_pcs` | Integer | Estimasi jumlah defisit unit saat permintaan melebihi stok tersedia. |

### C. `dataRiset.csv`

| Kolom | Tipe Data | Deskripsi |
| :--- | :--- | :--- |
| `platform` | String | Sumber aplikasi pesan-antar (`GoFood`, `ShopeeFood`, `GrabFood`). |
| `hari` | String | Hari ulasan/pesanan dibuat (kosong pada GrabFood karena keterbatasan format waktu aplikasi). |
| `tanggal` | Date | Tanggal ulasan (tersedia pada GoFood dan ShopeeFood). |
| `jam` | String (`HH:MM`) | Waktu presisi transaksi (tersedia khusus pada ShopeeFood). |
| `rating` | Integer (`1`–`5`) | Skor penilaian bintang yang diberikan pelanggan. |
| `menu_dipesan` | String | Daftar menu yang tercatat pada ulasan pelanggan. |
| `tema` | String | Kategori topik ulasan (misal: *Item / Topping Tertinggal*, *Rasa & Kualitas*). |
| `sentimen` | String | Klasifikasi sentimen ulasan (`Positif`, `Campuran`, atau `Negatif`). |
| `catatan` | String | Ringkasan isi ulasan atau keluhan spesifik pelanggan. |

---

## 6. Panduan Integrasi untuk Tim Full-Stack & Gen AI

1. **Artefak Data Siap Pakai:**
   * Melalui notebook `01_eda_business_analysis.ipynb` maupun Tab 6 (*Eksplorasi & Kamus Data*) pada dasbor Streamlit, tersedia file ekspor standar:
     * `transaksi_bersih.csv` (data penjualan tervalidasi bebas duplikat).
     * `hasil_prediksi_stok.csv` (memuat kolom `prediksi_pemakaian_pcs`, `prediksi_risiko_habis`, dan `probabilitas_habis_pct` per bahan baku).
2. **Integrasi Dasbor & API:**
   * Dasbor Streamlit (`dashboard/app.py`) dapat disematkan (*embed* via `<iframe>`) ke halaman analitik admin web utama atau dijalankan sebagai layanan terpisah.
   * Untuk kebutuhan *context retrieval* (RAG) pada modul **Gen AI**, tim AI Engine dapat membaca langsung file `hasil_prediksi_stok.csv` dan `dataRiset.csv` untuk menghasilkan ringkasan peringatan stok dan rekomendasi operasional harian dalam bahasa natural.