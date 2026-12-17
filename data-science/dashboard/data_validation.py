import pandas as pd


REQUIRED_COLUMNS = {
    "transaksi.csv": (
        "order_id", "timestamp", "tanggal", "hari", "is_weekend", "jam", "channel",
        "metode_bayar", "menu_id", "menu", "kategori", "qty", "harga_satuan", "diskon", "subtotal",
    ),
    "stok_harian.csv": (
        "tanggal", "hari", "is_weekend", "bahan_id", "bahan", "satuan", "stok_awal_hari",
        "restock_masuk", "pemakaian", "stok_akhir_hari", "stok_habis", "kekurangan_pcs",
    ),
    "dataRiset.csv": (
        "platform", "hari", "tanggal", "jam", "tipe_hari", "presisi_waktu", "rating",
        "menu_dipesan", "tema", "sentimen", "catatan",
    ),
}

NUMERIC_COLUMNS = {
    "transaksi.csv": ("is_weekend", "jam", "qty", "harga_satuan", "diskon", "subtotal"),
    "stok_harian.csv": (
        "is_weekend", "stok_awal_hari", "restock_masuk", "pemakaian", "stok_akhir_hari",
        "stok_habis", "kekurangan_pcs",
    ),
}


def validate_dashboard_inputs(transactions, stock, reviews):
    datasets = {
        "transaksi.csv": transactions,
        "stok_harian.csv": stock,
        "dataRiset.csv": reviews,
    }
    errors = []

    for filename, frame in datasets.items():
        if filename == "dataRiset.csv" and frame.empty:
            continue
        if frame.empty:
            errors.append(f"{filename} tidak berisi baris data.")
            continue

        missing = [column for column in REQUIRED_COLUMNS[filename] if column not in frame.columns]
        if missing:
            errors.append(f"{filename} tidak memiliki kolom wajib: {', '.join(missing)}.")
            continue

        date_columns = ("timestamp", "tanggal") if filename == "transaksi.csv" else ("tanggal",)
        for column in date_columns:
            invalid_count = pd.to_datetime(frame[column], errors="coerce").isna().sum()
            if invalid_count:
                errors.append(f"{filename}: {invalid_count} nilai pada kolom '{column}' bukan tanggal yang valid.")

        numeric_columns = NUMERIC_COLUMNS.get(filename, ("rating",) if filename == "dataRiset.csv" else ())
        for column in numeric_columns:
            original = frame[column]
            invalid = pd.to_numeric(original, errors="coerce").isna()
            if filename == "dataRiset.csv":
                invalid &= original.notna()
            if invalid.any():
                errors.append(f"{filename}: kolom '{column}' berisi {int(invalid.sum())} nilai non-numerik.")

        if filename == "dataRiset.csv":
            rating = pd.to_numeric(frame["rating"], errors="coerce")
            invalid_rating = rating.notna() & ~rating.between(1, 5)
            if invalid_rating.any():
                errors.append("dataRiset.csv: nilai 'rating' harus berada pada rentang 1 sampai 5.")

    if not any("transaksi.csv tidak memiliki kolom wajib" in error for error in errors):
        if "qty" in transactions.columns:
            qty = pd.to_numeric(transactions["qty"], errors="coerce")
            if (qty.dropna() <= 0).any():
                errors.append("transaksi.csv: nilai 'qty' harus lebih besar dari 0.")

    if not any("stok_harian.csv tidak memiliki kolom wajib" in error for error in errors):
        if "stok_habis" in stock.columns:
            labels = pd.to_numeric(stock["stok_habis"], errors="coerce")
            if not labels.dropna().isin((0, 1)).all():
                errors.append("stok_harian.csv: 'stok_habis' hanya boleh berisi 0 atau 1.")

    if not reviews.empty and "sentimen" in reviews.columns:
        allowed_sentiments = {"Positif", "Negatif", "Campuran"}
        invalid = ~reviews["sentimen"].isin(allowed_sentiments) & reviews["sentimen"].notna()
        if invalid.any():
            errors.append("dataRiset.csv: label 'sentimen' harus Positif, Negatif, atau Campuran.")

    return errors
