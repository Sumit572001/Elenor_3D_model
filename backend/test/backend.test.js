// npm test   (node:test; a local SMTP sink and webhook receiver stand in for the mail server and the CRM)
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/security.js';
import { normalisePhone } from '../src/enquiries.js';

const PASSWORD = 'correct horse battery staple';
const PW_HASH = await hashPassword(PASSWORD, 1000);
const day = n => { const d = new Date(Date.now() + 5.5 * 3600e3); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// ---------- a tiny SMTP sink and webhook receiver ----------
function smtpSink() {
  const messages = [];
  const srv = net.createServer(sock => {
    let data = null, rcpt = [], buf = '';
    const w = s => sock.write(s + '\r\n');
    w('220 sink');
    sock.on('data', chunk => {
      buf += chunk.toString('utf8');
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (data) { if (line === '.') { messages.push({ rcpt, data: data.join('\r\n') }); data = null; rcpt = []; w('250 ok'); } else data.push(line); continue; }
        const u = line.toUpperCase();
        if (u.startsWith('EHLO') || u.startsWith('HELO')) w('250 sink');
        else if (u.startsWith('RCPT')) { rcpt.push(line); w('250 ok'); }
        else if (u === 'DATA') { data = []; w('354 go'); }
        else if (u === 'QUIT') { w('221 bye'); sock.end(); }
        else w('250 ok');
      }
    });
    sock.on('error', () => {});
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, messages, port: srv.address().port })));
}
function hook() {
  const got = []; const st = { answer: 200 };
  const srv = http.createServer((req, res) => { const b = []; req.on('data', c => b.push(c)); req.on('end', () => { got.push([req.headers, Buffer.concat(b)]); res.writeHead(st.answer).end(); }); });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, got, st, port: srv.address().port })));
}

/** the text of a message as the reader sees it (quoted-printable undone) */
const qp = s => Buffer.from(s.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, x) => String.fromCharCode(parseInt(x, 16))), 'latin1').toString('utf8');

// ---------- a client that keeps cookies and sends paths as written ----------
class Client {
  constructor(port) { this.port = port; this.cookies = {}; }
  req(method, p, body, ctype, headers = {}, ip = '203.0.113.5') {
    if (body && typeof body === 'object' && !Buffer.isBuffer(body)) { body = JSON.stringify(body); ctype = ctype || 'application/json'; }
    body = body == null ? Buffer.alloc(0) : Buffer.from(body);
    const h = { ...headers, 'Content-Length': body.length, 'X-Forwarded-For': ip };
    if (ctype) h['Content-Type'] = ctype;
    const ck = Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; '); if (ck) h.Cookie = ck;
    return new Promise((resolve, reject) => {
      const r = http.request({ host: '127.0.0.1', port: this.port, method, path: p, headers: h }, res => {
        const b = []; res.on('data', c => b.push(c)); res.on('end', () => {
          const buf = Buffer.concat(b), sc = res.headers['set-cookie'] || [];
          for (const v of sc) { const [nv] = v.split(';'), i = nv.indexOf('='), k = nv.slice(0, i); if (v.includes('Max-Age=0')) delete this.cookies[k]; else this.cookies[k] = nv.slice(i + 1); }
          let json = null; if (buf.length && (res.headers['content-type'] || '').includes('json')) { try { json = JSON.parse(buf); } catch { json = null; } }
          resolve({ status: res.statusCode, h: res.headers, body: buf.toString('utf8'), raw: buf, json });
        });
      });
      r.on('error', reject); r.end(body);
    });
  }
  async login() {
    const r = await this.req('POST', '/admin/login', 'user=sales&password=' + PASSWORD.replace(/ /g, '+'), 'application/x-www-form-urlencoded');
    assert.equal(r.status, 303, r.body); return this.csrf();
  }
  async csrf() { const r = await this.req('GET', '/admin/inventory'); return r.body.match(/name="csrf" value="([^"]+)"/)[1]; }
}

