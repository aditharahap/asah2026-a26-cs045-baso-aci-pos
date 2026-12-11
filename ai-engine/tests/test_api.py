from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

BASE = {
    "bahan": "baso_aci_ayam",
    "stok_saat_ini_pcs": 40,
    "pemakaian_1_jam_terakhir": 25,
    "pesanan_1_jam_terakhir": 12,
    "rata_rata_pemakaian_per_pesanan": 0.9,
    "jam": 12,
    "is_weekend": 0,
}


def test_health_model_loaded():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["model_ready"] is True


def test_predict_valid():
    r = client.post("/api/v1/predict-stock", json=BASE)
    assert r.status_code == 200
    body = r.json()
    assert body["status"] in {"SAFE", "WARNING", "CRITICAL"}
    assert body["estimasi_sisa_pesanan"] >= 0
    assert body["is_fallback"] is False


def test_stok_habis_tanpa_model():
    r = client.post("/api/v1/predict-stock", json={**BASE, "stok_saat_ini_pcs": 0})
    assert r.json()["status"] == "OUT_OF_STOCK"
    assert r.json()["trigger_gemini_recommendation"] is True


def test_stok_kecil_memicu_peringatan():
    r = client.post("/api/v1/predict-stock", json={**BASE, "stok_saat_ini_pcs": 3})
    assert r.json()["status"] in {"WARNING", "CRITICAL"}


def test_input_tidak_valid_ditolak():
    for bad in ({**BASE, "bahan": "kerupuk"}, {**BASE, "stok_saat_ini_pcs": -5}, {**BASE, "jam": 25}, {"bahan": "baso_aci_ayam"}):
        assert client.post("/api/v1/predict-stock", json=bad).status_code == 422


def test_batch():
    r = client.post("/api/v1/predict-stock/batch", json={"items": [BASE, {**BASE, "bahan": "tiktuk_cikur", "stok_saat_ini_pcs": 0}]})
    assert r.status_code == 200
    assert r.json()["total_items"] == 2
    assert r.json()["perlu_perhatian"] >= 1
