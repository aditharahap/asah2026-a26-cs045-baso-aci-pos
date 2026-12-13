"""Training dan perbandingan model Early Warning stok.

Jalankan dari folder ai-engine:
    python -m src.train

Hasil:
    models/stock_early_warning_model.joblib  model terbaik (dilatih ulang dengan seluruh data)
    models/model_comparison.json             metrik tiap model per fold
    models/model_comparison.md               tabel perbandingan untuk README
"""

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import ExtraTreesRegressor, GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.features import (
    ALL_FEATURES,
    CAT_FEATURES,
    MIN_PEMAKAIAN,
    NUM_FEATURES,
    STOK_KAPASITAS,
    TARGET,
    build_feature_row,
)

ROOT = Path(__file__).resolve().parents[1]  # folder ai-engine
DATA_DIR = ROOT.parent / "data-science" / "data"
MODEL_DIR = ROOT / "models"

STOCK_COLS = [f"{b}_pcs" for b in STOK_KAPASITAS]
MAX_HORIZON = 80  # hanya pakai baris yang habis dalam <= 80 pesanan ke depan
N_FOLDS = 5
RANDOM_STATE = 42


def build_training_dataset(trx_path: Path, stk_path: Path) -> pd.DataFrame:
    """Simulasi pemakaian stok per pesanan dari data transaksi sintetis tim DS.

    Target: berapa pesanan lagi sampai stok bahan habis, dihitung dari pesanan setelahnya.
    Fitur hanya memakai informasi sampai pesanan saat ini (tidak melihat masa depan).
    """
    trx = pd.read_csv(trx_path)
    stk = pd.read_csv(stk_path)

    trx["timestamp"] = pd.to_datetime(trx["timestamp"])
    trx["tanggal"] = pd.to_datetime(trx["tanggal"]).dt.date
    stk["tanggal"] = pd.to_datetime(stk["tanggal"]).dt.date

    orders = (
        trx.groupby(["order_id", "timestamp", "tanggal", "is_weekend", "jam"], as_index=False)
        .agg({c: "sum" for c in STOCK_COLS})
        .sort_values("timestamp")
        .reset_index(drop=True)
    )

    order_times = orders["timestamp"].values
    left_idx = np.searchsorted(order_times, order_times - np.timedelta64(60, "m"), side="left")
    orders["pesanan_1_jam_terakhir"] = np.arange(len(orders)) - left_idx + 1

    restock_lookup = stk.set_index(["tanggal", "bahan"])["restock_masuk"].to_dict()
    records = []

    for col in STOCK_COLS:
        bahan = col.removesuffix("_pcs")
        kapasitas = STOK_KAPASITAS[bahan]
        usage_arr = orders[col].to_numpy()
        global_mean_usage = float(usage_arr.mean())

        stok_now, current_day, cycle_num = kapasitas, None, 1
        history = []

        for idx in range(len(orders)):
            row_date = orders.at[idx, "tanggal"]
            if row_date != current_day:
                current_day = row_date
                if restock_lookup.get((current_day, bahan), 0) > 0:
                    stok_now = kapasitas
                    cycle_num += 1

            stok_now = max(0, stok_now - int(usage_arr[idx]))
            u60 = int(usage_arr[left_idx[idx] : idx + 1].sum())
            win_start = max(0, idx - 29)
            r_avg = float(0.7 * usage_arr[win_start : idx + 1].mean() + 0.3 * global_mean_usage)
            r_avg = max(r_avg, MIN_PEMAKAIAN)

            row = build_feature_row(
                bahan=bahan,
                stok_saat_ini_pcs=stok_now,
                pemakaian_1_jam_terakhir=u60,
                pesanan_1_jam_terakhir=int(orders.at[idx, "pesanan_1_jam_terakhir"]),
                rata_rata_pemakaian_per_pesanan=round(r_avg, 4),
                jam=int(orders.at[idx, "jam"]),
                is_weekend=int(orders.at[idx, "is_weekend"]),
            )
            row["cycle_id"] = f"{bahan}_c{cycle_num}"
            history.append(row)

        cum_usage = np.cumsum(usage_arr)
        for i, row in enumerate(history):
            s_now = row["stok_saat_ini_pcs"]
            if s_now == 0:
                rem_orders = 0
            else:
                # pesanan ke-berapa setelah i yang membuat pemakaian kumulatif >= stok saat ini
                target_cum = cum_usage[i] + s_now
                j = int(np.searchsorted(cum_usage, target_cum, side="left"))
                rem_orders = j - i if j < len(orders) else int(round(s_now / max(global_mean_usage, MIN_PEMAKAIAN)))
            if rem_orders <= MAX_HORIZON:
                row[TARGET] = rem_orders
                records.append(row)

    return pd.DataFrame(records)


def make_pipeline(regressor) -> Pipeline:
    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUM_FEATURES),
            ("cat", OneHotEncoder(handle_unknown="ignore"), CAT_FEATURES),
        ]
    )
    return Pipeline([("prep", preprocessor), ("model", regressor)])


CANDIDATES = {
    "Ridge Regression": lambda: Ridge(alpha=1.0),
    "Extra Trees Regressor (Tuned + Critical Weight)": lambda: ExtraTreesRegressor(
        n_estimators=300, max_depth=5, min_samples_leaf=4, max_features=0.8, random_state=RANDOM_STATE, n_jobs=-1
    ),
    "Gradient Boosting Regressor": lambda: GradientBoostingRegressor(
        n_estimators=180, learning_rate=0.05, max_depth=3, min_samples_leaf=5, random_state=RANDOM_STATE
    ),
    "Random Forest Regressor (Default)": lambda: RandomForestRegressor(
        n_estimators=200, max_depth=8, min_samples_leaf=5, random_state=RANDOM_STATE, n_jobs=-1
    ),
    "Random Forest Regressor (Tuned + Critical Weight)": lambda: RandomForestRegressor(
        n_estimators=200, max_depth=4, min_samples_leaf=5, max_features=0.7, random_state=RANDOM_STATE, n_jobs=-1
    ),
}
BASELINE_NAME = "Rule-based (stok / rata-rata pemakaian)"

