import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL,
  databaseSsl: process.env.DATABASE_SSL === 'true',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  allowDemoReset: process.env.ALLOW_DEMO_RESET === 'true',
  // Login berbasis peran: kunci tanda tangan token dan masa berlaku token (jam).
  authSecret: process.env.AUTH_SECRET || '',
  authTokenHours: Number(process.env.AUTH_TOKEN_HOURS) || 12,
};

// Origin dari CORS_ORIGIN, mis. "https://baso-aci.vercel.app,http://localhost:5173".
// Tanda * boleh dipakai di dalam alamat, mis. "https://baso-aci-*.vercel.app" untuk URL preview Vercel.
// Satu entri "*" saja = izinkan semua origin.
const escapeRegex = (text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
const originPatterns = env.corsOrigins.map((o) => (o === '*' ? /.*/
  : new RegExp(`^${o.replace(/\/$/, '').split('*').map(escapeRegex).join('[a-z0-9-]*')}$`)));

export function isAllowedOrigin(origin) {
  // Permintaan tanpa Origin (curl, health check Render, server ke server) tidak dibatasi CORS.
  if (!origin) return true;
  return originPatterns.some((re) => re.test(origin.replace(/\/$/, '')));
}

// Dipakai bersama oleh Express (app.js) dan Socket.IO (realtimeServer.js).
export const corsOptions = {
  origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
};
