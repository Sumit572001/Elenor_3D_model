/* Telling the sales team: an email and/or a webhook (a CRM, a Google Apps Script, Zapier, …).

   An enquiry is stored before anything is sent, so a mail server or CRM that is down never loses a request: each channel is an
   outbox row, retried with back-off (1, 5, 15, 60 min, then every 3 h, for up to 2 days) right after each new request and by
   `npm run manage -- deliver` (run it from cron every few minutes). */
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { PROJECT, UNITS, has, label } from './units.js';
import { addMinutes, iso, istLabel, nowUtc } from './db.js';

const BACKOFF_MIN = [1, 5, 15, 60, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180];

export function enqueue(db, cfg, enquiryId) {
  const t = iso(nowUtc());
  for (const [ch, on] of [['email', cfg.emailEnabled], ['webhook', cfg.webhookEnabled]]) {
    if (on) db.prepare('INSERT INTO outbox (enquiry_id, channel, next_at) VALUES (?, ?, ?)').run(enquiryId, ch, t);
  }
}

export function payload(e) {
  const u = e.unit_id && has(UNITS, e.unit_id) ? UNITS[e.unit_id] : null;
  return {
    event: 'enquiry.created', reference: e.ref, created_at: e.created_at, project: PROJECT.name,
    source: e.source, name: e.name, phone: e.phone, email: e.email,
    residence: e.residence || (u ? u.configuration : ''),
    unit: u ? { id: e.unit_id, tower: u.tower, floor: u.floor, unit: u.unit, configuration: u.configuration, sqft_total_carpet: u.sqft, brochure_page: u.page } : null,
    preferred_date: e.preferred_date, preferred_time: e.slot, visit_type: e.visit,
    consent: { text: e.consent_text, at: e.consent_at }, page: e.page,
  };
}

async function sendEmail(cfg, e) {
  const p = payload(e), who = e.name;
  const what = p.unit ? p.unit.configuration + ' · ' + e.unit_id : e.residence || 'residence not chosen';
  const text = [
    'New private-tour request from the Nyati Elenor 3D tour.', '',
    'Reference:      ' + e.ref,
    'Received:       ' + istLabel(e.created_at),
    'Name:           ' + who,
    'Mobile:         ' + e.phone,
    'Email:          ' + (e.email || '-'),
    'Residence:      ' + (p.unit ? label(e.unit_id) : e.residence || 'Not sure yet'),
    'Preferred date: ' + (e.preferred_date || 'not given') + (e.slot ? ' (' + e.slot + ')' : ''),
    'Visit type:     ' + (e.visit || '-'),
    'Consent:        ' + e.consent_text, '',
    'Open the enquiry list: ' + (cfg.publicBase ? cfg.publicBase + '/admin/enquiries' : '/admin/enquiries on the tour server'),
  ].join('\n');
  const tx = nodemailer.createTransport({
    host: cfg.smtpHost, port: cfg.smtpPort, secure: cfg.smtpSecurity === 'ssl', requireTLS: cfg.smtpSecurity === 'starttls',
    ignoreTLS: cfg.smtpSecurity === 'none', auth: cfg.smtpUser ? { user: cfg.smtpUser, pass: cfg.smtpPassword } : undefined,
    connectionTimeout: 20000, greetingTimeout: 20000, socketTimeout: 20000,
  });
  try {
    await tx.sendMail({
      from: cfg.mailFrom, to: cfg.mailTo.join(', '), subject: `Elenor tour request ${e.ref} · ${who} · ${what}`, text,
      replyTo: e.email ? { name: who, address: e.email } : undefined,
    });
  } finally { tx.close(); }
}

async function sendWebhook(cfg, e) {
  const body = JSON.stringify(payload(e));
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'elenor-tour-backend/1', 'X-Elenor-Event': 'enquiry.created' };
  if (cfg.webhookSecret) h['X-Elenor-Signature'] = 'sha256=' + crypto.createHmac('sha256', cfg.webhookSecret).update(body).digest('hex');
  for (const [k, v] of Object.entries(cfg.webhookHeaders)) h[String(k)] = String(v);
  const r = await fetch(cfg.webhookUrl, { method: 'POST', headers: h, body, signal: AbortSignal.timeout(20000) });
  if (r.status < 200 || r.status >= 300) throw new Error(`webhook answered ${r.status}`);
}

let running = Promise.resolve();
/** send whatever is due; resolves { sent, failed }. Safe across processes: a row is claimed before it is sent. Calls within one
    process run one after another. */
export function deliverDue(db, cfg, limit = 50) {
  const run = running.then(() => deliverNow(db, cfg, limit));
  running = run.catch(() => {});
  return run;
}
async function deliverNow(db, cfg, limit) {
  let sent = 0, failed = 0;
  for (let i = 0; i < limit; i++) {
    const job = db.tx(c => {
      const r = c.prepare('SELECT o.id, o.channel, o.attempts, o.enquiry_id FROM outbox o WHERE o.done_at IS NULL AND o.next_at <= ? ORDER BY o.id LIMIT 1').get(iso(nowUtc()));
      if (!r) return null;
      // claim it for 10 minutes so another worker does not send it too
      c.prepare('UPDATE outbox SET next_at = ? WHERE id = ?').run(iso(addMinutes(nowUtc(), 10)), r.id);
      return { r, e: c.prepare('SELECT * FROM enquiries WHERE id = ?').get(r.enquiry_id) };
    });
    if (!job) break;
    const { r, e } = job;
    if (!e) continue;
    try { await (r.channel === 'email' ? sendEmail : sendWebhook)(cfg, e); }
    catch (err) {
      failed++;
      const n = r.attempts + 1, msg = String((err && err.message) || err).slice(0, 300);
      if (n >= BACKOFF_MIN.length) db.prepare('UPDATE outbox SET attempts = ?, last_error = ?, next_at = ?, done_at = ? WHERE id = ?').run(n, 'gave up: ' + msg, iso(nowUtc()), 'FAILED', r.id);
      else db.prepare('UPDATE outbox SET attempts = ?, last_error = ?, next_at = ? WHERE id = ?').run(n, msg, iso(addMinutes(nowUtc(), BACKOFF_MIN[n - 1])), r.id);
      continue;
    }
    sent++;
    db.prepare("UPDATE outbox SET attempts = attempts + 1, last_error = '', done_at = ? WHERE id = ?").run(iso(nowUtc()), r.id);
  }
  return { sent, failed };
}

/** after a new request: deliver now (NOTIFY_SYNC, for tests) or just after the answer has gone */
export async function deliverSoon(db, cfg) {
  if (cfg.notifySync) { await deliverDue(db, cfg); return; }
  setImmediate(() => deliverDue(db, cfg).catch(err => console.error('elenor-backend: delivery run failed', err)));
}