# Zona kritis: sisa <= 5 pesanan (batas WARNING/CRITICAL di API). Baris di zona ini diberi bobot 2x
# untuk kandidat "Critical Weight", karena kesalahan di zona ini paling merugikan kasir.
CRITICAL_ZONE = 5
CRITICAL_WEIGHT = 2.0


def fit_candidate(name: str, X, y) -> Pipeline:
    """Melatih satu kandidat. Dipakai saat evaluasi DAN saat training final,
    supaya model yang disimpan sama persis dengan model yang dinilai."""
    pipe = make_pipeline(CANDIDATES[name]())
    if "Critical Weight" in name:
        sw = np.where(np.asarray(y) <= CRITICAL_ZONE, CRITICAL_WEIGHT, 1.0)
        return pipe.fit(X, y, model__sample_weight=sw)
    return pipe.fit(X, y)


def score(y_true, y_pred) -> dict:
    return {
        "MAE": float(mean_absolute_error(y_true, y_pred)),
        "RMSE": float(root_mean_squared_error(y_true, y_pred)),
        "R2": float(r2_score(y_true, y_pred)),
    }


def compare_models(df: pd.DataFrame) -> pd.DataFrame:
    """Cross-validation per siklus stok (GroupKFold) dengan pembobotan zona kritis."""
    X, y, groups = df[ALL_FEATURES], df[TARGET], df["cycle_id"]
    fold_scores = {name: [] for name in [*CANDIDATES, BASELINE_NAME]}

    for train_idx, test_idx in GroupKFold(n_splits=N_FOLDS).split(X, y, groups):
        X_tr, X_te, y_tr, y_te = X.iloc[train_idx], X.iloc[test_idx], y.iloc[train_idx], y.iloc[test_idx]
        fold_scores[BASELINE_NAME].append(score(y_te, X_te["est_runway_orders"]))

        for name in CANDIDATES:
            preds = np.clip(fit_candidate(name, X_tr, y_tr).predict(X_te), 0, None)
            fold_scores[name].append(score(y_te, preds))

    rows = []
    for name, folds in fold_scores.items():
        f = pd.DataFrame(folds)
        rows.append({
            "Model": name,
            "MAE": f["MAE"].mean(),
            "MAE_std": f["MAE"].std(),
            "RMSE": f["RMSE"].mean(),
            "R2": f["R2"].mean(),
            "folds": folds,
        })
    return pd.DataFrame(rows).sort_values("MAE").reset_index(drop=True)


def to_markdown(results: pd.DataFrame, best_name: str, n_rows: int, n_cycles: int) -> str:
    lines = [
        f"Evaluasi: {N_FOLDS}-fold GroupKFold per siklus stok, {n_rows} baris dari {n_cycles} siklus habis-restock. "
        "Baris dengan stok 0 tidak dipakai karena API langsung mengembalikan OUT_OF_STOCK tanpa model.",
        "",
        "| Model | MAE (pesanan) | RMSE (pesanan) | R² | Status |",
        "| :--- | :---: | :---: | :---: | :--- |",
    ]
    for _, r in results.iterrows():
        if r["Model"] == best_name:
            status = "**Dipilih**"
        elif r["Model"] == BASELINE_NAME:
            status = "Baseline tanpa ML"
        else:
            status = "Pembanding"
        name = f"**{r['Model']}**" if r["Model"] == best_name else r["Model"]
        lines.append(
            f"| {name} | {id_num(r['MAE'])} ± {id_num(r['MAE_std'])} | {id_num(r['RMSE'])} "
            f"| {id_num(r['R2'], 3)} | {status} |"
        )
    return "\n".join(lines)


def id_num(x: float, digits: int = 2) -> str:
    """Format angka desimal gaya Indonesia (koma sebagai pemisah desimal)."""
    return f"{x:.{digits}f}".replace(".", ",")


def main():
    df = build_training_dataset(DATA_DIR / "transaksi.csv", DATA_DIR / "stok_harian.csv")
    df = df[df["stok_saat_ini_pcs"] > 0].reset_index(drop=True)
    n_cycles = df["cycle_id"].nunique()
    print(f"Dataset training: {len(df)} baris, {n_cycles} siklus stok")

    results = compare_models(df)
    ml_only = results[results["Model"] != BASELINE_NAME]
    best_name = ml_only.iloc[0]["Model"]  # kriteria utama: MAE terkecil

    print(results[["Model", "MAE", "MAE_std", "RMSE", "R2"]].round(3).to_string(index=False))

    best_pipe = fit_candidate(best_name, df[ALL_FEATURES], df[TARGET])

    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(best_pipe, MODEL_DIR / "stock_early_warning_model.joblib", compress=3)
    (MODEL_DIR / "model_comparison.json").write_text(
        json.dumps(
            {"best_model": best_name, "n_rows": len(df), "n_cycles": n_cycles, "n_folds": N_FOLDS,
             "results": results.to_dict(orient="records")},
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    (MODEL_DIR / "model_comparison.md").write_text(to_markdown(results, best_name, len(df), n_cycles) + "\n", encoding="utf-8")
    print(f"\nModel terbaik: {best_name}. Disimpan ke {MODEL_DIR / 'stock_early_warning_model.joblib'}")


if __name__ == "__main__":
    main()
