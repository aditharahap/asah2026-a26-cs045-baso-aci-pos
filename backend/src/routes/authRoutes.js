import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errors.js';
import { ALL } from '../middleware/auth.js';
import { loginSchema } from '../validators/authValidator.js';
import * as auth from '../controllers/authController.js';

// Login berbasis peran (tim FS).
const router = Router();
router.post('/auth/login', validate(loginSchema), auth.login);
router.get('/auth/me', ALL, auth.me);
router.use(errorHandler);
export default router;
