# Modul Data Science — Kedai Baso Aci Classic Cileungsi

Direktori `data-science/` berisi seluruh alur analisis data bisnis (*Exploratory Data Analysis*), pembersihan data (*data wrangling*), pemodelan *machine learning* untuk prediksi kebutuhan dan risiko kehabisan stok (*stockout*), serta aplikasi dasbor interaktif berbasis **Streamlit**.

---

## 1. Struktur Direktori

```text
data-science/
├── .streamlit/
│   └── config.toml                      # Tema terang dasbor (dasbor dijalankan dari folder data-science/)
├── dashboard/
│   └── app.py                           # Aplikasi dasbor interaktif Streamlit (6 tab analitik & simulasi ML)
├── data/
│   ├── transaksi.csv                    # Data transaksi SIMULASI kedai (92 hari operasional)
│   ├── stok_harian.csv                  # Log pergerakan stok harian SIMULASI 9 bahan baku utama
│   ├── dataRiset.csv                    # Hasil riset 200 ulasan asli pelanggan (GoFood, ShopeeFood, GrabFood)
│   ├── ref_menu.csv                     # Master referensi 73 SKU menu
│   ├── ref_bahan.csv                    # Master referensi 9 bahan baku dapur
│   ├── kamus_data.md                    # Kamus data lengkap untuk CSV simulasi
│   └── README_dummy_data.md             # Cara pembuatan, asumsi, dan keterbatasan data simulasi
├── notebooks/
│   └── 01_eda_business_analysis.ipynb   # Notebook EDA lengkap, evaluasi model ML, & ekspor CSV bersih
├── scripts/
│   └── generate_dummy.py                # Skrip pembangkit data simulasi (seed tetap, hasil bisa diulang)
├── README.md                            # Dokumentasi modul Data Science & Kamus Data
└── requirements.txt                     # Daftar dependensi Python
```

---

## 2. Sumber Data, Keterbukaan Metodologi, & Keterbatasan

Sesuai standar etika dan ketentuan proyek:

