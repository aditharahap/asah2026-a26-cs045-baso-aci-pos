# Sistem Sinkronisasi Pesanan Kasir-Dapur & Early Warning Stok: Kedai Baso Aci Classic Cileungsi
**Tim Capstone:** Doa Mamah (ID: A26-CS045)

## 1. Permasalahan yang Diselesaikan oleh Model AI
Mitra UMKM **Kedai Baso Aci Classic Cileungsi** mengalami kendala pencatatan stok bahan baku utama (`baso_aci_original`, `cuangki_lidah`, `cuangki_tahu`, dan `tiktuk_cikur`) yang masih manual serta terpisahnya komunikasi antara kasir dan dapur. Akibatnya, kasir sering tetap menerima pesanan saat stok bahan baku di dapur sebenarnya sudah menipis atau habis pada jam ramai.

Untuk menyelesaikan masalah tersebut, modul AI Engineer membangun dua solusi terintegrasi:
1. **Model Prediksi *Early Warning* Stok (Machine Learning Regresi):** Memprediksi estimasi **sisa pesanan sebelum bahan baku habis** secara *real-time* setiap kali transaksi masuk, lalu memberikan status peringatan (`SAFE`, `WARNING`, `CRITICAL`, `OUT_OF_STOCK`).
2. **Asisten Operasional Generatif (Groq API):** Memberikan rekomendasi menu alternatif secara otomatis kepada kasir saat bahan utama diperkirakan habis dalam 5 pesanan atau kurang serta menyusun ringkasan evaluasi stok harian untuk pemilik kedai.

## 2. Tahapan Preprocessing & Perbandingan Model AI

### 2.1 Pembentukan dataset training
Pipeline ada di `ai-engine/src/train.py`, dengan definisi fitur bersama di `ai-engine/app/features.py` (dipakai juga oleh API, sehingga fitur saat training dan saat prediksi dihitung dengan cara yang sama).

1. **Agregasi pesanan:** `transaksi.csv` digabung per `order_id`, lalu diurutkan berdasarkan waktu.
2. **Simulasi stok per bahan:** stok dikurangi sesuai pemakaian pcs tiap pesanan dan dikembalikan ke kapasitas penuh pada hari restock (`stok_harian.csv`). Setiap periode dari restock sampai habis disebut satu **siklus stok**.
3. **Target:** `sisa_pesanan_sebelum_habis`, yaitu jumlah pesanan berikutnya sampai pemakaian kumulatif menghabiskan stok saat ini.
4. **Fitur (hanya dari data sampai pesanan saat ini, tidak melihat masa depan):** `stok_saat_ini_pcs`, `rasio_stok`, `pemakaian_1_jam_terakhir`, `pesanan_1_jam_terakhir`, `rata_rata_pemakaian_per_pesanan` (30 pesanan terakhir), `est_runway_orders` (stok dibagi rata-rata pemakaian), `jam`, `is_weekend`, dan `bahan`.
5. **Filter:** hanya baris yang habis dalam 80 pesanan ke depan (rentang yang relevan untuk peringatan dini), dan baris dengan stok 0 dibuang karena API langsung mengembalikan `OUT_OF_STOCK` tanpa model.
6. **Transformasi:** `StandardScaler` untuk fitur numerik dan `OneHotEncoder` untuk `bahan` di dalam `ColumnTransformer`, menjadi satu `Pipeline` bersama model.

### 2.2 Hasil perbandingan model
Semua model diuji dengan metrik dan pembagian data yang sama. Pembagian memakai **GroupKFold per siklus stok** agar pesanan dari siklus yang sama tidak muncul di data latih dan data uji sekaligus (mencegah kebocoran data).

Evaluasi: 5-fold GroupKFold per siklus stok, 729 baris dari 10 siklus habis-restock. Baris dengan stok 0 tidak dipakai karena API langsung mengembalikan OUT_OF_STOCK tanpa model.

| Model | MAE (pesanan) | RMSE (pesanan) | R² | Status |
| :--- | :---: | :---: | :---: | :--- |
| **Extra Trees Regressor (Tuned + Critical Weight)** | 8,67 ± 4,30 | 10,74 | 0,753 | **Dipilih** |
| Random Forest Regressor (Tuned + Critical Weight) | 9,22 ± 4,25 | 11,23 | 0,734 | Pembanding |
| Random Forest Regressor (Default) | 9,92 ± 4,48 | 12,02 | 0,699 | Pembanding |
| Gradient Boosting Regressor | 10,23 ± 4,36 | 12,17 | 0,692 | Pembanding |
| Ridge Regression | 14,35 ± 5,24 | 16,78 | 0,444 | Pembanding |
| Rule-based (stok / rata-rata pemakaian) | 16,74 ± 4,17 | 23,84 | -0,135 | Baseline tanpa ML |

**Konfigurasi yang dibandingkan:**
* **Default vs Tuned:** versi *Tuned* memakai pohon yang lebih dangkal (`max_depth` 4 sampai 5) dan `max_features` 0,7 sampai 0,8 agar tidak terlalu menghafal data latih yang kecil. Random Forest yang di-*tuning* turun dari MAE 9,92 menjadi 9,22.
* **Critical Weight:** baris dengan sisa ≤ 5 pesanan (zona `WARNING`/`CRITICAL`) diberi bobot 2× saat training, karena kesalahan di zona inilah yang paling merugikan kasir. Pada Extra Trees, pembobotan hampir tidak mengubah MAE keseluruhan (8,68 menjadi 8,67), tetapi **MAE di zona kritis turun dari 2,83 menjadi 2,26 pesanan** (sekitar 20% lebih akurat, dihitung dengan GroupKFold yang sama).

