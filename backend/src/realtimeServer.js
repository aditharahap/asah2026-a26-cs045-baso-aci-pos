// Server HTTP + Socket.IO untuk layar kasir/dapur (tim FS).
// app (Express) tetap dari app.js; di sini hanya ditambah real-time dan migrasi database.
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from './config/env.js';
import { migrate } from './db/migrate.js';
import { attachIo, snapshot } from './realtime.js';
import { refreshEarlyWarning } from './services/earlyWarningService.js';
import { assertAuthConfig, verifyToken } from './services/authService.js';

export function createHttpServer(app) {
  const server = createServer(app);
  const io = new Server(server, { cors: { origin: env.corsOrigins } });
  attachIo(io);
  // Hanya layar yang sudah login (token di handshake auth.token) yang boleh menerima data pesanan dan stok.
  io.use((socket, next) => {
    const user = verifyToken(socket.handshake.auth?.token);
    if (!user) return next(new Error('UNAUTHORIZED'));
    socket.data.user = user;
    return next();
  });
  // Layar yang baru terhubung langsung menerima keadaan terkini.
  io.on('connection', async (socket) => {
    try { socket.emit('state:update', await snapshot()); } catch (error) { console.error(error); }
  });
  return { server, io };
}

// Dipanggil server.js: migrasi database, nyalakan server, lalu isi peringatan stok awal.
export async function startServer(app, port) {
  assertAuthConfig();
  await migrate();
  const { server } = createHttpServer(app);
  await new Promise((resolve) => server.listen(port, resolve));
  refreshEarlyWarning().catch((error) => console.error('[Early Warning] gagal saat start:', error.message));
  return server;
}