1. **Karakteristik & Sumber Dataset:**
   * **`dataRiset.csv`** merupakan kumpulan **200 entri ulasan publik** yang dikumpulkan dari 3 platform pesan-antar (*GoFood*: 120, *ShopeeFood*: 56, *GrabFood*: 24) untuk memetakan keluhan aktual pelanggan Kedai Baso Aci Classic Cileungsi.
   * **`transaksi.csv`** dan **`stok_harian.csv`** merupakan dataset simulasi (bukan data transaksi asli kedai) untuk 92 hari operasional (11 Agustus – 10 November 2026). Karena pihak UMKM tidak memberikan akses ke catatan transaksi aslinya, dataset ini dibuat menggunakan skrip Python (Pandas dan NumPy) berdasarkan data dasar dari owner (daftar menu, harga, resep, dan sebagian stok awal), pola jam serta hari ramai dari Google Popular Times, dan asumsi operasional tim (misalnya sekitar 55 pesanan per hari dan simulasi restock yang kadang terlambat). Hasil riset ulasan pada `dataRiset.csv` dipakai sebagai pembanding pola secara kualitatif terhadap data simulasi tersebut. Kejadian stok habis muncul dari asumsi restock tersebut, bukan dari catatan kedai. Rincian asumsi dan cara pembuatan ada di `data/README_dummy_data.md`. Dataset ini dipakai untuk pengembangan prototipe analitik dan pemodelan *machine learning* sebelum terhubung dengan basis data POS produksi.
   * Rujukan platform: [GoFood](https://www.gojek.com/gofood/), [ShopeeFood](https://shopee.co.id/m/shopeefood), dan [GrabFood](https://food.grab.com/id/id/). CSV menyimpan platform dan tanggal ulasan jika tersedia, tetapi tidak menyimpan URL tiap ulasan atau tanggal pengambilan; karena itu tautan platform ini bukan sitasi per-ulasan.
   * Referensi pola keramaian: [informasi Google Maps tentang area ramai dan Popular Times](https://support.google.com/maps/answer/11323117?hl=en). Data hanya dibaca secara visual dan tidak diambil melalui API.
   * Referensi API dan library: [Groq API](https://console.groq.com/docs/api-reference); versi dependensi AI ada di `ai-engine/requirements.txt`, sedangkan dependensi dashboard ada di `data-science/requirements.txt`.
2. **Keterbatasan Data & Model:**
   * Kejadian kehabisan stok (`stok_habis = 1`) hanya mencakup sekitar **4,1% dari total observasi** (34 dari 828 baris), sehingga distribusi kelas target tergolong tidak seimbang (*imbalanced*).
   * Variabel eksternal seperti hari libur nasional, cuaca ekstrem, maupun kampanye promo besar dari aplikasi pesan-antar belum tercatat di dalam dataset. Model perlu dilatih ulang (*retraining*) secara berkala seiring bertambahnya data transaksi aktual di aplikasi POS.
   * **Risiko kebocoran informasi (*leakage*):** pembagian data latih dan uji dilakukan berdasarkan urutan tanggal (75% awal latih, 25% akhir uji), dan fitur historis (`pakai_kemarin`, `rata_pakai_3hari`) dihitung dengan `shift(1)` agar tidak memakai data hari yang sama. Namun fitur `stok_awal_hari` sangat menentukan label `stok_habis` (stok awal 0 otomatis berarti habis), sehingga akurasi klasifikasi yang tinggi (Logistic Regression 0,995) tidak sepenuhnya mencerminkan kemampuan model memprediksi.
   * **Hasil model berlaku untuk data simulasi:** dari total 34 kejadian stok habis, hanya 18 yang jatuh di data uji (25% tanggal terakhir), dan regresi pemakaian harian (Random Forest) memiliki R² 0,514. Angka ini dibaca sebagai prototipe, bukan bukti akurasi di kedai nyata; model perlu divalidasi ulang dengan catatan stok asli sebelum dipakai untuk keputusan operasional.

---

## 3. Cara Menjalankan di Lokal

Pastikan Python 3.10+ sudah terpasang, lalu jalankan perintah berikut dari folder `data-science/`:

```bash
# 1. Masuk ke direktori data-science
cd data-science

# 2. Pasang seluruh pustaka yang dibutuhkan
pip install -r requirements.txt

# 3. Jalankan aplikasi dasbor interaktif Streamlit
streamlit run dashboard/app.py

# (Opsional) Bangkitkan ulang data simulasi dari folder utama repo
# python data-science/scripts/generate_dummy.py
```

Setelah server aktif, buka browser pada alamat `http://localhost:8501`. Jalankan selalu dari folder `data-science/` agar tema pada `.streamlit/config.toml` terbaca. Pengguna dapat memperbarui data secara langsung melalui tombol **Sumber Data** di bagian kanan atas dasbor (pilih unggah file CSV), dan mengatur filter lewat tombol **Filters** (tombol **Reset** mengembalikan semua filter).

Dasbor memiliki enam tab: **Ringkasan**, **Penjualan**, **Stok**, **Pelanggan**, **Simulasi**, dan **Data**. Transaksi dan stok pada dasbor adalah data simulasi; kartu **Sumber dan Cara Pembuatan Data** di tab Data menjelaskan asal tiap berkas.

Dasbor juga dapat dibuka langsung tanpa instalasi melalui https://baso-aci-dashboard.streamlit.app. Aplikasi gratis dapat tidur bila lama tidak diakses, sehingga pemuatan pertama bisa memakan waktu beberapa saat. Tombol prediksi sentimen memakai AI Engine pada https://baso-aci-ai-engine.onrender.com yang dapat mengalami hal serupa.

---

## 4. Ringkasan Hasil Analisis & Pemodelan Machine Learning

### A. Temuan Kunci Bisnis

* **Kinerja Penjualan:** Dari **11.955 baris transaksi bersih** (setelah menghapus 6 baris identik dalam satu pesanan, misalnya topping yang sama tercatat dua kali), tercatat **5.066 pesanan unik** dengan total omzet kotor **Rp 153.008.000** dan *Average Order Value* (AOV) **Rp 30.203**. Menu utama **Baso Aci Komplit (`M001`)** menyumbang **19,99%** dari total omzet.
* **Pola Waktu Puncak:** Transaksi melonjak pada akhir pekan (**Sabtu** mencapai rata-rata 63,9 order/hari) dan jam makan malam (**pukul 19.00–21.59 WIB**, puncak pukul 20.00 WIB).
* **Risiko *Stockout* dan Keluhan Pelanggan:** Pada data simulasi, 7 dari 9 bahan baku mengalami kehabisan stok—tertinggi pada **`baso_rangu` (8 hari)**, **`baso_urat` (7 hari)**, dan **`baso_aci_ayam` (7 hari)**. Pola ini berasal dari asumsi simulasi, sehingga tidak dipakai sebagai bukti terhadap data asli. Sebagai konteks, `dataRiset.csv` menunjukkan **25 dari 60 ulasan non-positif (41,7%)** mengeluhkan item/*topping* yang tertinggal, yang menandakan ketersediaan bahan memang isu nyata sehingga prediksi stok relevan untuk dikembangkan.

### B. Perbandingan Model Prediksi Stok

Pembagian data dilakukan berbasis urutan waktu (*time-based split*: **75% tanggal awal untuk *training*** dan **25% tanggal akhir untuk *testing***) guna mencegah kebocoran data (*data leakage*):

| Tugas Prediksi                                           | Algoritma                                        | Metrik Evaluasi                                       | Keterangan                                                                                                                                                                                                                                     |
| :------------------------------------------------------- | :----------------------------------------------- | :---------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Klasifikasi Risiko Stok Habis** (`stok_habis`) | **Logistic Regression** *(Terpilih)*     | Akurasi: **0,995** \| F1-Score: **0,973** | Menangkap batas linear antara stok awal, *restock*, dan rata-rata pemakaian. Skor tinggi sebagian karena `stok_awal_hari` sangat menentukan label `stok_habis`, dan kelas positif hanya sekitar 4%, jadi hasil dibaca sebagai prototipe. |
|                                                          | Random Forest Classifier                         | Akurasi: 0,981 \| F1-Score: 0,875                     | Cenderung lebih konservatif pada kelas minoritas (`stok_habis = 1`).                                                                                                                                                                         |
| **Regresi Pemakaian Harian** (`pemakaian`)       | **Random Forest Regressor** *(Terpilih)* | MAE: **10,21 pcs** \| $R^2$: **0,514**  | Kesalahan rata-rata lebih rendah dalam menangkap lonjakan pemakaian akhir pekan.                                                                                                                                                               |
|                                                          | Linear Regression                                | MAE: 11,64 pcs \| $R^2$: 0,422                      | Kesalahan prediksi lebih tinggi saat terjadi lonjakan non-linear.                                                                                                                                                                              |

---

## 5. Kamus Data (*Data Dictionary*)

### A. `transaksi.csv`

| Kolom                                                                                                                                                                                              | Tipe Data             | Deskripsi                                                                                                                                     |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| `order_id`                                                                                                                                                                                       | Integer               | Pengenal unik pesanan (mulai 1001). Item satu pesanan memakai `order_id` yang sama.                                                         |
| `timestamp`                                                                                                                                                                                      | Datetime              | Waktu pesanan (`YYYY-MM-DD HH:MM:SS`).                                                                                                      |
| `tanggal`                                                                                                                                                                                        | Date (`YYYY-MM-DD`) | Tanggal terjadinya transaksi.                                                                                                                 |
| `hari`                                                                                                                                                                                           | String                | Nama hari dalam bahasa Indonesia (`Senin` – `Minggu`).                                                                                   |
| `jam`                                                                                                                                                                                            | Integer               | Jam transaksi berlangsung dalam format 24 jam (WIB).                                                                                          |
| `is_weekend`                                                                                                                                                                                     | Integer (`0`/`1`) | Penanda akhir pekan (`1` = Sabtu/Minggu, `0` = Senin–Jumat).                                                                             |
| `channel`                                                                                                                                                                                        | String                | Saluran pemesanan (`Dine-in`, `Takeaway`, atau `Online`).                                                                               |
| `metode_bayar`                                                                                                                                                                                   | String                | Metode pembayaran (`QRIS`, `Tunai`, `E-Wallet`, atau `Transfer`).                                                                     |
| `menu_id`                                                                                                                                                                                        | String                | Kode unik SKU menu (`M001` – `M073`).                                                                                                    |
| `menu`                                                                                                                                                                                           | String                | Nama item menu yang dipesan.                                                                                                                  |
| `kategori`                                                                                                                                                                                       | String                | Kelompok kategori menu (`Menu Utama`, `Minuman`, `Topping`, dll.).                                                                      |
| `qty`                                                                                                                                                                                            | Integer               | Jumlah porsi/unit yang dibeli.                                                                                                                |
| `harga_satuan`                                                                                                                                                                                   | Integer               | Harga per unit (Rp), mengikuti menu kedai.                                                                                                    |
| `diskon`                                                                                                                                                                                         | Integer               | Potongan harga (Rp). Hanya promo gratis teh manis untuk Pecak Pindang dan Nasi Komplit Pindang Goreng.                                        |
| `subtotal`                                                                                                                                                                                       | Integer               | `qty * harga_satuan - diskon` (Rp).                                                                                                         |
| `baso_aci_original_pcs`, `baso_aci_ayam_pcs`, `baso_aci_keju_pcs`, `cuangki_lidah_pcs`, `cuangki_tahu_pcs`, `tiktuk_cikur_pcs`, `baso_rangu_pcs`, `baso_urat_pcs`, `pangsit_pcs` | Integer               | Pemakaian bahan (pcs) oleh baris tersebut, diturunkan dari resep (bukan kolom bawaan POS). Bernilai 0 jika menu tidak memakai bahan terlacak. |

### B. `stok_harian.csv`

| Kolom               | Tipe Data             | Deskripsi                                                                       |
| :------------------ | :-------------------- | :------------------------------------------------------------------------------ |
| `tanggal`         | Date (`YYYY-MM-DD`) | Tanggal pencatatan inventori dapur.                                             |
| `hari`            | String                | Nama hari operasional.                                                          |
| `is_weekend`      | Integer (`0`/`1`) | Penanda hari akhir pekan (`1` = Sabtu/Minggu).                                |
| `bahan_id`        | String                | Kode unik bahan baku (`B01` – `B09`).                                      |
| `bahan`           | String                | Nama bahan baku utama dapur (misal: `baso_rangu`, `cuangki_tahu`).          |
| `satuan`          | String                | Satuan perhitungan inventori (`pcs`).                                         |
| `stok_awal_hari`  | Integer               | Jumlah stok fisik yang tersedia saat kedai mulai buka.                          |
| `restock_masuk`   | Integer               | Jumlah pasokan bahan baku tambahan yang masuk pada hari tersebut.               |
| `pemakaian`       | Integer               | Jumlah unit bahan baku yang terpakai selama operasional hari itu.               |
| `stok_akhir_hari` | Integer               | Sisa stok di akhir hari setelah dikurangi pemakaian.                            |
| `stok_habis`      | Integer (`0`/`1`) | Target klasifikasi: `1` jika bahan mengalami kehabisan stok, `0` jika aman. |
| `kekurangan_pcs`  | Integer               | Estimasi jumlah defisit unit saat permintaan melebihi stok tersedia.            |

### C. `dataRiset.csv`

| Kolom             | Tipe Data              | Deskripsi                                                                                                                        |
| :---------------- | :--------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| `platform`      | String                 | Sumber aplikasi pesan-antar (`GoFood`, `ShopeeFood`, `GrabFood`).                                                          |
| `hari`          | String                 | Hari ulasan/pesanan dibuat (kosong pada GrabFood karena keterbatasan format waktu aplikasi).                                     |
| `tanggal`       | Date                   | Tanggal ulasan (tersedia pada GoFood dan ShopeeFood).                                                                            |
| `jam`           | String (`HH:MM`)     | Waktu presisi transaksi (tersedia khusus pada ShopeeFood).                                                                       |
| `tipe_hari`     | String                 | Weekday atau Weekend, sesuai tanggal ulasan (kosong jika tanggal tidak eksak).                                                   |
| `presisi_waktu` | String                 | Tingkat ketelitian waktu ulasan: `Tanggal Eksak (Tanpa Jam)`, `Tanggal & Jam Eksak`, atau `Estimasi Bulan (X bulan lalu)`. |
| `rating`        | Integer (`1`–`5`) | Skor penilaian bintang yang diberikan pelanggan.                                                                                 |
| `menu_dipesan`  | String                 | Daftar menu yang tercatat pada ulasan pelanggan.                                                                                 |
| `tema`          | String                 | Kategori topik ulasan (misal: *Item / Topping Tertinggal*, *Rasa & Kualitas*).                                               |
| `sentimen`      | String                 | Klasifikasi sentimen ulasan (`Positif`, `Campuran`, atau `Negatif`).                                                       |
| `catatan`       | String                 | Ringkasan isi ulasan atau keluhan spesifik pelanggan.                                                                            |

---

## 6. Panduan Integrasi untuk Tim Full-Stack & Gen AI

1. **Artefak Data Siap Pakai:**
   * Melalui notebook `01_eda_business_analysis.ipynb` maupun tab **Data** pada dasbor Streamlit, tersedia file ekspor standar:
     * `transaksi_bersih.csv` (data penjualan tervalidasi bebas duplikat).
     * `hasil_prediksi_stok.csv` (memuat kolom `prediksi_pemakaian_pcs`, `prediksi_risiko_habis`, dan `probabilitas_habis_pct` per bahan baku).
2. **Integrasi Dasbor & API:**
   * Dasbor Streamlit (`dashboard/app.py`) sudah dipasang pada halaman **Dasbor** di web utama melalui `<iframe>` (`https://baso-aci-dashboard.streamlit.app/?embed=true&embed_options=light_theme`), lengkap dengan tombol untuk membukanya di tab baru. Dasbor juga dapat dijalankan sebagai layanan terpisah.
   * Untuk kebutuhan *context retrieval* (RAG) pada modul **Gen AI**, tim AI Engine dapat membaca langsung file `hasil_prediksi_stok.csv` dan `dataRiset.csv` untuk menghasilkan ringkasan peringatan stok dan rekomendasi operasional harian dalam bahasa natural.
   * Tab **Pelanggan** dapat mengirim ulasan terfilter ke `POST /api/v1/predict-sentiment/batch` dan menampilkan prediksi model berdampingan dengan label riset. Jalankan AI Engine terlebih dahulu atau gunakan AI Engine yang sudah di-deploy (`https://baso-aci-ai-engine.onrender.com`); alamatnya dapat diisi pada kolom URL di kartu prediksi sentimen atau diatur melalui `AI_ENGINE_URL` (default `http://localhost:8000`). URL ulasan individual dan tanggal pengumpulan tidak tersedia pada dataset lama, sehingga harus dicatat bila data diperbarui.