import { useEffect, useState } from 'react';
import { USE_API } from '../api/orderApi.js';
import { ownerApi } from '../api/ownerApi.js';
import { money } from '../format.js';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const longDate = (iso, opts) => new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', ...opts })
  .format(new Date(`${iso}T00:00:00Z`));

// Laporan penjualan untuk pemilik: harian (per jam) dan bulanan (per tanggal). Waktu WIB.
export default function OwnerAnalyticsPage({ state }) {
  const [period, setPeriod] = useState('daily');
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [report, setReport] = useState({ data: null, error: null, loading: true });
  // Pesanan baru/batal di kasir ikut memperbarui laporan.
  const orderKey = state.orders.map((o) => `${o.id}:${o.status}`).join(',');

  useEffect(() => {
    if (!USE_API) { setReport({ data: null, error: null, loading: false }); return undefined; }
    let alive = true;
    setReport((r) => ({ ...r, loading: true }));
    const filter = period === 'daily' ? { period, date } : { period, month };
    ownerApi.salesReport(filter)
      .then((data) => alive && setReport({ data, error: null, loading: false }))
      .catch((error) => alive && setReport({ data: null, error: error.message, loading: false }));
    return () => { alive = false; };
  }, [period, date, month, orderKey]);

  // Tampilan mengikuti periode data yang sudah tiba (bukan tombol), agar tidak salah format saat berganti.
  const r = report.data;
  const daily = r?.period === 'daily';
  const title = !r ? '' : daily
    ? longDate(r.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : longDate(r.start, { month: 'long', year: 'numeric' });

  return (
    <div className="owner">
      <div className="card-head">
        <h1>Laporan Penjualan</h1>
        <div className="filters">
          <div className="segmented" role="group" aria-label="Periode">
            <button className={period === 'daily' ? 'active' : ''} aria-pressed={period === 'daily'}
              onClick={() => setPeriod('daily')}>Harian</button>
            <button className={period === 'monthly' ? 'active' : ''} aria-pressed={period === 'monthly'}
              onClick={() => setPeriod('monthly')}>Bulanan</button>
          </div>
          {period === 'daily'
            ? <input type="date" aria-label="Tanggal" value={date} max={today()}
              onChange={(e) => e.target.value && setDate(e.target.value)} />
            : <input type="month" aria-label="Bulan" value={month} max={today().slice(0, 7)}
              onChange={(e) => e.target.value && setMonth(e.target.value)} />}
        </div>
      </div>

      {!USE_API && <p className="notice">Mode demo: laporan hanya tersedia saat tersambung ke back-end.</p>}
      {report.error && <p className="problem" role="alert">Gagal memuat laporan: {report.error}</p>}
      {report.loading && !r && <p className="muted" role="status">Memuat laporan…</p>}

      {r && (
        <>
          <p className="muted">{title} · pesanan yang dibatalkan tidak dihitung · harga saat pesanan dibuat</p>
          <div className="tiles">
            <Tile label="Omzet" value={money(r.summary.revenue)} />
            <Tile label="Pesanan" value={r.summary.orders}
              sub={`${r.summary.completedOrders} selesai · ${r.summary.cancelledOrders} batal`} />
            <Tile label="Porsi/item terjual" value={r.summary.itemsSold} />
            <Tile label="Rata-rata per pesanan" value={money(r.summary.averageOrderValue)} />
          </div>

          <section className="card">
            <h2>Omzet per {daily ? 'jam (WIB)' : 'tanggal'}</h2>
            <BarChart rows={r.breakdown} daily={daily}
              label={(k) => (daily ? String(k).padStart(2, '0') : Number(k.slice(8)))}
              tip={(row) => `${daily ? `Jam ${String(row.key).padStart(2, '0')}.00` : longDate(row.key, { day: 'numeric', month: 'short' })}: ${money(row.revenue)} · ${row.orders} pesanan`} />
          </section>

          <div className="owner-grid">
            <section className="card">
              <h2>Menu terlaris</h2>
              {!r.topMenus.length ? <p className="muted">Belum ada penjualan.</p> : (
                <table className="table">
                  <thead><tr><th>Menu</th><th className="num">Terjual</th><th className="num">Omzet</th></tr></thead>
                  <tbody>{r.topMenus.map((m) => (
                    <tr key={m.menuId}><td>{m.name}</td><td className="num">{m.qty}</td><td className="num">{money(m.revenue)}</td></tr>
                  ))}</tbody>
                </table>
              )}
            </section>
            <section className="card">
              <h2>Per kategori</h2>
              {!r.categories.length ? <p className="muted">Belum ada penjualan.</p> : (
                <table className="table">
                  <thead><tr><th>Kategori</th><th className="num">Terjual</th><th className="num">Omzet</th></tr></thead>
                  <tbody>{r.categories.map((c) => (
                    <tr key={c.category}><td>{c.category}</td><td className="num">{c.qty}</td><td className="num">{money(c.revenue)}</td></tr>
                  ))}</tbody>
                </table>
              )}
            </section>
          </div>

          <section className="card">
            <h2>Bahan utama</h2>
            <p className="muted">Terpakai dari pesanan dan restock yang dicatat pada periode ini (pcs).</p>
            <table className="table">
              <thead><tr><th>Bahan</th><th className="num">Terpakai</th><th className="num">Restock masuk</th></tr></thead>
              <tbody>{r.ingredients.map((i) => (
                <tr key={i.id}><td>{i.name}</td><td className="num">{i.used}</td><td className="num">{i.restocked}</td></tr>
              ))}</tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, sub }) {
  return <div className="tile"><span>{label}</span><strong>{value}</strong>{sub && <small>{sub}</small>}</div>;
}

// Grafik batang satu seri (omzet). Laporan harian menampilkan jam 10.00-21.00 (perkiraan jam buka),
// diperlebar otomatis jika ada penjualan di luar jam itu.
function BarChart({ rows, label, tip, daily }) {
  let shown = rows;
  if (daily) {
    const active = rows.filter((r) => r.revenue > 0).map((r) => r.key);
    const from = Math.min(10, ...active);
    const to = Math.max(21, ...active);
    shown = rows.filter((r) => r.key >= from && r.key <= to);
  }
  if (shown.every((r) => !r.revenue)) return <p className="muted">Belum ada penjualan.</p>;
  const max = Math.max(...shown.map((r) => r.revenue));
  return (
    <div className="bars" role="img" aria-label={`Grafik omzet, tertinggi ${money(max)}`}>
      {shown.map((row) => (
        <div className="bar" key={row.key} title={tip(row)}>
          <div className="bar-track"><div className="bar-fill" style={{ height: `${(row.revenue / max) * 100}%` }} /></div>
          <span>{label(row.key)}</span>
        </div>
      ))}
    </div>
  );
}
