import os
import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import pandas as pd
import numpy as np
import streamlit as st
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import accuracy_score, f1_score, mean_absolute_error, r2_score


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
    page_icon="🍜",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Gaya CSS Sederhana untuk Memperjelas Kartu Ringkasan & Navigasi
st.markdown("""
<style>
    div[data-testid="metric-container"] {
        background-color: #f8f9fa;
        border: 1px solid #e0e0e0;
        padding: 12px 16px;
        border-radius: 8px;
    }
    .info-box {
        background-color: #eef5fc;
        border-left: 4px solid #2b5c8f;
        padding: 10px 14px;
        border-radius: 4px;
        margin-bottom: 12px;
        font-size: 0.92rem;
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

# ================= SIDEBAR =================
st.sidebar.title("🍜 Baso Aci Classic")
st.sidebar.caption("Sistem Monitoring & Prediksi Operasional")

with st.sidebar.expander("ℹ️ Panduan Singkat Dashboard", expanded=False):
    st.markdown("""
    - **Ringkasan Eksekutif:** Kondisi bisnis keseluruhan & rekomendasi cepat.
    - **Analisis Penjualan:** Menu terlaris, omzet per hari, & jam sibuk.
    - **Audit Stok & Inventori:** Pemantauan bahan baku yang sering habis.
    - **Suara Pelanggan:** Ringkasan ulasan & keluhan dari 3 aplikasi.
    - **Simulasi & Prediksi ML:** Cek kebutuhan restock dapur harian.
    - **Data & Kamus Data:** Unduh CSV bersih & lihat arti setiap kolom.
    """)

sumber_data = st.sidebar.radio(
    "Pilih Sumber Data:",
    ["Folder Repositori (../data)", "Upload File CSV Manual"],
    help="Gunakan 'Folder Repositori' untuk data bawaan GitHub, atau 'Upload File CSV Manual' jika ada data kasir terbaru."
)

if sumber_data == "Folder Repositori (../data)":
    folder_aktif = cari_folder_data()
    if not os.path.exists(os.path.join(folder_aktif, 'transaksi.csv')):
        st.error("File transaksi.csv tidak ditemukan. Silakan pilih 'Upload File CSV Manual' di sidebar.")
        st.stop()
    df_trx_raw, df_stok, df_menu, df_bahan, df_riset = muat_data_dari_folder(folder_aktif)
else:
    f_trx = st.sidebar.file_uploader("Upload transaksi.csv (Wajib)", type="csv")
    f_stok = st.sidebar.file_uploader("Upload stok_harian.csv (Wajib)", type="csv")
    f_riset = st.sidebar.file_uploader("Upload dataRiset.csv (Opsional)", type="csv")
    if not all([f_trx, f_stok]):
        st.warning("Unggah minimal file transaksi.csv dan stok_harian.csv di sidebar.")
        st.stop()
    df_trx_raw = pd.read_csv(f_trx)
    df_stok = pd.read_csv(f_stok)
    df_menu = df_trx_raw[['menu_id', 'menu', 'kategori']].drop_duplicates()
    df_bahan = df_stok[['bahan_id', 'bahan', 'satuan']].drop_duplicates()
    df_riset = pd.read_csv(f_riset) if f_riset else pd.DataFrame(columns=['platform', 'hari', 'tanggal', 'jam', 'tipe_hari', 'presisi_waktu', 'rating', 'menu_dipesan', 'tema', 'sentimen', 'catatan'])

# Pembersihan duplikat otomatis
jumlah_duplikat = df_trx_raw.duplicated().sum()
df_trx = df_trx_raw.drop_duplicates().copy()

st.sidebar.markdown("---")
st.sidebar.subheader("🔍 Filter Data Penjualan")

min_tgl = pd.to_datetime(df_trx['tanggal']).min().date()
max_tgl = pd.to_datetime(df_trx['tanggal']).max().date()
rentang_tgl = st.sidebar.date_input("Rentang Tanggal:", [min_tgl, max_tgl], min_value=min_tgl, max_value=max_tgl)

daftar_channel = sorted(df_trx['channel'].unique().tolist())
pilih_channel = st.sidebar.multiselect("Channel Pemesanan:", daftar_channel, default=daftar_channel)

daftar_kategori = sorted(df_trx['kategori'].unique().tolist())
pilih_kategori = st.sidebar.multiselect("Kategori Menu:", daftar_kategori, default=daftar_kategori)

daftar_bayar = sorted(df_trx['metode_bayar'].unique().tolist())
pilih_bayar = st.sidebar.multiselect("Metode Pembayaran:", daftar_bayar, default=daftar_bayar)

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
    st.warning("Tidak ada data transaksi yang cocok dengan kombinasi filter Anda. Silakan centang kembali pilihan filter di sidebar.")
    st.stop()

# ================= HEADER & KPI =================
st.title("📊 Pusat Kontrol & Analitik Kedai Baso Aci Classic")
st.caption(f"Periode Data Terpilih: **{awal_tgl}** s.d. **{akhir_tgl}** | Data bersih dari {jumlah_duplikat} baris duplikat.")

total_omzet = trx_filter['subtotal'].sum()
total_order = trx_filter['order_id'].nunique()
total_porsi = trx_filter['qty'].sum()
aov = total_omzet / total_order
total_hari_stockout = int(df_stok['stok_habis'].sum())

k1, k2, k3, k4, k5 = st.columns(5)
k1.metric("Total Omzet", f"Rp {total_omzet:,.0f}", help="Total pendapatan kotor dari transaksi terpilih")
k2.metric("Jumlah Pesanan", f"{total_order:,} Order", help="Jumlah transaksi unik (order_id)")
k3.metric("Total Item Terjual", f"{total_porsi:,} Porsi", help="Akumulasi seluruh porsi & topping terjual")
k4.metric("Rata-rata / Order", f"Rp {aov:,.0f}", help="Average Order Value (Omzet dibagi Jumlah Pesanan)")
k5.metric("Kejadian Stok Habis", f"{total_hari_stockout} Kejadian", delta="Perlu Perhatian", delta_color="inverse", help="Total insiden bahan baku habis dalam 92 hari")

st.markdown("---")

# ================= NAVIGASI 6 TAB LENGKAP =================
tab1, tab2, tab3, tab4, tab5, tab6 = st.tabs([
    "🏠 1. Ringkasan Eksekutif",
    "📈 2. Analisis Penjualan",
    "📦 3. Audit Stok & Inventori",
    "⭐ 4. Suara Pelanggan (3 Aplikasi)",
    "🤖 5. Simulasi & Prediksi Stok",
    "🗂️ 6. Eksplorasi & Kamus Data"
])

URUTAN_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

# ---------------- TAB 1: RINGKASAN EKSEKUTIF ----------------
with tab1:
    st.markdown('<div class="info-box"><b>Ringkasan Cepat:</b> Halaman ini merangkum temuan utama dari gabungan data kasir, catatan stok dapur, dan ulasan pelanggan beserta rekomendasi tindakan untuk pemilik kedai.</div>', unsafe_allow_html=True)

    col_ins1, col_ins2 = st.columns(2)
    with col_ins1:
        st.subheader("📌 Temuan Utama Operasional")
        menu_terlaris = trx_filter.groupby('menu')['qty'].sum().idxmax()
        qty_terlaris = trx_filter.groupby('menu')['qty'].sum().max()
        hari_teramai = trx_filter.groupby('hari')['order_id'].nunique().idxmax()
        jam_teramai = trx_filter.groupby('jam')['order_id'].nunique().idxmax()

        rekap_stok_all = df_stok.groupby('bahan', as_index=False).agg(hari_habis=('stok_habis', 'sum'), kurang=('kekurangan_pcs', 'sum')).sort_values('hari_habis', ascending=False)
        bahan_kritis = rekap_stok_all.iloc[0]['bahan']
        hari_kritis = int(rekap_stok_all.iloc[0]['hari_habis'])

        st.success(f"**Menu Andalan:** `{menu_terlaris}` paling diminati dengan total **{qty_terlaris:,} porsi** terjual.")
        st.info(f"**Waktu Puncak:** Hari **{hari_teramai}** dan pukul **{jam_teramai}:00 WIB** merupakan waktu dengan lonjakan pesanan tertinggi.")
        st.error(f"**Titik Rawan Stok:** `{bahan_kritis}` mengalami kehabisan stok sebanyak **{hari_kritis} hari** (tertinggi dibanding bahan lain).")

    with col_ins2:
        st.subheader("💡 Rekomendasi Tindakan Bisnis")
        st.markdown("""
        1. **Penambahan Stok Buffer Akhir Pekan:** Naikkan stok awal harian sebesar **25–35%** setiap hari Jumat hingga Minggu, terutama untuk *Tahu Kering*, *Cuanki Lidah*, dan *Ceker Ayam*.
        2. **Sistem Peringatan Dini Dapur:** Gunakan tab **Simulasi & Prediksi Stok** setiap pagi sebelum kedai buka (pukul 10.00 WIB) untuk mengecek apakah stok awal aman atau butuh *restock* mendadak.
        3. **Kontrol Kelengkapan Pesanan Online:** Terapkan daftar periksa (*checklist*) sebelum paket diserahkan ke driver ojek online pada jam sibuk (12.00–13.00 & 18.00–20.00 WIB) untuk menekan keluhan topping kurang.
        4. **Paket Bundling Menu Favorit:** Kombinasikan menu *Baso Aci Original* dengan minuman terlaris (*Es Teh Manis*) untuk meningkatkan nilai rata-rata pesanan (AOV).
        """)

    st.markdown("---")
    st.subheader("Perbandingan Kinerja Weekday vs. Weekend")
    trx_filter_wk = trx_filter.copy()
    trx_filter_wk['Tipe Hari'] = np.where(trx_filter_wk['is_weekend'] == 1, 'Weekend (Sabtu-Minggu)', 'Weekday (Senin-Jumat)')
    ringkas_wk = trx_filter_wk.groupby('Tipe Hari', as_index=False).agg(
        jumlah_hari=('tanggal', 'nunique'),
        total_order=('order_id', 'nunique'),
        total_porsi=('qty', 'sum'),
        total_omzet=('subtotal', 'sum')
    )
    ringkas_wk['Rata-rata Omzet / Hari'] = (ringkas_wk['total_omzet'] / ringkas_wk['jumlah_hari']).round(0)
    ringkas_wk['Rata-rata Order / Hari'] = (ringkas_wk['total_order'] / ringkas_wk['jumlah_hari']).round(1)
    st.dataframe(ringkas_wk, use_container_width=True, hide_index=True)

# ---------------- TAB 2: ANALISIS PENJUALAN ----------------
with tab2:
    st.markdown('<div class="info-box"><b>Panduan Tab Penjualan:</b> Gunakan filter di panel sebelah kiri untuk melihat performa penjualan berdasarkan tanggal, channel, kategori menu, atau metode pembayaran tertentu.</div>', unsafe_allow_html=True)

    c1, c2 = st.columns(2)
    with c1:
        st.subheader("Top 10 Menu Paling Laris")
        top_menu = trx_filter.groupby(['menu', 'kategori'], as_index=False).agg(
            terjual=('qty', 'sum'),
            omzet=('subtotal', 'sum')
        ).sort_values('terjual', ascending=False).head(10)

        fig1, ax1 = plt.subplots(figsize=(7, 4.5))
        sns.barplot(data=top_menu, x='terjual', y='menu', color='#2b5c8f', ax=ax1)
        ax1.set_xlabel("Jumlah Terjual (Porsi)")
        ax1.set_ylabel("")
        st.pyplot(fig1)

    with c2:
        st.subheader("Tren Pesanan per Hari")
        pola_hari = trx_filter.groupby('hari', as_index=False).agg(
            jumlah_order=('order_id', 'nunique'),
            total_omzet=('subtotal', 'sum')
        )
        pola_hari['hari'] = pd.Categorical(pola_hari['hari'], categories=URUTAN_HARI, ordered=True)
        pola_hari = pola_hari.sort_values('hari')

        fig2, ax2 = plt.subplots(figsize=(7, 4.5))
        sns.barplot(data=pola_hari, x='hari', y='jumlah_order', color='#e07a5f', ax=ax2)
        ax2.set_xlabel("Hari")
        ax2.set_ylabel("Jumlah Order")
        st.pyplot(fig2)

    c3, c4 = st.columns(2)
    with c3:
        st.subheader("Pola Jam Sibuk Operasional (WIB)")
        pola_jam = trx_filter.groupby('jam', as_index=False).agg(
            jumlah_order=('order_id', 'nunique'),
            total_omzet=('subtotal', 'sum')
        ).sort_values('jam')

        fig3, ax3 = plt.subplots(figsize=(7, 4))
        sns.lineplot(data=pola_jam, x='jam', y='jumlah_order', marker='o', linewidth=2.5, color='#3d405b', ax=ax3)
        ax3.set_xlabel("Jam Operasional (WIB)")
        ax3.set_ylabel("Jumlah Order")
        ax3.grid(True, linestyle='--', alpha=0.5)
        st.pyplot(fig3)

    with c4:
        st.subheader("Rincian Channel & Metode Pembayaran")
        rekap_ch = trx_filter.groupby('channel', as_index=False).agg(
            jumlah_order=('order_id', 'nunique'),
            total_omzet=('subtotal', 'sum')
        ).sort_values('total_omzet', ascending=False)
        rekap_ch['Persentase Omzet (%)'] = (rekap_ch['total_omzet'] / rekap_ch['total_omzet'].sum() * 100).round(1)
        st.markdown("**Berdasarkan Channel Pemesanan:**")
        st.dataframe(rekap_ch, use_container_width=True, hide_index=True)

        rekap_byr = trx_filter.groupby('metode_bayar', as_index=False).agg(
            jumlah_order=('order_id', 'nunique'),
            total_omzet=('subtotal', 'sum')
        ).sort_values('total_omzet', ascending=False)
        rekap_byr['Persentase Omzet (%)'] = (rekap_byr['total_omzet'] / rekap_byr['total_omzet'].sum() * 100).round(1)
        st.markdown("**Berdasarkan Metode Pembayaran:**")
        st.dataframe(rekap_byr, use_container_width=True, hide_index=True)

# ---------------- TAB 3: AUDIT STOK & INVENTORI ----------------
with tab3:
    st.markdown('<div class="info-box"><b>Panduan Tab Inventori:</b> Memantau pemakaian harian 9 bahan baku utama, frekuensi kehabisan stok (<i>stockout</i>), dan tren pergerakan stok dari hari ke hari.</div>', unsafe_allow_html=True)

    pilih_bahan = st.multiselect(
        "Pilih Bahan Baku yang Ditampilkan:",
        sorted(df_stok['bahan'].unique().tolist()),
        default=sorted(df_stok['bahan'].unique().tolist())
    )
    stok_filter = df_stok[df_stok['bahan'].isin(pilih_bahan)]

    rekap_stok = stok_filter.groupby(['bahan_id', 'bahan', 'satuan'], as_index=False).agg(
        total_pemakaian=('pemakaian', 'sum'),
        total_restock=('restock_masuk', 'sum'),
        rata_pakai_harian=('pemakaian', 'mean'),
        hari_stok_habis=('stok_habis', 'sum'),
        total_kekurangan_pcs=('kekurangan_pcs', 'sum')
    ).sort_values(['hari_stok_habis', 'total_kekurangan_pcs'], ascending=False)
    rekap_stok['rata_pakai_harian'] = rekap_stok['rata_pakai_harian'].round(1)

    s1, s2 = st.columns([1.2, 1])
    with s1:
        st.subheader("Tabel Rekapitulasi Stok (92 Hari)")
        st.dataframe(rekap_stok, use_container_width=True, hide_index=True)
    with s2:
        st.subheader("Bahan Baku Paling Sering Habis")
        habis_df = rekap_stok[rekap_stok['hari_stok_habis'] > 0]
        if len(habis_df) > 0:
            fig_s, ax_s = plt.subplots(figsize=(7, 4.5))
            sns.barplot(data=habis_df, x='hari_stok_habis', y='bahan', color='#d62828', ax=ax_s)
            ax_s.set_xlabel("Jumlah Hari Kehabisan Stok")
            ax_s.set_ylabel("")
            st.pyplot(fig_s)
        else:
            st.success("Semua bahan baku terpilih aman (0 hari kehabisan stok).")

    st.markdown("---")
    st.subheader("Grafik Pergerakan Stok Harian per Bahan")
    bahan_tren = st.selectbox("Pilih 1 Bahan untuk Melihat Grafik Harian:", sorted(df_stok['bahan'].unique().tolist()))
    df_tren_bahan = df_stok[df_stok['bahan'] == bahan_tren].sort_values('tanggal')

    fig_tr, ax_tr = plt.subplots(figsize=(12, 3.8))
    ax_tr.plot(df_tren_bahan['tanggal'], df_tren_bahan['stok_awal_hari'], label='Stok Awal Hari', color='#2b5c8f', linewidth=1.8)
    ax_tr.plot(df_tren_bahan['tanggal'], df_tren_bahan['pemakaian'], label='Pemakaian Harian', color='#e07a5f', linewidth=1.8)
    ax_tr.set_title(f"Pergerakan Stok Awal vs. Pemakaian Harian: {bahan_tren}")
    ax_tr.set_ylabel("Jumlah (pcs)")
    ax_tr.set_xticks(df_tren_bahan['tanggal'][::10])
    ax_tr.tick_params(axis='x', rotation=30)
    ax_tr.legend()
    st.pyplot(fig_tr)

# ---------------- TAB 4: SUARA PELANGGAN (3 APLIKASI) ----------------
with tab4:
    st.markdown('<div class="info-box"><b>Panduan Tab Suara Pelanggan:</b> Menampilkan hasil riset 200 ulasan pelanggan dari GoFood, ShopeeFood, dan GrabFood untuk memvalidasi keluhan stok habis di lapangan.</div>', unsafe_allow_html=True)

    if len(df_riset) == 0:
        st.info("File dataRiset.csv belum tersedia di folder data-science/data/. Salin file tersebut agar tab ini aktif.")
    else:
        f_r1, f_r2, f_r3 = st.columns(3)
        pilih_apk = f_r1.multiselect("Platform Aplikasi:", sorted(df_riset['platform'].unique().tolist()), default=sorted(df_riset['platform'].unique().tolist()))
        pilih_sentimen = f_r2.multiselect("Sentimen Ulasan:", sorted(df_riset['sentimen'].unique().tolist()), default=sorted(df_riset['sentimen'].unique().tolist()))
        kata_kunci = f_r3.text_input("Cari Kata di Catatan/Menu (opsional):", placeholder="Contoh: tahu, cuanki, pedas...")

        riset_filter = df_riset[
            (df_riset['platform'].isin(pilih_apk)) &
            (df_riset['sentimen'].isin(pilih_sentimen))
        ]
        if kata_kunci.strip() != "":
            riset_filter = riset_filter[
                riset_filter['catatan'].str.contains(kata_kunci, case=False, na=False) |
                riset_filter['menu_dipesan'].str.contains(kata_kunci, case=False, na=False)
            ]

        r1, r2 = st.columns(2)
        with r1:
            st.subheader("Ringkasan Rating & Keluhan per Aplikasi")
            ringkas_apk = riset_filter.groupby('platform', as_index=False).agg(
                total_ulasan=('rating', 'count'),
                rata_rating=('rating', 'mean'),
                keluhan_non_positif=('sentimen', lambda x: (x != 'Positif').sum())
            )
            ringkas_apk['rata_rating'] = ringkas_apk['rata_rating'].round(2)
            st.dataframe(ringkas_apk, use_container_width=True, hide_index=True)

        with r2:
            st.subheader("Distribusi Tema Ulasan")
            tema_df = riset_filter['tema'].value_counts().reset_index()
            tema_df.columns = ['Tema Ulasan', 'Jumlah Kasus']
            st.dataframe(tema_df, use_container_width=True, hide_index=True)

        st.subheader(f"Daftar Ulasan Pelanggan ({len(riset_filter)} entri)")
        st.dataframe(
            riset_filter[['platform', 'hari', 'tanggal', 'jam', 'rating', 'menu_dipesan', 'sentimen', 'tema', 'catatan']],
            use_container_width=True,
            hide_index=True
        )

        st.markdown("---")
        st.subheader("🤖 Prediksi Sentimen dengan Model AI")
        st.caption(
            "Kirim ulasan yang sedang difilter ke AI Engine. Prediksi model ditampilkan terpisah "
            "dari label riset pada CSV; metrik evaluasi hold-out tetap menjadi acuan performa."
        )
        ai_engine_url = st.text_input(
            "URL AI Engine",
            value=os.getenv("AI_ENGINE_URL", "http://localhost:8000"),
            help="Jalankan AI Engine lokal atau isi URL deployment yang aktif.",
            key="sentiment_ai_engine_url",
        )
        teks_ulasan = riset_filter['catatan'].fillna("").astype(str).str.strip()
        ulasan_valid = teks_ulasan.str.len() >= 2
        ulasan_diproses = riset_filter.loc[ulasan_valid].copy().reset_index(drop=True)
        if (~ulasan_valid).any():
            st.info(f"{int((~ulasan_valid).sum())} ulasan kosong atau terlalu pendek akan dilewati.")

        if st.button("Jalankan prediksi sentimen", disabled=ulasan_diproses.empty):
            st.session_state.pop("sentiment_model_inference", None)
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
                st.error(f"Gagal meminta prediksi ke AI Engine: {exc}")

        if "sentiment_model_inference" in st.session_state:
            hasil_model = st.session_state["sentiment_model_inference"]
            st.caption(f"Hasil proses terakhir: {len(hasil_model)} ulasan.")
            if hasil_model["is_fallback"].any():
                st.warning("Sebagian hasil memakai fallback, bukan model sentimen terlatih.")
            st.dataframe(
                hasil_model,
                use_container_width=True,
                hide_index=True,
            )

# ---------------- TAB 5: SIMULASI & PREDIKSI STOK (ML) ----------------
with tab5:
    st.markdown('<div class="info-box"><b>Panduan Tab Prediksi ML:</b> Masukkan stok awal dapur hari ini dan rencana <i>restock</i> untuk mengetahui perkiraan pemakaian serta peringatan dini apakah bahan berisiko habis.</div>', unsafe_allow_html=True)

    model_cls, model_reg, df_hasil_uji, map_kode, metrik = bangun_model_stok(df_stok)

    st.subheader("🧮 Kalkulator Simulasi Stok Dapur Harian")
    sim1, sim2, sim3, sim4 = st.columns(4)
    in_bahan = sim1.selectbox("1. Pilih Bahan Baku:", sorted(list(map_kode.keys())))
    in_stok_awal = sim2.number_input("2. Stok Awal Pagi Ini (pcs):", min_value=0, max_value=2000, value=50, step=5)
    in_restock = sim3.number_input("3. Rencana Restock Masuk (pcs):", min_value=0, max_value=2000, value=0, step=5)
    in_weekend = sim4.selectbox("4. Hari Operasional:", ["Weekday (Senin-Jumat)", "Weekend (Sabtu-Minggu)"])

    rata_historis = df_stok[df_stok['bahan'] == in_bahan]['pemakaian'].mean()
    is_wknd = 1 if "Weekend" in in_weekend else 0
    rasio_aman = in_stok_awal / (rata_historis + 1)

    X_sim = pd.DataFrame([{
        'kode_bahan': map_kode[in_bahan],
        'is_weekend': is_wknd,
        'stok_awal_hari': in_stok_awal,
        'restock_masuk': in_restock,
        'pakai_kemarin': rata_historis,
        'rata_pakai_3hari': rata_historis,
        'rasio_stok_aman': rasio_aman
    }])

    pred_pakai = int(round(model_reg.predict(X_sim)[0]))
    pred_risiko = model_cls.predict(X_sim)[0]
    prob_habis = model_cls.predict_proba(X_sim)[0][1] * 100
    total_sedia = in_stok_awal + in_restock
    sisa_estimasi = total_sedia - pred_pakai

    res1, res2, res3, res4 = st.columns(4)
    res1.metric("Total Stok Tersedia", f"{total_sedia} pcs")
    res2.metric("Prediksi Pemakaian", f"{pred_pakai} pcs")
    res3.metric("Estimasi Sisa Akhir Hari", f"{sisa_estimasi} pcs")
    with res4:
        if pred_risiko == 1 or sisa_estimasi <= 5:
            saran_tambah = max(10, pred_pakai - total_sedia + 15)
            st.error(f"⚠️ RISIKO HABIS ({prob_habis:.1f}%)\n\nDisarankan tambah stok minimal {saran_tambah} pcs.")
        else:
            st.success(f"✅ STOK AMAN\n\nPeluang habis hanya {prob_habis:.1f}%.")

    st.markdown("---")
    with st.expander("📊 Lihat Detail Perbandingan & Akurasi Model Machine Learning", expanded=False):
        st.markdown(f"Data dibagi berdasarkan urutan waktu (75% data awal untuk *training*, 25% data setelah tanggal **{metrik['batas_tgl']}** untuk *testing* tanpa kebocoran data).")
        m1, m2 = st.columns(2)
        with m1:
            st.markdown("**1. Model Klasifikasi (Prediksi Risiko Stok Habis)**")
            df_eval_cls = pd.DataFrame({
                'Algoritma': ['Logistic Regression (Dipakai)', 'Random Forest Classifier'],
                'Akurasi': [round(metrik['lr_acc'], 3), round(metrik['rf_cls_acc'], 3)],
                'F1-Score': [round(metrik['lr_f1'], 3), round(metrik['rf_cls_f1'], 3)]
            })
            st.dataframe(df_eval_cls, use_container_width=True, hide_index=True)
        with m2:
            st.markdown("**2. Model Regresi (Prediksi Jumlah Pemakaian Pcs)**")
            df_eval_reg = pd.DataFrame({
                'Algoritma': ['Random Forest Regressor (Dipakai)', 'Linear Regression'],
                'Rata-rata Error (MAE)': [f"{metrik['rf_reg_mae']:.2f} pcs", f"{metrik['lin_mae']:.2f} pcs"],
                'R2-Score': [round(metrik['rf_reg_r2'], 3), round(metrik['lin_r2'], 3)]
            })
            st.dataframe(df_eval_reg, use_container_width=True, hide_index=True)

    st.subheader("Tabel Hasil Prediksi pada Data Uji (25% Periode Terakhir)")
    st.dataframe(
        df_hasil_uji[['tanggal', 'hari', 'bahan', 'stok_awal_hari', 'restock_masuk', 'pemakaian', 'prediksi_pemakaian_pcs', 'stok_habis', 'prediksi_risiko_habis', 'probabilitas_habis_pct']],
        use_container_width=True,
        hide_index=True
    )

# ---------------- TAB 6: EKSPLORASI & KAMUS DATA ----------------
with tab6:
    st.markdown('<div class="info-box"><b>Panduan Tab Data & Kamus Data:</b> Menyediakan tabel data bersih siap unduh (CSV) untuk tim Full-Stack/Gen AI beserta penjelasan arti setiap kolom.</div>', unsafe_allow_html=True)

    d1, d2, d3 = st.columns(3)
    d1.download_button(
        label="⬇️ Unduh Transaksi Bersih (CSV)",
        data=df_trx.drop(columns=['tgl_date']).to_csv(index=False).encode('utf-8'),
        file_name="transaksi_bersih.csv",
        mime="text/csv"
    )
    _, _, df_pred_export, _, _ = bangun_model_stok(df_stok)
    d2.download_button(
        label="⬇️ Unduh Hasil Prediksi Stok (CSV)",
        data=df_pred_export.to_csv(index=False).encode('utf-8'),
        file_name="hasil_prediksi_stok.csv",
        mime="text/csv"
    )
    d3.download_button(
        label="⬇️ Unduh Rekap Stok Harian (CSV)",
        data=df_stok.to_csv(index=False).encode('utf-8'),
        file_name="stok_harian_rekap.csv",
        mime="text/csv"
    )

    st.markdown("---")
    st.subheader("📖 Kamus Data (Data Dictionary)")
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
    st.dataframe(kamus_data, use_container_width=True, hide_index=True)

    st.subheader("Pratinjau Data Transaksi Bersih (20 Baris Pertama)")
    st.dataframe(df_trx.drop(columns=['tgl_date']).head(20), use_container_width=True, hide_index=True)
