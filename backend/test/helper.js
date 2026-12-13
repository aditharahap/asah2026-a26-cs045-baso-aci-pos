import './setupEnv.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import EmbeddedPostgres from 'embedded-postgres';
import { setPool, closePool } from '../src/config/db.js';
import { migrate } from '../src/db/migrate.js';
import app from '../src/app.js';
import { createHttpServer } from '../src/realtimeServer.js';
import { earlyWarningIdle } from '../src/services/earlyWarningService.js';

// Menjalankan PostgreSQL sungguhan (sementara) + API di port acak.
export async function startTestApp() {
  const dir = mkdtempSync(join(tmpdir(), 'pg-'));
  const port = 54000 + Math.floor(Math.random() * 1000);
  const db = new EmbeddedPostgres({ databaseDir: dir, user: 'test', password: 'test', port, persistent: false, createPostgresUser: process.getuid?.() === 0, onLog: () => {}, onError: () => {} });
  await db.initialise();
  await db.start();
  await db.createDatabase('baso');
  const pool = new pg.Pool({ connectionString: `postgres://test:test@localhost:${port}/baso` });
  // Saat PostgreSQL sementara dimatikan, koneksi idle menerima error 57P01 (dimatikan administrator).
  // Tanpa penangan ini, pg.Pool melempar error itu sebagai crash dan file test gagal secara acak.
  pool.on('error', (error) => { if (error.code !== '57P01') console.error('[test pool]', error); });
  setPool(pool);
  await migrate();
  const { server, io } = createHttpServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, path, body) => {
    const res = await fetch(`${base}/api/v1${path}`, {
      method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json() };
  };
  const stop = async () => {
    await earlyWarningIdle(); io.close(); await closePool(); await db.stop(); rmSync(dir, { recursive: true, force: true });
  };
  return { base, call, stop, idle: earlyWarningIdle };
}

let counter = 0;
export const rid = () => `req-${Date.now()}-${counter++}`;
export const line = (menuId, qty = 1, options = {}) => ({ menuId, qty, options });
