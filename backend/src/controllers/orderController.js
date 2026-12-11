import { wrap } from '../middleware/errors.js';
import { getPool } from '../config/db.js';
import { publish } from '../realtime.js';
import * as orders from '../services/orderService.js';
import { refreshEarlyWarning } from '../services/earlyWarningService.js';

export const create = wrap(async (req, res) => {
  const { order, duplicate } = await orders.createOrder(req.body);
  if (!duplicate) {
    await publish();
    // Setelah transaksi di-commit: hitung fitur dan panggil AI di belakang (kasir tidak menunggu).
    refreshEarlyWarning(Object.keys(order.needs ?? {}));
  }
  res.status(duplicate ? 200 : 201).json({ success: true, data: order, duplicate });
});

export const list = wrap(async (req, res) => {
  res.json({ success: true, data: await orders.listRecentOrders(getPool()) });
});

export const changeStatus = wrap(async (req, res) => {
  const order = await orders.setStatus(req.params.id, req.body.status);
  await publish();
  // Batal mengubah stok dan jendela 30 pesanan terakhir.
  if (order.status === 'cancelled') refreshEarlyWarning(Object.keys(order.needs ?? {}));
  res.json({ success: true, data: order });
});

export const pickUp = wrap(async (req, res) => {
  const order = await orders.markPickedUp(req.params.id);
  await publish();
  res.json({ success: true, data: order });
});
