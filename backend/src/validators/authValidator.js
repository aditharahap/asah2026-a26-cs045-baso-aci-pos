import Joi from 'joi';

export const loginSchema = Joi.object({
  username: Joi.string().pattern(/^[A-Za-z0-9_.-]{3,30}$/).required()
    .messages({ 'string.pattern.base': 'Username 3-30 karakter (huruf, angka, titik, garis bawah, strip)' }),
  password: Joi.string().min(1).max(100).required(),
});
