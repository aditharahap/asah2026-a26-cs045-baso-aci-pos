import Joi from 'joi';

const item = Joi.object({
  menuId: Joi.string().pattern(/^M\d{3}$/).required(),
  qty: Joi.number().integer().min(1).max(100).required(),
  options: Joi.object().default({}),
});

export const createOrderSchema = Joi.object({
  requestId: Joi.string().pattern(/^[A-Za-z0-9_-]{8,64}$/).required(),
  items: Joi.array().items(item).min(1).max(50).required()
    .messages({ 'array.min': 'Pesanan tidak boleh kosong' }),
});

export const statusSchema = Joi.object({
  status: Joi.string().valid('processing', 'completed', 'cancelled').required(),
});

export const adjustStockSchema = Joi.object({
  delta: Joi.number().integer().min(-100000).max(100000).invalid(0).required(),
});

export const idParam = Joi.object({ id: Joi.string().pattern(/^[A-Za-z0-9_-]{1,64}$/).required() });
