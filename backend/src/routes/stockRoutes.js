import { Router } from 'express';
import { validate, validateQuery } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errors.js';
import { adjustStockSchema, idParam } from '../validators/orderValidator.js';
import { movementsQuery, restockSchema } from '../validators/stockReportValidator.js';
import * as stocks from '../controllers/stockController.js';
import reportRoutes from './reportRoutes.js';
import { ALL, OWNER, requireRole } from '../middleware/auth.js';

const router = Router();
// Semua peran boleh melihat menu, stok, dan peringatan. Koreksi stok: dapur dan pemilik.
// Restock, riwayat stok, daftar belanja, laporan, dan reset demo: hanya pemilik.
router.get('/menus', ALL, stocks.menus);
router.get('/stocks', ALL, stocks.list);
router.get('/stocks/alerts', ALL, stocks.alerts);
router.get('/stocks/shopping-list', OWNER, stocks.shopping);
router.get('/stocks/movements', OWNER, validateQuery(movementsQuery), stocks.movements);
router.post('/stocks/:id/restock', OWNER, validate(idParam, 'params'), validate(restockSchema), stocks.restock);
router.patch('/stocks/:id/adjust', requireRole('dapur', 'pemilik'),
  validate(idParam, 'params'), validate(adjustStockSchema), stocks.adjust);
router.get('/state', ALL, stocks.state);
router.post('/demo/reset', OWNER, stocks.reset);
// Laporan penjualan pemilik (/reports) dipasang di sini agar routes/index.js milik AE tidak perlu diubah.
router.use(reportRoutes);
// Error rute FS memakai format { success:false, error:{ code, message } } (lihat API_CONTRACT.md bagian 3).
router.use(errorHandler);
export default router;
