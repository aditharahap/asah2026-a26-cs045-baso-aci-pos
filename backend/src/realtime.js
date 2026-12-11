import { getPool } from './config/db.js';
import { listRecentOrders } from './services/orderService.js';
import { listStocks, stockAlerts } from './services/stockService.js';

let io = null;
export const attachIo = (instance) => { io = instance; };

export async function snapshot(db = getPool()) {
  const [stocks, orders, alerts] = await Promise.all([listStocks(db), listRecentOrders(db), stockAlerts(db)]);
  return { stocks, orders, alerts, serverTime: Date.now() };
}

// Dikirim ke semua layar (kasir, dapur, pemilik) setelah setiap perubahan.
export async function publish() {
  if (!io) return;
  try { io.emit('state:update', await snapshot()); } catch (error) { console.error('Gagal siaran', error); }
}
