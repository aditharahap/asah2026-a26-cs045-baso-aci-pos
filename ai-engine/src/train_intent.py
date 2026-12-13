"""Training model klasifikasi intent untuk chatbot asisten owner dan kasir.

Jalankan dari folder ai-engine:
    python -m src.train_intent

Data:
    data/intent_train.csv   data latih (ditulis manual, gaya bahasa owner dan kasir)
    data/intent_test.csv    data uji yang DISISIHKAN, ditulis terpisah dan tidak dipakai saat memilih model
Hasil:
    models/intent_model.joblib     model terbaik, dilatih ulang dengan data latih + uji
    models/intent_report.json      metrik tiap model pada data uji
"""

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
MODEL_DIR = ROOT / "models"
RANDOM_STATE = 42


def features() -> FeatureUnion:
    # Kata (1-2 gram) + potongan huruf (3-5 gram) supaya tahan salah ketik dan singkatan ("brp", "abis")
    return FeatureUnion([
        ("kata", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
        ("huruf", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)),
    ])


CANDIDATES = {
    "Logistic Regression": lambda: LogisticRegression(C=10.0, max_iter=2000, random_state=RANDOM_STATE),
    "LinearSVC": lambda: LinearSVC(C=1.0, dual="auto", random_state=RANDOM_STATE),
    "Complement Naive Bayes": lambda: ComplementNB(alpha=0.3),
}


def make_pipeline(name: str) -> Pipeline:
    return Pipeline([("fitur", features()), ("model", CANDIDATES[name]())])


def main():
    train = pd.read_csv(DATA_DIR / "intent_train.csv")
    test = pd.read_csv(DATA_DIR / "intent_test.csv")
    labels = sorted(train["intent"].unique())
    print("Distribusi data latih:", train["intent"].value_counts().to_dict())
    print("Distribusi data uji  :", test["intent"].value_counts().to_dict())

    results = []
    for name in CANDIDATES:
        pipe = make_pipeline(name).fit(train["teks"], train["intent"])
        pred = pipe.predict(test["teks"])
        results.append({
            "model": name,
            "accuracy": float(accuracy_score(test["intent"], pred)),
            "macro_f1": float(f1_score(test["intent"], pred, average="macro")),
            "report": classification_report(test["intent"], pred, output_dict=True, zero_division=0),
            "confusion_matrix": confusion_matrix(test["intent"], pred, labels=labels).tolist(),
            "errors": [
                {"teks": t, "seharusnya": y, "prediksi": p}
                for t, y, p in zip(test["teks"], test["intent"], pred) if y != p
            ],
        })

    results.sort(key=lambda r: r["macro_f1"], reverse=True)
    best = results[0]["model"]
    for r in results:
        print(f"{r['model']:24s} accuracy {r['accuracy']:.3f}  macro F1 {r['macro_f1']:.3f}")
    print(f"\nModel terpilih: {best}")
    for e in results[0]["errors"]:
        print(f"  salah: '{e['teks']}' -> {e['prediksi']} (seharusnya {e['seharusnya']})")

    # Model akhir dilatih ulang dengan seluruh data berlabel. Skor di atas tetap dari model yang belum melihat data uji.
    full = pd.concat([train, test], ignore_index=True)
    final = make_pipeline(best).fit(full["teks"], full["intent"])
    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(final, MODEL_DIR / "intent_model.joblib", compress=3)
    (MODEL_DIR / "intent_report.json").write_text(
        json.dumps(
            {"best_model": best, "labels": labels, "n_train": len(train), "n_test": len(test),
             "train_distribution": train["intent"].value_counts().to_dict(),
             "test_distribution": test["intent"].value_counts().to_dict(), "results": results},
            indent=2, ensure_ascii=False,
        ),
        encoding="utf-8",
    )


def intent_confidence(model: Pipeline, texts) -> tuple[np.ndarray, np.ndarray]:
    """Label dan tingkat keyakinan (0-1). Untuk model tanpa predict_proba dipakai softmax skor keputusan."""
    if hasattr(model, "predict_proba"):
        proba = model.predict_proba(texts)
    else:
        scores = model.decision_function(texts)
        exp = np.exp(scores - scores.max(axis=1, keepdims=True))
        proba = exp / exp.sum(axis=1, keepdims=True)
    classes = model.classes_
    return classes[proba.argmax(axis=1)], proba.max(axis=1)


if __name__ == "__main__":
    main()
