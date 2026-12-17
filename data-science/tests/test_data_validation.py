import unittest
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "dashboard"))
from data_validation import validate_dashboard_inputs


class DashboardInputValidationTests(unittest.TestCase):
    def setUp(self):
        self.transactions = pd.DataFrame({
            "order_id": [1],
            "timestamp": ["2026-01-01 10:00:00"],
            "tanggal": ["2026-01-01"],
            "hari": ["Kamis"],
            "is_weekend": [0],
            "jam": [10],
            "channel": ["Dine-in"],
            "metode_bayar": ["Tunai"],
            "menu_id": ["M001"],
            "menu": ["Baso Aci"],
            "kategori": ["Menu Utama"],
            "qty": [1],
            "harga_satuan": [10000],
            "diskon": [0],
            "subtotal": [10000],
        })
        self.stock = pd.DataFrame({
            "tanggal": ["2026-01-01"],
            "hari": ["Kamis"],
            "is_weekend": [0],
            "bahan_id": ["B01"],
            "bahan": ["baso_aci"],
            "satuan": ["pcs"],
            "stok_awal_hari": [100],
            "restock_masuk": [0],
            "pemakaian": [10],
            "stok_akhir_hari": [90],
            "stok_habis": [0],
            "kekurangan_pcs": [0],
        })
        self.reviews = pd.DataFrame()

    def test_accepts_valid_required_datasets_and_optional_missing_reviews(self):
        self.assertEqual(validate_dashboard_inputs(self.transactions, self.stock, self.reviews), [])

    def test_reports_missing_columns_and_bad_dates(self):
        invalid_transactions = self.transactions.drop(columns=["menu_id"])
        invalid_stock = self.stock.assign(tanggal="bukan-tanggal")

        errors = validate_dashboard_inputs(invalid_transactions, invalid_stock, self.reviews)

        self.assertTrue(any("menu_id" in error for error in errors))
        self.assertTrue(any("tanggal" in error for error in errors))

    def test_rejects_non_positive_quantity_and_invalid_review_fields(self):
        invalid_transactions = self.transactions.assign(qty=0)
        reviews = pd.DataFrame({
            "platform": ["GoFood"], "hari": ["Kamis"], "tanggal": ["bukan-tanggal"],
            "jam": [None], "tipe_hari": ["Weekday"], "presisi_waktu": ["Tanggal Eksak"],
            "rating": [6], "menu_dipesan": ["Baso Aci"], "tema": ["Rasa"],
            "sentimen": ["Tidak diketahui"], "catatan": ["Enak"],
        })

        errors = validate_dashboard_inputs(invalid_transactions, self.stock, reviews)

        self.assertTrue(any("qty" in error for error in errors))
        self.assertTrue(any("tanggal" in error for error in errors))
        self.assertTrue(any("rating" in error for error in errors))
        self.assertTrue(any("sentimen" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
