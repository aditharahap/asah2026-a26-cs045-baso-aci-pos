import { useState } from 'react';
import { INGREDIENTS } from '../data/catalog.js';
import { stockAlerts } from '../data/logic.js';
import { STATUS_LABEL, buildShoppingList, shoppingText } from '../data/shopping.js';

const SOURCE = { 'ai-model': 'prediksi AI', 'ai-fallback': 'perkiraan cadangan', rule: 'hitungan sederhana' };
const dateLabel = () => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());

// Daftar belanja otomatis dari peringatan stok (Early Warning). Mode back-end memakai peringatan
// dari server (model AE / fallback / aturan); mode demo memakai hitungan sederhana di browser.
export default function ShoppingList({ state, onPick, disabled }) {
  const [copied, setCopied] = useState(false);
  const live = Boolean(state.alerts);
  const items = buildShoppingList(state.alerts ?? stockAlerts(state), INGREDIENTS);
  const text = shoppingText(items, dateLabel());

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Cadangan jika clipboard tidak diizinkan (misal bukan HTTPS).
      const area = Object.assign(document.createElement('textarea'), { value: text });
      document.body.append(area); area.select(); document.execCommand('copy'); area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <section className="card shopping">
      <div className="card-head">
        <h2>Daftar Belanja Otomatis</h2>
        {items.length > 0 && (
          <div className="filters">
            <button onClick={copy}>{copied ? '✓ Tersalin' : 'Salin daftar'}</button>
            <a className="button" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
              Kirim via WhatsApp</a>
          </div>
        )}
      </div>
      <p className="muted">
        Dari peringatan stok {live ? '(prediksi Early Warning di server)' : '(simulasi di browser, bukan model AI)'}.
        Saran beli = jumlah untuk mengisi kembali sampai stok awal. Daftar berubah otomatis setiap ada pesanan atau restock.
      </p>
      {!items.length ? <p className="ok-note">Semua bahan masih aman. Belum perlu belanja.</p> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Bahan</th><th className="num">Sisa</th><th className="num">Saran beli</th><th /></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>
                    <span className={`badge ${i.status}`}>{STATUS_LABEL[i.status]}</span> {i.name}
                    <small className="sub">{SOURCE[i.source] ?? i.source}</small>
                  </td>
                  <td className="num">{i.stock} pcs{i.stock > 0 && i.ordersLeft != null
                    && <small className="sub">{i.ordersLeft > 0 ? `±${i.ordersLeft} pesanan` : '< 1 pesanan'}</small>}</td>
                  <td className="num"><b>{i.buyQty} pcs</b></td>
                  <td className="num">
                    <button className="small" disabled={disabled} onClick={() => onPick(i.id, i.buyQty)}
                      aria-label={`Catat restock ${i.name}`}>Restock</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
