import { useEffect, useState } from 'react';
import { USE_API, useConnected, useLiveState } from './api/orderApi.js';
import CashierPage from './pages/CashierPage.jsx';
import KitchenPage from './pages/KitchenPage.jsx';
import RestockPage from './pages/RestockPage.jsx';
import OwnerAnalyticsPage from './pages/OwnerAnalyticsPage.jsx';
import GuidePage from './pages/GuidePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import { onCartChange, pendingCount } from './data/cartStore.js';

const PAGES = { '#/dapur': 'dapur', '#/stok': 'stok', '#/laporan': 'laporan', '#/dasbor': 'dasbor', '#/panduan': 'panduan' };
const currentPage = () => PAGES[window.location.hash] ?? 'kasir';
const TITLES = { dapur: 'Dapur', stok: 'Stok', laporan: 'Laporan', dasbor: 'Dasbor', panduan: 'Panduan' };

export default function App() {
  const [page, setPage] = useState(currentPage);
  const state = useLiveState();
  const connected = useConnected();
  const [pending, setPending] = useState(pendingCount);
  useEffect(() => onCartChange(() => setPending(pendingCount())), []);

  // Peringatan saat kasir pindah halaman padahal pesanan belum dikirim.
  function leaveCashier(e, target = 'dapur') {
    if (page !== 'kasir' || !pending) return;
    const ok = window.confirm(`Ada ${pending} item yang BELUM dikirim ke dapur.\n\n`
      + `Tetap pindah ke halaman ${TITLES[target]}? Pesanan tidak hilang dan akan muncul lagi saat kembali ke Kasir.`);
    if (!ok) e.preventDefault();
  }
  const pages = { dapur: KitchenPage, stok: RestockPage, laporan: OwnerAnalyticsPage, dasbor: DashboardPage, panduan: GuidePage };
  const Page = pages[page] ?? CashierPage;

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
          <a href="#/stok" className={page === 'stok' ? 'active' : ''} onClick={(e) => leaveCashier(e, 'stok')}>Stok</a>
          <a href="#/laporan" className={page === 'laporan' ? 'active' : ''}
            onClick={(e) => leaveCashier(e, 'laporan')}>Laporan</a>
          <a href="#/dasbor" className={page === 'dasbor' ? 'active' : ''}
            onClick={(e) => leaveCashier(e, 'dasbor')}>Dasbor</a>
          <a href="#/panduan" className={page === 'panduan' ? 'active' : ''}
            onClick={(e) => leaveCashier(e, 'panduan')}>Panduan</a>
        </nav>
        {USE_API
          ? <span className={`demo ${connected ? '' : 'offline'}`} role="status">
            {connected ? 'Terhubung ke server' : 'Terputus, mencoba menyambung ulang…'}</span>
          : <span className="demo">Mode demo · data tiruan di browser ini</span>}
      </header>
      {!state && !['panduan', 'dasbor'].includes(page) ? <p className="loading" role="status">Menghubungkan ke server…</p> : <Page state={state} />}
    </>
  );
}
