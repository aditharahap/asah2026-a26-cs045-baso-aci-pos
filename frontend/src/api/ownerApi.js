// Restock, riwayat stok, dan laporan penjualan. Hanya tersedia saat tersambung ke back-end
// (mode demo tidak menyimpan riwayat dan laporan).
import axiosClient from './axiosClient.js';
import { USE_API } from './orderApi.js';

const needServer = () => Promise.reject(new Error('Fitur ini hanya tersedia saat tersambung ke back-end'));
const get = (path, params) => axiosClient.get(path, { params }).then((res) => res.data.data);

export const ownerApi = {
  restock: (id, qty, note) => (USE_API
    ? axiosClient.post(`/stocks/${id}/restock`, { qty, note }).then((res) => res.data.data) : needServer()),
  movements: (filter = {}) => (USE_API ? get('/stocks/movements', clean(filter)) : needServer()),
  salesReport: (filter) => (USE_API ? get('/reports/sales', clean(filter)) : needServer()),
};

// Parameter kosong tidak dikirim (back-end menolak field yang tidak dikenal atau kosong).
function clean(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== '' && v != null));
}