**Alasan pemilihan:** kriteria utama adalah MAE karena paling mudah dibaca kasir (rata-rata meleset berapa pesanan). **Extra Trees (Tuned + Critical Weight)** memiliki MAE, RMSE, dan R² terbaik, unggul sekitar 8 pesanan dari baseline tanpa ML, dan paling akurat di zona kritis. Model ini lalu dilatih ulang dengan seluruh data **memakai pembobotan yang sama** (fungsi `fit_candidate` di `train.py`), sehingga model yang disajikan API sama dengan model yang dievaluasi. Model disimpan ke `ai-engine/models/stock_early_warning_model.joblib`.

**Keterbatasan:**
* Data training berasal dari data sintetis dengan 10 siklus habis-restock (729 baris, hanya 45 baris di zona kritis), sehingga simpangan antar-fold cukup besar (± 4 pesanan).
* Hyperparameter dipilih dengan melihat hasil fold yang sama dengan yang dilaporkan, sehingga skor versi *Tuned* kemungkinan sedikit optimis.
* Bahan `cuangki_lidah` tidak pernah mendekati habis di data, jadi prediksi untuk bahan ini kurang andal.
* Model belum diuji pada data transaksi asli kedai.

Untuk mengulang training: `cd ai-engine && python -m src.train`.

* **Tautan Artefak Model (.joblib):** `[Tempelkan Link Google Drive Model yang sudah di-share ke capstone@student.devacademy.id]`

## 3. Serving Model (REST API FastAPI)
Model disajikan sebagai REST API di folder `ai-engine/` dan dipanggil oleh back-end Express (`backend/src/services/fastApiClient.js`). Detail request dan response ada di [`API_CONTRACT.md`](API_CONTRACT.md).

| Endpoint | Fungsi |
| :--- | :--- |
| `GET /health` | Status layanan dan model |
| `POST /api/v1/predict-stock` | Prediksi satu bahan |
| `POST /api/v1/predict-stock/batch` | Prediksi beberapa bahan sekaligus |
| `GET /docs` | Dokumentasi Swagger yang bisa dicoba langsung |

* **URL deployment:** `[isi URL setelah deploy]`
* **Menjalankan lokal:**
  ```bash
  cd ai-engine
  pip install -r requirements.txt
  uvicorn app.main:app --reload --port 8000
  pytest -q   # menjalankan test API
  ```
* **Penanganan kegagalan:** jika file model gagal dimuat atau inferensi error, API tetap menjawab dengan perhitungan cadangan (`is_fallback: true`). Jika AI Engine tidak bisa dihubungi dalam 3 detik, back-end memakai perhitungan cadangan yang sama sehingga transaksi kasir tidak terhambat.

## 4. Fitur Generatif AI (Groq API)
Diakses hanya melalui back-end (`backend/src/services/genAiService.js`), tidak langsung dari front-end.

| Endpoint back-end | Fungsi |
| :--- | :--- |
| `POST /api/v1/ai/early-warning` | Memanggil model prediksi; jika status `WARNING`, `CRITICAL`, atau `OUT_OF_STOCK`, Groq membuat 1 kalimat saran menu pengganti yang bisa langsung dibacakan kasir |
| `POST /api/v1/ai/daily-summary` | Groq membuat ringkasan evaluasi stok harian 2-3 kalimat untuk pemilik kedai |

* **Prompt terstruktur:** peran, kondisi, daftar menu yang boleh disebut, aturan format, dan satu contoh (few-shot) agar gaya bahasa konsisten dan model tidak mengarang menu.
* **Penanganan kegagalan:** jika API key kosong, kuota habis, atau Groq tidak merespons dalam 8 detik, back-end mengembalikan saran statis per bahan (`source: "static-fallback"`) tanpa membuat aplikasi error.
* **Validasi input:** body request divalidasi dengan Joi; input tidak valid dijawab `400` dengan pesan yang jelas.

## 5. Sumber Dataset, API Publik, dan Library yang Digunakan
* **Dataset:** Dataset sintetis internal (`transaksi.csv` dan `stok_harian.csv`) yang disusun oleh divisi Data Science berdasarkan hasil wawancara operasional lapangan, takaran resep per porsi, dan pola jam ramai **Kedai Baso Aci Classic Cileungsi** (PIC: Ibu Intan Pransiska). Detail ada di `data-science/README.md`.
* **API Publik:** Groq API (endpoint kompatibel OpenAI, model default `openai/gpt-oss-20b`, dapat diganti lewat `GROQ_MODEL`) melalui console.groq.com.
* **Library Python (AI Engine):** lihat `ai-engine/requirements.txt` (scikit-learn, pandas, numpy, joblib, FastAPI, Uvicorn, Pydantic).
* **Library JavaScript (Back-End):** `express`, `axios`, `joi`, `cors`, `dotenv` (Groq dipanggil dengan `fetch` bawaan Node).
