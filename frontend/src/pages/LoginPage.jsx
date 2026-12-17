import { useState } from 'react';
import { authApi } from '../api/authApi.js';
import { USE_API } from '../api/orderApi.js';
import './login.css';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!username.trim() || !password) { setProblem('Isi username dan password.'); return; }
    setBusy(true);
    setProblem('');
    try {
      await authApi.login(username, password);
    } catch (error) {
      setProblem(error.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="brand"><span>B</span><strong>Baso Aci Classic</strong></div>
        <h1>Masuk</h1>
        <p className="muted">Kasir hanya membuka halaman Kasir, Dapur hanya halaman Dapur.
          Pemilik membuka semua halaman termasuk Laporan.</p>
        <label>Username
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username"
            autoCapitalize="none" autoFocus disabled={busy} />
        </label>
        <label>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password" disabled={busy} />
        </label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
        {!USE_API && <p className="muted">Mode demo: pakai kasir / kasir123, dapur / dapur123, atau pemilik / pemilik123.</p>}
      </form>
    </main>
  );
}
