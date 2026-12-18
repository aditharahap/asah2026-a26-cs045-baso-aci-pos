import { AppError } from './errors.js';
import { verifyToken } from '../services/authService.js';

export const bearer = (header) => (typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null);

// requireRole() = cukup login (peran apa pun); requireRole('pemilik') = hanya pemilik.
export const requireRole = (...roles) => (req, res, next) => {
  const user = verifyToken(bearer(req.headers.authorization));
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Silakan masuk (login) terlebih dahulu');
  if (roles.length && !roles.includes(user.role)) {
    throw new AppError(403, 'FORBIDDEN', 'Akun Anda tidak punya akses ke fitur ini');
  }
  req.user = user;
  next();
};

export const ALL = requireRole();
export const OWNER = requireRole('pemilik');
