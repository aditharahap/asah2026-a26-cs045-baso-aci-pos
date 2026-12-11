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
