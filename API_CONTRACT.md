# Kontrak API

Dokumen ini disepakati bersama tim Full-Stack, Data Science, dan AI Engineer sebelum integrasi.
Bagian yang belum terisi diisi oleh divisi yang bertanggung jawab.

Alur: **Front-end → Back-end (Express) → AI Engine (FastAPI) / Gemini API**.
Front-end tidak pernah memanggil AI Engine atau Gemini secara langsung.

---

## 1. AI Engine (FastAPI), dipanggil oleh Back-end

Base URL lokal: `http://localhost:8000` (diisi di `FASTAPI_URL` pada `.env` back-end).
Dokumentasi interaktif (Swagger): `<base-url>/docs`.

### `GET /health`
```json
{ "status": "healthy", "model_ready": true, "model_name": "Random Forest Regressor" }
```
`status` bernilai `degraded` jika file model gagal dimuat. API tetap menjawab dengan perhitungan cadangan (`is_fallback: true`).

### `POST /api/v1/predict-stock`
Dipanggil setiap kali pesanan memotong stok sebuah bahan utama.

Request:
```json
{
  "bahan": "baso_aci_ayam",
  "stok_saat_ini_pcs": 40,
  "pemakaian_1_jam_terakhir": 10,
  "pesanan_1_jam_terakhir": 12,
  "rata_rata_pemakaian_per_pesanan": 0.9,
  "jam": 12,
  "is_weekend": 0
}
```

| Field | Tipe | Cara back-end menghitung |
| :--- | :--- | :--- |
| `bahan` | string | Salah satu: `baso_aci_original`, `baso_aci_ayam`, `baso_aci_keju`, `cuangki_lidah`, `cuangki_tahu`, `tiktuk_cikur` |
| `stok_saat_ini_pcs` | int ≥ 0 | Sisa stok bahan setelah pesanan ini dipotong |
| `pemakaian_1_jam_terakhir` | int ≥ 0 | Total pcs bahan ini terpakai dalam 60 menit terakhir |
| `pesanan_1_jam_terakhir` | int ≥ 0 | Jumlah pesanan (semua menu) dalam 60 menit terakhir |
| `rata_rata_pemakaian_per_pesanan` | float > 0 | `0.7 × (total pcs bahan ini di 30 pesanan terakhir ÷ 30) + 0.3 × RATA_GLOBAL[bahan]`, minimal 0.05. Pesanan yang tidak memakai bahan ini dihitung 0 (tidak di-skip); pesanan terbaru ikut dihitung; jika belum ada 30 pesanan, bagi dengan jumlah yang ada. `RATA_GLOBAL`: baso_aci_original 0.9911, baso_aci_ayam 0.9866, baso_aci_keju 0.9893, cuangki_lidah 0.7426, cuangki_tahu 0.7339, tiktuk_cikur 0.3861 |
| `jam` | int 0-23 | Jam pesanan |
| `is_weekend` | int 0/1 | 1 jika Sabtu atau Minggu |

Response `200`:
```json
{
  "bahan": "baso_aci_ayam",
  "nama_tampil": "Baso Aci Ayam",
  "stok_saat_ini_pcs": 5,
  "estimasi_sisa_pesanan": 4,
  "status": "WARNING",
  "pesan_peringatan": "PERINGATAN: Baso Aci Ayam menipis, perkiraan cukup untuk sekitar 4 pesanan lagi.",
  "trigger_gemini_recommendation": true,
  "is_fallback": false
}
```

| `status` | Arti | Saran tampilan di kasir |
| :--- | :--- | :--- |
| `SAFE` | Lebih dari 5 pesanan lagi | Tidak perlu peringatan |
| `WARNING` | 3 sampai 5 pesanan lagi | Banner kuning + saran menu dari Gemini |
| `CRITICAL` | 0 sampai 2 pesanan lagi | Banner merah + saran menu dari Gemini |
| `OUT_OF_STOCK` | Stok 0 | Menu terkait digelapkan |

Error `422`: input tidak valid (bahan tidak dikenal, angka negatif, jam di luar 0-23, field hilang). Format bawaan FastAPI: `{"detail": [ ... ]}`.

### `POST /api/v1/predict-stock/batch`
Request: `{ "items": [ <request predict-stock>, ... ] }` (1 sampai 20 item).
Response: `{ "total_items": 2, "perlu_perhatian": 1, "predictions": [ <response predict-stock>, ... ] }`.

---

## 2. Endpoint AI di Back-end (Express), dipanggil oleh Front-end

Prefix: `/api/v1/ai`.

### `POST /api/v1/ai/early-warning`
Body sama dengan request `predict-stock` di atas. Back-end memanggil AI Engine (timeout 3 detik, fallback rumus jika gagal), lalu memanggil Gemini jika `trigger_gemini_recommendation` bernilai `true`.

Response `200`:
```json
{
  "success": true,
  "data": {
    "prediction": { "...": "response predict-stock" },
    "recommendation": {
      "source": "gemini-api",
      "recommendation": "Baso Aci Ayam tinggal sedikit, Kak. Bagaimana kalau coba Baso Rangu Komplit yang sama gurihnya?",
      "isFallback": false
    }
  }
}
```
`recommendation` bernilai `null` jika status `SAFE`. Jika Gemini gagal atau kuota habis, `source` bernilai `static-fallback` dan `isFallback` bernilai `true`.

### `POST /api/v1/ai/daily-summary`
Request:
```json
{
  "tanggal": "2026-12-07",
  "ringkasanStok": [
    { "bahan": "baso_aci_ayam", "stok_awal": 1000, "terpakai": 960, "sisa_stok": 40, "status": "WARNING" }
  ]
}
```
Response `200`: `{ "success": true, "data": { "source": "gemini-api", "summary": "...", "isFallback": false } }`.

Error `400` (validasi Joi): `{ "success": false, "message": "Input tidak valid", "errors": ["..."] }`.

---

## 3. Endpoint pesanan dan stok

_Diisi tim Full-Stack._
