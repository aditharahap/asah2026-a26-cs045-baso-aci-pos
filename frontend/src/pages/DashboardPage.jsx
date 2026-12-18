import { useEffect, useState } from 'react';

// Dasbor analisis tim Data Science (Streamlit). Alamat bisa diganti lewat VITE_DASHBOARD_URL.
export const DASHBOARD_URL = (import.meta.env.VITE_DASHBOARD_URL || 'https://baso-aci-dashboard.streamlit.app')
  .replace(/\/$/, '');

// ?embed=true menyembunyikan menu/hiasan Streamlit agar pas di dalam halaman;
// embed_options=light_theme memaksa tema terang agar senada dengan aplikasi.
export function embedUrl(url) {
  const u = new URL(url);
  u.searchParams.set('embed', 'true');
  u.searchParams.set('embed_options', 'light_theme');
  return u.toString();
}

const SLOW_MS = 20000;

export default function DashboardPage() {
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoaded(false); setSlow(false);
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [reloadKey]);

  return (
    <div className="owner dashboard">
      <div className="card-head">
        <div>
          <h1>Dasbor Analisis</h1>
          <p className="muted">Analisis penjualan dan stok dari tim Data Science. Data di dasbor ini terpisah dari pesanan di aplikasi.</p>
        </div>
        <div className="filters">
          <button type="button" onClick={() => setReloadKey((k) => k + 1)}>Muat ulang</button>
          <a className="button" href={DASHBOARD_URL} target="_blank" rel="noopener noreferrer">Buka di tab baru ↗</a>
        </div>
      </div>

      {!loaded && !slow && <p className="notice" role="status">Memuat dasbor… Jika dasbor lama tidak dibuka, server Streamlit perlu
        30–60 detik untuk bangun.</p>}
      {slow && !loaded && <p className="notice" role="alert">Dasbor belum tampil. Jika muncul tombol "Yes, get this app back up"
        atau layar kosong, ketuk <b>Buka di tab baru</b> untuk membangunkannya, lalu tekan <b>Muat ulang</b> di sini.</p>}

      <div className="dashboard-frame">
        <iframe key={reloadKey} src={embedUrl(DASHBOARD_URL)} title="Dasbor Analisis Data Science"
          loading="lazy" onLoad={() => setLoaded(true)} allow="clipboard-write; fullscreen" />
      </div>
    </div>
  );
}
