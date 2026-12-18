// Login berbasis peran (tim FS): kasir, dapur, pemilik.
// Password disimpan sebagai hash scrypt (bawaan Node, tanpa dependency baru).
// Token = payload base64url + tanda tangan HMAC-SHA256 (mirip JWT sederhana), berlaku AUTH_TOKEN_HOURS jam.
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { env } from '../config/env.js';

const scrypt = promisify(scryptCb);
export const ROLES = ['kasir', 'dapur', 'pemilik'];

// Akun awal. Password bawaan WAJIB diganti sebelum dipakai sungguhan (lihat backend/README.md).
export const DEFAULT_USERS = [
  { username: 'pemilik', role: 'pemilik', name: 'Pemilik', envKey: 'SEED_PASSWORD_PEMILIK', fallback: 'pemilik123' },
  { username: 'kasir', role: 'kasir', name: 'Kasir', envKey: 'SEED_PASSWORD_KASIR', fallback: 'kasir123' },
  { username: 'dapur', role: 'dapur', name: 'Dapur', envKey: 'SEED_PASSWORD_DAPUR', fallback: 'dapur123' },
];

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, saltHex, keyHex] = String(stored).split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

let warned = false;
function secret() {
  if (env.authSecret) return env.authSecret;
  if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET belum diisi (lihat .env.example)');
  if (!warned) { console.warn('[Auth] AUTH_SECRET kosong, memakai kunci pengembangan. Isi AUTH_SECRET sebelum deploy.'); warned = true; }
  return 'kunci-pengembangan-baso-aci-jangan-dipakai-di-produksi';
}

// Dipanggil saat server start agar salah konfigurasi ketahuan sejak awal, bukan saat login pertama.
export const assertAuthConfig = () => { secret(); };

const b64 = (value) => Buffer.from(value).toString('base64url');
const sign = (data) => createHmac('sha256', secret()).update(data).digest('base64url');

export function signToken(user, now = Date.now()) {
  const payload = b64(JSON.stringify({
    sub: user.id, username: user.username, role: user.role, name: user.name,
    exp: now + env.authTokenHours * 3600 * 1000,
  }));
  return `${payload}.${sign(payload)}`;
}

// Mengembalikan { sub, username, role, name } atau null jika token rusak, palsu, atau kedaluwarsa.
export function verifyToken(token, now = Date.now()) {
  if (typeof token !== 'string') return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!ROLES.includes(data.role) || typeof data.exp !== 'number' || data.exp < now) return null;
    return data;
  } catch { return null; }
}

const publicUser = (row) => ({ id: row.id, username: row.username, name: row.name, role: row.role });

export async function login(db, username, password) {
  const { rows } = await db.query('SELECT * FROM users WHERE username = $1 AND active', [username.toLowerCase()]);
  const ok = rows[0] && await verifyPassword(password, rows[0].password_hash);
  if (!ok) return null;
  const user = publicUser(rows[0]);
  return { token: signToken(user), user };
}

// Dipanggil saat migrasi: membuat akun awal jika belum ada. Akun yang sudah ada (dan password-nya) tidak diubah.
export async function seedUsers(db) {
  for (const u of DEFAULT_USERS) {
    const { rowCount } = await db.query('SELECT 1 FROM users WHERE username = $1', [u.username]);
    if (rowCount) continue;
    const password = process.env[u.envKey] || u.fallback;
    await db.query('INSERT INTO users (username, name, role, password_hash) VALUES ($1, $2, $3, $4)',
      [u.username, u.name, u.role, await hashPassword(password)]);
  }
}

// Dipakai scripts/set-password.js. Mengembalikan false jika username tidak ada.
export async function setPassword(db, username, password) {
  const { rowCount } = await db.query('UPDATE users SET password_hash = $2 WHERE username = $1',
    [username.toLowerCase(), await hashPassword(password)]);
  return rowCount > 0;
}
