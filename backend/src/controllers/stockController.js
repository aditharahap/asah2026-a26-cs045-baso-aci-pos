import { wrap } from '../middleware/errors.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errors.js';
import { loadMenus } from '../services/catalogService.js';
import { getPool } from '../config/db.js';
import { publish, snapshot } from '../realtime.js';
import * as stocks from '../services/stockService.js';
import { refreshEarlyWarning, resetEarlyWarning } from '../services/earlyWarningService.js';

export const list = wrap(async (req, res) => res.json({ success: true, data: await stocks.listStocks() }));
export const alerts = wrap(async (req, res) => res.json({ success: true, data: await stocks.stockAlerts() }));
export const adjust = wrap(async (req, res) => {
  const data = await stocks.adjustStock(req.params.id, req.body.delta);
  await publish();
  refreshEarlyWarning([req.params.id]);
  res.json({ success: true, data });
});
// Barang masuk: stok bertambah, tercatat di riwayat, lalu Early Warning dihitung ulang.
export const restock = wrap(async (req, res) => {
  const data = await stocks.restockIngredient(req.params.id, req.body.qty, req.body.note);
  await publish();
  refreshEarlyWarning([req.params.id]);
  res.status(201).json({ success: true, data });
});
export const movements = wrap(async (req, res) => res.json({
  success: true, data: await stocks.listMovements(req.validQuery),
}));
export const shopping = wrap(async (req, res) => res.json({ success: true, data: await stocks.shoppingList() }));
export const menus = wrap(async (req, res) => res.json({
  success: true, data: [...(await loadMenus(getPool())).values()],
}));
export const state = wrap(async (req, res) => res.json({ success: true, data: await snapshot() }));
export const reset = wrap(async (req, res) => {
  if (!env.allowDemoReset) throw new AppError(403, 'RESET_DISABLED', 'Reset data demo dimatikan');
  await stocks.resetDemo();
  await publish();
  resetEarlyWarning();
  res.json({ success: true, data: await snapshot() });
});
