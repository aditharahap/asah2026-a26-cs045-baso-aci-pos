import { Router } from 'express';
import { validateQuery } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errors.js';
import { salesReportQuery } from '../validators/stockReportValidator.js';
import * as reports from '../controllers/reportController.js';

// Laporan penjualan untuk pemilik (tim FS).
const router = Router();
router.get('/reports/sales', validateQuery(salesReportQuery), reports.sales);
router.use(errorHandler);
export default router;
