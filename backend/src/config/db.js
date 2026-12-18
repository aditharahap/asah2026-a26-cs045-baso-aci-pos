import pg from 'pg';
import { env } from './env.js';

let pool;
export function getPool() {
  if (!pool) {
    if (!env.databaseUrl) throw new Error('DATABASE_URL belum diisi (lihat .env.example)');
    pool = new pg.Pool({
      connectionString: env.databaseUrl,
      ssl: env.databaseSsl ? { rejectUnauthorized: false } : undefined,
      max: 5,
    });
    // Neon (free tier) mematikan database saat lama tidak dipakai, sehingga koneksi idle diputus dari server.
    // Tanpa penangan ini, pg.Pool melempar error itu dan seluruh back-end ikut mati.
    // Koneksi yang putus dibuang dari pool; permintaan berikutnya membuka koneksi baru.
    pool.on('error', (error) => console.error('[DB] koneksi idle terputus:', error.message));
  }
  return pool;
}
export const setPool = (p) => { pool = p; };
export const closePool = async () => { await pool?.end(); pool = undefined; };

// Menjalankan fn dalam satu transaksi; rollback otomatis jika error.
export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
