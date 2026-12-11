import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errors.js';
import { createOrderSchema, idParam, statusSchema } from '../validators/orderValidator.js';
import * as orders from '../controllers/orderController.js';

const router = Router();
router.get('/orders', orders.list);
router.post('/orders', validate(createOrderSchema), orders.create);
router.patch('/orders/:id/status', validate(idParam, 'params'), validate(statusSchema), orders.changeStatus);
router.patch('/orders/:id/picked-up', validate(idParam, 'params'), orders.pickUp);
// Error rute FS memakai format { success:false, error:{ code, message } } (lihat API_CONTRACT.md bagian 3).
router.use(errorHandler);
export default router;
