import axios from 'axios';
import { getToken, logout } from '../auth/session.js';

// Alamat API, misalnya http://localhost:5000/api/v1. Kosong = mode demo (data tiruan di browser).
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
// Alamat server (tanpa /api/v1), dipakai Socket.IO.
export const API_URL = API_BASE_URL.replace(/\/api\/v1$/, '');

const axiosClient = axios.create({ baseURL: API_BASE_URL, timeout: 10000 });

// Setiap permintaan membawa token login (peran dicek di server).
axiosClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Semua error menjadi Error biasa dengan pesan yang bisa langsung ditampilkan ke pengguna.
axiosClient.interceptors.response.use((res) => res, (error) => {
  // Token kedaluwarsa atau tidak sah: kembali ke halaman login.
  if (error.response?.data?.error?.code === 'UNAUTHORIZED' && getToken()) logout();
  // Rute FS: { error: { message } }. Rute AI: { message }.
  const message = error.response?.data?.error?.message ?? error.response?.data?.message
    ?? (error.code === 'ECONNABORTED' ? 'Server terlalu lama menjawab, coba lagi'
      : 'Tidak bisa terhubung ke server, periksa internet');
  const wrapped = new Error(message);
  wrapped.code = error.response?.data?.error?.code;
  return Promise.reject(wrapped);
});

export default axiosClient;
