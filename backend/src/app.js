/* The Express application: the tour's public API, the sales team's pages, and the built React tour.

  POST /api/enquiries     a private-tour request from the tour's form          -> 201 {"ok": true, "reference": "ELN-..."}
  GET  /api/inventory     availability and prices set by the sales team        -> {"updated": .., "units": {"A-12-04": {...}}}
  PUT  /api/inventory     the same, written by another system (Bearer INVENTORY_API_KEY)
  GET  /api/health        liveness, storage and delivery backlog
  GET  /config.js         the endpoints for the tour served from this server (same origin)
  /admin/...              enquiries, availability, change log (signed in)
  everything else         the React tour (frontend/dist), when TOUR_DIR points at it */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import compression from 'compression';
import multer from 'multer';
import * as E from './enquiries.js';
import * as I from './inventory.js';
import * as N from './notify.js';
import * as S from './security.js';
import * as A from './admin.js';
import { loadConfig } from './config.js';
import { iso, nowUtc, openStore } from './db.js';

const STATUS_TEXT = { 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 413: 'Payload Too Large',
  415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error', 503: 'Service Unavailable' };
const ADMIN_BODY = 2 * 1024 * 1024;

export class HTTPError extends Error {
  constructor(status, body = null, headers = {}) { super(String(status)); this.status = status; this.body = body; this.headers = headers; }
}
const ctype = req => (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** the raw body, at most `limit` bytes (413 beyond it) */
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const n = parseInt(req.headers['content-length'] || '0', 10);
    if (Number.isNaN(n)) return reject(new HTTPError(400));
    if (n > limit) { req.resume(); return reject(new HTTPError(413)); }
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(new HTTPError(413)); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
/** JSON (also when sent as text/plain, which avoids a CORS preflight) or a url-encoded form */
async function readData(req, limit) {
  const raw = await readBody(req, limit), t = ctype(req);
  if (['application/json', 'text/plain', ''].includes(t)) {
    try { return JSON.parse(raw.toString('utf8') || '{}'); }
    catch { throw new HTTPError(400, { ok: false, error: 'the request body is not valid JSON' }); }
  }
  if (t === 'application/x-www-form-urlencoded') return Object.fromEntries(new URLSearchParams(raw.toString('utf8')));
  throw new HTTPError(415);
}
function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim(); if (!k || k in out) continue;
    try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch { out[k] = part.slice(i + 1).trim(); }   // a malformed cookie from another site on this host
  }
  return out;
}

