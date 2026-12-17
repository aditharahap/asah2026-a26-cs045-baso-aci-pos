// Data dari back-end: perintah lewat Axios, pembaruan layar lewat Socket.IO.
import { io } from 'socket.io-client';
import axiosClient, { API_URL } from './axiosClient.js';

let state = null; // belum ada sampai snapshot pertama tiba
let connected = false;
let connectionError = null;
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

const socket = io(API_URL || undefined, { autoConnect: false });
socket.on('state:update', applySnapshot);
socket.on('connect', () => { connected = true; connectionError = null; notify(); });
socket.on('disconnect', () => {
  connected = false;
  if (!state) connectionError = 'Koneksi ke server terputus. Periksa server dan jaringan.';
  notify();
});
socket.on('connect_error', () => {
  connected = false;
  if (!state) connectionError = 'Server tidak dapat dijangkau. Periksa alamat API dan koneksi.';
  notify();
});

let started = false;
function loadInitialState() {
  return axiosClient.get('/state')
    .then((res) => {
      if (!state) applySnapshot(res.data.data);
      connectionError = null;
      notify();
    })
    .catch((error) => {
      if (!state) connectionError = error.message;
      notify();
    });
}

export function startLive() {
  if (started) return;
  started = true;
  socket.connect();
  // Cadangan jika socket belum mengirim snapshot: ambil keadaan lewat HTTP.
  void loadInitialState();
}

export function retryLive() {
  connectionError = null;
  notify();
  if (!socket.connected) socket.connect();
  return loadInitialState();
}

export const getState = () => state;
export const getConnected = () => connected;
export const getConnectionError = () => connectionError;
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
