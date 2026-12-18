import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL,
  databaseSsl: process.env.DATABASE_SSL === 'true',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  allowDemoReset: process.env.ALLOW_DEMO_RESET === 'true',
  // Login berbasis peran: kunci tanda tangan token dan masa berlaku token (jam).
  authSecret: process.env.AUTH_SECRET || '',
  authTokenHours: Number(process.env.AUTH_TOKEN_HOURS) || 12,
};
