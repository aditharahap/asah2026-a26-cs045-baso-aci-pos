// Sesi login disimpan di browser (localStorage) agar tidak perlu login ulang saat refresh.
// Isi: { token, user: { id, username, name, role } }.
import { tokenExpired } from './access.js';

const KEY = 'baso-aci-session-v1';
const listeners = new Set();
let session = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved?.token || !saved.user?.role || tokenExpired(saved.token)) return null;
    return saved;
  } catch {
    return null;
  }
}

export const getSession = () => session;
export const getToken = () => session?.token ?? null;
export const onSessionChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function saveSession(next) {
  session = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((fn) => fn());
}

// Keluar: hapus sesi lalu muat ulang halaman agar koneksi real-time dan data layar ikut bersih.
export function logout() {
  session = null;
  localStorage.removeItem(KEY);
  window.location.hash = '';
  window.location.reload();
}
