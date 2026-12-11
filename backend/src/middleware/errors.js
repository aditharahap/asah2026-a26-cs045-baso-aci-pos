export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (req, res) => res.status(404).json({
  success: false, error: { code: 'NOT_FOUND', message: `Rute ${req.method} ${req.originalUrl} tidak ada` },
});

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({
      success: false, error: { code: error.code, message: error.message, details: error.details },
    });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: { code: 'BAD_JSON', message: 'Format JSON tidak valid' } });
  }
  console.error(error);
  return res.status(500).json({ success: false, error: { code: 'INTERNAL', message: 'Terjadi kesalahan pada server' } });
}

export const wrap = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
