import { getPool } from '../config/db.js';
import { AppError, wrap } from '../middleware/errors.js';
import { login as doLogin } from '../services/authService.js';

export const login = wrap(async (req, res) => {
  const result = await doLogin(getPool(), req.body.username, req.body.password);
  if (!result) throw new AppError(401, 'INVALID_LOGIN', 'Username atau password salah');
  res.json({ success: true, data: result });
});

export const me = (req, res) => {
  const { sub: id, username, name, role } = req.user;
  res.json({ success: true, data: { id, username, name, role } });
};