export function createApp(env) {
  const cfg = loadConfig(env), db = openStore(cfg.dbPath);
  const tourDir = cfg.tourDir ? fs.realpathSync(cfg.tourDir) : '';
  const app = express();
  app.locals.cfg = cfg; app.locals.db = db;
  app.disable('x-powered-by');
  app.set('trust proxy', cfg.trustProxy);   // behind Caddy / nginx: the visitor's address is the first X-Forwarded-For entry
  app.set('etag', false);
  app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' }); next(); });
  app.use(compression());   // HTML, JS, CSS, JSON (images and WebP go as they are)

  const cors = req => {
    const o = cfg.corsOrigins, origin = req.headers.origin;
    if (o.includes('*')) return { 'Access-Control-Allow-Origin': '*' };
    if (origin && o.includes(origin)) return { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
    return { Vary: 'Origin' };
  };
  const json = (req, res, status, obj, extra = {}) => res.status(status).set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(req), ...extra }).send(JSON.stringify(obj));

  // ---------- public API ----------
  const api = express.Router();
  api.options(/.*/, (req, res) => res.status(204).set({ ...cors(req), 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' }).end());

  api.all('/enquiries', wrap(async (req, res) => {
    if (req.method !== 'POST') throw new HTTPError(405, null, { Allow: 'POST, OPTIONS' });
    if (!cfg.corsOrigins.includes('*') && req.headers.origin && !cfg.corsOrigins.includes(req.headers.origin)) throw new HTTPError(403, { ok: false, error: 'requests from this site are not accepted' });
    const data = await readData(req, E.MAX_BODY);
    const { clean, errors } = E.validate(data);
    if (!clean || Object.keys(errors).length) return json(req, res, 422, { ok: false, error: 'Please check the highlighted fields.', fields: errors || {} });
    const iph = S.ipHash(cfg.secretKey, req.ip);
    const out = db.tx(c => {
      if (S.throttle(c, 'enq10:' + iph, cfg.enquiryLimit10min, 600) || S.throttle(c, 'enqday:' + iph, cfg.enquiryLimitDay, 86400)) return { limited: true };
      const dup = E.recentDuplicate(c, clean);
      if (dup) return { dup };
      const spam = E.looksAutomated(data);
      const { id, ref } = E.insert(c, clean, iph, req.headers['user-agent'] || '', spam ? 'spam' : 'new');
      if (!spam) N.enqueue(c, cfg, id);
      if (crypto.randomInt(50) === 0) S.pruneHits(c);
      return { ref, spam };
    });
    if (out.limited) throw new HTTPError(429, { ok: false, error: `Too many requests from this connection. Please call ${cfg.salesPhone}.` }, { 'Retry-After': '600' });
    if (out.dup) return json(req, res, 200, { ok: true, reference: out.dup.ref, duplicate: true });
    if (!out.spam) await N.deliverSoon(db, cfg);
    return json(req, res, 201, { ok: true, reference: out.ref });
  }));

  api.all('/inventory', wrap(async (req, res) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      const body = JSON.stringify(sortKeys(I.feed(db)));
      const etag = '"' + crypto.createHash('sha256').update(body).digest('hex').slice(0, 20) + '"';
      res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${cfg.inventoryMaxAge}`, ETag: etag, ...cors(req) });
      if (req.headers['if-none-match'] === etag) return res.status(304).end();
      return res.status(200).send(body);
    }
    if (req.method !== 'PUT') throw new HTTPError(405, null, { Allow: 'GET, PUT, OPTIONS' });
    const key = cfg.inventoryApiKey, auth = req.headers.authorization || '';
    if (!key) throw new HTTPError(403, { ok: false, error: 'updates through the API are switched off (set INVENTORY_API_KEY)' });
    if (!(auth.startsWith('Bearer ') && S.same(auth.slice(7).trim(), key))) {
      if (S.throttle(db, 'apikey:' + S.ipHash(cfg.secretKey, req.ip), 20, 3600)) throw new HTTPError(429);
      throw new HTTPError(401, { ok: false, error: 'missing or wrong API key' }, { 'WWW-Authenticate': 'Bearer' });
    }
    const data = await readData(req, ADMIN_BODY);
    if (!data || typeof data !== 'object' || !data.units || typeof data.units !== 'object' || Array.isArray(data.units))
      throw new HTTPError(400, { ok: false, error: 'expected {"units": {"A-12-04": {"status": "available", "price": 32500000}, ...}}' });
    let ch;
    try { ch = I.parseChanges(Object.entries(data.units)); }
    catch (e) { if (e instanceof I.InventoryError) return json(req, res, 422, { ok: false, error: 'nothing was changed', problems: e.problems }); throw e; }
    const by = String(data.by || 'api').slice(0, 60);
    const { n, f } = db.tx(c => ({ n: I.apply(c, ch, by, 'api'), f: I.feed(c) }));
    return json(req, res, 200, { ok: true, changed: n, updated: f.updated, units_with_status: Object.keys(f.units).length });
  }));

  api.get('/health', (req, res) => {
    db.prepare('SELECT 1').get();
    const pend = db.prepare('SELECT COUNT(*) AS n FROM outbox WHERE done_at IS NULL').get().n;
    const failed = db.prepare("SELECT COUNT(*) AS n FROM outbox WHERE done_at = 'FAILED'").get().n;
    if (pend) N.deliverSoon(db, { ...cfg, notifySync: false });
    return json(req, res, 200, { ok: true, time: iso(nowUtc()), email: cfg.emailEnabled, webhook: cfg.webhookEnabled, deliveries_pending: pend, deliveries_failed: failed });
  });
  api.all(/.*/, () => { throw new HTTPError(404); });
  app.use('/api', api);

  // ---------- the tour's service addresses (same origin) ----------
  app.get('/config.js', (req, res) => res.set({ 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' })
    .send(`window.ELENOR_CONFIG = ${JSON.stringify({ booking: '/api/enquiries', inventory: '/api/inventory' })};\n`));

  // ---------- admin ----------
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: ADMIN_BODY, fields: 20, files: 1 } });
  app.use('/admin', wrap(async (req, res) => {
    const nonce = S.token(12);
    const sec = { 'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
      'X-Frame-Options': 'DENY', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
    const html = (status, body, extra = {}) => res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8', ...sec, ...extra }).send(body);
    const redirect = (to, extra = {}) => res.status(303).set({ Location: to, ...sec, ...extra }).end();
    if (!cfg.adminPasswordHash) return html(503, A.page('Not set up', '<h1>Not set up yet</h1><p>Set ADMIN_PASSWORD_HASH (npm run manage -- hash-password) and restart.</p>', nonce));
    const p = ('/admin' + req.path).replace(/\/+$/, '') || '/admin', m = req.method;

    if (p === '/admin/login') {
      if (m === 'GET' || m === 'HEAD') return html(200, A.login(nonce));
      if (m !== 'POST') throw new HTTPError(405);
      const f = ctype(req) === 'application/x-www-form-urlencoded' ? await readData(req, 8192) : {};
      const iph = S.ipHash(cfg.secretKey, req.ip);
      if (S.throttle(db, 'login:' + iph, 8, 900, false)) return html(429, A.login(nonce, 'Too many attempts. Try again in 15 minutes.'));
      const ok = S.same(f.user || '', cfg.adminUser) && await S.checkPassword(f.password || '', cfg.adminPasswordHash);
      if (!ok) { S.throttle(db, 'login:' + iph, 8, 900); await new Promise(r => setTimeout(r, 400)); return html(401, A.login(nonce, 'Wrong user or password.')); }
      const sid = S.newSession(db, cfg.adminUser);
      return redirect('/admin/enquiries', { 'Set-Cookie': `elenor_admin=${sid}; Path=/admin; HttpOnly; SameSite=Strict${cfg.cookieSecure ? '; Secure' : ''}; Max-Age=${S.SESSION_SECONDS}` });
    }
    const sess = S.getSession(db, cookies(req).elenor_admin);
    if (!sess) { if (m === 'GET' || m === 'HEAD') return redirect('/admin/login'); throw new HTTPError(403, 'Your session has ended. Sign in again.'); }
    const { user, csrf } = sess;
    let form = null, files = {};
    if (m === 'POST') {
      if (ctype(req) === 'multipart/form-data') {
        await new Promise((resolve, reject) => upload.any()(req, res, err => (err ? reject(err.code === 'LIMIT_FILE_SIZE' ? new HTTPError(413) : new HTTPError(400)) : resolve())));
        form = { ...req.body }; for (const f of req.files || []) files[f.fieldname] = f.buffer;
      } else form = ctype(req) === 'application/x-www-form-urlencoded' ? await readData(req, ADMIN_BODY) : null;
      if (!form || !S.same(form.csrf, csrf)) throw new HTTPError(403, 'This form has expired. Go back, reload the page and try again.');
    }
    const view = (title, body, active) => html(200, A.page(title, body, nonce, user, csrf, active));
    const enquiryPage = (msg = '', err = false) => {
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const counts = Object.fromEntries(db.prepare('SELECT status, COUNT(*) AS n FROM enquiries GROUP BY status').all().map(r => [r.status, r.n]));
      counts.all = Object.entries(counts).filter(([k]) => k !== 'spam').reduce((a, [, v]) => a + v, 0);
      const rows = (status !== 'all' ? db.prepare('SELECT * FROM enquiries WHERE status = ? ORDER BY id DESC LIMIT 500').all(status)
        : db.prepare("SELECT * FROM enquiries WHERE status != 'spam' ORDER BY id DESC LIMIT 500").all()).map(E.asDict);
      const dl = {};
      for (const o of db.prepare(`SELECT * FROM outbox WHERE enquiry_id IN (${rows.map(r => Number(r.id)).join(',') || '0'})`).all()) (dl[o.enquiry_id] = dl[o.enquiry_id] || []).push(o);
      const ch = [...(cfg.emailEnabled ? ['email to ' + cfg.mailTo.join(', ')] : []), ...(cfg.webhookEnabled ? ['the webhook'] : [])];
      return A.enquiries(rows, dl, status, counts, csrf, msg, err, ch);
    };
    const inventoryPage = (msg = '', err = false) => {
      const upd = db.prepare("SELECT v FROM meta WHERE k = 'inventory_updated'").get();
      return A.inventory(I.current(db), upd ? upd.v : null, csrf, msg, err, !!cfg.inventoryApiKey);
    };
    const isGet = m === 'GET' || m === 'HEAD';

    if (p === '/admin/logout' && m === 'POST') { S.endSession(db, sess.id); return redirect('/admin/login', { 'Set-Cookie': 'elenor_admin=; Path=/admin; Max-Age=0; HttpOnly; SameSite=Strict' }); }
    if (p === '/admin') return redirect('/admin/enquiries');
    if (p === '/admin/enquiries' && isGet) return view('Enquiries', enquiryPage(), 'enq');
    if (p === '/admin/enquiries.csv' && isGet) {
      const cols = ['ref', 'created_at', 'name', 'phone', 'email', 'residence', 'unit_id', 'unit_label', 'preferred_date', 'slot', 'visit', 'status', 'notes', 'consent_text', 'consent_at', 'source'];
      const { toCSV } = await import('./csv.js');
      const rows = [cols, ...db.prepare('SELECT * FROM enquiries ORDER BY id').all().map(E.asDict).map(d => cols.map(k => E.csvSafe(d[k])))];
      return res.status(200).set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="elenor-enquiries.csv"', ...sec }).send('﻿' + toCSV(rows));
    }
    const mm = p.match(/^\/admin\/enquiries\/(ELN-\d{6}-[A-Z0-9]{4})(\/delete)?$/);
    if (mm && m === 'POST') {
      const ref = mm[1], del = !!mm[2];
      const r = db.prepare('SELECT id FROM enquiries WHERE ref = ?').get(ref);
      if (!r) throw new HTTPError(404);
      let msg;
      if (del) {
        if (form.confirm !== 'yes') return view('Enquiries', enquiryPage('Tick the box beside Erase to confirm.', true), 'enq');
        db.prepare('DELETE FROM enquiries WHERE id = ?').run(r.id); msg = `${ref} erased.`;
      } else {
        const st = form.status || '';
        if (!E.STATES.includes(st)) throw new HTTPError(400);
        db.prepare('UPDATE enquiries SET status = ?, notes = ?, updated_at = ? WHERE id = ?').run(st, String(form.notes || '').slice(0, 500), iso(nowUtc()), r.id);
        msg = `${ref} saved.`;
      }
      return view('Enquiries', enquiryPage(msg), 'enq');
    }
    if (p === '/admin/inventory' && isGet) return view('Availability', inventoryPage(), 'inv');
    if (p === '/admin/inventory' && m === 'POST') {
      const items = Object.entries(form).filter(([k]) => k.startsWith('s:')).map(([k, v]) => [k.slice(2), { status: v, price: form['p:' + k.slice(2)] ?? '' }]);
      let ch;
      try { ch = I.parseChanges(items); }
      catch (e) { if (e instanceof I.InventoryError) return view('Availability', inventoryPage('Nothing was saved: ' + e.message, true), 'inv'); throw e; }
      const n = db.tx(c => I.apply(c, ch, user, 'admin page'));
      return view('Availability', inventoryPage(n ? `${n} unit${n === 1 ? '' : 's'} changed.` : 'No changes.'), 'inv');
    }
    if (p === '/admin/inventory/import' && m === 'POST') {
      const raw = files.file || Buffer.alloc(0);
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(raw); }
      catch { return view('Availability', inventoryPage('Nothing was imported: save the sheet as CSV (UTF-8).', true), 'inv'); }
      let ch;
      try { ch = I.parseCsv(text); }
      catch (e) { if (e instanceof I.InventoryError) return view('Availability', inventoryPage('Nothing was imported: ' + e.message, true), 'inv'); throw e; }
      const n = db.tx(c => I.apply(c, ch, user, 'CSV upload'));
      return view('Availability', inventoryPage(`Imported ${ch.size} rows; ${n} unit${n === 1 ? '' : 's'} changed.`), 'inv');
    }
    if (p === '/admin/inventory.csv' && isGet) {
      return res.status(200).set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="elenor-availability.csv"', ...sec }).send('﻿' + I.exportCsv(db));
    }
    if (p === '/admin/inventory/log' && isGet) return view('Changes', A.log(db.prepare('SELECT * FROM inventory_log ORDER BY id DESC LIMIT 500').all()), 'log');
    throw new HTTPError(404);
  }));

  // ---------- the React tour ----------
  if (tourDir) {
    app.use(express.static(tourDir, {
      index: 'index.html', dotfiles: 'ignore', etag: true, lastModified: false, redirect: false, fallthrough: true,
      setHeaders(res, file) {
        const rel = path.relative(tourDir, file).split(path.sep).join('/');
        // versioned media (assets/v11/…) and hashed code (app/…) never change under the same name
        res.set('Cache-Control', /^(assets\/v\d+|app)\//.test(rel) ? 'public, max-age=31536000, immutable' : 'no-cache');
        if (rel.endsWith('.webmanifest')) res.set('Content-Type', 'application/manifest+json');
      },
    }));
  }

  // ---------- errors ----------
  app.use((req, res, next) => next(new HTTPError(404)));
  app.use((err, req, res, next) => {   // eslint-disable-line no-unused-vars
    const isApi = req.path.startsWith('/api/');
    if (!(err instanceof HTTPError)) {
      if (err && (err.type === 'entity.too.large' || err.status === 413)) err = new HTTPError(413);
      else if (err && err.status === 400) err = new HTTPError(400);
      else if (err && err.status === 404) err = new HTTPError(404);
      else {
        console.error(`elenor-backend: unhandled error on ${req.method} ${req.path}`, err);
        return res.status(500).set(isApi ? { 'Content-Type': 'application/json', ...cors(req) } : { 'Content-Type': 'text/plain' })
          .send(isApi ? '{"ok": false, "error": "internal error"}' : 'Internal error');
      }
    }
    res.status(err.status).set(err.headers);
    if (isApi) return res.set({ 'Content-Type': 'application/json', ...cors(req) }).send(JSON.stringify(err.body != null ? err.body : { ok: false, error: (STATUS_TEXT[err.status] || 'error').toLowerCase() }));
    return res.set('Content-Type', 'text/plain; charset=utf-8').send(typeof err.body === 'string' ? err.body : STATUS_TEXT[err.status] || 'Error');
  });
  return app;
}

/** JSON with keys in order at every level (a stable body for the ETag, as the Python backend sent) */
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])]));
  return v;
}
