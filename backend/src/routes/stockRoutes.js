import { Router } from 'express';
import { validate, validateQuery } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errors.js';
import { adjustStockSchema, idParam } from '../validators/orderValidator.js';
import { movementsQuery, restockSchema } from '../validators/stockReportValidator.js';
import * as stocks from '../controllers/stockController.js';
import reportRoutes from './reportRoutes.js';

const router = Router();
router.get('/menus', stocks.menus);
router.get('/stocks', stocks.list);
router.get('/stocks/alerts', stocks.alerts);
router.get('/stocks/shopping-list', stocks.shopping);
router.get('/stocks/movements', validateQuery(movementsQuery), stocks.movements);
router.post('/stocks/:id/restock', validate(idParam, 'params'), validate(restockSchema), stocks.restock);
router.patch('/stocks/:id/adjust', validate(idParam, 'params'), validate(adjustStockSchema), stocks.adjust);
router.get('/state', stocks.state);
router.post('/demo/reset', stocks.reset);
// Laporan penjualan pemilik (/reports) dipasang di sini agar routes/index.js milik AE tidak perlu diubah.
router.use(reportRoutes);
// Error rute FS memakai format { success:false, error:{ code, message } } (lihat API_CONTRACT.md bagian 3).
router.use(errorHandler);
export default router;
