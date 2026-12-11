import { useEffect, useState } from 'react';
import { USE_API, useConnected, useLiveState } from './api/orderApi.js';
import CashierPage from './pages/CashierPage.jsx';
import KitchenPage from './pages/KitchenPage.jsx';
import { onCartChange, pendingCount } from './data/cartStore.js';

const currentPage = () => (window.location.hash === '#/dapur' ? 'dapur' : 'kasir');

export default function App() {
  const [page, setPage] = useState(currentPage);
  const state = useLiveState();
  const connected = useConnected();
  const [pending, setPending] = useState(pendingCount);
  useEffect(() => onCartChange(() => setPending(pendingCount())), []);

  // Peringatan saat kasir pindah ke Dapur padahal pesanan belum dikirim.
  function leaveCashier(e) {
    if (page !== 'kasir' || !pending) return;
    const ok = window.confirm(`Ada ${pending} item yang BELUM dikirim ke dapur.\n\n`
      + 'Tetap pindah ke halaman Dapur? Pesanan tidak hilang dan akan muncul lagi saat kembali ke Kasir.');
    if (!ok) e.preventDefault();
  }

  useEffect(() => {
    const onChange = () => { setPage(currentPage()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return (
    <>
      <header className="topbar">
        <div className="brand"><span>B</span><strong>Baso Aci Classic</strong></div>
        <nav>
          <a href="#/kasir" className={page === 'kasir' ? 'active' : ''}>
            Kasir{pending > 0 && page !== 'kasir' && <span className="pending" title="Pesanan belum dikirim ke dapur">
              {pending} belum dikirim</span>}
          </a>
          <a href="#/dapur" className={page === 'dapur' ? 'active' : ''} onClick={leaveCashier}>Dapur</a>
        </nav>
        {USE_API
          ? <span className={`demo ${connected ? '' : 'offline'}`} role="status">
            {connected ? 'Terhubung ke server' : 'Terputus, mencoba menyambung ulang…'}</span>
          : <span className="demo">Mode demo · data tiruan di browser ini</span>}
      </header>
      {!state ? <p className="loading" role="status">Menghubungkan ke server…</p> : page === 'dapur' ? <KitchenPage state={state} /> : <CashierPage state={state} />}
    </>
  );
}
