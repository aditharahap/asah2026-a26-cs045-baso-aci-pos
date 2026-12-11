import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errors.js';
import { adjustStockSchema, idParam } from '../validators/orderValidator.js';
import * as stocks from '../controllers/stockController.js';

const router = Router();
router.get('/menus', stocks.menus);
router.get('/stocks', stocks.list);
router.get('/stocks/alerts', stocks.alerts);
router.patch('/stocks/:id/adjust', validate(idParam, 'params'), validate(adjustStockSchema), stocks.adjust);
router.get('/state', stocks.state);
router.post('/demo/reset', stocks.reset);
// Error rute FS memakai format { success:false, error:{ code, message } } (lihat API_CONTRACT.md bagian 3).
router.use(errorHandler);
export default router;
