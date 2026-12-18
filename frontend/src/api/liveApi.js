// Data dari back-end: perintah lewat Axios, pembaruan layar lewat Socket.IO.
import { io } from 'socket.io-client';
import axiosClient, { API_URL } from './axiosClient.js';
import { getToken, logout } from '../auth/session.js';

let state = null; // belum ada sampai snapshot pertama tiba
let connected = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

// Back-end mengirim stok sebagai daftar; halaman memakai peta { B01: 100 }.
function applySnapshot(snapshot) {
  state = {
    stocks: Object.fromEntries(snapshot.stocks.map((s) => [s.id, s.stock])),
    orders: snapshot.orders,
    alerts: snapshot.alerts, // peringatan dari server (model AE / fallback / aturan)
  };
  notify();
}

// Token login dikirim saat menyambung; server menolak layar yang belum login.
const socket = io(API_URL || undefined, { autoConnect: false, auth: (cb) => cb({ token: getToken() }) });
socket.on('connect_error', (error) => { if (error.message === 'UNAUTHORIZED' && getToken()) logout(); });
socket.on('state:update', applySnapshot);
socket.on('connect', () => { connected = true; notify(); });
socket.on('disconnect', () => { connected = false; notify(); });

let started = false;
export function startLive() {
  if (started) return;
  started = true;
  socket.connect();
  // Cadangan jika socket belum tersambung: ambil keadaan lewat HTTP.
  axiosClient.get('/state').then((res) => { if (!state) applySnapshot(res.data.data); }).catch(() => {});
}

export const getState = () => state;
export const getConnected = () => connected;
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// Perintah tidak mengubah layar sendiri; layar berubah saat siaran dari server tiba.
const send = (promise) => promise.then((res) => res.data.data);

export const liveApi = {
  createOrder: ({ requestId, cart }) => send(axiosClient.post('/orders', {
    requestId, items: cart.map(({ menuId, qty, options }) => ({ menuId, qty, options })),
  })),
  setStatus: (id, status) => send(axiosClient.patch(`/orders/${id}/status`, { status })),
  markPickedUp: (id) => send(axiosClient.patch(`/orders/${id}/picked-up`)),
  adjustStock: (id, delta) => send(axiosClient.patch(`/stocks/${id}/adjust`, { delta })),
  reset: () => send(axiosClient.post('/demo/reset')),
};
