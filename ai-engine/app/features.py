"""Definisi fitur bersama untuk training (src/train.py) dan serving (app/main.py).

Semua konstanta dan perhitungan fitur ada di satu tempat supaya fitur yang
dipakai saat training sama persis dengan fitur yang dihitung saat prediksi.
"""

# Kapasitas stok penuh per bahan (pcs), sama dengan stok_awal di data-science/data/ref_bahan.csv
STOK_KAPASITAS = {
    "baso_aci_original": 1000,
    "baso_aci_ayam": 1000,
    "baso_aci_keju": 1000,
    "cuangki_lidah": 4200,
    "cuangki_tahu": 1000,
    "tiktuk_cikur": 500,
}

LABEL_BAHAN = {
    "baso_aci_original": "Baso Aci Original",
    "baso_aci_ayam": "Baso Aci Ayam",
    "baso_aci_keju": "Baso Aci Keju",
    "cuangki_lidah": "Cuangki Lidah",
    "cuangki_tahu": "Cuangki Tahu",
    "tiktuk_cikur": "Tiktuk Cikur",
}

NUM_FEATURES = [
    "stok_saat_ini_pcs",
    "rasio_stok",
    "pemakaian_1_jam_terakhir",
    "pesanan_1_jam_terakhir",
    "rata_rata_pemakaian_per_pesanan",
    "est_runway_orders",
    "jam",
    "is_weekend",
]
CAT_FEATURES = ["bahan"]
ALL_FEATURES = NUM_FEATURES + CAT_FEATURES
TARGET = "sisa_pesanan_sebelum_habis"

# Batas status peringatan (dalam jumlah pesanan)
BATAS_CRITICAL = 2
BATAS_WARNING = 5

MIN_PEMAKAIAN = 0.05  # pengaman pembagian dengan nol


def rule_based_estimate(stok_saat_ini_pcs: float, rata_rata_pemakaian_per_pesanan: float) -> float:
    """Perkiraan sederhana tanpa model: sisa stok dibagi rata-rata pemakaian per pesanan.

    Dipakai sebagai baseline pembanding model dan sama dengan logika fallback di backend.
    """
    return stok_saat_ini_pcs / max(rata_rata_pemakaian_per_pesanan, MIN_PEMAKAIAN)


def build_feature_row(
    bahan: str,
    stok_saat_ini_pcs: float,
    pemakaian_1_jam_terakhir: float,
    pesanan_1_jam_terakhir: float,
    rata_rata_pemakaian_per_pesanan: float,
    jam: int,
    is_weekend: int,
) -> dict:
    """Menyusun satu baris fitur dengan urutan dan nama kolom yang dipakai model."""
    return {
        "stok_saat_ini_pcs": stok_saat_ini_pcs,
        "rasio_stok": round(stok_saat_ini_pcs / STOK_KAPASITAS[bahan], 4),
        "pemakaian_1_jam_terakhir": pemakaian_1_jam_terakhir,
        "pesanan_1_jam_terakhir": pesanan_1_jam_terakhir,
        "rata_rata_pemakaian_per_pesanan": rata_rata_pemakaian_per_pesanan,
        "est_runway_orders": round(rule_based_estimate(stok_saat_ini_pcs, rata_rata_pemakaian_per_pesanan), 4),
        "jam": jam,
        "is_weekend": is_weekend,
        "bahan": bahan,
    }


def status_from_estimate(est_orders: int, stok_saat_ini_pcs: float) -> str:
    if stok_saat_ini_pcs <= 0:
        return "OUT_OF_STOCK"
    if est_orders <= BATAS_CRITICAL:
        return "CRITICAL"
    if est_orders <= BATAS_WARNING:
        return "WARNING"
    return "SAFE"
