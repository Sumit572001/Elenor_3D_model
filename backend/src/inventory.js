/* Availability and prices, kept by the sales team. Nothing is assumed: a unit nobody has set is left out of the feed, and the tour
   shows it as "Availability on request". Every change is logged with who made it and how. */
import { PROJECT, SHOWN, UNITS, has, ordered } from './units.js';
import { iso, nowUtc } from './db.js';
import { parseCSVObjects, toCSV } from './csv.js';

const STATUS_ALIASES = { available: 'available', avail: 'available', open: 'available', reserved: 'reserved', booked: 'reserved',
  sold: 'sold', hold: 'hold', 'on hold': 'hold', blocked: 'hold' };
const MAX_PRICE = 1e10;   // ₹1,000 crore: anything above is a typing error

export class InventoryError extends Error {
  constructor(problems) {
    super(problems.slice(0, 5).join('; ') + (problems.length > 5 ? ` (and ${problems.length - 5} more)` : ''));
    this.problems = problems;
  }
}

function status(v) {
  const s = (v == null ? '' : String(v)).trim().toLowerCase();
  if (['', 'none', 'clear', 'not supplied', 'on request', '-'].includes(s)) return null;
  if (has(STATUS_ALIASES, s)) return STATUS_ALIASES[s];
  throw new Error(`unknown status "${v}" (use available, reserved, sold, hold, or leave empty)`);
}
const roundHalfEven = x => { const f = Math.floor(x), d = x - f; return d > .5 ? f + 1 : d < .5 ? f : f % 2 === 0 ? f : f + 1; };
function price(v) {
  if (v == null || (typeof v === 'string' && ['', '-'].includes(v.trim()))) return null;
  if (typeof v === 'boolean') throw new Error('price must be a number of rupees');
  let p;
  if (typeof v === 'number') p = v;
  else {
    const s = String(v).replace(/,/g, '').replace(/₹/g, '').replace(/Rs\./g, '').replace(/Rs/g, '').replace(/INR/g, '').trim();
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) && !/^[+-]?(inf(inity)?|nan)$/i.test(s)) throw new Error(`could not convert string to float: '${s}'`);
    p = Number(/^[+-]?inf/i.test(s) ? (s[0] === '-' ? -Infinity : Infinity) : /nan/i.test(s) ? NaN : s);
  }
  if (Number.isNaN(p) || p <= 0 || p > MAX_PRICE) throw new Error('price must be a positive number of rupees below ₹1,000 crore');
  return roundHalfEven(p);
}

/** items: [unitId, { status, price }][] -> Map(unitId -> [status|null, price|null, hasPrice]); all or nothing */
export function parseChanges(items) {
  const out = new Map(), problems = [];
  for (let [uid, v] of items) {
    uid = String(uid || '').trim().toUpperCase().replace(/ /g, '');
    const u = has(UNITS, uid) ? UNITS[uid] : null;
    if (!u) { problems.push(`${uid || '(blank)'}: not a unit of Nyati Elenor`); continue; }
    if (!u.shown) { problems.push(`${uid}: the brochure does not show this unit`); continue; }
    if (!v || typeof v !== 'object' || Array.isArray(v)) { problems.push(`${uid}: expected an object with status and price`); continue; }
    let st, pr, hasPrice;
    try { st = status(v.status); hasPrice = has(v, 'price'); pr = hasPrice ? price(v.price) : null; }
    catch (e) { problems.push(`${uid}: ${e.message}`); continue; }
    if (st == null && pr != null) { problems.push(`${uid}: a price needs a status`); continue; }
    if (out.has(uid)) { problems.push(`${uid}: listed twice`); continue; }
    out.set(uid, [st, pr, hasPrice]);
  }
  if (problems.length) throw new InventoryError(problems);
  return out;
}

/** CSV with a header row: unit_id, status[, price]. Extra columns are ignored, so the exported sheet can be re-imported. */
export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const { header, rows } = parseCSVObjects(text);
  if (!rows.length) throw new InventoryError(['the file has no rows under its header']);
  const keys = Object.fromEntries(header.filter(Boolean).map(k => [k.trim().toLowerCase(), k]));
  if (!keys.unit_id || !keys.status) throw new InventoryError(['the header must include unit_id and status (and optionally price)']);
  return parseChanges(rows.map(r => {
    const d = { status: r[keys.status] };
    if (keys.price) d.price = r[keys.price];
    return [r[keys.unit_id], d];
  }));
}

/** write parsed changes inside the caller's transaction; returns how many units actually changed */
export function apply(db, changes, by, via) {
  const t = iso(nowUtc()); let n = 0;
  for (const [uid, [st, pr, hasPrice]] of changes) {
    const old = db.prepare('SELECT status, price FROM inventory WHERE unit_id = ?').get(uid);
    const os = old ? old.status : null, op = old ? old.price : null;
    let np = hasPrice ? pr : op;
    if (st == null) np = null;
    if (os === st && op === np) continue;
    if (st == null) db.prepare('DELETE FROM inventory WHERE unit_id = ?').run(uid);
    else db.prepare('INSERT INTO inventory (unit_id, status, price, updated_at, updated_by) VALUES (?, ?, ?, ?, ?) '
      + 'ON CONFLICT(unit_id) DO UPDATE SET status = excluded.status, price = excluded.price, updated_at = excluded.updated_at, updated_by = excluded.updated_by')
      .run(uid, st, np, t, by);
    db.prepare('INSERT INTO inventory_log (unit_id, old_status, new_status, old_price, new_price, at, by, via) VALUES (?,?,?,?,?,?,?,?)').run(uid, os, st, op, np, t, by, via);
    n++;
  }
  if (n) db.prepare("INSERT INTO meta (k, v) VALUES ('inventory_updated', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(t);
  return n;
}

/** what the tour reads: { project, updated, units: { 'A-12-04': { status, price? } } } */
export function feed(db) {
  const upd = db.prepare("SELECT v FROM meta WHERE k = 'inventory_updated'").get(), units = {};
  for (const r of db.prepare('SELECT unit_id, status, price FROM inventory ORDER BY unit_id').all()) {
    if (has(SHOWN, r.unit_id)) units[r.unit_id] = r.price == null ? { status: r.status } : { status: r.status, price: r.price };
  }
  return { project: PROJECT.id, updated: upd ? upd.v : null, units };
}

export const current = db => Object.fromEntries(db.prepare('SELECT * FROM inventory').all().map(r => [r.unit_id, r]));

export function exportCsv(db) {
  const cur = current(db), rows = [['unit_id', 'status', 'price', 'tower', 'floor', 'unit', 'configuration', 'sqft_total_carpet', 'brochure_page', 'updated_at', 'updated_by']];
  for (const u of ordered()) {
    if (!u.shown) continue;
    const r = cur[u.id] || {};
    rows.push([u.id, r.status || '', r.price || '', u.tower, u.floor, u.unit, u.configuration, u.sqft, u.page, r.updated_at || '', r.updated_by || '']);
  }
  return toCSV(rows);
}
