import { AppError } from './errors.js';

// Menolak input anomali (pesanan kosong, jumlah negatif, field asing) sebelum menyentuh database.
export const validate = (schema, source = 'body') => (req, res, next) => {
  const { value, error } = schema.validate(req[source], { abortEarly: false, convert: false });
  if (error) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Data yang dikirim tidak valid',
      error.details.map((d) => ({ field: d.path.join('.'), message: d.message })));
  }
  req[source] = value;
  next();
};
