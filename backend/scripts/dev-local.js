// Menjalankan back-end di laptop TANPA memasang PostgreSQL sendiri.
// PostgreSQL "embedded" (dari devDependency embedded-postgres) dijalankan dulu,
// datanya disimpan di backend/.pgdata agar pesanan & stok tetap ada setelah restart.
// Pakai: npm run dev:local
import 'dotenv/config';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const dataDir = fileURLToPath(new URL('../.pgdata', import.meta.url));
const port = Number(process.env.LOCAL_DB_PORT) || 5434;
const db = new EmbeddedPostgres({ databaseDir: dataDir, user: 'baso', password: 'baso', port, persistent: true });

if (!existsSync(`${dataDir}/PG_VERSION`)) await db.initialise();
await db.start();
await db.createDatabase('baso_aci').catch(() => {}); // sudah ada = abaikan

process.env.DATABASE_URL = `postgres://baso:baso@localhost:${port}/baso_aci`;
process.env.DATABASE_SSL = 'false';
process.env.ALLOW_DEMO_RESET ??= 'true';

const { default: app } = await import('../src/app.js');
const { startServer } = await import('../src/realtimeServer.js');
const { env } = await import('../src/config/env.js');

await startServer(app, env.port);
console.log(`API berjalan di http://localhost:${env.port} (database lokal di port ${port})`);

const stop = async () => { await db.stop().catch(() => {}); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
