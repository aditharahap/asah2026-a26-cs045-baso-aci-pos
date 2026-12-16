import Joi from 'joi';

// Tanggal kalender yang benar-benar ada (menolak 2026-02-30).
const realDate = (value, helpers) => {
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : helpers.error('any.invalid');
};
const date = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom(realDate)
  .messages({ 'string.pattern.base': 'Format tanggal YYYY-MM-DD', 'any.invalid': 'Tanggal tidak valid' });
const month = Joi.string().pattern(/^\d{4}-(0[1-9]|1[0-2])$/)
  .messages({ 'string.pattern.base': 'Format bulan YYYY-MM' });
const ingredientId = Joi.string().pattern(/^[A-Za-z0-9_-]{1,64}$/);

// POST /stocks/:id/restock
export const restockSchema = Joi.object({
  qty: Joi.number().integer().min(1).max(100000).required()
    .messages({ 'number.min': 'Jumlah restock minimal 1 pcs' }),
  note: Joi.string().trim().max(200).allow('').default(''),
});

// GET /stocks/movements
export const movementsQuery = Joi.object({
  ingredientId,
  type: Joi.string().valid('restock', 'adjust'),
  from: date,
  to: date,
  limit: Joi.number().integer().min(1).max(500).default(100),
});

// GET /reports/sales
export const salesReportQuery = Joi.object({
  period: Joi.string().valid('daily', 'monthly').default('daily'),
  date: date.when('period', { is: 'monthly', then: Joi.forbidden() }),
  month: month.when('period', { is: 'daily', then: Joi.forbidden() }),
});
