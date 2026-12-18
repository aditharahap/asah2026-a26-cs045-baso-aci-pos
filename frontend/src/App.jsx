import { useEffect, useState, useSyncExternalStore } from 'react';
import { USE_API, useConnected, useLiveState } from './api/orderApi.js';
import CashierPage from './pages/CashierPage.jsx';
import KitchenPage from './pages/KitchenPage.jsx';
import RestockPage from './pages/RestockPage.jsx';
import OwnerAnalyticsPage from './pages/OwnerAnalyticsPage.jsx';
import GuidePage from './pages/GuidePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import { onCartChange, pendingCount } from './data/cartStore.js';
import { getSession, logout, onSessionChange } from './auth/session.js';
import { ROLE_LABEL, allowedPage, canOpen } from './auth/access.js';

const PAGES = { '#/kasir': 'kasir', '#/dapur': 'dapur', '#/stok': 'stok', '#/laporan': 'laporan', '#/dasbor': 'dasbor', '#/panduan': 'panduan' };
const hashPage = () => PAGES[window.location.hash] ?? 'kasir';
const TITLES = { kasir: 'Kasir', dapur: 'Dapur', stok: 'Stok', laporan: 'Laporan', dasbor: 'Dasbor', panduan: 'Panduan' };
const pages = { kasir: CashierPage, dapur: KitchenPage, stok: RestockPage, laporan: OwnerAnalyticsPage, dasbor: DashboardPage, panduan: GuidePage };

// Belum login = halaman login. Sudah login = halaman sesuai peran.
export default function App() {
  const session = useSyncExternalStore(onSessionChange, getSession);
  return session ? <Shell user={session.user} /> : <LoginPage />;
}

function Shell({ user }) {
  // Halaman yang tidak diizinkan untuk peran ini diarahkan ke halaman utamanya (kasir → Kasir, dapur → Dapur).
  const currentPage = () => allowedPage(user.role, hashPage());
  const [page, setPage] = useState(currentPage);
  const state = useLiveState();
  const connected = useConnected();
  const [pending, setPending] = useState(pendingCount);
  useEffect(() => onCartChange(() => setPending(pendingCount())), []);

  // Peringatan saat kasir pindah halaman padahal pesanan belum dikirim.
  function leaveCashier(e, target) {
    if (page !== 'kasir' || !pending || target === 'kasir') return;
    const ok = window.confirm(`Ada ${pending} item yang BELUM dikirim ke dapur.\n\n`
      + `Tetap pindah ke halaman ${TITLES[target]}? Pesanan tidak hilang dan akan muncul lagi saat kembali ke Kasir.`);
    if (!ok) e.preventDefault();
  }
  function signOut() {
    if (page === 'kasir' && pending && !window.confirm(`Ada ${pending} item yang BELUM dikirim ke dapur. Tetap keluar?`)) return;
    logout();
  }
  const Page = pages[page] ?? CashierPage;

  useEffect(() => {
    const onChange = () => {
      const next = currentPage();
      if (`#/${next}` !== window.location.hash) window.history.replaceState(null, '', `#/${next}`);
      setPage(next);
      window.scrollTo(0, 0);
    };
    onChange();
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [user.role]); // eslint-disable-line react-hooks/exhaustive-deps

  const navPages = Object.keys(TITLES).filter((p) => canOpen(user.role, p));

  return (
    <>
      <header className="topbar">
        <div className="brand"><span>B</span><strong>Baso Aci Classic</strong></div>
        <nav>
          {navPages.map((p) => (
            <a key={p} href={`#/${p}`} className={page === p ? 'active' : ''} onClick={(e) => leaveCashier(e, p)}>
              {TITLES[p]}
              {p === 'kasir' && pending > 0 && page !== 'kasir' && <span className="pending" title="Pesanan belum dikirim ke dapur">
                {pending} belum dikirim</span>}
            </a>
          ))}
        </nav>
        {USE_API
          ? <span className={`demo ${connected ? '' : 'offline'}`} role="status">
            {connected ? 'Terhubung ke server' : 'Terputus, mencoba menyambung ulang…'}</span>
          : <span className="demo">Mode demo · data tiruan di browser ini</span>}
        <div className="account">
          <span>Masuk sebagai <strong>{user.name}</strong>
            {user.name !== ROLE_LABEL[user.role] && ` (${ROLE_LABEL[user.role]})`}</span>
          <button type="button" onClick={signOut}>Keluar</button>
        </div>
      </header>
      {!state && !['panduan', 'dasbor'].includes(page)
        ? <p className="loading" role="status">Menghubungkan ke server…</p>
        : <Page state={state} user={user} />}
    </>
  );
}
