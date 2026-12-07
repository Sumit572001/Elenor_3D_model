/* Private-tour requests from the 3D tour: validation, storage and the admin list. */
import crypto from 'node:crypto';
import { SHOWN, UNITS, has, label } from './units.js';
import { addMinutes, ist, iso, istToday, nowUtc } from './db.js';

export const CONSENT_TEXT = 'I agree to be contacted by Nyati Group about Nyati Elenor by call, SMS, WhatsApp or email.';
export const SLOTS = ['Morning', 'Afternoon', 'Evening'];
export const VISITS = ['Site visit', 'Video walkthrough'];
export const STATES = ['new', 'contacted', 'visit booked', 'visited', 'closed', 'spam'];
export const RESIDENCES = ['Not sure yet', '3 BHK', '3.5 BHK', '4 BHK', '4.5 BHK', '4.5 BHK Grand', '5.5 BHK', '4.5 BHK Duplex', '6.5 BHK Duplex'];
export const MAX_BODY = 16 * 1024;
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/;
const URLISH = /https?:\/\/|www\.|<|>/i;

/** text from a visitor: no control characters, single spaces, trimmed, at most n characters */
export function clean(v, n) {
  v = v == null ? '' : String(v);
  v = v.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(v).slice(0, n).join('');
}

export function normalisePhone(raw) {
  const s = clean(raw, 40), plus = s.startsWith('+'), d = s.replace(/\D/g, '');
  if (d.length === 10 && '6789'.includes(d[0]) && !plus) return '+91' + d;
  if (d.length === 11 && d[0] === '0' && '6789'.includes(d[1])) return '+91' + d.slice(1);
  if (d.length === 12 && d.startsWith('91') && '6789'.includes(d[2])) return '+' + d;
  if (plus && d.length >= 8 && d.length <= 15) return '+' + d;
  return null;
}

function parseDate(d, today) { // 'YYYY-MM-DD' within the coming year, or null
  const parts = d.split('-');
  if (parts.length !== 3 || !parts.every(x => /^\d+$/.test(x))) return null;
  const [y, m, dd] = parts.map(Number), dt = new Date(Date.UTC(y, m - 1, dd));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== dd || y < 1) return null;
  const t = new Date(today + 'T00:00:00Z'), max = new Date(t.getTime() + 365 * 86400000);
  return dt < t || dt > max ? false : dt.toISOString().slice(0, 10);
}

/** -> { clean, errors }. Field names and messages match the tour's form. */
export function validate(data, today = istToday()) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { clean: null, errors: { form: 'The request was not understood.' } };
  const e = {}, out = {};
  const name = clean(data.name, 80);
  if (Array.from(name).length < 2 || !/\p{L}/u.test(name) || URLISH.test(name)) e.name = 'Please enter your name';
  out.name = name;
  const phone = normalisePhone(data.phone);
  if (!phone) e.phone = 'Please check the mobile number: 10 digits starting with 6, 7, 8 or 9, or +country code for numbers outside India';
  out.phone = phone || '';
  const email = clean(data.email, 120);
  if (email && !EMAIL.test(email)) e.email = 'Please check the email address';
  out.email = email;
  const res = clean(data.residence, 40);
  out.residence = RESIDENCES.includes(res) ? res : '';
  let uid = clean(data.unit_id, 20);
  if (uid && !has(SHOWN, uid)) uid = '';                       // a stale or edited selection: keep the request, drop the unit
  out.unit_id = uid;
  if (uid && !out.residence) out.residence = SHOWN[uid].configuration;   // the tour labels a chosen unit "4.5 BHK · Tower A · 12th floor · Unit 04"
  let d = clean(data.date, 10);
  if (d) { const v = parseDate(d, today); if (!v) e.date = 'Please choose a date in the coming year'; else d = v; }
  out.preferred_date = d;
  const slot = clean(data.slot, 20); out.slot = SLOTS.includes(slot) ? slot : '';
  const visit = clean(data.visit, 30); out.visit = VISITS.includes(visit) ? visit : '';
  if (!['yes', 'on', 'true', '1'].includes(clean(data.consent, 5).toLowerCase())) e.consent = 'Please agree to be contacted so a relationship manager can call you';
  out.page = clean(data.page, 300);
  return { clean: out, errors: e };
}

/** the form carries an empty field people never see and the time it was open; bots fill the one and skip the other */
export function looksAutomated(data) {
  if (clean(data.website, 200)) return true;
  const t = data.t;
  let n = null;
  if (typeof t === 'number' && Number.isFinite(t)) n = Math.trunc(t);
  else if (typeof t === 'string' && /^\s*[+-]?\d+\s*$/.test(t)) n = parseInt(t, 10);
  return n != null && n >= 0 && n < 2500;   // submitted within 2.5 s of the form opening (older builds of the tour do not send it)
}

const REF_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newRef(db) {
  const d = ist(nowUtc()).toISOString().slice(2, 10).replace(/-/g, '');
  for (let i = 0; i < 20; i++) {
    let s = ''; for (let k = 0; k < 4; k++) s += REF_CHARS[crypto.randomInt(REF_CHARS.length)];
    const ref = `ELN-${d}-${s}`;
    if (!db.prepare('SELECT 1 FROM enquiries WHERE ref = ?').get(ref)) return ref;
  }
  throw new Error('could not allocate a reference');
}

/** the same person sending the same request twice (double tap, retry after a slow network) gets the first reference back */
export function recentDuplicate(db, c) {
  const since = iso(addMinutes(nowUtc(), -10));
  return db.prepare('SELECT id, ref FROM enquiries WHERE phone = ? AND preferred_date = ? AND unit_id = ? AND residence = ? '
    + 'AND created_at > ? AND status != ? ORDER BY id DESC LIMIT 1').get(c.phone, c.preferred_date, c.unit_id, c.residence, since, 'spam');
}

export function insert(db, c, ipH, ua, status = 'new') {
  const t = iso(nowUtc()), ref = newRef(db);
  const r = db.prepare('INSERT INTO enquiries (ref, created_at, name, phone, email, residence, unit_id, preferred_date, slot, visit, consent_text, '
    + 'consent_at, source, page, ip_hash, user_agent, status, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(ref, t, c.name, c.phone, c.email, c.residence, c.unit_id, c.preferred_date, c.slot, c.visit, CONSENT_TEXT, t, '3D virtual tour',
      c.page || '', ipH, clean(ua, 200), status, t);
  return { id: Number(r.lastInsertRowid), ref };
}

export function asDict(r) {
  const d = { ...r };
  d.unit_label = d.unit_id && has(UNITS, d.unit_id) ? label(d.unit_id) : '';
  return d;
}

/** a cell a spreadsheet would run as a formula is written as text */
export function csvSafe(v) {
  v = v == null ? '' : String(v);
  return ['=', '+', '-', '@', '\t', '\r'].includes(v.slice(0, 1)) ? "'" + v : v;
}