const good = (kw = {}) => ({ name: 'Asha Kulkarni', phone: '98765 43210', email: 'asha@example.com', residence: '4.5 BHK · Tower A · 12th floor · Unit 04', unit_id: 'A-12-04',
  date: day(3), slot: 'Evening', visit: 'Site visit', consent: 'yes', website: '', t: 9000, tower: 'Z', project: 'something else', ...kw });

let ctx;
async function setup(envExtra = {}, drop = []) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elenor-'));
  const smtp = await smtpSink(), hk = await hook();
  const tour = path.join(tmp, 'tour'); fs.mkdirSync(path.join(tour, 'assets', 'v11'), { recursive: true }); fs.mkdirSync(path.join(tour, 'app'));
  fs.writeFileSync(path.join(tour, 'index.html'), '<!doctype html><title>tour</title>'); fs.writeFileSync(path.join(tour, 'assets/v11/a.bin'), Buffer.from([0, 1]));
  fs.writeFileSync(path.join(tour, 'app/index-abc.js'), 'x'); fs.writeFileSync(path.join(tmp, 'secret.txt'), 'outside');
  const env = { SECRET_KEY: 'k'.repeat(40), ELENOR_DB: path.join(tmp, 'db', 'e.db'), ADMIN_USER: 'sales', ADMIN_PASSWORD_HASH: PW_HASH, COOKIE_SECURE: '0', TRUST_PROXY: '1',
    SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtp.port), SMTP_SECURITY: 'none', MAIL_FROM: 'tour@example.com', MAIL_TO: 'sales@example.com,rm@example.com',
    WEBHOOK_URL: `http://127.0.0.1:${hk.port}/hook`, WEBHOOK_SECRET: 'whsec', WEBHOOK_HEADERS: '{"X-Api-Key": "crm-key"}', NOTIFY_SYNC: '1',
    INVENTORY_API_KEY: 'i'.repeat(30), TOUR_DIR: tour, ...envExtra };
  for (const k of drop) delete env[k];
  const app = createApp(env), server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  return { tmp, smtp, hk, app, db: app.locals.db, server, c: new Client(server.address().port) };
}
async function teardown(x) {
  await new Promise(r => x.server.close(r)); x.server.closeAllConnections?.(); x.db.close();
  x.smtp.srv.close(); x.hk.srv.close(); fs.rmSync(x.tmp, { recursive: true, force: true });
}

