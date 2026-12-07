/* SQLite storage (better-sqlite3: synchronous, one connection per process). WAL mode lets several processes and the delivery
   job share the file. */
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY,
  ref TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  residence TEXT NOT NULL DEFAULT '',
  unit_id TEXT NOT NULL DEFAULT '',
  preferred_date TEXT NOT NULL DEFAULT '',
  slot TEXT NOT NULL DEFAULT '',
  visit TEXT NOT NULL DEFAULT '',
  consent_text TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  page TEXT NOT NULL DEFAULT '',
  ip_hash TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS enquiries_created ON enquiries(created_at);
CREATE INDEX IF NOT EXISTS enquiries_phone ON enquiries(phone, created_at);
CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY,
  enquiry_id INTEGER NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  next_at TEXT NOT NULL,
  done_at TEXT
);
CREATE INDEX IF NOT EXISTS outbox_due ON outbox(done_at, next_at);
CREATE TABLE IF NOT EXISTS inventory (
  unit_id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  price INTEGER,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory_log (
  id INTEGER PRIMARY KEY,
  unit_id TEXT NOT NULL,
  old_status TEXT, new_status TEXT,
  old_price INTEGER, new_price INTEGER,
  at TEXT NOT NULL, by TEXT NOT NULL, via TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS hits (k TEXT NOT NULL, at REAL NOT NULL);
CREATE INDEX IF NOT EXISTS hits_k ON hits(k, at);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user TEXT NOT NULL, csrf TEXT NOT NULL, expires REAL NOT NULL
);
`;

/** '2026-11-22T04:30:00Z' (UTC, whole seconds): the format every stored time uses */
export const iso = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
export const nowUtc = () => new Date(Math.floor(Date.now() / 1000) * 1000);
export const addMinutes = (d, m) => new Date(d.getTime() + m * 60000);
const IST_MS = 5.5 * 3600 * 1000;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** a moment in India time, as a Date whose UTC fields read as IST */
export const ist = d => new Date(d.getTime() + IST_MS);
const p2 = n => String(n).padStart(2, '0');
/** '2026-11-22T04:30:00Z' -> '22 Nov 2026, 10:00 IST' */
export function istLabel(s) {
  if (!s) return '';
  const d = ist(new Date(s));
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} IST`;
}
/** today's date in India, 'YYYY-MM-DD' */
export const istToday = () => ist(new Date()).toISOString().slice(0, 10);

export function openStore(file) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new Database(file, { timeout: 15000 });
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 15000');
  db.exec(SCHEMA);
  /** run fn(db) inside BEGIN IMMEDIATE … COMMIT (ROLLBACK if it throws); returns what fn returns */
  db.tx = fn => db.transaction(() => fn(db)).immediate();
  return db;
}
