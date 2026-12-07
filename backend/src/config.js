/* Settings, read once from the environment (and a .env file beside package.json, if there is one). Every setting is documented
   in .env.example. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export class ConfigError extends Error {}
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');

const bool = (v, d = false) => (v == null || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(String(v).trim().toLowerCase()));
const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const list = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);

/** Loads .env (if present) into process.env without overriding variables already set. */
export function loadEnvFile(file = path.join(ROOT, '.env')) {
  if (!fs.existsSync(file)) return;
  if (typeof process.loadEnvFile === 'function') { process.loadEnvFile(file); return; }
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/); if (!m || m[1] in process.env) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

export function loadConfig(env = process.env) {
  const c = {};
  c.dbPath = env.ELENOR_DB || path.join(ROOT, 'data/elenor.db');
  c.secretKey = env.SECRET_KEY || '';
  if (c.secretKey.length < 32) throw new ConfigError('SECRET_KEY must be set to a random string of at least 32 characters (npm run manage -- secret)');
  c.adminUser = env.ADMIN_USER || 'admin';
  c.adminPasswordHash = env.ADMIN_PASSWORD_HASH || '';
  c.cookieSecure = bool(env.COOKIE_SECURE, true);
  c.trustProxy = bool(env.TRUST_PROXY, false);
  // public API: who may call it from a browser. '*' suits a public enquiry form and a public availability feed (no cookies are used
  // on these routes); list origins to narrow it, e.g. "https://tour.example.com,null"
  c.corsOrigins = list(env.CORS_ORIGINS == null ? '*' : env.CORS_ORIGINS);
  // the built React tour (frontend/dist); empty string = do not serve it
  const dist = path.resolve(ROOT, '../frontend/dist');
  c.tourDir = env.TOUR_DIR != null ? env.TOUR_DIR : fs.existsSync(dist) ? dist : '';
  c.publicBase = (env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
  c.host = env.HOST || '127.0.0.1';
  c.port = int(env.PORT, 8790);
  // notifications
  c.smtpHost = env.SMTP_HOST || '';
  c.smtpPort = int(env.SMTP_PORT, 587);
  c.smtpUser = env.SMTP_USER || '';
  c.smtpPassword = env.SMTP_PASSWORD || '';
  c.smtpSecurity = (env.SMTP_SECURITY || 'starttls').toLowerCase();   // starttls | ssl | none
  c.mailFrom = env.MAIL_FROM || '';
  c.mailTo = list(env.MAIL_TO);
  c.webhookUrl = env.WEBHOOK_URL || '';
  c.webhookSecret = env.WEBHOOK_SECRET || '';
  try { c.webhookHeaders = JSON.parse(env.WEBHOOK_HEADERS || '{}'); }
  catch { throw new ConfigError('WEBHOOK_HEADERS must be a JSON object, e.g. {"Authorization": "Bearer ..."}'); }
  if (!c.webhookHeaders || typeof c.webhookHeaders !== 'object' || Array.isArray(c.webhookHeaders)) throw new ConfigError('WEBHOOK_HEADERS must be a JSON object');
  c.notifySync = bool(env.NOTIFY_SYNC, false);   // deliver before answering (tests); normally right after the answer
  // inventory
  c.inventoryApiKey = env.INVENTORY_API_KEY || '';
  if (c.inventoryApiKey && c.inventoryApiKey.length < 24) throw new ConfigError('INVENTORY_API_KEY must be at least 24 characters');
  c.inventoryMaxAge = int(env.INVENTORY_CACHE_SECONDS, 60);
  // limits
  c.enquiryLimit10min = int(env.ENQUIRY_LIMIT_10MIN, 5);
  c.enquiryLimitDay = int(env.ENQUIRY_LIMIT_DAY, 30);
  c.retentionDays = int(env.RETENTION_DAYS, 730);
  c.salesPhone = env.SALES_PHONE || '+91 89564 19999';
  c.emailEnabled = !!(c.smtpHost && c.mailFrom && c.mailTo.length);
  c.webhookEnabled = !!c.webhookUrl;
  return c;
}
