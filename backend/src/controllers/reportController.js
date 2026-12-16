import { wrap } from '../middleware/errors.js';
import { salesReport } from '../services/reportService.js';

export const sales = wrap(async (req, res) => res.json({ success: true, data: await salesReport(req.validQuery) }));
