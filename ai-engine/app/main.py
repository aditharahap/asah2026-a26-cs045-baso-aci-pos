"""REST API serving model Early Warning stok bahan utama.

Jalankan lokal dari folder ai-engine:
    uvicorn app.main:app --reload --port 8000
Dokumentasi interaktif: http://localhost:8000/docs
"""

import json
import logging
import os
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app.features import LABEL_BAHAN, build_feature_row, rule_based_estimate, status_from_estimate
from app.schemas import (
    BatchStockPredictRequest,
    BatchStockPredictResponse,
    HealthResponse,
    StockPredictRequest,
    StockPredictResponse,
)

logger = logging.getLogger("ai-engine")

ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = Path(os.getenv("MODEL_PATH", ROOT / "models" / "stock_early_warning_model.joblib"))
COMPARISON_PATH = ROOT / "models" / "model_comparison.json"


def load_model():
    try:
        model = joblib.load(MODEL_PATH)
        name = None
        if COMPARISON_PATH.exists():
            name = json.loads(COMPARISON_PATH.read_text()).get("best_model")
        logger.info("Model dimuat dari %s (%s)", MODEL_PATH, name)
        return model, name
    except Exception as exc:  # API tetap hidup dengan perhitungan cadangan
        logger.error("Gagal memuat model %s: %s", MODEL_PATH, exc)
        return None, None


model, model_name = load_model()

app = FastAPI(
    title="Stock Early Warning API",
    description=(
        "Prediksi berapa pesanan lagi sebelum bahan utama Kedai Baso Aci Classic Cileungsi habis. "
        "Dipanggil oleh back-end aplikasi kasir, bukan langsung dari front-end."
    ),
    version="1.1.0",
)

allowed_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=allowed_origins, allow_methods=["GET", "POST"], allow_headers=["*"])


def predict_one(req: StockPredictRequest) -> StockPredictResponse:
    nama = LABEL_BAHAN[req.bahan]

    if req.stok_saat_ini_pcs == 0:
        return StockPredictResponse(
            bahan=req.bahan,
            nama_tampil=nama,
            stok_saat_ini_pcs=0,
            estimasi_sisa_pesanan=0,
            status="OUT_OF_STOCK",
            pesan_peringatan=f"Stok {nama} HABIS (0 pcs). Menu terkait otomatis dinonaktifkan.",
            trigger_gemini_recommendation=True,
        )

    row = build_feature_row(**req.model_dump())
    is_fallback = model is None
    if is_fallback:
        raw = rule_based_estimate(req.stok_saat_ini_pcs, req.rata_rata_pemakaian_per_pesanan)
    else:
        try:
            raw = float(model.predict(pd.DataFrame([row]))[0])
        except Exception as exc:
            logger.error("Inferensi gagal, pakai perhitungan cadangan: %s", exc)
            raw, is_fallback = rule_based_estimate(req.stok_saat_ini_pcs, req.rata_rata_pemakaian_per_pesanan), True

    est = max(0, int(round(raw)))
    status = status_from_estimate(est, req.stok_saat_ini_pcs)

    if est == 0:
        pesan = f"KRITIS: sisa {nama} ({req.stok_saat_ini_pcs} pcs) kemungkinan tidak cukup untuk pesanan berikutnya!"
    elif status == "CRITICAL":
        pesan = f"KRITIS: {nama} diperkirakan habis dalam {est} pesanan lagi!"
    elif status == "WARNING":
        pesan = f"PERINGATAN: {nama} menipis, perkiraan cukup untuk sekitar {est} pesanan lagi."
    else:
        pesan = f"Stok {nama} aman (sekitar {est} pesanan lagi)."

    return StockPredictResponse(
        bahan=req.bahan,
        nama_tampil=nama,
        stok_saat_ini_pcs=req.stok_saat_ini_pcs,
        estimasi_sisa_pesanan=est,
        status=status,
        pesan_peringatan=pesan,
        trigger_gemini_recommendation=status != "SAFE",
        is_fallback=is_fallback,
    )


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse(url="/docs")


@app.get("/health", response_model=HealthResponse, tags=["System"])
def health_check():
    return HealthResponse(status="healthy" if model else "degraded", model_ready=model is not None, model_name=model_name)


@app.post("/api/v1/predict-stock", response_model=StockPredictResponse, tags=["Prediksi"])
def predict_stock(req: StockPredictRequest):
    """Prediksi satu bahan. Dipanggil back-end setiap pesanan memotong stok bahan tersebut."""
    return predict_one(req)


@app.post("/api/v1/predict-stock/batch", response_model=BatchStockPredictResponse, tags=["Prediksi"])
def predict_stock_batch(req: BatchStockPredictRequest):
    """Prediksi beberapa bahan sekaligus, misalnya untuk menampilkan status semua bahan di layar kasir."""
    preds = [predict_one(item) for item in req.items]
    return BatchStockPredictResponse(
        total_items=len(preds),
        perlu_perhatian=sum(p.status != "SAFE" for p in preds),
        predictions=preds,
    )
