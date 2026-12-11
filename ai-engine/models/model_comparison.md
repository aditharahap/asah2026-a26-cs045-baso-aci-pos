Evaluasi: 5-fold GroupKFold per siklus stok, 729 baris dari 10 siklus habis-restock. Baris dengan stok 0 tidak dipakai karena API langsung mengembalikan OUT_OF_STOCK tanpa model.

| Model | MAE (pesanan) | RMSE (pesanan) | R² | Status |
| :--- | :---: | :---: | :---: | :--- |
| **Extra Trees Regressor (Tuned + Critical Weight)** | 8,67 ± 4,30 | 10,74 | 0,753 | **Dipilih** |
| Random Forest Regressor (Tuned + Critical Weight) | 9,22 ± 4,25 | 11,23 | 0,734 | Pembanding |
| Random Forest Regressor (Default) | 9,92 ± 4,48 | 12,02 | 0,699 | Pembanding |
| Gradient Boosting Regressor | 10,23 ± 4,36 | 12,17 | 0,692 | Pembanding |
| Ridge Regression | 14,35 ± 5,24 | 16,78 | 0,444 | Pembanding |
| Rule-based (stok / rata-rata pemakaian) | 16,74 ± 4,17 | 23,84 | -0,135 | Baseline tanpa ML |
