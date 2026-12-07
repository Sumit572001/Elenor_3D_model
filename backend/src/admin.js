/* The sales team's pages: enquiries and availability. Plain server-rendered HTML, no scripts (a strict CSP allows none). */
import { STATES } from './enquiries.js';
import { STATUSES, label, ordered } from './units.js';
import { istLabel } from './db.js';

export const h = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const fmtInt = n => Number(n).toLocaleString('en-US');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

const CSS = `
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1d2420;background:#f4f2ee}
header{display:flex;gap:18px;align-items:center;flex-wrap:wrap;padding:12px 22px;background:#34422F;color:#f2efe6}header b{font-weight:600;letter-spacing:.02em}
header nav{display:flex;gap:4px;margin-left:12px}header a{color:#f2efe6;text-decoration:none;padding:6px 10px;border-radius:6px}
header a.on,header a:hover{background:rgba(255,255,255,.14)}header form{margin-left:auto}
main{padding:20px 22px 60px;max-width:1500px}h1{font-size:20px;margin:0 0 4px}p.sub{margin:0 0 16px;color:#5b625c}
.scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{border-collapse:collapse;width:100%;background:#fff;border:1px solid #ddd8cf}th,td{padding:7px 9px;border-bottom:1px solid #ebe7df;text-align:left;vertical-align:top}
th{background:#faf8f4;font-weight:600;font-size:12px;color:#4a514b;text-transform:uppercase;letter-spacing:.04em;position:sticky;top:0}
td.n{white-space:nowrap}.muted{color:#7b817c;font-size:12px}.ok{color:#2f6b3a}.warn{color:#9a5b00}.bad{color:#a32c22}
button,.btn{font:inherit;padding:6px 12px;border:1px solid #34422F;background:#34422F;color:#fff;border-radius:6px;cursor:pointer;text-decoration:none;display:inline-block}
button.light,.btn.light{background:#fff;color:#34422F}button.danger{background:#a32c22;border-color:#a32c22}
input,select,textarea{font:inherit;padding:5px 7px;border:1px solid #c9c3b8;border-radius:5px;background:#fff}
.bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 14px}.flash{padding:10px 14px;border-radius:7px;margin:0 0 14px;background:#e7f0e4;border:1px solid #b9d2b2}
.flash.err{background:#fbe9e7;border-color:#e6b4ad}.grid td{padding:5px 6px}.grid select{width:124px}.grid input{width:112px}
.st-available{background:#e5f1e1}.st-reserved{background:#fbf1d9}.st-sold{background:#f6e2df}.st-hold{background:#e6e9f2}
.login{max-width:360px;margin:12vh auto;background:#fff;padding:26px;border:1px solid #ddd8cf;border-radius:10px}.login label{display:block;margin:12px 0 4px}
.who{color:#cfd6c8;margin-right:10px;font-size:12px}.login input{width:100%}.login button{margin-top:16px;width:100%}form.inline{display:inline}td form{margin:0}
@media (max-width:700px){main{padding:14px 12px 40px}header{padding:10px 12px}header nav{margin-left:0}}
`;

export function page(title, body, nonce, user = null, csrf = '', active = '') {
  let nav = '';
  if (user) {
    nav = `<nav><a href="/admin/enquiries" class="${active === 'enq' ? 'on' : ''}">Enquiries</a><a href="/admin/inventory" class="${active === 'inv' ? 'on' : ''}">Availability</a>`
      + `<a href="/admin/inventory/log" class="${active === 'log' ? 'on' : ''}">Changes</a></nav>`
      + `<form method="post" action="/admin/logout"><input type="hidden" name="csrf" value="${h(csrf)}"><span class="who">${h(user)}</span><button class="light">Sign out</button></form>`;
  }
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + `<meta name="robots" content="noindex"><title>${h(title)} · Nyati Elenor tour</title><style nonce="${nonce}">${CSS}</style></head><body>`
    + `<header><b>Nyati Elenor · tour enquiries &amp; availability</b>${nav}</header><main>${body}</main></body></html>`;
}

