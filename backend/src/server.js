import "dotenv/config";
import app from "./app.js";
import { startServer } from "./realtimeServer.js";

const PORT = process.env.PORT || 5000;

// Tim FS: server dibungkus Socket.IO + migrasi database (lihat realtimeServer.js).
await startServer(app, PORT);
console.log(`Back-end berjalan di http://localhost:${PORT}`);
