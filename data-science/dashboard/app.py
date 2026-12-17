import os
import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import pandas as pd
import numpy as np
import streamlit as st
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import accuracy_score, f1_score, mean_absolute_error, r2_score

from data_validation import validate_dashboard_inputs


def klasifikasi_sentimen_batch(ai_engine_url, ulasan):
    predictions = []
    for offset in range(0, len(ulasan), 100):
        batch = ulasan[offset : offset + 100]
        request = Request(
            f"{ai_engine_url.rstrip('/')}/api/v1/predict-sentiment/batch",
            data=json.dumps({"ulasan": batch}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urlopen(request, timeout=30) as response:
            result = json.loads(response.read().decode("utf-8"))

        batch_predictions = result.get("predictions")
        if not isinstance(batch_predictions, list) or len(batch_predictions) != len(batch):
            raise ValueError("Respons AI Engine tidak cocok dengan jumlah ulasan yang dikirim.")
        if any(
            not isinstance(item, dict)
            or item.get("sentimen") not in {"Positif", "Negatif", "Campuran"}
            for item in batch_predictions
        ):
            raise ValueError("Respons AI Engine berisi label sentimen yang tidak dikenal.")
        predictions.extend(batch_predictions)

    return predictions


# Konfigurasi Halaman Utama
st.set_page_config(
    page_title="Pusat Kontrol & Analitik - Baso Aci Classic Cileungsi",
    layout="wide",
    initial_sidebar_state="collapsed"
)

# Palet warna dan gaya tampilan
WARNA_UTAMA = "#5B5BD6"
WARNA_AKSEN = "#E5702A"
WARNA_POSITIF = "#12A594"
WARNA_BAHAYA = "#E5484D"
WARNA_NETRAL = "#3D405B"

st.markdown("""
<style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
    .stApp, .stApp p, .stApp label, .stApp h1, .stApp h2, .stApp h3, .stApp li, .stApp button, .stApp input, .stApp textarea { font-family: 'Inter', sans-serif; }
    .block-container { padding-top: 3.2rem; max-width: 1400px; }
    h1.judul-utama { margin: 0; padding: 0; line-height: 1.2; font-size: 1.65rem !important; white-space: nowrap; }
    .lencana-sim { font-size: 0.72rem; font-weight: 600; background: #FFF3E0; color: #B25E09; padding: 3px 10px; border-radius: 999px; margin-left: 12px; vertical-align: middle; letter-spacing: 0; white-space: nowrap; display: inline-block; }
    h1 { font-size: 1.9rem !important; font-weight: 700 !important; letter-spacing: -0.02em; color: #111827; }
    h2, h3 { font-weight: 600 !important; letter-spacing: -0.01em; color: #111827; }
    div[data-testid="stMetricLabel"] p { font-size: 0.85rem; color: #6B7280; font-weight: 500; }
    div[data-testid="stMetricValue"] { font-size: 1.6rem; font-weight: 700; color: #111827; }
    div[data-testid="stMetric"] { border-radius: 12px; }
    /* Tab bentuk pil (selector lama dan baru Streamlit) */
    button[data-baseweb="tab"], [data-testid="stTab"] { border-radius: 8px; padding: 6px 14px; font-weight: 500; color: #374151; height: auto; }
    button[data-baseweb="tab"][aria-selected="true"], [data-testid="stTab"][aria-selected="true"] { background-color: #EEF0FF; }
    button[data-baseweb="tab"][aria-selected="true"] p, [data-testid="stTab"][aria-selected="true"] p { color: #4338CA; }
    div[data-baseweb="tab-highlight"], div[data-baseweb="tab-border"], .react-aria-SelectionIndicator { display: none !important; }
    div[data-baseweb="tab-list"], [role="tablist"] { gap: 6px; border-bottom: none !important; box-shadow: none !important; }
    /* Kartu KPI */
    .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px; margin: 6px 0 4px; }
    .kpi { border: 1px solid #E5E7EB; border-radius: 12px; padding: 16px 18px; }
    .kpi .l { font-size: 0.92rem; color: #6B7280; font-weight: 500; }
    .kpi .v { font-size: 1.85rem; font-weight: 700; letter-spacing: -0.02em; margin: 6px 0 8px; line-height: 1.2; }
    .kpi .d { font-size: 0.85rem; font-weight: 600; display: inline-block; padding: 3px 10px; border-radius: 999px; }
    .kpi .d.up { background: #E6F6F3; color: #0B7A6B; }
    .kpi .d.dn { background: #FDECEC; color: #C23A3F; }
    .kpi .d.nt { background: #F1F2F4; color: #6B7280; }
    .kpi .c { font-size: 0.72rem; color: #9CA3AF; margin-left: 6px; }
    section[data-testid="stSidebar"] { background-color: #FAFAFB; border-right: 1px solid #E5E7EB; }
    div[data-testid="stDataFrame"] { border: 1px solid #E5E7EB; border-radius: 10px; }
    table.rekap { width: 100%; border-collapse: collapse; font-size: 0.9rem; border: none; }
    table.rekap th, table.rekap td { border: none; border-bottom: 1px solid #F1F2F4; background: transparent; }
    table.rekap th { text-align: left; color: #6B7280; font-weight: 500; font-size: 0.78rem; padding: 8px 6px; border-bottom: 1px solid #E5E7EB; }
    table.rekap td { padding: 10px 6px; color: #111827; }
    table.rekap .n { text-align: right; }
    .tbl-wrap table.rekap { margin: 0 !important; }
    .tbl-wrap table.rekap tr:last-child td { border-bottom: none; }
    div[data-testid="stMarkdownContainer"]:has(.tbl-wrap) { margin-bottom: 0; }
    .tbl-wrap { border: 1px solid #E5E7EB; border-radius: 10px; overflow-x: auto; margin-bottom: 8px; }
    .tbl-wrap table.rekap th { position: sticky; top: 0; background: #F9FAFB; z-index: 1; white-space: nowrap; }
    .pg { display: grid; gap: 14px; margin-bottom: 14px; }
    .pg.dua { grid-template-columns: 1.25fr 1fr; }
    .pg.tiga { grid-template-columns: 1.6fr 1fr; }
    .pg .kartu { border: 1px solid #E5E7EB; border-radius: 12px; padding: 18px 20px; background: #FFFFFF; min-width: 0; }
    .pg .kartu h4 { margin: 0 !important; padding: 0 !important; line-height: 1.3; font-size: 1rem; font-weight: 600; color: #111827; }
    .pg .kartu .sub { font-size: 0.82rem; color: #6B7280; margin: 2px 0 12px; line-height: 1.3; }
    .pg .brs { display: grid; grid-template-columns: 150px 1fr 52px; gap: 10px; align-items: center; margin: 8px 0; font-size: 0.85rem; }
    .pg .brs .nm { color: #374151; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pg .brs .vl { text-align: right; font-weight: 600; }
    .pg .hb { height: 10px; background: #F1F2F4; border-radius: 5px; }
    .pg .hb i { display: block; height: 10px; border-radius: 5px; }
    .pg .kolom { display: flex; align-items: flex-end; gap: 14px; height: 230px; }
    .pg .kolom .k { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; font-size: 0.8rem; color: #6B7280; gap: 3px; }
    .pg .kolom .k .b { width: 100%; border-radius: 6px 6px 0 0; }
    .pg .kolom .k b { color: #111827; font-size: 0.8rem; }
    .pg .hr { display: grid; grid-template-columns: 170px 1fr 120px 84px; gap: 12px; align-items: center; margin: 10px 0; font-size: 0.85rem; }
    .pg .hr .v { font-weight: 600; text-align: right; }
    .pg .hr .v small { color: #6B7280; font-weight: 500; }
    .pg .hr .badge { text-align: center; }
    .pg .lg { display: flex; flex-wrap: wrap; gap: 18px; font-size: 0.8rem; color: #374151; margin: 0 0 8px; }
    .pg .lg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; }
    @media (max-width: 900px) { .pg.dua, .pg.tiga { grid-template-columns: 1fr; } }
    .pg.gw { grid-template-columns: 1fr 1.3fr; }
    .pg .kartu .tbl-wrap { border: none; }
    .judul-kartu { font-size: 1rem; font-weight: 600; color: #111827; }
    .sub-kartu { font-size: 0.82rem; color: #6B7280; margin: 2px 0 12px; }
    .kp { border-radius: 12px; padding: 16px 18px; border: 1px solid #E5E7EB; }
    .kp .l { font-size: 0.85rem; color: #6B7280; font-weight: 500; }
    .kp .v { font-weight: 700; margin-top: 6px; letter-spacing: -0.02em; }
    .kp .k { font-size: 0.78rem; margin-top: 4px; }
    .pg.g3 { grid-template-columns: repeat(3, 1fr); }
    .pg.g4 { grid-template-columns: repeat(4, 1fr); }
    .tm { border-radius: 10px; padding: 12px 14px; font-size: 0.88rem; margin-bottom: 10px; line-height: 1.5; }
    .rec { display: flex; gap: 10px; margin: 10px 0; font-size: 0.88rem; line-height: 1.5; }
    .rec .no { flex: none; width: 22px; height: 22px; border-radius: 50%; background: #EEF0FF; color: #4338CA; text-align: center; line-height: 22px; font-size: 0.75rem; font-weight: 700; }
    .pg .ts { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .pg .hbar { display: grid; grid-template-columns: minmax(150px, 230px) 1fr 40px; gap: 10px; align-items: center; margin: 10px 0; font-size: 0.85rem; }
    .pg .hbar .hb { height: 8px; }
    .pg .hbar .hb i { height: 8px; }
    div[data-testid="stVerticalBlockBorderWrapper"] { border-radius: 12px; border-color: #E5E7EB; }
    @media (max-width: 900px) { .pg.g3, .pg.g4, .pg.gw { grid-template-columns: 1fr; } }
    .badge { font-size: 0.75rem; font-weight: 600; padding: 2px 9px; border-radius: 999px; }
    .badge.up { background: #E6F6F3; color: #0B7A6B; }
    .badge.wr { background: #FFF3E0; color: #B25E09; }
    .badge.dn { background: #FDECEC; color: #C23A3F; }
    .tbl-wrap table.rekap td { padding: 9px 10px; font-size: 0.85rem; }
    .tbl-wrap table.rekap th { padding: 9px 10px; }
    [role="tablist"]::before, [role="tablist"]::after, div:has(> [role="tablist"])::before, div:has(> [role="tablist"])::after { display: none !important; content: none !important; border: none !important; box-shadow: none !important; background: none !important; }
    table.rekap .bar { display: flex; align-items: center; gap: 8px; justify-content: flex-end; }
    table.rekap .bar i { display: block; height: 8px; border-radius: 4px; }
    table.rekap .bar span { min-width: 44px; text-align: right; }
    .info-box {
        background-color: #F5F5FF; border-left: 3px solid #5B5BD6; color: #374151;
        padding: 10px 14px; border-radius: 6px; margin-bottom: 14px; font-size: 0.9rem;
    }
    .tm code, .rec code, div code {
    font-family: 'Inter', monospace;
    font-size: 0.82rem;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 5px;
    background: rgba(0, 0, 0, 0.06);
    color: inherit;
    }
</style>
""", unsafe_allow_html=True)

# 1. Deteksi Folder Data Otomatis
def cari_folder_data():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    kandidat = [
        os.path.join(base_dir, '..', 'data'),
        'data',
        '../data',
        '.'
    ]
    for folder in kandidat:
        if os.path.exists(os.path.join(folder, 'transaksi.csv')):
            return folder
    return '.'

@st.cache_data
def muat_data_dari_folder(folder):
    df_trx_raw = pd.read_csv(os.path.join(folder, 'transaksi.csv'))
    df_stok = pd.read_csv(os.path.join(folder, 'stok_harian.csv'))

    path_menu = os.path.join(folder, 'ref_menu.csv')
    if os.path.exists(path_menu):
        df_menu = pd.read_csv(path_menu)
    else:
        df_menu = df_trx_raw[['menu_id', 'menu', 'kategori']].drop_duplicates().sort_values('menu_id').reset_index(drop=True)

    path_bahan = os.path.join(folder, 'ref_bahan.csv')
    if os.path.exists(path_bahan):
        df_bahan = pd.read_csv(path_bahan)
    else:
        df_bahan = df_stok.groupby(['bahan_id', 'bahan', 'satuan'], as_index=False).first()[['bahan_id', 'bahan', 'satuan', 'stok_awal_hari']].rename(columns={'stok_awal_hari': 'stok_awal'})

    kandidat_riset = [
        os.path.join(folder, 'dataRiset.csv'),
        os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'notebooks', 'dataRiset.csv'),
        'dataRiset.csv'
    ]
    path_riset = next((p for p in kandidat_riset if os.path.exists(p)), None)
    if path_riset:
        df_riset = pd.read_csv(path_riset)
    else:
        df_riset = pd.DataFrame(columns=['platform', 'hari', 'tanggal', 'jam', 'tipe_hari', 'presisi_waktu', 'rating', 'menu_dipesan', 'tema', 'sentimen', 'catatan'])

    return df_trx_raw, df_stok, df_menu, df_bahan, df_riset

@st.cache_resource
def bangun_model_stok(df_stok):
    df = df_stok.sort_values(['bahan_id', 'tanggal']).reset_index(drop=True)
    df['pakai_kemarin'] = df.groupby('bahan_id')['pemakaian'].shift(1).fillna(df['pemakaian'].mean())
    df['rata_pakai_3hari'] = df.groupby('bahan_id')['pemakaian'].transform(
        lambda x: x.shift(1).rolling(3, min_periods=1).mean()
    ).fillna(df['pemakaian'].mean())
    df['rasio_stok_aman'] = df['stok_awal_hari'] / (df['rata_pakai_3hari'] + 1)
    df['kode_bahan'] = df['bahan_id'].astype('category').cat.codes

    fitur = ['kode_bahan', 'is_weekend', 'stok_awal_hari', 'restock_masuk', 'pakai_kemarin', 'rata_pakai_3hari', 'rasio_stok_aman']

    tgl_unik = sorted(df['tanggal'].unique())
    batas = tgl_unik[int(len(tgl_unik) * 0.75)]
    train = df[df['tanggal'] < batas]
    test = df[df['tanggal'] >= batas].copy()

    # Klasifikasi (Logistic Regression vs Random Forest)
    model_lr = LogisticRegression(max_iter=1000, class_weight='balanced')
    model_lr.fit(train[fitur], train['stok_habis'])
    pred_lr = model_lr.predict(test[fitur])

    model_rf_cls = RandomForestClassifier(n_estimators=100, random_state=42, class_weight='balanced')
    model_rf_cls.fit(train[fitur], train['stok_habis'])
    pred_rf_cls = model_rf_cls.predict(test[fitur])

    # Regresi (Linear Regression vs Random Forest)
    model_lin = LinearRegression()
    model_lin.fit(train[fitur], train['pemakaian'])
    pred_lin = model_lin.predict(test[fitur])

    model_rf_reg = RandomForestRegressor(n_estimators=100, random_state=42)
    model_rf_reg.fit(train[fitur], train['pemakaian'])
    pred_rf_reg = model_rf_reg.predict(test[fitur])

    metrik = {
        'lr_acc': accuracy_score(test['stok_habis'], pred_lr),
        'lr_f1': f1_score(test['stok_habis'], pred_lr),
        'rf_cls_acc': accuracy_score(test['stok_habis'], pred_rf_cls),
        'rf_cls_f1': f1_score(test['stok_habis'], pred_rf_cls),
        'lin_mae': mean_absolute_error(test['pemakaian'], pred_lin),
        'lin_r2': r2_score(test['pemakaian'], pred_lin),
        'rf_reg_mae': mean_absolute_error(test['pemakaian'], pred_rf_reg),
        'rf_reg_r2': r2_score(test['pemakaian'], pred_rf_reg),
        'batas_tgl': batas
    }

    test['prediksi_risiko_habis'] = pred_lr
    test['probabilitas_habis_pct'] = (model_lr.predict_proba(test[fitur])[:, 1] * 100).round(1)
    test['prediksi_pemakaian_pcs'] = pred_rf_reg.round(0).astype(int)

    map_kode = dict(zip(df['bahan'], df['kode_bahan']))
    return model_lr, model_rf_reg, test, map_kode, metrik

# ================= HEADER, SUMBER DATA & FILTER =================
def reset_filter():
    st.session_state["rv"] = st.session_state.get("rv", 0) + 1

h_judul, h_sumber, h_filter, h_reset = st.columns([7.2, 1.5, 1.2, 1], vertical_alignment="center")
with h_judul:
    st.markdown("<h1 class='judul-utama'>Pusat Kontrol &amp; Analitik Kedai Baso Aci Classic<span class='lencana-sim'>Data simulasi</span></h1>", unsafe_allow_html=True)

with h_sumber:
    st.markdown("<div style='height: 3px;'></div>", unsafe_allow_html=True)
    with st.popover("Sumber Data", width='stretch'):
        sumber_data = st.radio(
            "Pilih Sumber Data:",
            ["Folder Repositori (../data)", "Upload File CSV Manual"],
            help="Gunakan 'Folder Repositori' untuk data bawaan GitHub, atau 'Upload File CSV Manual' jika ada data kasir terbaru."
        )
        f_trx = f_stok = f_riset = None
        if sumber_data != "Folder Repositori (../data)":
            f_trx = st.file_uploader("Upload transaksi.csv (Wajib)", type="csv")
            f_stok = st.file_uploader("Upload stok_harian.csv (Wajib)", type="csv")
            f_riset = st.file_uploader("Upload dataRiset.csv (Opsional)", type="csv")
        st.markdown("""
        **Isi tab:**
        - **Ringkasan:** kondisi bisnis & rekomendasi cepat
        - **Penjualan:** menu terlaris, omzet per hari, jam sibuk
        - **Stok:** bahan baku yang sering habis
        - **Pelanggan:** ringkasan ulasan dari 3 aplikasi
        - **Simulasi:** cek kebutuhan restock dapur harian
        - **Data:** unduh CSV bersih & arti kolom
        """)

if sumber_data == "Folder Repositori (../data)":
    folder_aktif = cari_folder_data()
    if not os.path.exists(os.path.join(folder_aktif, 'transaksi.csv')):
        st.markdown("""
        <div style="border: 1.5px dashed #D1D5DB; background: #FAFAFB; border-radius: 14px; padding: 32px 26px; margin-top: 18px; max-width: 680px;">
            <div style="display:inline-block; background:#FDECEC; color:#C23A3F; font-size:0.78rem; font-weight:600; padding:4px 12px; border-radius:999px; margin-bottom:10px;">
                File Tidak Ditemukan
            </div>
            <div style="font-size:1.1rem; font-weight:700; color:#111827; margin-bottom:6px;">
                <code>transaksi.csv</code> Tidak Tersedia di Folder Repositori
            </div>
            <div style="font-size:0.88rem; color:#4B5563; line-height:1.6;">
                Buka menu <b>Sumber Data</b> di kanan atas lalu pilih <b>Upload File CSV Manual</b> untuk mengunggah data kasir dan stok secara langsung.
            </div>
        </div>
        """, unsafe_allow_html=True)
        st.stop()
    df_trx_raw, df_stok, df_menu, df_bahan, df_riset = muat_data_dari_folder(folder_aktif)
else:
    if not all([f_trx, f_stok]):
        st.markdown("""
        <div style="border: 1.5px dashed #D1D5DB; background: #FAFAFB; border-radius: 14px; padding: 36px 28px; margin-top: 18px; max-width: 680px;">
            <div style="display:inline-block; background:#FFF3E0; color:#B25E09; font-size:0.78rem; font-weight:600; padding:4px 12px; border-radius:999px; margin-bottom:12px;">
                Menunggu File CSV
            </div>
            <div style="font-size:1.15rem; font-weight:700; color:#111827; margin-bottom:6px;">
                Unggah Data Operasional untuk Memulai Analisis
            </div>
            <div style="font-size:0.9rem; color:#4B5563; line-height:1.6; margin-bottom:16px;">
                Buka menu <b>Sumber Data</b> di kanan atas, lalu unggah minimal dua file wajib berikut:
            </div>
            <div style="display:grid; gap:8px; font-size:0.86rem; color:#374151;">
                <div style="background:#FFFFFF; border:1px solid #E5E7EB; border-radius:8px; padding:10px 14px;">
                    <b>1. <code>transaksi.csv</code> (Wajib)</b> — Riwayat pesanan kasir (<code>order_id</code>, <code>tanggal</code>, <code>jam</code>, <code>channel</code>, <code>menu</code>, <code>kategori</code>, <code>qty</code>, <code>subtotal</code>, <code>metode_bayar</code>)
                </div>
                <div style="background:#FFFFFF; border:1px solid #E5E7EB; border-radius:8px; padding:10px 14px;">
                    <b>2. <code>stok_harian.csv</code> (Wajib)</b> — Log pemakaian &amp; restock bahan baku harian dapur
                </div>
                <div style="background:#FFFFFF; border:1px solid #E5E7EB; border-radius:8px; padding:10px 14px;">
                    <b>3. <code>dataRiset.csv</code> (Opsional)</b> — Data ulasan pelanggan dari GoFood, ShopeeFood, dan GrabFood
                </div>
            </div>
        </div>
        """, unsafe_allow_html=True)
        st.stop()
    df_trx_raw = pd.read_csv(f_trx)
    df_stok = pd.read_csv(f_stok)
    df_riset = pd.read_csv(f_riset) if f_riset else pd.DataFrame(columns=['platform', 'hari', 'tanggal', 'jam', 'tipe_hari', 'presisi_waktu', 'rating', 'menu_dipesan', 'tema', 'sentimen', 'catatan'])

validation_errors = validate_dashboard_inputs(df_trx_raw, df_stok, df_riset)
if validation_errors:
    st.error("Dashboard tidak dapat memproses file karena format atau nilainya tidak sesuai:")
    for validation_error in validation_errors:
        st.write(f"- {validation_error}")
    st.stop()

if sumber_data == "Upload File CSV Manual":
    df_menu = df_trx_raw[['menu_id', 'menu', 'kategori']].drop_duplicates()
    df_bahan = df_stok[['bahan_id', 'bahan', 'satuan']].drop_duplicates()

# Pembersihan duplikat otomatis
jumlah_duplikat = df_trx_raw.duplicated().sum()
df_trx = df_trx_raw.drop_duplicates().copy()

min_tgl = pd.to_datetime(df_trx['tanggal']).min().date()
max_tgl = pd.to_datetime(df_trx['tanggal']).max().date()
daftar_channel = sorted(df_trx['channel'].unique().tolist())
daftar_kategori = sorted(df_trx['kategori'].unique().tolist())
daftar_bayar = sorted(df_trx['metode_bayar'].unique().tolist())

rv = st.session_state.get("rv", 0)
with h_filter:
    st.markdown("<div style='height: 3px;'></div>", unsafe_allow_html=True)
    with st.popover("Filters", width='stretch'):
        rentang_tgl = st.date_input("Rentang tanggal", [min_tgl, max_tgl], min_value=min_tgl, max_value=max_tgl, key=f"f_tgl_{rv}")
        pilih_channel = st.multiselect("Channel pemesanan", daftar_channel, default=daftar_channel, key=f"f_channel_{rv}")
        pilih_kategori = st.multiselect("Kategori menu", daftar_kategori, default=daftar_kategori, key=f"f_kategori_{rv}")
        pilih_bayar = st.multiselect("Metode pembayaran", daftar_bayar, default=daftar_bayar, key=f"f_bayar_{rv}")
with h_reset:
    st.markdown("<div style='height: 3px;'></div>", unsafe_allow_html=True)
    st.button("Reset", on_click=reset_filter, width='stretch')
slot_caption = st.empty()

# Terapkan filter
df_trx['tgl_date'] = pd.to_datetime(df_trx['tanggal']).dt.date
awal_tgl, akhir_tgl = rentang_tgl if len(rentang_tgl) == 2 else (min_tgl, max_tgl)

trx_filter = df_trx[
    (df_trx['tgl_date'] >= awal_tgl) &
    (df_trx['tgl_date'] <= akhir_tgl) &
    (df_trx['channel'].isin(pilih_channel)) &
    (df_trx['kategori'].isin(pilih_kategori)) &
    (df_trx['metode_bayar'].isin(pilih_bayar))
]

if len(trx_filter) == 0:
    st.markdown("""
    <div style="border: 1.5px dashed #D1D5DB; background: #FAFAFB; border-radius: 14px; padding: 32px 26px; margin-top: 18px; max-width: 680px;">
        <div style="display:inline-block; background:#FDECEC; color:#C23A3F; font-size:0.78rem; font-weight:600; padding:4px 12px; border-radius:999px; margin-bottom:10px;">
            Hasil Filter Kosong
        </div>
        <div style="font-size:1.1rem; font-weight:700; color:#111827; margin-bottom:6px;">
            Tidak Ada Transaksi yang Cocok
        </div>
        <div style="font-size:0.88rem; color:#4B5563; line-height:1.6;">
            Kombinasi rentang tanggal, channel, kategori menu, atau metode pembayaran yang Anda pilih tidak memiliki data transaksi.
            Ubah pilihan di menu <b>Filters</b> atau klik tombol <b>Reset</b> di kanan atas untuk mengembalikan semua filter.
        </div>
    </div>
    """, unsafe_allow_html=True)
    st.stop()

# Data bawaan transaksi dan stok adalah simulasi; unggahan perlu diverifikasi sumber dan izinnya oleh pengguna.
if sumber_data == "Folder Repositori (../data)":
    st.warning(
        "Data transaksi dan stok bawaan repository adalah **simulasi**, bukan catatan operasional UMKM. "
        "Gunakan hasilnya sebagai prototipe; data ulasan adalah sumber terpisah dan tidak membuktikan sebab-akibat stockout."
    )
else:
    st.info(
        "Data unggahan diproses sesuai isinya. Dashboard tidak dapat memverifikasi sumber atau izin penggunaannya; "
        "pastikan provenance dan izin sudah sesuai sebelum menampilkan atau membagikan data."
    )

# ================= HEADER & KPI =================
_BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
def tgl_id(d):
    return f"{d.day} {_BLN[d.month - 1]} {d.year}"
slot_caption.caption(f"Periode data: {tgl_id(awal_tgl)} - {tgl_id(akhir_tgl)}   |   {jumlah_duplikat} baris duplikat dibersihkan   |   Transaksi dan stok: data simulasi (bukan data operasional asli kedai)")

total_omzet = trx_filter['subtotal'].sum()
total_order = trx_filter['order_id'].nunique()
total_porsi = trx_filter['qty'].sum()
aov = total_omzet / total_order
df_stok['tgl_date'] = pd.to_datetime(df_stok['tanggal']).dt.date
stok_periode = df_stok[(df_stok['tgl_date'] >= awal_tgl) & (df_stok['tgl_date'] <= akhir_tgl)]
total_hari_stockout = int(stok_periode['stok_habis'].sum())

def rupiah(x):
    return "Rp " + f"{x:,.0f}".replace(",", ".")

def rupiah_singkat(x):
    if x >= 1_000_000_000:
        return f"Rp {x/1_000_000_000:.1f} M".replace(".", ",")
    if x >= 1_000_000:
        return f"Rp {x/1_000_000:.1f} jt".replace(".", ",")
    return rupiah(x)

def angka(x):
    return f"{x:,.0f}".replace(",", ".")

n_hari_stok = stok_periode['tgl_date'].nunique()
n_hari = (akhir_tgl - awal_tgl).days + 1

# Tren: 7 hari terakhir dibanding 7 hari sebelumnya di dalam rentang terpilih (memberi warna hijau/merah pada grafik mini)
def seri_harian(serie):
    return serie.reindex(pd.date_range(awal_tgl, akhir_tgl).date, fill_value=0)

def tren(serie_a, serie_b=None, selisih=False):
    """Kembalikan (delta_teks, deret_harian). Delta = 7 hari terakhir vs 7 hari sebelumnya."""
    a = seri_harian(serie_a)
    if len(a) < 14:
        return None, a
    if selisih:
        d = int(a.iloc[-7:].sum() - a.iloc[-14:-7].sum())
        return f"{d:+d} kejadian", a
    if serie_b is None:
        sekarang, sebelum = a.iloc[-7:].sum(), a.iloc[-14:-7].sum()
    else:
        b = seri_harian(serie_b)
        sekarang = a.iloc[-7:].sum() / max(b.iloc[-7:].sum(), 1)
        sebelum = a.iloc[-14:-7].sum() / max(b.iloc[-14:-7].sum(), 1)
    if not sebelum:
        return None, a
    return f"{(sekarang - sebelum) / sebelum * 100:+.1f}%".replace(".", ","), a

def kartu_html(label, nilai, hasil_tren, bg, fg, inverse=False):
    delta, _ = hasil_tren
    if delta is None:
        pil = ""
    else:
        naik = delta.startswith("+") and not delta.startswith("+0,0") and not delta.startswith("+0 ")
        turun = delta.startswith("-") or delta.startswith("\u2212")
        if not naik and not turun:
            kelas, panah = "nt", ""
        else:
            baik = (naik and not inverse) or (turun and inverse)
            kelas, panah = ("up" if baik else "dn"), ("\u2191 " if naik else "\u2193 ")
        pil = f"<span class='d {kelas}'>{panah}{delta.lstrip('+-')}</span>"
    return f"<div class='kpi' style='background:{bg}'><div class='l'>{label}</div><div class='v' style='color:{fg}'>{nilai}</div>{pil}</div>"

def tabel_df_html(df, **_abaikan):
    """Tabel HTML bergaya seragam (tanpa area kosong di bawahnya). Tabel panjang dibuat bisa digulir."""
    import html
    TANPA_RIBUAN = {'jam', 'rating', 'tanggal', 'tahun'}
    LENCANA = {'Rawan': 'dn', 'Waspada': 'wr', 'Aman': 'up'}
    df = df.reset_index(drop=True)
    kepala = "".join(
        f"<th class='{'n' if pd.api.types.is_numeric_dtype(df[c]) else ''}'>{html.escape(str(c).replace('_', ' ').capitalize() if str(c).islower() or '_' in str(c) else str(c))}</th>"
        for c in df.columns)
    baris = []
    for _, r in df.iterrows():
        sel = []
        for c in df.columns:
            v = r[c]
            if pd.isna(v):
                t, kls = "-", ""
            elif isinstance(v, (int, np.integer)) and c not in TANPA_RIBUAN:
                t, kls = angka(v), "n"
            elif isinstance(v, (float, np.floating)):
                t = (f"{v:,.2f}".rstrip("0").rstrip(".") if c not in TANPA_RIBUAN else f"{v:.0f}").replace(",", "#").replace(".", ",").replace("#", ".")
                kls = "n"
            elif isinstance(v, (int, np.integer)):
                t, kls = str(v), "n"
            elif str(v) in LENCANA:
                t, kls = f"<span class='badge {LENCANA[str(v)]}'>{html.escape(str(v))}</span>", ""
            else:
                t, kls = html.escape(str(v)), ""
            gaya = " style='white-space:nowrap'" if c in ('tanggal', 'timestamp', 'hari') else ""
            sel.append(f"<td class='{kls}'{gaya}>{t}</td>")
        baris.append("<tr>" + "".join(sel) + "</tr>")
    tinggi = "max-height:520px;overflow-y:auto;" if len(df) > 14 else ""
    return f"<div class='tbl-wrap' style='{tinggi}'><table class='rekap'><thead><tr>{kepala}</tr></thead><tbody>{''.join(baris)}</tbody></table></div>"

def tampil_tabel(df, **_abaikan):
    st.markdown(tabel_df_html(df), unsafe_allow_html=True)

def grafik_omzet_html(omzet_serie):
    """Kartu Omzet Harian: garis rata-rata 7 hari + garis harian samar + latar akhir pekan."""
    idx = pd.date_range(min(omzet_serie.index), max(omzet_serie.index))
    v = omzet_serie.reindex(idx.date, fill_value=0).astype(float) / 1_000_000
    n = len(v)
    if n < 3:
        return "<div class='pg'><div class='kartu'><h4>Omzet Harian</h4><div class='sub'>Data belum cukup untuk grafik.</div></div></div>"
    ma = v.rolling(min(7, n)).mean()
    W, H, L, B, T = 760, 250, 40, 30, 16
    lo, hi = max(0, np.floor(v.min() * 10) / 10 - 0.1), np.ceil(v.max() * 10) / 10 + 0.1
    px = lambda i: L + i * (W - L - 30) / (n - 1)
    py = lambda x: H - B - (x - lo) / (hi - lo) * (H - B - T)
    lebar = (W - L - 30) / (n - 1)
    langkah = max(round((hi - lo) / 4, 1), 0.1)
    ticks = [round(lo + k * langkah, 1) for k in range(5) if lo + k * langkah <= hi]
    grid = "".join(f"<line x1='{L}' y1='{py(t):.0f}' x2='{W - 20}' y2='{py(t):.0f}' stroke='#EEF0F3'/>"
                   f"<text x='{L - 8}' y='{py(t) + 4:.0f}' font-size='11' fill='#9CA3AF' text-anchor='end'>{f'{t:.1f}'.replace('.', ',')}</text>" for t in ticks)
    tanggal = list(v.index)
    shade = "".join(f"<rect x='{px(i) - lebar / 2:.1f}' y='{T}' width='{lebar:.1f}' height='{H - B - T}' fill='#F5F6F8'/>"
                    for i, d in enumerate(tanggal) if d.weekday() >= 5)
    tipis = "M" + " L".join(f"{px(i):.1f},{py(x):.1f}" for i, x in enumerate(v.values))
    pts = [(px(i), py(x)) for i, x in enumerate(ma.values) if not np.isnan(x)]
    tebal = "M" + " L".join(f"{a:.1f},{b:.1f}" for a, b in pts)
    pk = int(np.argmax(v.values))
    anchor, dx = ("end", -10) if pk > n * 0.7 else ("start", 10)
    teks_pk = f"Tertinggi Rp {v.values[pk]:.2f} jt".replace(".", ",")
    tick_x = sorted(set(np.linspace(0, n - 1, 6).astype(int)))
    label_x = "".join(f"<text x='{px(i):.0f}' y='{H - 8}' font-size='11' fill='#9CA3AF' text-anchor='{'start' if i == 0 else ('end' if i == n - 1 else 'middle')}'>{tanggal[i].strftime('%d %b')}</text>" for i in tick_x)
    svg = (f"<svg width='100%' viewBox='0 0 {W} {H}'><defs><linearGradient id='go' x1='0' y1='0' x2='0' y2='1'>"
           f"<stop offset='0' stop-color='{WARNA_UTAMA}' stop-opacity='.2'/><stop offset='1' stop-color='{WARNA_UTAMA}' stop-opacity='0'/></linearGradient></defs>"
           f"{shade}{grid}<path d='{tipis}' fill='none' stroke='#C9CAF5' stroke-width='1.3' stroke-linejoin='round'/>"
           + (f"<path d='{tebal} L{pts[-1][0]:.1f},{H - B} L{pts[0][0]:.1f},{H - B}Z' fill='url(#go)'/>"
              f"<path d='{tebal}' fill='none' stroke='{WARNA_UTAMA}' stroke-width='3.2' stroke-linejoin='round' stroke-linecap='round'/>" if pts else "")
           + f"<circle cx='{px(pk):.1f}' cy='{py(v.values[pk]):.1f}' r='5' fill='{WARNA_AKSEN}' stroke='#fff' stroke-width='2'/>"
           f"<text x='{px(pk) + dx:.0f}' y='{py(v.values[pk]) - 6:.0f}' font-size='11.5' font-weight='600' fill='#C2570F' text-anchor='{anchor}'>{teks_pk}</text>{label_x}</svg>")
    leg = (f"<div class='lg'><span><i style='background:#C9CAF5'></i>Omzet harian</span><span><i style='background:{WARNA_UTAMA}'></i>Rata-rata 7 hari</span>"
           f"<span><i style='background:#E9EBEF'></i>Akhir pekan</span><span style='color:#9CA3AF'>Satuan: juta rupiah</span></div>")
    return (f"<div class='pg'><div class='kartu'><h4>Omzet Harian</h4>"
            f"<div class='sub'>Garis tebal = rata-rata 7 hari. Latar abu-abu = akhir pekan.</div>{leg}{svg}</div></div>")

def tabel_rekap_html(df, kolom_nama, warna=(WARNA_UTAMA, WARNA_POSITIF, WARNA_AKSEN, WARNA_NETRAL, WARNA_BAHAYA)):
    """Tabel ringkas: kolom nama, jumlah order, omzet (Rp), kontribusi (bar)."""
    import html
    maks = df['persen'].max() or 1
    baris = ""
    for n, (_, r) in enumerate(df.iterrows()):
        lebar = int(r['persen'] / maks * 100)
        w = warna[n % len(warna)]
        persen_txt = f"{r['persen']:.1f}".replace(".", ",")
        baris += (f"<tr><td>{html.escape(str(r[kolom_nama]).title())}</td>"
                  f"<td class='n'>{angka(r['jumlah_order'])}</td>"
                  f"<td class='n'>{rupiah_singkat(r['total_omzet'])}</td>"
                  f"<td><div class='bar'><i style='width:{lebar}px;background:{w}'></i><span>{persen_txt}%</span></div></td></tr>")
    return ("<table class='rekap'><tr><th>" + ("Channel" if kolom_nama == "channel" else "Metode Bayar") +
            "</th><th class='n'>Jumlah Order</th><th class='n'>Total Omzet</th><th class='n'>Kontribusi</th></tr>" + baris + "</table>")

def kartu_blok(judul, sub, isi):
    sub_html = f"<div class='sub'>{sub}</div>" if sub else ""
    return f"<div class='kartu'><h4>{judul}</h4>{sub_html}{isi}</div>"

def grid_kartu(kelas, *isi):
    return f"<div class='pg {kelas}'>" + "".join(isi) + "</div>"

def kp_html(label, nilai, bg, fg, tambahan="", ukuran="1.65rem"):
    return (f"<div class='kp' style='background:{bg}'><div class='l'>{label}</div>"
            f"<div class='v' style='color:{fg};font-size:{ukuran}'>{nilai}</div>{tambahan}</div>")

def tabel_generik(kepala, baris, kolom_angka=()):
    """kepala: list judul; baris: list of list (sel boleh berisi HTML siap pakai)."""
    th = "".join(f"<th class='{'n' if k in kolom_angka else ''}'>{h}</th>" for k, h in enumerate(kepala))
    tr = "".join("<tr>" + "".join(f"<td class='{'n' if k in kolom_angka else ''}'>{c}</td>" for k, c in enumerate(r)) + "</tr>" for r in baris)
    return f"<table class='rekap'><tr>{th}</tr>{tr}</table>"

def tabel_rekap(df, kolom_nama):
    st.markdown(tabel_rekap_html(df, kolom_nama), unsafe_allow_html=True)

def rekap_per(kolom):
    r = trx_filter.groupby(kolom, as_index=False).agg(jumlah_order=('order_id', 'nunique'), total_omzet=('subtotal', 'sum')).sort_values('total_omzet', ascending=False)
    r['persen'] = r['total_omzet'] / r['total_omzet'].sum() * 100
    return r

omzet_harian = trx_filter.groupby('tgl_date')['subtotal'].sum()

omz_h = trx_filter.groupby('tgl_date')['subtotal'].sum()
ord_h = trx_filter.groupby('tgl_date')['order_id'].nunique()
por_h = trx_filter.groupby('tgl_date')['qty'].sum()
hab_h = stok_periode.groupby('tgl_date')['stok_habis'].sum()
st.markdown(
    "<div class='kpi-grid'>"
    + kartu_html("Total Omzet", rupiah_singkat(total_omzet), tren(omz_h), "#F2F2FF", "#4338CA")
    + kartu_html("Jumlah Pesanan", angka(total_order), tren(ord_h), "#EAF7F5", "#0B7A6B")
    + kartu_html("Porsi Terjual", angka(total_porsi), tren(por_h), "#FFF3EB", "#C2570F")
    + kartu_html("Rata-rata per Order", rupiah(aov), tren(omz_h, ord_h), "#F3F0FF", "#6D3FC4")
    + kartu_html("Stok Habis", str(total_hari_stockout), tren(hab_h, selisih=True), "#FFF0F0", "#C23A3F", inverse=True)
    + "</div>", unsafe_allow_html=True)
st.caption("Perubahan pada kartu = 7 hari terakhir dibanding 7 hari sebelumnya dalam rentang yang dipilih.")

st.markdown("---")

# ================= NAVIGASI 6 TAB LENGKAP =================
tab1, tab2, tab3, tab4, tab5, tab6 = st.tabs([
    "Ringkasan",
    "Penjualan",
    "Stok",
    "Pelanggan",
    "Simulasi",
    "Data"
])

URUTAN_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

# ---------------- TAB 1: RINGKASAN EKSEKUTIF ----------------
with tab1:
    _rc = rekap_per('channel')
    kartu_omzet = grafik_omzet_html(omzet_harian).replace("<div class='pg'>", "", 1)
    kartu_omzet = kartu_omzet[:kartu_omzet.rindex("</div>")]
    st.markdown(
        "<div class='pg tiga'>" + kartu_omzet +
        f"<div class='kartu'><h4>Berdasarkan Channel Pemesanan</h4>"
        f"<div class='sub'>{_rc.iloc[0]['channel'].title()} menyumbang {_rc.iloc[0]['persen']:.0f}% omzet</div>{tabel_rekap_html(_rc, 'channel')}</div></div>",
        unsafe_allow_html=True)

    st.markdown('<div class="info-box"><b>Ringkasan Cepat:</b> Halaman ini merangkum temuan utama dari gabungan data kasir, catatan stok dapur, dan ulasan pelanggan beserta rekomendasi tindakan untuk pemilik kedai.</div>', unsafe_allow_html=True)

    menu_terlaris = trx_filter.groupby('menu')['qty'].sum().idxmax()
    qty_terlaris = trx_filter.groupby('menu')['qty'].sum().max()
    hari_teramai = trx_filter.groupby('hari')['order_id'].nunique().idxmax()
    jam_teramai = trx_filter.groupby('jam')['order_id'].nunique().idxmax()

    rekap_stok_all = stok_periode.groupby('bahan', as_index=False).agg(
        hari_habis=('stok_habis', 'sum'), kurang=('kekurangan_pcs', 'sum')
    ).sort_values('hari_habis', ascending=False)
    if rekap_stok_all.empty:
        temuan_stok = "<b>Titik Rawan Stok:</b> Tidak ada catatan stok pada periode terpilih."
        daftar_bahan = "tidak ada catatan stok pada periode terpilih"
    else:
        bahan_kritis = rekap_stok_all.iloc[0]['bahan']
        hari_kritis = int(rekap_stok_all.iloc[0]['hari_habis'])
        temuan_stok = f"<b>Titik Rawan Stok:</b> <code>{bahan_kritis}</code> habis {hari_kritis} hari (tertinggi)."
        rawan_all = rekap_stok_all[rekap_stok_all['hari_habis'] / max(n_hari_stok, 1) * 100 >= 5]['bahan'].tolist()
        top_bahan = rawan_all if rawan_all else rekap_stok_all[rekap_stok_all['hari_habis'] > 0].head(3)['bahan'].tolist()
        daftar_bahan = ", ".join(f"<code>{b}</code>" for b in top_bahan) or "belum ada kejadian stok habis"

    orders = trx_filter.drop_duplicates('order_id')
    rata_hari = (orders.groupby('hari')['order_id'].nunique() / orders.groupby('hari')['tgl_date'].nunique()).sort_values(ascending=False)
    hari_ramai = ", ".join(rata_hari.head(3).index.tolist())
    jam_top = orders.groupby('jam')['order_id'].nunique().sort_values(ascending=False).head(4).index
    rentang_jam = f"{int(jam_top.min()):02d}.00-{int(jam_top.max()):02d}.59"

    omzet_menu = trx_filter.groupby('menu')['subtotal'].sum().sort_values(ascending=False)
    menu_utama = omzet_menu.index[0]
    porsi_omzet = (omzet_menu.iloc[0] / max(omzet_menu.sum(), 1)) * 100
    minuman_df = trx_filter[trx_filter['kategori'] == 'Minuman'].groupby('menu')['qty'].sum()
    if len(minuman_df) > 0:
        minuman_top = minuman_df.idxmax()
    elif len(omzet_menu) > 1:
        minuman_top = omzet_menu.index[1]
    else:
        minuman_top = "Minuman / Topping pendamping"

    temuan = (
        f"<div class='tm' style='background:#EAF7F5;color:#0B5F54'><b>Menu Andalan:</b> {menu_terlaris} paling diminati, {angka(qty_terlaris)} porsi terjual.</div>"
        f"<div class='tm' style='background:#EEF0FF;color:#3730A3'><b>Waktu Puncak:</b> Hari {hari_teramai} dan pukul {jam_teramai}.00 WIB paling ramai.</div>"
        f"<div class='tm' style='background:#FDECEC;color:#9B2C2F'>{temuan_stok}</div>")
    rekom = (
        f"<div class='rec'><span class='no'>1</span><div><b>Siapkan kapasitas di hari dan jam ramai.</b> {hari_ramai}, pukul {rentang_jam} WIB. Siapkan staf dan bahan sebelum jam tersebut.</div></div>"
        f"<div class='rec'><span class='no'>2</span><div><b>Tinjau kebutuhan restock.</b> Periksa {daftar_bahan} dan validasi stok fisik sebelum mengubah jumlah restock.</div></div>"
        f"<div class='rec'><span class='no'>3</span><div><b>Pertahankan menu andalan.</b> {menu_utama} menyumbang sekitar {porsi_omzet:.0f}% omzet. Jaga ketersediaannya.</div></div>"
        f"<div class='rec'><span class='no'>4</span><div><b>Uji paket bundling.</b> Coba {menu_utama} bersama {minuman_top}, lalu ukur AOV. Data agregat belum membuktikan keduanya dibeli bersama.</div></div>"
        f"<div class='rec'><span class='no'>5</span><div><b>Peringatan dini.</b> Gunakan tab Simulasi setiap pagi sebelum buka untuk mengecek stok awal.</div></div>")

    trx_wk = trx_filter.copy()
    trx_wk['Tipe Hari'] = np.where(trx_wk['is_weekend'] == 1, 'Weekend (Sabtu-Minggu)', 'Weekday (Senin-Jumat)')
    rw = trx_wk.groupby('Tipe Hari', as_index=False).agg(
        jumlah_hari=('tanggal', 'nunique'), total_order=('order_id', 'nunique'), total_omzet=('subtotal', 'sum'))
    baris_wk = [[r['Tipe Hari'], angka(r['jumlah_hari']), angka(r['total_order']), rupiah_singkat(r['total_omzet']),
                 rupiah(r['total_omzet'] / r['jumlah_hari']), f"{r['total_order'] / r['jumlah_hari']:.1f}".replace(".", ",")]
                for _, r in rw.iterrows()]
    tabel_wk = tabel_generik(["Tipe hari", "Jumlah hari", "Total order", "Total omzet", "Omzet / hari", "Order / hari"], baris_wk, kolom_angka=(1, 2, 3, 4, 5))

    st.markdown(
        grid_kartu("gw",
                   kartu_blok("Temuan Utama Operasional", "Dihitung otomatis dari data pada filter terpilih", temuan),
                   kartu_blok("Rekomendasi Tindakan Bisnis", "Seluruh angka dari data simulasi, bukan data operasional asli kedai", rekom))
        + grid_kartu("", kartu_blok("Perbandingan Kinerja Weekday vs Weekend", "Perbandingan rata-rata per hari antara hari kerja dan akhir pekan", tabel_wk)),
        unsafe_allow_html=True)

# ---------------- TAB 2: ANALISIS PENJUALAN ----------------
with tab2:
    st.markdown('<div class="info-box"><b>Panduan Tab Penjualan:</b> Gunakan tombol Filters di kanan atas untuk melihat performa penjualan berdasarkan tanggal, channel, kategori menu, atau metode pembayaran tertentu.</div>', unsafe_allow_html=True)

    import html as _html
    top_menu = trx_filter.groupby('menu', as_index=False)['qty'].sum().sort_values('qty', ascending=False).head(10)
    maks_menu = max(top_menu['qty'].max(), 1)
    baris_menu = "".join(
        f"<div class='brs'><span class='nm' title='{_html.escape(r.menu)}'>{_html.escape(r.menu)}</span>"
        f"<div class='hb'><i style='width:{r.qty / maks_menu * 100:.1f}%;background:{WARNA_UTAMA if n == 0 else '#A5A6EE'}'></i></div>"
        f"<span class='vl'>{angka(r.qty)}</span></div>"
        for n, r in enumerate(top_menu.itertuples()))
    ket_menu = f"{top_menu.iloc[0]['menu']} terlaris dengan {angka(top_menu.iloc[0]['qty'])} porsi"

    pola_hari = trx_filter.groupby('hari')['order_id'].nunique().reindex(URUTAN_HARI).dropna()
    maks_hari = max(pola_hari.max(), 1)
    hari_puncak = pola_hari.idxmax()
    kolom_hari = "".join(
        f"<div class='k'><b>{int(v)}</b><div class='b' style='height:{v / maks_hari * 150:.0f}px;background:{WARNA_AKSEN if h == hari_puncak else '#F2B48F'}'></div><span>{h[:3]}</span></div>"
        for h, v in pola_hari.items())
    ket_hari = f"Puncak di hari {hari_puncak} ({angka(maks_hari)} order)"

    pola_jam = trx_filter.groupby('jam')['order_id'].nunique().sort_index()
    maks_jam = max(pola_jam.max(), 1)
    n_jam = max(len(pola_jam) - 1, 1)
    WJ, HJ, LJ, BJ, TJ = 580, 220, 40, 28, 18
    titik = [(LJ + 10 + n * (WJ - LJ - 30) / n_jam, HJ - BJ - v / (maks_jam * 1.1) * (HJ - BJ - TJ)) for n, v in enumerate(pola_jam.values)]
    garis = "M" + " L".join(f"{x:.0f},{y:.0f}" for x, y in titik)
    dasar = HJ - BJ
    lebar_j = (WJ - LJ - 30) / n_jam
    top3 = set(pola_jam.sort_values(ascending=False).head(3).index)
    latar = "".join(f"<rect x='{x - lebar_j / 2:.0f}' y='{TJ}' width='{lebar_j:.0f}' height='{dasar - TJ}' fill='#FFF3EB'/>"
                    for (x, _), j in zip(titik, pola_jam.index) if j in top3)
    langkah_j = max(int(np.ceil(maks_jam * 1.1 / 4 / 50.0)) * 50, 50)
    yj = lambda v: HJ - BJ - v / (maks_jam * 1.1) * (HJ - BJ - TJ)
    grid_j = "".join(f"<line x1='{LJ}' y1='{yj(v):.0f}' x2='{WJ - 10}' y2='{yj(v):.0f}' stroke='#EEF0F3'/>"
                     f"<text x='{LJ - 8}' y='{yj(v) + 4:.0f}' font-size='11' fill='#9CA3AF' text-anchor='end'>{angka(v)}</text>"
                     for v in range(0, int(maks_jam * 1.1) + 1, langkah_j))
    label_jam = "".join(f"<text x='{x:.0f}' y='{HJ - 8}' font-size='11' fill='#6B7280' text-anchor='middle'>{int(j)}</text>" for (x, _), j in zip(titik, pola_jam.index))
    k_puncak = int(np.argmax(pola_jam.values))
    xp, yp = titik[k_puncak]
    svg_jam = (f"<svg width='100%' viewBox='0 0 {WJ} {HJ}'><defs><linearGradient id='ga' x1='0' y1='0' x2='0' y2='1'>"
               f"<stop offset='0' stop-color='{WARNA_UTAMA}' stop-opacity='.25'/><stop offset='1' stop-color='{WARNA_UTAMA}' stop-opacity='0'/></linearGradient></defs>"
               f"{latar}{grid_j}"
               f"<path d='{garis} L{titik[-1][0]:.0f},{dasar} L{titik[0][0]:.0f},{dasar}Z' fill='url(#ga)'/><path d='{garis}' fill='none' stroke='{WARNA_UTAMA}' stroke-width='2.5' stroke-linejoin='round'/>"
               f"<circle cx='{xp:.0f}' cy='{yp:.0f}' r='5' fill='{WARNA_AKSEN}' stroke='#fff' stroke-width='2'/>"
               f"<text x='{xp:.0f}' y='{yp - 10:.0f}' font-size='11.5' font-weight='600' fill='#C2570F' text-anchor='middle'>{int(pola_jam.idxmax())}.00 = {angka(maks_jam)} order</text>"
               f"{label_jam}</svg>")
    ket_jam = f"Puncak pukul {int(pola_jam.idxmax())}.00 dengan {angka(maks_jam)} order. Latar oranye = 3 jam tersibuk."

    rc = rekap_per('channel'); rb = rekap_per('metode_bayar')
    ket_ch = f"{rc.iloc[0]['channel'].title()} menyumbang {rc.iloc[0]['persen']:.0f}% omzet".replace(".", ",")
    ket_by = f"{rb.iloc[0]['metode_bayar'].title()} dan {rb.iloc[1]['metode_bayar'].title()} menguasai {rb.iloc[:2]['persen'].sum():.0f}% omzet" if len(rb) > 1 else f"{rb.iloc[0]['metode_bayar'].title()} {rb.iloc[0]['persen']:.0f}% omzet"

    st.markdown(
        "<div class='pg dua'>"
        f"<div class='kartu'><h4>Top 10 Menu Paling Laris</h4><div class='sub'>{ket_menu}</div>{baris_menu}</div>"
        f"<div class='kartu'><h4>Pesanan per Hari</h4><div class='sub'>{ket_hari}</div><div class='kolom'>{kolom_hari}</div></div></div>"
        "<div class='pg dua'>"
        f"<div class='kartu'><h4>Pola Jam Sibuk (WIB)</h4><div class='sub'>{ket_jam}</div>{svg_jam}</div>"
        f"<div class='kartu'><h4>Berdasarkan Channel Pemesanan</h4><div class='sub'>{ket_ch}</div>{tabel_rekap_html(rc, 'channel')}</div></div>"
        "<div class='pg'>"
        f"<div class='kartu'><h4>Berdasarkan Metode Pembayaran</h4><div class='sub'>{ket_by}</div>{tabel_rekap_html(rb, 'metode_bayar')}</div></div>",
        unsafe_allow_html=True)

# ---------------- TAB 3: AUDIT STOK & INVENTORI ----------------
with tab3:
    st.markdown('<div class="info-box"><b>Panduan Tab Inventori:</b> Memantau pemakaian harian 9 bahan baku utama, frekuensi kehabisan stok (<i>stockout</i>), dan tren pergerakan stok dari hari ke hari.</div>', unsafe_allow_html=True)

    stok_filter = stok_periode
    if len(stok_filter) == 0:
        st.markdown('<div class="info-box"><b>Catatan Periode Stok:</b> Tidak ada data stok pada rentang tanggal yang dipilih, sehingga ditampilkan seluruh periode yang tersedia.</div>', unsafe_allow_html=True)
        stok_filter = df_stok
    STATUS_STOK = ["Rawan", "Waspada", "Aman"]
    try:
        pilih_status = st.pills("Tampilkan status:", STATUS_STOK, selection_mode="multi", default=STATUS_STOK)
    except AttributeError:
        pilih_status = st.multiselect("Tampilkan status:", STATUS_STOK, default=STATUS_STOK)
    if not pilih_status:
        pilih_status = STATUS_STOK

    rekap_stok = stok_filter.groupby(['bahan_id', 'bahan', 'satuan'], as_index=False).agg(
        total_pemakaian=('pemakaian', 'sum'),
        total_restock=('restock_masuk', 'sum'),
        rata_pakai_harian=('pemakaian', 'mean'),
        hari_stok_habis=('stok_habis', 'sum'),
        total_kekurangan_pcs=('kekurangan_pcs', 'sum')
    ).sort_values(['hari_stok_habis', 'total_kekurangan_pcs'], ascending=False)
    rekap_stok['rata_pakai_harian'] = rekap_stok['rata_pakai_harian'].round(1)

    n_hari = stok_filter['tanggal'].nunique()
    rekap_stok['persen_habis'] = (rekap_stok['hari_stok_habis'] / n_hari * 100).round(1)
    rekap_stok['status'] = np.select(
        [rekap_stok['persen_habis'] >= 5, rekap_stok['hari_stok_habis'] > 0],
        ['Rawan', 'Waspada'], default='Aman'
    )
    bahan_rawan = rekap_stok[rekap_stok['status'] == 'Rawan']['bahan'].tolist()
    if bahan_rawan:
        daftar_rawan = ", ".join(f"<code>{b}</code>" for b in bahan_rawan)
        st.markdown(
            f"<div class='tm' style='background:#FFF3E0;color:#9A4E06;border:1px solid #FDE2BA;'>"
            f"<b>Peringatan Stok:</b> Bahan berikut sering kehabisan (&ge;5% hari): {daftar_rawan}</div>",
            unsafe_allow_html=True
        )

    rekap_tampil = rekap_stok[rekap_stok['status'].isin(pilih_status)]
    warna_bar = {'Rawan': WARNA_BAHAYA, 'Waspada': '#F2A25C', 'Aman': WARNA_POSITIF}
    kelas_lencana = {'Rawan': 'dn', 'Waspada': 'wr', 'Aman': 'up'}
    maks_p = max(rekap_stok['persen_habis'].max(), 1)
    baris_st = [[r.bahan, angka(r.total_pemakaian), angka(r.total_restock), f"{r.rata_pakai_harian:.1f}".replace(".", ","),
                 angka(r.total_kekurangan_pcs), str(int(r.hari_stok_habis)),
                 f"<div class='bar'><i style='width:{r.persen_habis / maks_p * 100:.0f}px;background:{warna_bar[r.status]}'></i><span>{str(r.persen_habis).replace('.', ',')}%</span></div>",
                 f"<span class='badge {kelas_lencana[r.status]}'>{r.status}</span>"] for r in rekap_tampil.itertuples()]
    tabel_st = tabel_generik(["Bahan", "Pemakaian", "Restock", "Rata-rata/hari", "Kekurangan", "Hari habis", "% hari habis", "Status"], baris_st, kolom_angka=(1, 2, 3, 4, 5, 6))
    st.markdown(grid_kartu("", kartu_blok(
        f"Rekapitulasi Stok ({n_hari} hari)",
        f"{len(bahan_rawan)} dari {len(rekap_stok)} bahan berstatus Rawan (habis di 5% hari atau lebih). Satuan: pcs.",
        f"<div class='tbl-wrap' style='border:none'>{tabel_st}</div>")), unsafe_allow_html=True)

    bahan_tren = st.selectbox("Pilih bahan untuk melihat grafik pergerakan stok:", sorted(stok_filter['bahan'].unique().tolist()))
    df_tren_bahan = stok_filter[stok_filter['bahan'] == bahan_tren].sort_values('tanggal')

    d = df_tren_bahan.reset_index(drop=True)
    n_d = len(d)
    if n_d > 1:
        LB, BB, TB, WW, HH = 46, 28, 14, 1200, 250
        y_maks = max(d['stok_awal_hari'].max(), d['pemakaian'].max(), 10) * 1.08
        px = lambda k: LB + k * (WW - LB - 10) / (n_d - 1)
        py = lambda v: HH - BB - v / y_maks * (HH - BB - TB)
        garis_stok = "M" + " L".join(f"{px(k):.1f},{py(v):.1f}" for k, v in enumerate(d['stok_awal_hari']))
        garis_pakai = "M" + " L".join(f"{px(k):.1f},{py(v):.1f}" for k, v in enumerate(d['pemakaian']))
        langkah = max(int(np.ceil(y_maks / 4 / 100.0)) * 100, 50)
        grid_y = "".join(
            f"<line x1='{LB}' y1='{py(v):.0f}' x2='{WW - 10}' y2='{py(v):.0f}' stroke='#EEF0F3'/>"
            f"<text x='{LB - 8}' y='{py(v) + 4:.0f}' font-size='11' fill='#9CA3AF' text-anchor='end'>{angka(v)}</text>"
            for v in range(0, int(y_maks), langkah))
        tick = sorted(set(np.linspace(0, n_d - 1, 6).astype(int)))
        label_x = "".join(
            f"<text x='{px(k):.0f}' y='{HH - 8}' font-size='11' fill='#9CA3AF' text-anchor='{'start' if k == 0 else ('end' if k == n_d - 1 else 'middle')}'>{pd.to_datetime(d.loc[k, 'tanggal']).strftime('%d %b')}</text>"
            for k in tick)
        titik_restock = "".join(
            f"<circle cx='{px(k):.1f}' cy='{py(r.stok_awal_hari):.1f}' r='4.5' fill='{WARNA_POSITIF}' stroke='#fff' stroke-width='2'/>"
            for k, r in enumerate(d.itertuples()) if r.restock_masuk > 0)
        titik_habis = "".join(
            f"<circle cx='{px(k):.1f}' cy='{py(r.stok_awal_hari):.1f}' r='4.5' fill='{WARNA_BAHAYA}' stroke='#fff' stroke-width='2'/>"
            for k, r in enumerate(d.itertuples()) if r.stok_habis == 1)
        n_restock = int((d['restock_masuk'] > 0).sum()); n_habis = int(d['stok_habis'].sum())
        svg_stok = (f"<svg width='100%' viewBox='0 0 {WW} {HH}'><defs><linearGradient id='gs' x1='0' y1='0' x2='0' y2='1'>"
                    f"<stop offset='0' stop-color='{WARNA_UTAMA}' stop-opacity='.22'/><stop offset='1' stop-color='{WARNA_UTAMA}' stop-opacity='0'/></linearGradient></defs>"
                    f"{grid_y}<path d='{garis_stok} L{px(n_d - 1):.1f},{py(0):.1f} L{px(0):.1f},{py(0):.1f}Z' fill='url(#gs)'/>"
                    f"<path d='{garis_stok}' fill='none' stroke='{WARNA_UTAMA}' stroke-width='2.5' stroke-linejoin='round'/>"
                    f"<path d='{garis_pakai}' fill='none' stroke='{WARNA_AKSEN}' stroke-width='2' stroke-linejoin='round'/>"
                    f"{titik_restock}{titik_habis}{label_x}</svg>")
        st.markdown(
            f"<div class='pg'><div class='kartu'><h4>Pergerakan Stok Harian: {bahan_tren}</h4>"
            f"<div class='sub'>Stok awal hari turun seiring pemakaian dan naik saat restock. Restock: {n_restock} kali, stok habis: {n_habis} hari.</div>"
            f"<div class='lg'><span><i style='background:{WARNA_UTAMA}'></i>Stok awal hari</span><span><i style='background:{WARNA_AKSEN}'></i>Pemakaian harian</span>"
            f"<span><i style='background:{WARNA_POSITIF};border-radius:50%'></i>Restock masuk</span><span><i style='background:{WARNA_BAHAYA};border-radius:50%'></i>Stok habis</span></div>"
            f"{svg_stok}</div></div>", unsafe_allow_html=True)
    else:
        st.markdown('<div class="info-box"><b>Grafik Tidak Tersedia:</b> Rentang tanggal terlalu singkat (minimal 2 hari) untuk menampilkan grafik pergerakan stok harian.</div>', unsafe_allow_html=True)

# ---------------- TAB 4: SUARA PELANGGAN (3 APLIKASI) ----------------
with tab4:
    st.markdown(f'<div class="info-box"><b>Panduan Tab Pelanggan:</b> Menampilkan {angka(len(df_riset))} ulasan publik dari GoFood, ShopeeFood, dan GrabFood sebagai konteks keluhan. Ulasan ini tidak dengan sendirinya membuktikan stockout atau hubungan sebab-akibat dengan keluhan.</div>', unsafe_allow_html=True)

    if len(df_riset) == 0:
        st.markdown("""
        <div style="border: 1.5px dashed #D1D5DB; background: #FAFAFB; border-radius: 14px; padding: 32px 26px; margin-top: 8px; max-width: 680px;">
            <div style="display:inline-block; background:#EEF0FF; color:#4338CA; font-size:0.78rem; font-weight:600; padding:4px 12px; border-radius:999px; margin-bottom:10px;">
                Data Ulasan Belum Dimuat
            </div>
            <div style="font-size:1.1rem; font-weight:700; color:#111827; margin-bottom:6px;">
                File <code>dataRiset.csv</code> Tidak Ditemukan
            </div>
            <div style="font-size:0.88rem; color:#4B5563; line-height:1.6; margin-bottom:14px;">
                Tab ini membutuhkan data ulasan pelanggan dari aplikasi pesan-antar untuk dianalisis. Anda bisa mengaktifkannya dengan dua cara:
            </div>
            <div style="display:grid; gap:8px; font-size:0.85rem; color:#374151;">
                <div style="background:#FFFFFF; border:1px solid #E5E7EB; border-radius:8px; padding:10px 14px;">
                    <b>Opsi 1 (Manual):</b> Buka menu <b>Sumber Data</b> di kanan atas &rarr; pilih <i>Upload File CSV Manual</i> &rarr; unggah <code>dataRiset.csv</code>.
                </div>
                <div style="background:#FFFFFF; border:1px solid #E5E7EB; border-radius:8px; padding:10px 14px;">
                    <b>Opsi 2 (Folder Proyek):</b> Letakkan file <code>dataRiset.csv</code> ke dalam folder <code>data/</code> di repositori lalu muat ulang halaman.
                </div>
            </div>
        </div>
        """, unsafe_allow_html=True)
    else:
        semua_apk = sorted(df_riset['platform'].unique().tolist())
        semua_sen = sorted(df_riset['sentimen'].unique().tolist())
        f_r1, f_r2, f_r3 = st.columns([1.2, 1.2, 1.6])
        with f_r1:
            try:
                pilih_apk = st.pills("Platform", semua_apk, selection_mode="multi", default=semua_apk) or semua_apk
            except AttributeError:
                pilih_apk = st.multiselect("Platform", semua_apk, default=semua_apk)
        with f_r2:
            try:
                pilih_sentimen = st.pills("Sentimen", semua_sen, selection_mode="multi", default=semua_sen) or semua_sen
            except AttributeError:
                pilih_sentimen = st.multiselect("Sentimen", semua_sen, default=semua_sen)
        kata_kunci = f_r3.text_input("Cari kata di catatan atau menu", placeholder="Contoh: tahu, cuanki, pedas...")

        riset_filter = df_riset[
            (df_riset['platform'].isin(pilih_apk)) &
            (df_riset['sentimen'].isin(pilih_sentimen))
        ]
        if kata_kunci.strip() != "":
            riset_filter = riset_filter[
                riset_filter['catatan'].str.contains(kata_kunci, case=False, na=False) |
                riset_filter['menu_dipesan'].str.contains(kata_kunci, case=False, na=False)
            ]
        # Ulasan terbaru di atas (semua platform digabung)
        riset_filter = riset_filter.sort_values('tanggal', ascending=False, kind='stable')

        n_ulasan = len(riset_filter)
        rata_rating = riset_filter['rating'].mean() if n_ulasan else 0
        n_non_pos = int((riset_filter['sentimen'] != 'Positif').sum())
        st.markdown(grid_kartu("g3",
            kp_html("Total ulasan", angka(n_ulasan), "#F2F2FF", "#4338CA"),
            kp_html("Rata-rata rating", f"{rata_rating:.2f}".replace(".", ","), "#FFF3EB", "#C2570F"),
            kp_html("Ulasan non-positif", angka(n_non_pos), "#FDECEC", "#C23A3F")), unsafe_allow_html=True)

        ringkas_apk = riset_filter.groupby('platform', as_index=False).agg(
            total_ulasan=('rating', 'count'),
            rata_rating=('rating', 'mean'),
            keluhan_non_positif=('sentimen', lambda x: (x != 'Positif').sum())
        )
        if len(ringkas_apk):
            ringkas_apk['rasio'] = ringkas_apk['keluhan_non_positif'] / ringkas_apk['total_ulasan']
            ap = ringkas_apk.sort_values('rasio', ascending=False).iloc[0]
            ket_apk = f"{ap['platform']} paling banyak keluhan ({int(ap['keluhan_non_positif'])} dari {int(ap['total_ulasan'])})"
        else:
            ket_apk = "Tidak ada data pada filter ini"
        tabel_apk = tabel_generik(["Platform", "Ulasan", "Rating", "Non-positif"],
            [[r.platform, angka(r.total_ulasan), f"{r.rata_rating:.2f}".replace(".", ","), angka(r.keluhan_non_positif)] for r in ringkas_apk.itertuples()],
            kolom_angka=(1, 2, 3))

        tema_df = riset_filter['tema'].value_counts().reset_index()
        tema_df.columns = ['tema', 'jumlah']
        maks_t = max(tema_df['jumlah'].max(), 1) if len(tema_df) else 1
        import html as _ht
        baris_tema = "".join(
            f"<div class='hbar'><span>{_ht.escape(str(r.tema))}</span><div class='hb'><i style='width:{r.jumlah / maks_t * 100:.0f}%;background:{WARNA_UTAMA if 'Kepuasan' in str(r.tema) else WARNA_AKSEN}'></i></div><b>{r.jumlah}</b></div>"
            for r in tema_df.itertuples())
        ket_tema = f"Tema terbanyak: {tema_df.iloc[0]['tema']}" if len(tema_df) else "Tidak ada data pada filter ini"
        st.markdown(grid_kartu("dua",
            kartu_blok("Ringkasan per Aplikasi", ket_apk, tabel_apk),
            kartu_blok("Distribusi Tema Ulasan", ket_tema, baris_tema)), unsafe_allow_html=True)

        st.markdown(grid_kartu("", kartu_blok(f"Daftar Ulasan Pelanggan ({n_ulasan} entri)", "Hasil riset ulasan dari aplikasi pesan-antar",
            tabel_df_html(riset_filter[['platform', 'hari', 'tanggal', 'jam', 'rating', 'menu_dipesan', 'sentimen', 'tema', 'catatan']]))), unsafe_allow_html=True)

        # --- Prediksi sentimen dengan model AI (terhubung ke AI Engine) ---
        import html as _html
        _SENT_BADGE = {"Positif": "up", "Negatif": "dn", "Campuran": "wr"}
        def _lencana_sentimen(v):
            return f"<span class='badge {_SENT_BADGE.get(str(v), 'wr')}' style='white-space:nowrap'>{_html.escape(str(v))}</span>"

        with st.container(border=True):
            st.markdown(
                "<div class='judul-kartu'>Prediksi Sentimen dengan Model AI</div>"
                "<div class='sub-kartu'>Kirim ulasan yang sedang difilter ke AI Engine. Prediksi model ditampilkan terpisah dari label riset pada CSV; "
                "metrik evaluasi hold-out tetap menjadi acuan performa.</div>", unsafe_allow_html=True)
            k_url, k_btn = st.columns([5, 1.4], vertical_alignment="bottom")
            with k_url:
                ai_engine_url = st.text_input(
                    "URL AI Engine",
                    value=os.getenv("AI_ENGINE_URL", "http://localhost:8000"),
                    help="Jalankan AI Engine lokal atau isi URL deployment yang aktif.",
                    key="sentiment_ai_engine_url",
                )
            teks_ulasan = riset_filter['catatan'].fillna("").astype(str).str.strip()
            ulasan_valid = teks_ulasan.str.len() >= 2
            ulasan_diproses = riset_filter.loc[ulasan_valid].copy().reset_index(drop=True)
            with k_btn:
                jalankan = st.button("Jalankan prediksi sentimen", type="primary", disabled=ulasan_diproses.empty, width='stretch')
            n_dilewati = int((~ulasan_valid).sum())
            if n_dilewati:
                st.markdown(f"<div class='sub-kartu'>{n_dilewati} ulasan kosong atau terlalu pendek akan dilewati.</div>", unsafe_allow_html=True)

            if jalankan:
                st.session_state.pop("sentiment_model_inference", None)
                st.session_state.pop("sentiment_model_error", None)
                try:
                    prediksi = klasifikasi_sentimen_batch(
                        ai_engine_url,
                        ulasan_diproses['catatan'].fillna("").astype(str).str.strip().tolist(),
                    )
                    hasil_model = ulasan_diproses[
                        ['platform', 'tanggal', 'rating', 'menu_dipesan', 'sentimen', 'catatan']
                    ].rename(columns={"sentimen": "label_riset"})
                    hasil_model["prediksi_model"] = [item["sentimen"] for item in prediksi]
                    hasil_model["is_fallback"] = [item["is_fallback"] for item in prediksi]
                    st.session_state["sentiment_model_inference"] = hasil_model
                except (HTTPError, URLError, TimeoutError, json.JSONDecodeError, ValueError) as exc:
                    st.session_state["sentiment_model_error"] = str(exc)

            if "sentiment_model_error" in st.session_state:
                st.markdown(
                    "<div class='tm' style='background:#FDECEC;color:#9B2C2F;margin:10px 0 16px 0;'>"
                    f"<b>Gagal meminta prediksi ke AI Engine:</b> {_html.escape(st.session_state['sentiment_model_error'])}. "
                    "Pastikan AI Engine berjalan atau periksa URL-nya.</div>", unsafe_allow_html=True)

            if "sentiment_model_inference" not in st.session_state and "sentiment_model_error" not in st.session_state:
                st.markdown(
                    "<div style='border:1.5px dashed #D1D5DB;background:#FAFAFB;border-radius:12px;padding:22px 20px;margin:12px 0 18px 0;text-align:center;color:#6B7280;font-size:0.9rem;line-height:1.6;'>"
                    "<b style='color:#374151;'>Belum ada hasil prediksi</b><br>"
                    f"Klik <b>Jalankan prediksi sentimen</b> untuk mengirim {angka(len(ulasan_diproses))} ulasan ke AI Engine. "
                    "Hasilnya ditampilkan di sini sebagai perbandingan label riset dan prediksi model.</div>", unsafe_allow_html=True)

            if "sentiment_model_inference" in st.session_state:
                hasil_model = st.session_state["sentiment_model_inference"]
                st.markdown(f"<div class='sub-kartu' style='margin-top:10px;'>Hasil proses terakhir: {angka(len(hasil_model))} ulasan.</div>", unsafe_allow_html=True)
                if hasil_model["is_fallback"].any():
                    st.markdown(
                        "<div class='tm' style='background:#FFF3E0;color:#9A4E06;'>"
                        "<b>Catatan:</b> sebagian hasil memakai fallback, bukan model sentimen terlatih.</div>", unsafe_allow_html=True)
                baris_model = [[
                    _html.escape(str(r.platform)), f"<span style='white-space:nowrap'>{_html.escape(str(r.tanggal))}</span>",
                    f"{r.rating:.1f}".replace(".", ",") if pd.notna(r.rating) else "-",
                    _html.escape(str(r.menu_dipesan)), _lencana_sentimen(r.label_riset), _lencana_sentimen(r.prediksi_model),
                    _html.escape(str(r.catatan))] for r in hasil_model.itertuples()]
                tabel_model = tabel_generik(["Platform", "Tanggal", "Rating", "Menu", "Label riset", "Prediksi model", "Catatan"], baris_model, kolom_angka=(2,))
                tinggi_model = "max-height:520px;overflow-y:auto;" if len(baris_model) > 14 else ""
                st.markdown(f"<div class='tbl-wrap' style='{tinggi_model}'>{tabel_model}</div>", unsafe_allow_html=True)

# ---------------- TAB 5: SIMULASI & PREDIKSI STOK (ML) ----------------
with tab5:
    st.markdown('<div class="info-box"><b>Panduan Tab Simulasi:</b> Masukkan stok awal dapur hari ini dan rencana <i>restock</i> untuk mengetahui perkiraan pemakaian serta peringatan dini apakah bahan berisiko habis.</div>', unsafe_allow_html=True)

    model_cls, model_reg, df_hasil_uji, map_kode, metrik = bangun_model_stok(df_stok)

    with st.container(border=True):
        st.markdown("<div class='judul-kartu'>Kalkulator Simulasi Stok Dapur Harian</div>"
                    "<div class='sub-kartu'>Stok tersedia = stok awal pagi + restock hari ini. Risiko dihitung dari seberapa sering pemakaian historis bahan tersebut melebihi stok tersedia (hari kerja atau akhir pekan sesuai pilihan).</div>", unsafe_allow_html=True)
        sim1, sim2, sim3, sim4 = st.columns(4)
        in_bahan = sim1.selectbox("1. Bahan baku", sorted(list(map_kode.keys())))
        data_bahan = df_stok[df_stok['bahan'] == in_bahan]
        batas_stok = max(int(data_bahan['stok_awal_hari'].max()), 100)
        default_stok = min(int(data_bahan['stok_awal_hari'].median()), batas_stok)
        in_stok_awal = sim2.number_input("2. Stok awal pagi ini (pcs)", min_value=0, max_value=batas_stok, value=default_stok, step=10, key=f"stok_{in_bahan}")
        in_restock = sim3.number_input("3. Restock hari ini (pcs)", min_value=0, max_value=batas_stok, value=0, step=10, key=f"restock_{in_bahan}")
        in_weekend = sim4.selectbox("4. Hari operasional", ["Weekday (Senin-Jumat)", "Weekend (Sabtu-Minggu)"])

    is_wknd = 1 if "Weekend" in in_weekend else 0
    pakai_hist = data_bahan[data_bahan['is_weekend'] == is_wknd]['pemakaian']
    rata_historis = pakai_hist.mean()
    total_sedia = in_stok_awal + in_restock
    prob_habis = float((pakai_hist > total_sedia).mean() * 100)
    target_aman = int(np.ceil(pakai_hist.quantile(0.95)))
    saran_tambah = max(0, target_aman - total_sedia)

    X_sim = pd.DataFrame([{
        'kode_bahan': map_kode[in_bahan],
        'is_weekend': is_wknd,
        'stok_awal_hari': total_sedia,
        'restock_masuk': in_restock,
        'pakai_kemarin': rata_historis,
        'rata_pakai_3hari': rata_historis,
        'rasio_stok_aman': total_sedia / (rata_historis + 1)
    }])
    pred_pakai = int(round(model_reg.predict(X_sim)[0]))
    sisa_estimasi = total_sedia - pred_pakai

    if prob_habis >= 50 or sisa_estimasi <= 0:
        bg_s, fg_s, judul_s, isi_s = "#FDECEC", "#C23A3F", "RISIKO TINGGI", f"Pada {prob_habis:.0f}% hari historis pemakaian melebihi stok ini. Disarankan tambah stok minimal {saran_tambah} pcs."
    elif prob_habis >= 10:
        bg_s, fg_s, judul_s, isi_s = "#FFF3E0", "#B25E09", "WASPADA", f"Pada {prob_habis:.0f}% hari historis pemakaian melebihi stok ini. Disarankan tambah stok sekitar {saran_tambah} pcs."
    else:
        bg_s, fg_s, judul_s, isi_s = "#EAF7F5", "#0B7A6B", "STOK AMAN", f"Pada {prob_habis:.0f}% hari historis pemakaian melebihi stok ini."
    st.markdown(grid_kartu("g4",
        kp_html("Total stok tersedia", f"{angka(total_sedia)} pcs", "#F2F2FF", "#4338CA"),
        kp_html("Prediksi pemakaian", f"{angka(pred_pakai)} pcs", "#FFF3EB", "#C2570F"),
        kp_html("Estimasi sisa akhir hari", f"{angka(sisa_estimasi)} pcs", "#EAF7F5" if sisa_estimasi > 0 else "#FDECEC", "#0B7A6B" if sisa_estimasi > 0 else "#C23A3F"),
        kp_html("Status", judul_s, bg_s, fg_s, f"<div class='k' style='color:{fg_s}'>{isi_s}</div>", ukuran="1.3rem")), unsafe_allow_html=True)

    with st.expander("Lihat detail perbandingan & akurasi model machine learning", expanded=False):
        st.markdown(f"Data dibagi berdasarkan urutan waktu (75% data awal untuk *training*, 25% data setelah tanggal **{metrik['batas_tgl']}** untuk *testing* tanpa kebocoran data).")
        m1, m2 = st.columns(2)
        with m1:
            st.markdown("**1. Model Klasifikasi (Prediksi Risiko Stok Habis)**")
            df_eval_cls = pd.DataFrame({
                'Algoritma': ['Logistic Regression (Dipakai)', 'Random Forest Classifier'],
                'Akurasi': [round(metrik['lr_acc'], 3), round(metrik['rf_cls_acc'], 3)],
                'F1-Score': [round(metrik['lr_f1'], 3), round(metrik['rf_cls_f1'], 3)]
            })
            tampil_tabel(df_eval_cls)
        with m2:
            st.markdown("**2. Model Regresi (Prediksi Jumlah Pemakaian Pcs)**")
            df_eval_reg = pd.DataFrame({
                'Algoritma': ['Random Forest Regressor (Dipakai)', 'Linear Regression'],
                'Rata-rata Error (MAE)': [f"{metrik['rf_reg_mae']:.2f} pcs", f"{metrik['lin_mae']:.2f} pcs"],
                'R2-Score': [round(metrik['rf_reg_r2'], 3), round(metrik['lin_r2'], 3)]
            })
            tampil_tabel(df_eval_reg)

    with st.expander("Lihat tabel hasil prediksi pada data uji (25% periode terakhir)", expanded=False):
        tampil_tabel(df_hasil_uji[['tanggal', 'hari', 'bahan', 'stok_awal_hari', 'restock_masuk', 'pemakaian', 'prediksi_pemakaian_pcs', 'stok_habis', 'prediksi_risiko_habis', 'probabilitas_habis_pct']])

# ---------------- TAB 6: EKSPLORASI & KAMUS DATA ----------------
with tab6:
    st.markdown('<div class="info-box"><b>Panduan Tab Data:</b> Menyediakan tabel data bersih siap unduh (CSV) untuk tim Full-Stack/Gen AI beserta penjelasan arti setiap kolom.</div>', unsafe_allow_html=True)

    d1, d2, d3 = st.columns(3)
    _, _, df_pred_export, _, _ = bangun_model_stok(df_stok)
    with d1:
        with st.container(border=True):
            st.markdown(f"<div class='judul-kartu'>Transaksi Bersih</div><div class='sub-kartu'>transaksi.csv, {angka(len(df_trx))} baris, siap dipakai tim Full-Stack</div>", unsafe_allow_html=True)
            st.download_button("Unduh CSV", data=df_trx.drop(columns=['tgl_date']).to_csv(index=False).encode('utf-8'),
                               file_name="transaksi_bersih.csv", mime="text/csv", width='stretch', key="dl_trx")
    with d2:
        with st.container(border=True):
            st.markdown("<div class='judul-kartu'>Hasil Prediksi Stok</div><div class='sub-kartu'>Prediksi risiko dan pemakaian pada data uji, untuk tim Gen AI</div>", unsafe_allow_html=True)
            st.download_button("Unduh CSV", data=df_pred_export.to_csv(index=False).encode('utf-8'),
                               file_name="hasil_prediksi_stok.csv", mime="text/csv", width='stretch', key="dl_pred")
    with d3:
        with st.container(border=True):
            st.markdown(f"<div class='judul-kartu'>Rekap Stok Harian</div><div class='sub-kartu'>stok_harian.csv, {angka(len(df_stok))} baris ({df_stok['bahan'].nunique()} bahan x {df_stok['tanggal'].nunique()} hari)</div>", unsafe_allow_html=True)
            st.download_button("Unduh CSV", data=df_stok.to_csv(index=False).encode('utf-8'),
                               file_name="stok_harian_rekap.csv", mime="text/csv", width='stretch', key="dl_stok")

    st.markdown("<div style='height:8px'></div>", unsafe_allow_html=True)
    sumber_html = tabel_generik(
        ["File", "Jenis", "Sumber dan cara pembuatan"],
        [
            ["<b>transaksi.csv</b><br><b>stok_harian.csv</b>", "<span class='badge wr' style='white-space:nowrap'>Data simulasi</span>",
             "Dibuat dengan skrip <code>generate_dummy.py</code> (seed tetap, hasil bisa diulang). Dasarnya menu, harga, resep, dan sebagian stok awal dari owner, pola jam ramai dari Google Popular Times, serta asumsi tim (sekitar 55 pesanan per hari, restock kadang terlambat)."],
            ["<b>dataRiset.csv</b>", "<span class='badge up' style='white-space:nowrap'>Data asli</span>",
             "Ulasan pelanggan dari GoFood, ShopeeFood, dan GrabFood hasil riset tim."],
        ])
    sumber_html += ("<div class='tm' style='background:#FFF3E0;color:#9A4E06;margin-top:12px;'>"
                    "<b>Keterbatasan:</b> kejadian stok habis muncul dari asumsi restock, bukan dari catatan kedai. "
                    "Rincian asumsi ada di <code>data/README_dummy_data.md</code>.</div>")
    st.markdown(grid_kartu("", kartu_blok("Sumber dan Cara Pembuatan Data", "Asal setiap file yang dipakai dashboard ini", sumber_html)), unsafe_allow_html=True)
    st.markdown("<div style='height:8px'></div>", unsafe_allow_html=True)
    kamus_data = pd.DataFrame([
        ("transaksi.csv", "order_id", "ID unik untuk setiap pesanan pelanggan"),
        ("transaksi.csv", "tanggal & jam", "Waktu transaksi berlangsung (WIB)"),
        ("transaksi.csv", "channel", "Saluran pemesanan: Dine-in, Takeaway, atau Online"),
        ("transaksi.csv", "menu & kategori", "Nama item menu dan kelompok kategori (Paket, Topping, Minuman)"),
        ("transaksi.csv", "qty & subtotal", "Jumlah porsi dibeli dan total harga item (Rupiah)"),
        ("stok_harian.csv", "bahan_id & bahan", "Kode dan nama 9 bahan baku utama dapur"),
        ("stok_harian.csv", "stok_awal_hari", "Jumlah stok bahan baku saat kedai mulai buka (pcs)"),
        ("stok_harian.csv", "restock_masuk", "Tambahan pasokan bahan baku pada hari tersebut (pcs)"),
        ("stok_harian.csv", "pemakaian", "Jumlah bahan baku yang terpakai selama operasional (pcs)"),
        ("stok_harian.csv", "stok_habis", "Label target klasifikasi: 1 = Stok sempat habis, 0 = Aman"),
        ("dataRiset.csv", "platform", "Sumber ulasan pelanggan: GoFood, ShopeeFood, atau GrabFood"),
        ("dataRiset.csv", "sentimen & tema", "Klasifikasi ulasan (Positif/Campuran/Negatif) dan topik keluhan")
    ], columns=["Nama File", "Nama Kolom", "Keterangan / Definisi"])
    st.markdown(grid_kartu("", kartu_blok("Kamus Data (Data Dictionary)", "Arti kolom pada tiap file", tabel_df_html(kamus_data))), unsafe_allow_html=True)

    with st.expander("Pratinjau data transaksi bersih (20 baris pertama)", expanded=False):
        tampil_tabel(df_trx.drop(columns=['tgl_date']).head(20))