export function login(nonce, error = '') {
  return page('Sign in', '<form class="login" method="post" action="/admin/login"><h1>Sign in</h1>'
    + (error ? `<div class="flash err">${h(error)}</div>` : '')
    + '<label for="u">User</label><input id="u" name="user" autocomplete="username" required>'
    + '<label for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" required>'
    + '<button>Sign in</button></form>', nonce);
}

const flash = (msg, err = false) => (msg ? `<div class="flash${err ? ' err' : ''}">${h(msg)}</div>` : '');

export function enquiries(rows, deliveries, status, counts, csrf, msg = '', err = false, channels = []) {
  const opts = ['all', ...STATES].map(s => `<a class="btn${status === s ? '' : ' light'}" href="/admin/enquiries${s === 'all' ? '' : '?status=' + s.replace(/ /g, '+')}">${h(cap(s))} (${counts[s] || 0})</a>`).join('');
  const chan = channels.length ? 'New requests are sent to: ' + channels.join(', ') + '.' : 'No email or webhook is configured: requests are only kept here.';
  const out = [`<h1>Private-tour requests</h1><p class="sub">${h(chan)} Newest first. Times are IST.</p>`, flash(msg, err),
    `<div class="bar">${opts}<a class="btn light" href="/admin/enquiries.csv">Download all as CSV</a></div>`];
  if (!rows.length) { out.push('<p class="muted">No requests here yet.</p>'); return out.join(''); }
  out.push('<div class="scroll"><table><tr><th>Reference</th><th>Received</th><th>Visitor</th><th>Residence</th><th>Preferred visit</th><th>Sent to the team</th><th>Follow-up</th></tr>');
  for (const r of rows) {
    const d = deliveries[r.id] || [];
    const dl = d.map(x => {
      const ok = x.done_at && x.done_at !== 'FAILED', bad = x.done_at === 'FAILED';
      const txt = ok ? 'sent' : bad ? 'failed: ' + h(x.last_error.slice(0, 80)) : x.attempts ? `retrying (${h(x.last_error.slice(0, 80))})` : 'queued';
      return `${h(x.channel)}: <span class="${ok ? 'ok' : bad ? 'bad' : 'warn'}">${txt}</span>`;
    }).join('<br>') || '<span class="muted">-</span>';
    const st = STATES.map(s => `<option${s === r.status ? ' selected' : ''}>${h(s)}</option>`).join('');
    out.push(`<tr><td class="n"><b>${h(r.ref)}</b></td><td class="n">${h(istLabel(r.created_at))}</td><td>${h(r.name)}<br><a href="tel:${h(r.phone)}">${h(r.phone)}</a>`
      + (r.email ? `<br><a href="mailto:${h(r.email)}">${h(r.email)}</a>` : '')
      + `</td><td>${h(r.unit_label || r.residence || 'Not sure yet')}</td><td>${h(r.preferred_date || 'Any date')}${r.slot ? ' · ' + h(r.slot) : ''}<br><span class="muted">${h(r.visit)}</span></td>`
      + `<td class="n">${dl}</td>`
      + `<td><form method="post" action="/admin/enquiries/${h(r.ref)}"><input type="hidden" name="csrf" value="${h(csrf)}">`
      + `<select name="status">${st}</select> <input name="notes" value="${h(r.notes)}" placeholder="Notes" maxlength="500"> <button class="light">Save</button></form>`
      + `<form method="post" action="/admin/enquiries/${h(r.ref)}/delete" class="inline"><input type="hidden" name="csrf" value="${h(csrf)}">`
      + '<label class="muted"><input type="checkbox" name="confirm" value="yes"> erase this person\'s request</label> '
      + '<button class="danger">Erase</button></form></td></tr>');
  }
  out.push('</table></div>');
  return out.join('');
}

