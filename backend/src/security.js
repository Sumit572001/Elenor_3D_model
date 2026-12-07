/* Passwords, admin sessions, CSRF tokens, request throttling and IP pseudonymisation. Password hashes use the same format as the
   earlier Python backend (pbkdf2_sha256$iterations$salt$hash), so an existing ADMIN_PASSWORD_HASH keeps working. */
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const pbkdf2 = promisify(crypto.pbkdf2);
export const PBKDF2_ITER = 600_000;
export const SESSION_SECONDS = 8 * 3600;
export const token = n => crypto.randomBytes(n).toString('base64url');

export async function hashPassword(password, iterations = PBKDF2_ITER) {
  const salt = crypto.randomBytes(16), dk = await pbkdf2(password, salt, iterations, 32, 'sha256');
  return `pbkdf2_sha256$${iterations}$${salt.toString('base64')}$${dk.toString('base64')}`;
}
/** checked off the main thread (the key derivation takes about half a second by design) */
export async function checkPassword(password, stored) {
  try {
    const [algo, it, salt, dk] = String(stored).split('$');
    if (algo !== 'pbkdf2_sha256' || !salt || !dk) return false;
    const want = Buffer.from(dk, 'base64'), got = await pbkdf2(String(password), Buffer.from(salt, 'base64'), parseInt(it, 10), want.length, 'sha256');
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  } catch { return false; }   // a malformed stored hash never signs anyone in
}

/** a stable pseudonym for an address: enough to throttle and to spot repeats, without keeping the address */
export const ipHash = (secret, ip) => crypto.createHmac('sha256', secret).update('ip:' + (ip || '')).digest('hex').slice(0, 24);

/** true when `key` has already been seen `limit` times in the last `window` seconds; records this attempt when allowed */
export function throttle(db, key, limit, window, record = true) {
  const t = Date.now() / 1000;
  const n = db.prepare('SELECT COUNT(*) AS n FROM hits WHERE k = ? AND at > ?').get(key, t - window).n;
  if (n >= limit) return true;
  if (record) db.prepare('INSERT INTO hits (k, at) VALUES (?, ?)').run(key, t);
  return false;
}
export const pruneHits = (db, olderThan = 86400 * 2) => db.prepare('DELETE FROM hits WHERE at < ?').run(Date.now() / 1000 - olderThan);

export function newSession(db, user) {
  const sid = token(32), csrf = token(24), t = Date.now() / 1000;
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(t);
  db.prepare('INSERT INTO sessions (id, user, csrf, expires) VALUES (?, ?, ?, ?)').run(sid, user, csrf, t + SESSION_SECONDS);
  return sid;
}
export function getSession(db, sid) {
  if (!sid) return null;
  const r = db.prepare('SELECT id, user, csrf, expires FROM sessions WHERE id = ?').get(sid);
  return r && r.expires >= Date.now() / 1000 ? r : null;
}
export const endSession = (db, sid) => db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);

/** constant-time comparison of two non-empty strings */
export function same(a, b) {
  if (!a || !b) return false;
  const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y) && String(a) === String(b);
}
