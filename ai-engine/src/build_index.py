"""Membangun indeks RAG: memotong basis pengetahuan, membuat embedding, dan menyimpannya di FAISS.

Jalankan dari folder ai-engine (setelah python -m src.build_knowledge):
    python -m src.build_index

Model embedding: TF-IDF (kata + potongan huruf) yang dipadatkan dengan TruncatedSVD (Latent Semantic
Analysis), dilatih dari basis pengetahuan dan contoh pertanyaan intent. Dipilih karena ringan (muat di
RAM server gratis 512 MB) dan bisa dilatih ulang tanpa mengunduh model dari internet.

Hasil:
    models/rag_embedder.joblib   model embedding
    models/rag_index.faiss       vector database FAISS (inner product = cosine similarity)
    models/rag_chunks.json       teks dan sumber tiap potongan
    models/rag_eval.json         hasil uji pencarian (hit@1, hit@3)
"""

import json
import re
from pathlib import Path

import faiss
import joblib
import numpy as np
import pandas as pd
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import Normalizer

ROOT = Path(__file__).resolve().parents[1]
KNOWLEDGE_DIR = ROOT / "knowledge"
DATA_DIR = ROOT / "data"
MODEL_DIR = ROOT / "models"
N_COMPONENTS = 64
RANDOM_STATE = 42

# Pertanyaan uji pencarian: (pertanyaan, judul potongan yang seharusnya ditemukan)
RETRIEVAL_TESTS = [
    ("harga baso aci komplit berapa", "Menu Baso Aci Komplit"),
    ("seblak campur harganya", "Menu Seblak Campur"),
    ("paket lengkap pake bahan apa aja", "Menu Paket Lengkap"),
    ("minuman apa aja yang dijual", "Kategori Minuman"),
    ("topping yang tersedia apa saja", "Kategori Topping"),
    ("menu apa yang pakai baso rangu", "Bahan Baso Rangu"),
    ("tiktuk cikur dipakai di menu apa", "Bahan Tiktuk Cikur"),
    ("lemon tea berapa", "Menu Lemon Tea"),
    ("jam berapa kedai paling rame", "2. Kapan hari dan jam paling sibuk?"),
    ("bahan apa yang paling sering habis", "3. Bahan apa yang paling sering habis?"),
    ("menu yang omzetnya paling besar", "1. Menu apa yang paling laris dan menyumbang omzet terbesar?"),
    ("seberapa akurat model prediksi stok", "4. Seberapa akurat model prediksi stok habis?"),
    ("cara batalin pesanan", "Membatalkan pesanan"),
    ("cara menambah stok setelah belanja", "Koreksi stok bahan"),
    ("status warning artinya apa", "Arti status peringatan stok"),
    ("kenapa menu menggelap ga bisa dipilih", "Menu tidak tersedia atau menggelap"),
    ("cara pilih isi baso aci cuma keju", "Opsi isi Baso Aci Komplit"),
    ("tombol mulai masak buat apa", "Status pesanan di dapur"),
    ("saran menu pengganti dari ai", "Saran menu pengganti dari AI"),
    ("reset data demo itu apa", "Reset data demo"),
]


def load_chunks() -> list[dict]:
    chunks = []
    for path in sorted(KNOWLEDGE_DIR.glob("*.md")):
        text = path.read_text(encoding="utf-8")
        for sec in re.split(r"^## ", text, flags=re.M)[1:]:
            title, _, body = sec.partition("\n")
            body = body.strip()
            if body:
                chunks.append({"id": len(chunks), "sumber": path.name, "judul": title.strip(),
                               "teks": f"{title.strip()}. {body}"})
    return chunks


def make_embedder(n_components: int) -> Pipeline:
    return Pipeline([
        ("tfidf", FeatureUnion([
            ("kata", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
            ("huruf", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)),
        ])),
        ("svd", TruncatedSVD(n_components=n_components, random_state=RANDOM_STATE)),
        ("norm", Normalizer(copy=False)),
    ])


def embed(embedder: Pipeline, texts) -> np.ndarray:
    return np.ascontiguousarray(embedder.transform(list(texts)), dtype="float32")


def evaluate(embedder, index, chunks) -> dict:
    titles = [c["judul"] for c in chunks]
    rows, hit1, hit3 = [], 0, 0
    for q, expected in RETRIEVAL_TESTS:
        scores, ids = index.search(embed(embedder, [q]), 3)
        found = [titles[i] for i in ids[0]]
        hit1 += found[0] == expected
        hit3 += expected in found
        rows.append({"pertanyaan": q, "seharusnya": expected, "top3": found,
                     "skor_top1": round(float(scores[0][0]), 3)})
    n = len(RETRIEVAL_TESTS)
    return {"n": n, "hit_at_1": hit1 / n, "hit_at_3": hit3 / n, "detail": rows}


def main():
    chunks = load_chunks()
    questions = pd.read_csv(DATA_DIR / "intent_train.csv")["teks"].tolist()
    corpus = [c["teks"] for c in chunks] + questions
    n_components = min(N_COMPONENTS, len(corpus) - 1)

    embedder = make_embedder(n_components).fit(corpus)
    vectors = embed(embedder, [c["teks"] for c in chunks])
    index = faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)

    report = evaluate(embedder, index, chunks)
    print(f"{len(chunks)} potongan, dimensi embedding {vectors.shape[1]}")
    print(f"Uji pencarian: hit@1 {report['hit_at_1']:.2f}, hit@3 {report['hit_at_3']:.2f} dari {report['n']} pertanyaan")
    for r in report["detail"]:
        if r["top3"][0] != r["seharusnya"]:
            print(f"  '{r['pertanyaan']}' -> {r['top3']} (seharusnya {r['seharusnya']})")

    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(embedder, MODEL_DIR / "rag_embedder.joblib", compress=3)
    faiss.write_index(index, str(MODEL_DIR / "rag_index.faiss"))
    (MODEL_DIR / "rag_chunks.json").write_text(json.dumps(chunks, ensure_ascii=False, indent=1), encoding="utf-8")
    (MODEL_DIR / "rag_eval.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