export function inventory(cur, updated, csrf, msg = '', err = false, apiOn = false) {
  const out = ['<h1>Availability and prices</h1><p class="sub">What visitors see in the tour\'s Residences panel. Leave a unit empty to show '
    + '"Availability on request"; a price is optional and needs a status. ',
    updated ? `Last change: ${h(istLabel(updated))}.` : 'Nothing has been set yet, so every unit shows "Availability on request".',
    '</p>', flash(msg, err),
    '<div class="bar"><a class="btn light" href="/admin/inventory.csv">Download as CSV</a>'
    + '<form method="post" action="/admin/inventory/import" enctype="multipart/form-data" class="inline">'
    + `<input type="hidden" name="csrf" value="${h(csrf)}"><input type="file" name="file" accept=".csv,text/csv" required> `
    + `<button class="light">Upload CSV</button></form><span class="muted">CSV columns: unit_id, status, price (the downloaded file can be edited and uploaded back).${apiOn ? ' Systems can also update it through PUT /api/inventory.' : ''}</span></div>`,
    `<form method="post" action="/admin/inventory"><input type="hidden" name="csrf" value="${h(csrf)}">`];
  const byTower = new Map();
  for (const u of ordered()) {
    if (!byTower.has(u.tower)) byTower.set(u.tower, new Map());
    const fl = byTower.get(u.tower); if (!fl.has(u.floor)) fl.set(u.floor, {});
    fl.get(u.floor)[u.unit] = u;
  }
  for (const [t, floors] of byTower) {
    out.push(`<h2>Tower ${h(t)}</h2><div class="scroll"><table class="grid"><tr><th>Floor</th>${['01', '02', '03', '04'].map(p => `<th>Unit ${p}</th>`).join('')}</tr>`);
    for (const [f, us] of floors) {
      const cells = ['01', '02', '03', '04'].map(p => {
        const u = us[p];
        if (!u) return '<td></td>';
        if (!u.shown) return '<td class="muted">not in the brochure</td>';
        const r = cur[u.id] || {}, s = r.status || '';
        const sel = '<option value="">on request</option>' + Object.entries(STATUSES).map(([k, v]) => `<option value="${k}"${k === s ? ' selected' : ''}>${h(v)}</option>`).join('');
        return `<td class="${s ? 'st-' + s : ''}"><div class="muted">${h(u.configuration)} · ${fmtInt(u.sqft)} sq.ft.</div><select name="s:${h(u.id)}" aria-label="Status of ${h(u.id)}">${sel}</select> `
          + `<input name="p:${h(u.id)}" value="${r.price || ''}" inputmode="numeric" placeholder="price ₹" aria-label="Price of ${h(u.id)}"></td>`;
      }).join('');
      out.push(`<tr><td class="n"><b>${h(f === 'Duplex level' ? 'Duplex level' : 'Floor ' + f)}</b></td>${cells}</tr>`);
    }
    out.push('</table></div>');
  }
  out.push('<p><button>Save changes</button> <span class="muted">Only units you changed are recorded.</span></p></form>');
  return out.join('');
}

export function log(rows) {
  const head = '<h1>Availability changes</h1><p class="sub">Latest 500 changes, newest first. Times are IST.</p>';
  if (!rows.length) return head + '<p class="muted">No changes yet.</p>';
  const out = [head, '<div class="scroll"><table><tr><th>When</th><th>Unit</th><th>Status</th><th>Price (₹)</th><th>By</th><th>How</th></tr>'];
  for (const r of rows) {
    out.push(`<tr><td class="n">${h(istLabel(r.at))}</td><td>${h(label(r.unit_id))}</td><td>${h(r.old_status || 'on request')} → ${h(r.new_status || 'on request')}</td>`
      + `<td>${h(r.old_price ? fmtInt(r.old_price) : '-')} → ${h(r.new_price ? fmtInt(r.new_price) : '-')}</td><td>${h(r.by)}</td><td>${h(r.via)}</td></tr>`);
  }
  out.push('</table></div>');
  return out.join('');
}
