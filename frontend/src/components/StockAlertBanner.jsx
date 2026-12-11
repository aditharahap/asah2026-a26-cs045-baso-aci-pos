const LABEL = { WARNING: 'Menipis', CRITICAL: 'Kritis', OUT_OF_STOCK: 'Habis' };
const SOURCE = { 'ai-model': 'prediksi AI', 'ai-fallback': 'perkiraan cadangan', rule: 'hitungan sederhana' };

// live = peringatan dari server (model AE + saran Gemini); selain itu hitungan demo di browser.
export default function StockAlertBanner({ alerts, live = false }) {
  return (
    <section className="alerts">
      <h3>Peringatan stok <small>{live ? 'dari server' : 'simulasi, bukan model AI'}</small></h3>
      {!alerts.length && <p className="muted">Semua bahan terlacak masih aman.</p>}
      {alerts.map((a) => (
        <div key={a.id} className={`alert ${a.status}`}>
          <p>
            <b>{LABEL[a.status]}: {a.name}</b>
            <span>
              {a.stock} pcs{a.stock > 0 && a.ordersLeft != null && `, ±${a.ordersLeft} pesanan lagi`}
              {live && a.source && <small> · {SOURCE[a.source] ?? a.source}</small>}
            </span>
          </p>
          {a.recommendation && (
            <p className="gemini-slot">
              Saran menu pengganti{a.recommendationSource === 'gemini-api' ? ' (Gemini)' : ''}: {a.recommendation}
            </p>
          )}
        </div>
      ))}
      {!live && alerts.length > 0 && (
        <p className="gemini-slot">Saran menu pengganti (Gemini): <i>hanya tersedia saat tersambung ke back-end</i></p>
      )}
    </section>
  );
}
