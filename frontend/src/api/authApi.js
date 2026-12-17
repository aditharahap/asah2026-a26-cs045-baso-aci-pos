import axiosClient from './axiosClient.js';
import { USE_API } from './orderApi.js';
import { saveSession } from '../auth/session.js';

// Mode demo (tanpa back-end): akun sama dengan akun awal server, dicek di browser saja.
const DEMO_USERS = { pemilik: 'Pemilik', kasir: 'Kasir', dapur: 'Dapur' };
const demoToken = () => {
  const payload = btoa(JSON.stringify({ exp: Date.now() + 12 * 3600 * 1000 })).replace(/=+$/, '');
  return `${payload}.demo`;
};

export const authApi = {
  async login(username, password) {
    const name = username.trim().toLowerCase();
    let session;
    if (USE_API) {
      const { data } = await axiosClient.post('/auth/login', { username: name, password });
      session = data.data;
    } else {
      if (!DEMO_USERS[name] || password !== `${name}123`) throw new Error('Username atau password salah');
      session = { token: demoToken(), user: { id: 0, username: name, name: DEMO_USERS[name], role: name } };
    }
    saveSession(session);
    return session.user;
  },
};
