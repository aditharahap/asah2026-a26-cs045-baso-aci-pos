# Sistem Sinkronisasi Pesanan Kasir-Dapur & Early Warning Stok — Kedai Baso Aci Classic Cileungsi
**Tim Capstone:** Doa Mamah (ID: A26-CS045)

## 1. Permasalahan yang Diselesaikan oleh Model AI
Mitra UMKM **Kedai Baso Aci Classic Cileungsi** mengalami kendala pencatatan stok bahan baku utama (`baso_aci_original`, `cuangki_lidah`, `cuangki_tahu`, dan `tiktuk_cikur`) yang masih manual serta terpisahnya komunikasi antara kasir dan dapur. Akibatnya, kasir sering tetap menerima pesanan saat stok bahan baku di dapur sebenarnya sudah menipis atau habis pada jam ramai.

Untuk menyelesaikan masalah tersebut, modul AI Engineer membangun dua solusi terintegrasi:
1. **Model Prediksi *Early Warning* Stok (Machine Learning Regresi):** Memprediksi estimasi **sisa pesanan sebelum bahan baku habis** secara *real-time* setiap kali transaksi masuk, lalu memberikan status peringatan (`SAFE`, `WARNING`, `CRITICAL`, `OUT_OF_STOCK`).
2. **Asisten Operasional Generatif (Google Gemini API):** Memberikan rekomendasi menu alternatif secara otomatis kepada kasir saat stok bahan utama menyentuh status kritis ($\le 5$ porsi) serta menyusun ringkasan evaluasi stok harian untuk pemilik kedai.

## 2. Tahapan Preprocessing & Ringkasan Model AI
Sebelum data masuk ke model prediksi, pipeline pada `ai-engine/src/preprocess.py` melakukan tahapan berikut:
* **Feature Engineering:** Menghitung rasio sisa stok terhadap stok awal (`rasio_sisa_stok`), mengekstrak jam transaksi (`jam`), dan menandai hari akhir pekan (`is_weekend`).
* **Imputasi & Transformasi:** Menangani nilai kosong menggunakan `SimpleImputer`, melakukan standardisasi fitur numerik dengan `StandardScaler`, serta mengubah fitur kategorikal nama bahan (`bahan`) menggunakan `OneHotEncoder` di dalam `ColumnTransformer`.

**Hasil Evaluasi Model (Dataset Uji Siklus Restock):**
| Model | MAE (Pesanan) | RMSE (Pesanan) | $R^2$ Score | Status |
| :--- | :---: | :---: | :---: | :--- |
| **Gradient Boosting Regressor** | **3,620** | **6,662** | **0,9303** | **Dipilih (Production)** |
| Random Forest Regressor | 4,073 | 7,920 | 0,9015 | Pembanding 2 |
| Ridge Regression | 7,116 | 8,759 | 0,8795 | Pembanding 3 (Baseline) |

* **Tautan Artefak Model (.joblib):** `[Tempelkan Link Google Drive Model yang sudah di-share ke capstone@student.devacademy.id]`

## 3. Sumber Dataset, API Publik, dan Library yang Digunakan
* **Dataset:** Dataset sintetis internal (`transaksi.csv` dan `stok_harian.csv`) yang disusun oleh divisi Data Science Tim Doa Mamah berdasarkan hasil wawancara operasional lapangan, takaran resep per porsi, dan pola jam ramai **Kedai Baso Aci Classic Cileungsi** (PIC: Ibu Intan Pransiska).
* **API Publik:** Google Gemini API (`gemini-2.5-flash`) melalui Google AI Studio untuk fitur rekomendasi menu alternatif dan ringkasan stok harian.
* **Library Python (AI Engine):** `scikit-learn` (1.6.1), `pandas` (2.2.3), `numpy` (2.0.2), `joblib` (1.4.2), `fastapi` (0.115.6), `uvicorn` (0.34.0), dan `pydantic` (2.10.4).
* **Library JavaScript (Konektor AI di Back-End):** `@google/genai` dan `axios`.
