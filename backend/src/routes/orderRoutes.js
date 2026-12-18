import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errors.js';
import { createOrderSchema, idParam, statusSchema } from '../validators/orderValidator.js';
import * as orders from '../controllers/orderController.js';
import { requireRole } from '../middleware/auth.js';
import authRoutes from './authRoutes.js';

const router = Router();
// Login (/auth) dipasang di sini agar routes/index.js milik AE tidak perlu diubah.
router.use(authRoutes);
// Hak akses per peran: kasir membuat pesanan dan menandai diambil; dapur mengubah status; pemilik boleh semua.
router.get('/orders', requireRole(), orders.list);
router.post('/orders', requireRole('kasir', 'pemilik'), validate(createOrderSchema), orders.create);
router.patch('/orders/:id/status', requireRole('dapur', 'pemilik'),
  validate(idParam, 'params'), validate(statusSchema), orders.changeStatus);
router.patch('/orders/:id/picked-up', requireRole('kasir', 'pemilik'), validate(idParam, 'params'), orders.pickUp);
// Error rute FS memakai format { success:false, error:{ code, message } } (lihat API_CONTRACT.md bagian 3).
router.use(errorHandler);
export default router;
