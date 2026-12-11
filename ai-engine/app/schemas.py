from typing import List, Literal

from pydantic import BaseModel, Field

BahanUtama = Literal[
    "baso_aci_original",
    "baso_aci_ayam",
    "baso_aci_keju",
    "cuangki_lidah",
    "cuangki_tahu",
    "tiktuk_cikur",
]
StatusStok = Literal["SAFE", "WARNING", "CRITICAL", "OUT_OF_STOCK"]


class StockPredictRequest(BaseModel):
    bahan: BahanUtama = Field(..., examples=["baso_aci_ayam"], description="Kode bahan utama")
    stok_saat_ini_pcs: int = Field(..., ge=0, examples=[40], description="Sisa stok bahan saat ini (pcs)")
    pemakaian_1_jam_terakhir: int = Field(..., ge=0, examples=[25], description="Total pcs terpakai 60 menit terakhir")
    pesanan_1_jam_terakhir: int = Field(..., ge=0, examples=[12], description="Jumlah pesanan 60 menit terakhir")
    rata_rata_pemakaian_per_pesanan: float = Field(
        ...,
        gt=0,
        examples=[0.9],
        description=(
            "Rata-rata pcs bahan ini per pesanan dari 30 pesanan terakhir, dihitung dari SEMUA pesanan "
            "(pesanan yang tidak memakai bahan ini dihitung 0). Nilai wajar sekitar 0,3 sampai 1,5."
        ),
    )
    jam: int = Field(..., ge=0, le=23, examples=[12], description="Jam transaksi (0-23)")
    is_weekend: int = Field(..., ge=0, le=1, examples=[0], description="1 jika Sabtu/Minggu, 0 jika hari kerja")


class StockPredictResponse(BaseModel):
    bahan: str
    nama_tampil: str
    stok_saat_ini_pcs: int
    estimasi_sisa_pesanan: int
    status: StatusStok
    pesan_peringatan: str
    trigger_gemini_recommendation: bool
    is_fallback: bool = Field(False, description="True jika hasil dari perhitungan cadangan, bukan model")


class BatchStockPredictRequest(BaseModel):
    items: List[StockPredictRequest] = Field(..., min_length=1, max_length=20)


class BatchStockPredictResponse(BaseModel):
    total_items: int
    perlu_perhatian: int = Field(..., description="Jumlah bahan berstatus WARNING, CRITICAL, atau OUT_OF_STOCK")
    predictions: List[StockPredictResponse]


class HealthResponse(BaseModel):
    status: Literal["healthy", "degraded"]
    model_ready: bool
    model_name: str | None = None

SentimenLabel = Literal["Positif", "Negatif", "Campuran"]


class SentimentPredictRequest(BaseModel):
    catatan: str = Field(..., min_length=2, examples=["Kuah bocinya pas dan tulang rangunya enak banget"])


class SentimentPredictResponse(BaseModel):
    catatan: str
    sentimen: SentimenLabel
    confidence_score: float
    is_fallback: bool = False


class BatchSentimentRequest(BaseModel):
    ulasan: List[str] = Field(..., min_length=1, max_length=100)


class BatchSentimentResponse(BaseModel):
    total_ulasan: int
    ringkasan: dict
    predictions: List[SentimentPredictResponse]