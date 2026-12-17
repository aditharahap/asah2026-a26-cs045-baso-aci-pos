import { useEffect, useRef, useState } from 'react';
import { INGREDIENTS } from '../data/catalog.js';
import { USE_API } from '../api/orderApi.js';
import { ownerApi } from '../api/ownerApi.js';
import ActionStatusToast, { useAction } from '../components/ActionStatusToast.jsx';
import ShoppingList from '../components/ShoppingList.jsx';

const TYPE = { restock: 'Restock', adjust: 'Koreksi' };
const timeFmt = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
});

// Pencatatan barang masuk (restock) + riwayat perubahan stok. Satuan pcs.
export default function RestockPage({ state }) {
  const [ingredientId, setIngredientId] = useState(INGREDIENTS[0].id);
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState({ ingredientId: '', type: '' });
  const [history, setHistory] = useState({ rows: [], error: null, loading: true });
  const { action, close, run } = useAction();
  const qtyInput = useRef(null);

  // Dari daftar belanja: isi form dengan saran beli, lalu pengguna cukup cek dan tekan Simpan.
  function pick(id, amount) {
    setIngredientId(id);
    setQty(String(amount));
    setNote('Dari daftar belanja');
    qtyInput.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    qtyInput.current?.focus({ preventScroll: true });
  }

  const n = Number(qty);
  const valid = Number.isInteger(n) && n >= 1 && n <= 100000 && note.length <= 200;
  const current = state.stocks[ingredientId];
  const stockKey = JSON.stringify(state.stocks);

  // Riwayat dimuat ulang saat filter berubah atau stok berubah (termasuk dari perangkat lain).
  useEffect(() => {
    if (!USE_API) { setHistory({ rows: [], error: null, loading: false }); return undefined; }
    let alive = true;
    ownerApi.movements({ ...filter, limit: 100 })
      .then((rows) => alive && setHistory({ rows, error: null, loading: false }))
      .catch((error) => alive && setHistory((h) => ({ ...h, error: error.message, loading: false })));
    return () => { alive = false; };
  }, [filter, stockKey]);

  async function submit(e) {
    e.preventDefault();
    if (!valid) return;
    const name = INGREDIENTS.find((i) => i.id === ingredientId).name;
    setBusy(true);
    const ok = await run(`Menyimpan restock ${name}…`, `Stok ${name} bertambah ${n} pcs.`,
      () => ownerApi.restock(ingredientId, n, note.trim()));
    if (ok) { setQty(''); setNote(''); }
    setBusy(false);
  }

  return (
    <div className="owner">
      {!USE_API && <p className="notice">Mode demo: restock dan riwayat hanya tersedia saat tersambung ke back-end.</p>}
      <ShoppingList state={state} onPick={pick} disabled={busy || !USE_API} />
      <div className="owner-grid">
        <form className="card restock-form" onSubmit={submit}>
          <h2>Catat Restock</h2>
          <p className="muted">Isi saat bahan dari belanja/pemasok datang. Stok langsung bertambah di kasir dan dapur.</p>
          <label>Bahan
            <select value={ingredientId} onChange={(e) => setIngredientId(e.target.value)} disabled={busy}>
              {INGREDIENTS.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>
          <p className="muted">Stok sekarang: <b>{current ?? '-'} pcs</b>
            {valid && current != null && <> → setelah restock <b>{current + n} pcs</b></>}</p>
          <label>Jumlah masuk (pcs)
            <input ref={qtyInput} type="number" min="1" max="100000" inputMode="numeric" required value={qty}
              onChange={(e) => setQty(e.target.value)} disabled={busy} placeholder="mis. 200" />
          </label>
          <label>Catatan <small>(opsional)</small>
            <input type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)}
              disabled={busy} placeholder="mis. Belanja pasar pagi" />
          </label>
          <button className="primary" type="submit" disabled={busy || !valid || !USE_API}>
            {busy ? 'Menyimpan…' : 'Simpan Restock'}</button>
        </form>

        <section className="card">
          <h2>Stok Saat Ini</h2>
          <table className="table">
            <thead><tr><th>Bahan</th><th className="num">Stok (pcs)</th><th className="num">Stok awal</th></tr></thead>
            <tbody>
              {INGREDIENTS.map((i) => (
                <tr key={i.id}><td>{i.name}</td><td className="num">{state.stocks[i.id] ?? '-'}</td>
                  <td className="num">{i.initialStock}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Riwayat Stok</h2>
          <div className="filters">
            <select aria-label="Filter bahan" value={filter.ingredientId}
              onChange={(e) => setFilter((f) => ({ ...f, ingredientId: e.target.value }))}>
              <option value="">Semua bahan</option>
              {INGREDIENTS.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <select aria-label="Filter jenis" value={filter.type}
              onChange={(e) => setFilter((f) => ({ ...f, type: e.target.value }))}>
              <option value="">Semua jenis</option>
              <option value="restock">Restock</option>
              <option value="adjust">Koreksi</option>
            </select>
          </div>
        </div>
        <p className="muted">Restock dan koreksi manual, 100 terbaru. Pemakaian dari pesanan ada di Laporan.</p>
        {history.error && <p className="problem" role="alert">{history.error}</p>}
        {history.loading ? <p className="muted" role="status">Memuat riwayat…</p> : !history.rows.length
          ? <p className="muted">Belum ada riwayat.</p>
          : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Waktu (WIB)</th><th>Bahan</th><th>Jenis</th><th className="num">Perubahan</th>
                  <th className="num">Stok</th><th>Catatan</th></tr></thead>
                <tbody>
                  {history.rows.map((m) => (
                    <tr key={m.id}>
                      <td>{timeFmt.format(m.createdAt)}</td>
                      <td>{m.name}</td>
                      <td><span className={`badge ${m.type}`}>{TYPE[m.type]}</span></td>
                      <td className={`num ${m.qty > 0 ? 'plus' : 'minus'}`}>{m.qty > 0 ? `+${m.qty}` : m.qty}</td>
                      <td className="num">{m.stockBefore} → {m.stockAfter}</td>
                      <td>{m.note ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>
      <ActionStatusToast action={action} onClose={close} />
    </div>
  );
}
