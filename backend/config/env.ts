import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const rawPort = Number.parseInt(process.env.PORT ?? '3000', 10);

export const env = {
  port: Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 3000,
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  mongodbUri: (process.env.MONGODB_URI ?? '').trim(),
  sessionSecret: process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex'),
  sessionCookieName: 'taskora_sid',
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000,
  corsOrigins: (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  appUrl: (process.env.APP_URL ?? '').trim(),
};
