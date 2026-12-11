"""Training dan evaluasi model tambahan: Klasifikasi Sentimen Ulasan Pelanggan.

Jalankan dari folder ai-engine:
    python -m src.train_sentiment

Hasil:
    models/sentiment_model.joblib          model terbaik (LinearSVC balanced)
    models/sentiment_comparison.json       metrik evaluasi pada hold-out test set
"""

import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT.parent / "data-science" / "data" / "dataRiset.csv"
MODEL_DIR = ROOT / "models"
RANDOM_STATE = 42


def main():
    df = pd.read_csv(DATA_PATH)
    df["text"] = df["catatan"].fillna("").astype(str).str.strip()
    df["label"] = df["sentimen"].astype(str).str.strip()
    df = df[df["text"] != ""].reset_index(drop=True)

    class_dist = df["label"].value_counts().to_dict()
    print("Distribusi kelas sentimen (dataRiset.csv):", class_dist)

    X_train, X_test, y_train, y_test = train_test_split(
        df["text"],
        df["label"],
        test_size=0.20,
        stratify=df["label"],
        random_state=RANDOM_STATE,
    )

    candidates = {
        "LogisticRegression (Default - Tanpa Penanganan Imbalance)": Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=1)),
            ("clf", LogisticRegression(max_iter=1000, random_state=RANDOM_STATE)),
        ]),
        "LogisticRegression (Balanced + Tuned)": Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)),
            ("clf", LogisticRegression(C=3.0, class_weight="balanced", max_iter=1000, random_state=RANDOM_STATE)),
        ]),
        "ComplementNB (Imbalance-Aware)": Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)),
            ("clf", ComplementNB(alpha=0.5)),
        ]),
        "LinearSVC (Balanced + Tuned)": Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)),
            ("clf", LinearSVC(C=0.5, dual="auto", class_weight="balanced", random_state=RANDOM_STATE)),
        ]),
    }

    results = []
    best_pipe, best_f1, best_name = None, -1.0, ""

    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        acc = float(accuracy_score(y_test, preds))
        macro_f1 = float(f1_score(y_test, preds, average="macro", zero_division=0))
        weighted_f1 = float(f1_score(y_test, preds, average="weighted", zero_division=0))
        macro_prec = float(precision_score(y_test, preds, average="macro", zero_division=0))
        macro_rec = float(recall_score(y_test, preds, average="macro", zero_division=0))

        results.append({
            "Model": name,
            "Accuracy": round(acc, 3),
            "Macro_F1": round(macro_f1, 3),
            "Weighted_F1": round(weighted_f1, 3),
            "Macro_Precision": round(macro_prec, 3),
            "Macro_Recall": round(macro_rec, 3),
            "report": classification_report(y_test, preds, output_dict=True, zero_division=0),
        })

        if macro_f1 > best_f1:
            best_f1, best_pipe, best_name = macro_f1, pipe, name

    summary_df = pd.DataFrame(results)[["Model", "Accuracy", "Macro_F1", "Weighted_F1", "Macro_Precision", "Macro_Recall"]]
    print("\nHasil Evaluasi Hold-Out Test Set (20% / 40 ulasan):")
    print(summary_df.sort_values("Macro_F1", ascending=False).to_string(index=False))

    # Latih ulang model terbaik pada seluruh 200 ulasan untuk production serving
    final_pipe = candidates[best_name].fit(df["text"], df["label"])
    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(final_pipe, MODEL_DIR / "sentiment_model.joblib", compress=3)
    (MODEL_DIR / "sentiment_comparison.json").write_text(
        json.dumps(
            {
                "best_model": best_name,
                "total_rows": len(df),
                "test_rows": len(X_test),
                "class_distribution": class_dist,
                "results": results,
            },
            indent=2,
        )
    )
    print(f"\nModel sentimen terbaik ({best_name}) disimpan ke {MODEL_DIR / 'sentiment_model.joblib'}")


if __name__ == "__main__":
    main()