describe('enquiries', () => {
  beforeEach(async () => { ctx = await setup(); });
  afterEach(async () => { await teardown(ctx); });

  test('a valid request is stored and sent', async () => {
    const r = await ctx.c.req('POST', '/api/enquiries', good(), null, { Origin: 'https://tour.example.com' });
    assert.equal(r.status, 201, r.body);
    const ref = r.json.reference;
    assert.match(ref, /^ELN-\d{6}-[A-Z0-9]{4}$/);
    assert.equal(r.h['access-control-allow-origin'], '*');
    const e = ctx.db.prepare('SELECT * FROM enquiries').get();
    assert.equal(e.phone, '+919876543210'); assert.equal(e.unit_id, 'A-12-04'); assert.equal(e.residence, '4.5 BHK'); assert.equal(e.status, 'new');
    assert.ok(e.consent_text.includes('Nyati Group')); assert.ok(!e.ip_hash.includes('203.0.113.5'));
    assert.deepEqual(ctx.db.prepare('SELECT done_at FROM outbox').all().map(o => o.done_at != null), [true, true]);
    assert.equal(ctx.smtp.messages.length, 1);
    const m = ctx.smtp.messages[0].data, text = qp(m);
    assert.ok(/Subject: .*ELN-/.test(m) && m.includes(ref));
    assert.ok(text.includes('Tower A · Floor 12 · Unit 04 · 4.5 BHK'), text);
    assert.ok(text.includes('Mobile:         +919876543210'));
    assert.match(m, /Reply-To: Asha Kulkarni <asha@example\.com>/);
    assert.equal(ctx.smtp.messages[0].rcpt.length, 2);
    const [hdr, body] = ctx.hk.got[0];
    assert.equal(hdr['x-elenor-signature'], 'sha256=' + crypto.createHmac('sha256', 'whsec').update(body).digest('hex'));
    assert.equal(hdr['x-api-key'], 'crm-key');
    const p = JSON.parse(body);
    assert.deepEqual([p.reference, p.unit.tower, p.unit.floor, p.unit.configuration], [ref, 'A', 12, '4.5 BHK']);
    assert.equal(p.phone, '+919876543210');
  });

  test('text/plain and form-encoded bodies are accepted', async () => {
    assert.equal((await ctx.c.req('POST', '/api/enquiries', JSON.stringify(good()), 'text/plain;charset=UTF-8')).status, 201);
    const r = await ctx.c.req('POST', '/api/enquiries', new URLSearchParams(Object.entries(good({ phone: '9123456789' })).map(([k, v]) => [k, String(v)])).toString(), 'application/x-www-form-urlencoded', {}, '198.51.100.9');
    assert.equal(r.status, 201, r.body);
  });

  test('field errors', async () => {
    let r = await ctx.c.req('POST', '/api/enquiries', good({ name: 'x', phone: '12345', email: 'nope', consent: '', date: day(-2) }));
    assert.equal(r.status, 422);
    assert.deepEqual(new Set(Object.keys(r.json.fields)), new Set(['name', 'phone', 'email', 'consent', 'date']));
    r = await ctx.c.req('POST', '/api/enquiries', good({ name: 'Visit http://spam.example' }));
    assert.deepEqual(r.json.fields, { name: 'Please enter your name' });
    assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n, 0);
  });

  test('phone forms', () => {
    for (const [raw, want] of [['9876543210', '+919876543210'], ['+91 98765-43210', '+919876543210'], ['09876543210', '+919876543210'], ['919876543210', '+919876543210'],
      ['+44 20 7946 0958', '+442079460958'], ['12345', null], ['+91', null], ['5876543210', null]]) assert.equal(normalisePhone(raw), want, raw);
  });

  test('an unknown unit is dropped, not rejected', async () => {
    assert.equal((await ctx.c.req('POST', '/api/enquiries', good({ unit_id: 'Z-99-09' }))).status, 201);
    assert.equal(ctx.db.prepare('SELECT unit_id FROM enquiries').get().unit_id, '');
  });

  test('a duplicate gets the same reference', async () => {
    const a = (await ctx.c.req('POST', '/api/enquiries', good())).json.reference;
    const b = await ctx.c.req('POST', '/api/enquiries', good());
    assert.deepEqual([b.status, b.json.reference, b.json.duplicate], [200, a, true]);
    assert.equal(ctx.smtp.messages.length, 1);
  });

  test('bots are held, not sent', async () => {
    assert.equal((await ctx.c.req('POST', '/api/enquiries', good({ website: 'http://x' }))).status, 201);
    assert.equal((await ctx.c.req('POST', '/api/enquiries', good({ t: 300, phone: '9000000001' }))).status, 201);
    assert.deepEqual(ctx.db.prepare('SELECT status FROM enquiries').all().map(x => x.status), ['spam', 'spam']);
    assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 0);
    assert.deepEqual(ctx.smtp.messages, []);
  });

  test('throttle', async () => {
    for (let i = 0; i < 5; i++) assert.equal((await ctx.c.req('POST', '/api/enquiries', good({ phone: '90000000' + String(i).padStart(2, '0') }))).status, 201);
    const r = await ctx.c.req('POST', '/api/enquiries', good({ phone: '9000000099' }));
    assert.equal(r.status, 429); assert.equal(r.h['retry-after'], '600');
    assert.equal((await ctx.c.req('POST', '/api/enquiries', good({ phone: '9000000098' }), null, {}, '192.0.2.77')).status, 201);
  });

  test('preflight and limits', async () => {
    const r = await ctx.c.req('OPTIONS', '/api/enquiries', null, null, { Origin: 'null', 'Access-Control-Request-Method': 'POST' });
    assert.equal(r.status, 204); assert.ok(r.h['access-control-allow-methods'].includes('POST'));
    assert.equal((await ctx.c.req('POST', '/api/enquiries', 'x'.repeat(20000), 'application/json')).status, 413);
    assert.equal((await ctx.c.req('POST', '/api/enquiries', '{bad', 'application/json')).status, 400);
    assert.equal((await ctx.c.req('POST', '/api/enquiries', 'a', 'application/xml')).status, 415);
    assert.equal((await ctx.c.req('GET', '/api/enquiries')).status, 405);
  });

  test('delivery retries when the CRM is down', async () => {
    ctx.hk.st.answer = 500;
    await ctx.c.req('POST', '/api/enquiries', good());
    const o = Object.fromEntries(ctx.db.prepare('SELECT * FROM outbox').all().map(r => [r.channel, r]));
    assert.notEqual(o.email.done_at, null); assert.equal(o.webhook.done_at, null);
    assert.equal(o.webhook.attempts, 1); assert.ok(o.webhook.last_error.includes('500'));
    assert.equal((await ctx.c.req('GET', '/api/health')).json.deliveries_pending, 1);
  });
});

