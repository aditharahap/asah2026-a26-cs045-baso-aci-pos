import { useEffect, useRef, useState } from 'react';
import { MENUS } from '../data/catalog.js';
import { ingredientNeeds, menuById, portionsLeft, shortage, stockAlerts } from '../data/logic.js';
import { lineKey, optionList } from '../data/options.js';
import { loadCart, saveCart } from '../data/cartStore.js';
import ItemOptionsDialog from '../components/ItemOptionsDialog.jsx';
import { orderApi } from '../api/orderApi.js';
import ActionStatusToast, { useAction } from '../components/ActionStatusToast.jsx';
import StockAlertBanner from '../components/StockAlertBanner.jsx';
import ChatWidget from '../components/ChatWidget.jsx';
import SoundToggle from '../components/SoundToggle.jsx';
import { OrderToasts, useOrderWatch, useToasts } from '../components/OrderNotifications.jsx';
import { isLocal, markLocal, summarize } from '../data/notify.js';
import { playDing } from '../notify/sound.js';
import { STATUS, money, newId } from '../format.js';

const CATEGORIES = ['Semua', ...new Set(MENUS.map((m) => m.category))];

export default function CashierPage({ state }) {
  const [category, setCategory] = useState('Semua');
  const [search, setSearch] = useState('');
  const [saved] = useState(loadCart); // keranjang yang belum dikirim sebelumnya
  const [cart, setCart] = useState(() => saved?.cart ?? []);
  const [editing, setEditing] = useState(null); // { menu, line? }
  const [sending, setSending] = useState(false);
  const requestId = useRef(saved?.requestId ?? newId());
  const { action, close, run } = useAction();
  const { toasts, push, dismiss } = useToasts();

  // Dapur menandai pesanan selesai: bunyi "ding" + pop-up "siap diambil".
  useOrderWatch(state.orders, ({ ready: done }) => {
    const incoming = done.filter((o) => !isLocal('completed', o.id));
    if (!incoming.length) return;
    playDing();
    incoming.forEach((o) => push({
      id: o.id, tone: 'ready', title: `✅ Pesanan #${o.number} siap diambil`, body: summarize(o.items),
      onOpen: () => document.getElementById('siap-diambil')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    }));
  });

  // Simpan keranjang setiap berubah; dikosongkan otomatis setelah terkirim.
  useEffect(() => { saveCart(cart, requestId.current); }, [cart]);
  // Peringatan bawaan browser jika tab ditutup/di-refresh saat pesanan belum dikirim.
  useEffect(() => {
    if (!cart.length) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [cart.length]);

  const visible = MENUS.filter((m) => (category === 'Semua' || m.category === category)
    && m.name.toLowerCase().includes(search.trim().toLowerCase()));
  const count = cart.reduce((sum, line) => sum + line.qty, 0);
  const total = cart.reduce((sum, line) => sum + menuById[line.menuId].price * line.qty, 0);
  const active = state.orders.filter((o) => o.status === 'new' || o.status === 'processing');
  const ready = state.orders.filter((o) => o.status === 'completed' && !o.pickedUp);
  const cancelled = state.orders.filter((o) => o.status === 'cancelled').slice(-3);

  // request_id baru setiap isi pesanan berubah; kirim ulang memakai id yang sama.
  const touch = () => { requestId.current = newId(); };
  function changeQty(key, delta) {
    touch();
    setCart((current) => current
      .map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l))
      .filter((l) => l.qty > 0));
  }
  // Menambah menu baru, atau mengganti pilihan pada baris yang diubah.
  function saveLine(options) {
    const { menu, line } = editing;
    const key = lineKey(menu.id, options);
    touch();
    setCart((current) => {
      if (line?.key === key) return current;
      const qty = line?.qty ?? 1;
      const rest = current.filter((l) => l.key !== line?.key);
      if (rest.some((l) => l.key === key)) {
        return rest.map((l) => (l.key === key ? { ...l, qty: Math.min(100, l.qty + qty) } : l));
      }
      const next = { key, menuId: menu.id, qty, options };
      if (!line) return [...rest, next];
      return current.map((l) => (l.key === line.key ? next : l));
    });
    setEditing(null);
  }
  // Boleh ditambah hanya jika satu porsi lagi (dengan pilihan yang sama) masih cukup bahannya.
  const canIncrease = (line) => !shortage(state.stocks,
    ingredientNeeds([...cart, { menuId: line.menuId, qty: 1, options: line.options }]));
  // Cek stok untuk pilihan yang sedang diatur di pop-up.
  const stockProblem = (options) => {
    const others = cart.filter((l) => l.key !== editing.line?.key);
    return shortage(state.stocks, ingredientNeeds(
      [...others, { menuId: editing.menu.id, qty: editing.line?.qty ?? 1, options }]));
  };

  async function submit() {
    setSending(true);
    markLocal('created', requestId.current); // pesanan dari tab ini tidak membunyikan bel dapur di tab ini
    const ok = await run('Mengirim pesanan ke dapur…', 'Pesanan masuk ke antrean dapur.',
      () => orderApi.createOrder({ requestId: requestId.current, cart }));
    if (ok) { setCart([]); touch(); }
    setSending(false);
  }

  return (
    <div className="pos">
      <section className="pos-menu">
        <input className="search" type="search" value={search} aria-label="Cari menu"
          onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama menu..." />
        <nav className="categories" aria-label="Kategori menu">
          {CATEGORIES.map((c) => (
            <button key={c} className={c === category ? 'active' : ''} aria-pressed={c === category}
              onClick={() => setCategory(c)}>{c}</button>
          ))}
        </nav>
        <div className="menu-grid">
          {visible.map((menu) => {
            const left = portionsLeft(menu, state.stocks);
            return (
              <button key={menu.id} className={`menu-card ${left === 0 ? 'unavailable' : ''}`}
                disabled={sending || portionsLeft(menu, state.stocks, cart) === 0}
                onClick={() => setEditing({ menu })}>
                {left !== null && (
                  <span className={`stock-badge ${left === 0 ? 'empty' : left <= 3 ? 'low' : 'good'}`}>
                    {left === 0 ? 'HABIS' : `Sisa: ${left}`}
                  </span>
                )}
                <strong>{menu.name}</strong>
                <span>{money(menu.price)}</span>
              </button>
            );
          })}
        </div>
        {!visible.length && <p className="muted">Menu tidak ditemukan.</p>}
      </section>

      <aside className="order-panel" id="pesanan">
        <div className="panel-head">
          <h2>Pesanan Baru</h2>
          <SoundToggle />
        </div>
        {!cart.length && <p className="muted">Pilih menu untuk mulai.</p>}
        {cart.map((line) => {
          const menu = menuById[line.menuId];
          const label = `${menu.name}, ${optionList(line.options).join(', ')}`;
          return (
            <div className="cart-item" key={line.key}>
              <div>
                <strong>{menu.name}</strong>
                <span>{money(menu.price)}</span>
                <div className="tags">{optionList(line.options).map((o) => <em key={o}>{o}</em>)}</div>
                <button className="edit" disabled={sending} aria-label={`Ubah ${label}`}
                  onClick={() => setEditing({ menu, line })}>Ubah pilihan</button>
              </div>
              <div className="stepper">
                <button disabled={sending} onClick={() => changeQty(line.key, -1)}
                  aria-label={`Kurangi ${label}`}>−</button>
                <b>{line.qty}</b>
                <button disabled={sending || line.qty >= 100 || !canIncrease(line)}
                  onClick={() => changeQty(line.key, 1)} aria-label={`Tambah ${label}`}>+</button>
              </div>
            </div>
          );
        })}
        <div className="total"><span>Total Pesanan</span><strong>{money(total)}</strong></div>
        <button className="send" disabled={sending || !cart.length} onClick={submit}>
          {sending ? 'Mengirim…' : 'Kirim ke Dapur →'}
        </button>

        <section className="ready" id="siap-diambil">
          <h3>Siap Diambil <small>(dari dapur)</small></h3>
          {!ready.length && <p className="muted">Belum ada.</p>}
          <div>
            {ready.map((o) => (
              <button key={o.id} onClick={() => run(`Memperbarui #${o.number}…`,
                `#${o.number} sudah diambil.`, () => orderApi.markPickedUp(o.id))}>
                ✓ <b>#{o.number}</b> Selesai<small>Ketuk jika sudah diambil</small>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3>Status di dapur</h3>
          {!active.length && !cancelled.length && <p className="muted">Tidak ada pesanan berjalan.</p>}
          {[...active, ...cancelled].map((o) => (
            <p className="status-row" key={o.id}>
              <b>#{o.number}</b>
              <span className={`badge ${o.status}`}>{STATUS[o.status]}</span>
            </p>
          ))}
        </section>
        {/* Mode back-end: peringatan dari server. Mode demo: hitungan sederhana di browser. */}
        <StockAlertBanner alerts={state.alerts ?? stockAlerts(state)} live={Boolean(state.alerts)} />
      </aside>

      {count > 0 && (
        <button className="mobile-cart" onClick={() => document.getElementById('pesanan')
          .scrollIntoView({ behavior: 'smooth' })}>
          Lihat pesanan · {count} item · {money(total)}
        </button>
      )}
      {editing && (
        <ItemOptionsDialog menu={editing.menu} initial={editing.line?.options} stockProblem={stockProblem}
          onSave={saveLine} onClose={() => setEditing(null)} />
      )}
      <ChatWidget />
      <ActionStatusToast action={action} onClose={close} />
      <OrderToasts toasts={toasts} dismiss={dismiss} />
    </div>
  );
}
