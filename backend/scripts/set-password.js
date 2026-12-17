// Mengganti password akun. Pakai: npm run set-password -- <username> <password-baru>
// Contoh: npm run set-password -- pemilik RahasiaBaru2026
// Memakai DATABASE_URL dari .env (Supabase/Neon/Render).
// Database lokal dari npm run dev:local: biarkan dev:local tetap menyala, lalu di terminal lain
//   npm run set-password:local -- <username> <password-baru>
import 'dotenv/config';

const args = process.argv.slice(2);
if (args[0] === '--local') {
  args.shift();
  process.env.DATABASE_URL = `postgres://baso:baso@localhost:${Number(process.env.LOCAL_DB_PORT) || 5434}/baso_aci`;
  process.env.DATABASE_SSL = 'false';
}
const [username, password] = args;
if (!username || !password || password.length < 8) {
  console.error('Pakai: npm run set-password -- <username> <password-baru>  (password minimal 8 karakter)');
  process.exit(1);
}
const { closePool, getPool } = await import('../src/config/db.js');
const { migrate } = await import('../src/db/migrate.js');
const { setPassword } = await import('../src/services/authService.js');
try {
  await migrate(); // memastikan tabel users dan akun awal ada
  const ok = await setPassword(getPool(), username, password);
  console.log(ok ? `Password "${username}" berhasil diganti.` : `Akun "${username}" tidak ditemukan.`);
  process.exitCode = ok ? 0 : 1;
} catch (error) {
  console.error('Gagal mengganti password:', error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