describe('narrowed origins', () => {
  test('only listed sites may send requests', async () => {
    const x = await setup({ CORS_ORIGINS: 'https://tour.example.com,null' });
    try {
      assert.equal((await x.c.req('POST', '/api/enquiries', good(), null, { Origin: 'https://evil.example' })).status, 403);
      const r = await x.c.req('POST', '/api/enquiries', good(), null, { Origin: 'null' });
      assert.deepEqual([r.status, r.h['access-control-allow-origin']], [201, 'null']);
    } finally { await teardown(x); }
  });
});

describe('inventory', () => {
  beforeEach(async () => { ctx = await setup(); });
  afterEach(async () => { await teardown(ctx); });
  const key = { Authorization: 'Bearer ' + 'i'.repeat(30) };

  test('an empty feed claims nothing', async () => {
    const r = await ctx.c.req('GET', '/api/inventory');
    assert.equal(r.status, 200); assert.deepEqual(r.json, { project: 'elenor', updated: null, units: {} });
  });

  test('updates through the API', async () => {
    const r = await ctx.c.req('PUT', '/api/inventory', { units: { 'A-12-04': { status: 'available', price: '3,25,00,000' }, 'B-30-01': { status: 'Sold' } } }, null, key);
    assert.deepEqual([r.status, r.json.changed], [200, 2], r.body);
    const f = await ctx.c.req('GET', '/api/inventory');
    assert.deepEqual(f.json.units, { 'A-12-04': { status: 'available', price: 32500000 }, 'B-30-01': { status: 'sold' } });
    assert.match(f.json.updated, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    assert.equal((await ctx.c.req('GET', '/api/inventory', null, null, { 'If-None-Match': f.h.etag })).status, 304);
    await ctx.c.req('PUT', '/api/inventory', { units: { 'A-12-04': { status: 'reserved' } } }, null, key);   // status only keeps the price
    assert.deepEqual((await ctx.c.req('GET', '/api/inventory')).json.units['A-12-04'], { status: 'reserved', price: 32500000 });
    await ctx.c.req('PUT', '/api/inventory', { units: { 'A-12-04': { status: '' } } }, null, key);         // clearing the status clears both
    assert.ok(!('A-12-04' in (await ctx.c.req('GET', '/api/inventory')).json.units));
    assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM inventory_log').get().n, 4);
  });

  test('bad input is rejected and nothing changes', async () => {
    const r = await ctx.c.req('PUT', '/api/inventory', { units: { 'A-12-04': { status: 'available' }, 'A-99-01': { status: 'sold' }, 'B-D-01': { status: 'sold' },
      'A-3-01': { status: 'gone' }, 'A-4-01': { price: 5 }, 'A-5-01': { status: 'sold', price: -3 } } }, null, key);
    assert.equal(r.status, 422); assert.equal(r.json.problems.length, 5);
    assert.deepEqual((await ctx.c.req('GET', '/api/inventory')).json.units, {});
    assert.equal((await ctx.c.req('PUT', '/api/inventory', { units: {} }, null, { Authorization: 'Bearer wrong' })).status, 401);
    assert.equal((await ctx.c.req('PUT', '/api/inventory', { units: {} })).status, 401);
  });
});

describe('inventory API switched off', () => {
  test('without INVENTORY_API_KEY the API refuses updates', async () => {
    const x = await setup({}, ['INVENTORY_API_KEY']);
    try { assert.equal((await x.c.req('PUT', '/api/inventory', { units: {} }, null, { Authorization: 'Bearer x' })).status, 403); }
    finally { await teardown(x); }
  });
});

describe('admin', () => {
  beforeEach(async () => { ctx = await setup(); });
  afterEach(async () => { await teardown(ctx); });

  test('sign-in is required', async () => {
    let r = await ctx.c.req('GET', '/admin/enquiries');
    assert.deepEqual([r.status, r.h.location], [303, '/admin/login']);
    assert.equal((await ctx.c.req('POST', '/admin/inventory', 'csrf=x', 'application/x-www-form-urlencoded')).status, 403);
    assert.equal((await ctx.c.req('POST', '/admin/login', 'user=sales&password=wrong', 'application/x-www-form-urlencoded')).status, 401);
    r = await ctx.c.req('GET', '/admin/login');
    assert.ok(r.h['content-security-policy'].includes("frame-ancestors 'none'")); assert.equal(r.h['x-frame-options'], 'DENY');
  });

  test('sign-in attempts are throttled', async () => {
    for (let i = 0; i < 8; i++) await ctx.c.req('POST', '/admin/login', 'user=sales&password=wrong', 'application/x-www-form-urlencoded');
    assert.equal((await ctx.c.req('POST', '/admin/login', 'user=sales&password=' + PASSWORD.replace(/ /g, '+'), 'application/x-www-form-urlencoded')).status, 429);
  });

  test('availability page, CSV export and import', async () => {
    const csrf = await ctx.c.login();
    assert.equal((await ctx.c.req('POST', '/admin/inventory', 's:A-12-04=sold&p:A-12-04=&csrf=bad', 'application/x-www-form-urlencoded')).status, 403);
    let r = await ctx.c.req('POST', '/admin/inventory', 's:A-12-04=available&p:A-12-04=32500000&s:A-12-03=&p:A-12-03=&csrf=' + csrf, 'application/x-www-form-urlencoded');
    assert.ok(r.body.includes('1 unit changed'), r.body.slice(0, 2000));
    assert.deepEqual((await ctx.c.req('GET', '/api/inventory')).json.units, { 'A-12-04': { status: 'available', price: 32500000 } });
    r = await ctx.c.req('POST', '/admin/inventory', 's:A-12-04=sold&p:A-12-04=abc&csrf=' + csrf, 'application/x-www-form-urlencoded');
    assert.ok(r.body.includes('Nothing was saved'));
    const csv = (await ctx.c.req('GET', '/admin/inventory.csv')).body.replace(/^\uFEFF/, '');
    assert.ok(csv.startsWith('unit_id,status,price,tower'));
    assert.equal(csv.split('\n').length - 1, 247);                        // header + the 246 units the brochure shows
    const edited = csv.replace('A-12-03,,', 'A-12-03,reserved,').replace('A-12-04,available,32500000', 'A-12-04,sold,32500000');
    const b = '----x';
    const mp = `--${b}\r\nContent-Disposition: form-data; name="csrf"\r\n\r\n${csrf}\r\n--${b}\r\nContent-Disposition: form-data; name="file"; filename="a.csv"\r\nContent-Type: text/csv\r\n\r\n${edited}\r\n--${b}--\r\n`;
    r = await ctx.c.req('POST', '/admin/inventory/import', mp, 'multipart/form-data; boundary=' + b);
    assert.ok(r.body.includes('246 rows; 2 units changed'), r.body.slice(0, 3000));
    assert.deepEqual((await ctx.c.req('GET', '/api/inventory')).json.units, { 'A-12-04': { status: 'sold', price: 32500000 }, 'A-12-03': { status: 'reserved' } });
    const log = (await ctx.c.req('GET', '/admin/inventory/log')).body;
    assert.ok(log.includes('CSV upload')); assert.ok(log.includes('admin page'));
  });

  test('enquiry list: follow-up, export and erase', async () => {
    const ref = (await ctx.c.req('POST', '/api/enquiries', good({ name: '=HYPERLINK("x")' }))).json.reference;
    const csrf = await ctx.c.login();
    const page = (await ctx.c.req('GET', '/admin/enquiries')).body;
    assert.ok(page.includes(ref)); assert.ok(page.includes('email: <span class="ok">sent'));
    let r = await ctx.c.req('POST', '/admin/enquiries/' + ref, 'status=contacted&notes=called+back&csrf=' + csrf, 'application/x-www-form-urlencoded');
    assert.ok(r.body.includes(ref + ' saved'));
    const csv = (await ctx.c.req('GET', '/admin/enquiries.csv')).body;
    assert.ok(csv.includes("'=HYPERLINK"));   // written as text, not run as a formula
    assert.ok(csv.includes('contacted'));
    r = await ctx.c.req('POST', `/admin/enquiries/${ref}/delete`, 'csrf=' + csrf, 'application/x-www-form-urlencoded');
    assert.ok(r.body.includes('Tick the box'));
    r = await ctx.c.req('POST', `/admin/enquiries/${ref}/delete`, 'confirm=yes&csrf=' + csrf, 'application/x-www-form-urlencoded');
    assert.ok(r.body.includes('erased'));
    assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n, 0);
    assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 0);
  });

  test('sign out', async () => {
    const csrf = await ctx.c.login();
    await ctx.c.req('POST', '/admin/logout', 'csrf=' + csrf, 'application/x-www-form-urlencoded');
    assert.equal((await ctx.c.req('GET', '/admin/enquiries')).status, 303);
  });
});

