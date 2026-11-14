import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';

if (existsSync('.env')) loadEnvFile('.env');
export const config = {
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 3001),
  origin: process.env.APP_ORIGIN || 'http://127.0.0.1:5173',
  databasePath: resolve(process.env.DATABASE_PATH || '.data/smartedu.sqlite'),
  uploadDir: resolve(process.env.UPLOAD_DIR || '.data/uploads'),
  secureCookie: process.env.COOKIE_SECURE === 'true',
  nearDueDays: Number(process.env.NEAR_DUE_DAYS || 3),
};
