import { useEffect, useState } from 'react';
import { INGREDIENTS } from '../data/catalog.js';
import { LATE_MINUTES } from '../data/logic.js';
import { lineKey, optionList } from '../data/options.js';
import { orderApi } from '../api/orderApi.js';
import ActionStatusToast, { useAction } from '../components/ActionStatusToast.jsx';
import { STATUS, duration } from '../format.js';

export default function KitchenPage({ state, user }) {
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const { action, close, run } = useAction();
  const queue = state.orders.filter((o) => o.status === 'new' || o.status === 'processing');

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function act(process, success, task) {
    setBusy(true);
    await run(process, success, task);
    setBusy(false);
  }

  return (
    <div className="kds">
      <section className="kds-main">
        <header>
          <h1>Pesanan Masuk</h1>
          <span>{queue.length} pesanan aktif · terlambat setelah {LATE_MINUTES} menit (contoh)</span>
        </header>
        <div className="tickets">
          {queue.map((o) => {
            const late = now - o.createdAt >= LATE_MINUTES * 60000;
            const next = o.status === 'new' ? 'processing' : 'completed';
            return (
              <article className={`ticket ${late ? 'late' : ''}`} key={o.id}>
                <div className="ticket-head">
                  <strong>#{o.number}</strong>
                  <div>
                    <b className="timer">⏱ {duration(now - o.createdAt)}</b>
                    <span>{late ? 'TERLAMBAT · ' : ''}{STATUS[o.status]}</span>
                  </div>
                </div>
                <ul>
                  {o.items.map((i) => (
                    <li key={lineKey(i.menuId, i.options)}>
                      <b>{i.qty}×</b>
                      <div>
                        {i.name}
                        <div className="tags">
                          {optionList(i.options).map((value) => <em key={value}>{value.toUpperCase()}</em>)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <button className={`finish ${next}`} disabled={busy} onClick={() => act(
                  `Memperbarui #${o.number}…`, `#${o.number} ${STATUS[next].toLowerCase()}.`,
                  () => orderApi.setStatus(o.id, next))}>
                  {o.status === 'new' ? 'MULAI MASAK' : '✓ SELESAI'}
                </button>
                <button className="cancel" disabled={busy} onClick={() => {
                  if (window.confirm(`Batalkan pesanan #${o.number}?`)) {
                    act(`Membatalkan #${o.number}…`, `#${o.number} dibatalkan.`,
                      () => orderApi.setStatus(o.id, 'cancelled'));
                  }
                }}>Batalkan</button>
              </article>
            );
          })}
          {!queue.length && <p className="empty">Tidak ada pesanan dalam antrean.</p>}
        </div>
      </section>

      <aside className="stock-panel">
        <h2>Koreksi Stok Bahan</h2>
        <p>Satuan pcs. Mengubah sisa porsi di kasir.</p>
        {INGREDIENTS.map((i) => (
          <StockRow key={i.id} item={i} value={state.stocks[i.id]} busy={busy}
            onChange={(delta) => act(`Menyimpan stok ${i.name}…`, `Stok ${i.name} diperbarui.`,
              () => orderApi.adjustStock(i.id, delta))} />
        ))}
        {/* Reset data demo hanya untuk pemilik (server juga menolak peran lain). */}
        {user?.role === 'pemilik' && <button className="reset" disabled={busy} onClick={() => {
          if (window.confirm('Hapus semua pesanan demo dan kembalikan stok awal?')) {
            act('Mereset data demo…', 'Data demo direset.', orderApi.reset);
          }
        }}>Reset data demo</button>}
      </aside>
      <ActionStatusToast action={action} onClose={close} />
    </div>
  );
}

// Jumlah diketik lalu ditambah/dikurangi, supaya koreksi ribuan pcs tidak diketuk satu-satu.
function StockRow({ item, value, busy, onChange }) {
  const [amount, setAmount] = useState('10');
  const n = Number(amount);
  const valid = Number.isInteger(n) && n > 0;
  return (
    <div className="stock-row">
      <div><strong>{item.name}</strong><span>{value} pcs</span></div>
      <div>
        <button disabled={busy || !valid || value === 0} onClick={() => onChange(-Math.min(n, value))}
          aria-label={`Kurangi stok ${item.name}`}>−</button>
        <input type="number" min="1" inputMode="numeric" value={amount}
          aria-label={`Jumlah koreksi ${item.name}`} onChange={(e) => setAmount(e.target.value)} />
        <button disabled={busy || !valid} onClick={() => onChange(n)}
          aria-label={`Tambah stok ${item.name}`}>+</button>
      </div>
    </div>
  );
}