describe('the tour', () => {
  beforeEach(async () => { ctx = await setup(); });
  afterEach(async () => { await teardown(ctx); });
  test('static files, caching and config.js', async () => {
    const r = await ctx.c.req('GET', '/');
    assert.deepEqual([r.status, r.h['cache-control']], [200, 'no-cache']);
    assert.equal((await ctx.c.req('GET', '/assets/v11/a.bin')).h['cache-control'], 'public, max-age=31536000, immutable');
    assert.equal((await ctx.c.req('GET', '/app/index-abc.js')).h['cache-control'], 'public, max-age=31536000, immutable');
    assert.ok((await ctx.c.req('GET', '/config.js')).body.includes('"booking":"/api/enquiries"'));
    for (const bad of ['/../secret.txt', '/assets/../../secret.txt', '/%2e%2e/secret.txt', '/nothing.html']) assert.equal((await ctx.c.req('GET', bad)).status, 404, bad);
  });
});

describe('units', () => {
  test('units.json matches the tour inventory', () => {
    const here = path.dirname(new URL(import.meta.url).pathname), src = path.join(here, '../../frontend/src/engine/legacy/inventory.js');
    if (!fs.existsSync(src)) return;   // backend shipped on its own
    const live = JSON.parse(execFileSync(process.execPath, [path.join(here, '../tools/units.js'), src]).toString());
    assert.deepEqual(live, JSON.parse(fs.readFileSync(path.join(here, '../src/units.json'), 'utf8')));
  });
});

after(() => setTimeout(() => process.exit(0), 50).unref());
