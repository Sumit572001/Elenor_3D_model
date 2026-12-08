'use strict';
/* =====================================================================
   RESIDENCE EXPLORER · the brochure's residences, inside the introduction:
   master layout → tower → floor → floor plan with availability → residence → its 3D tour → enquiry.
   One state object (RES) drives the panel, the 3D highlight, the URL and the enquiry form; all unit facts come from INV.
   ===================================================================== */
const RES = { open: false, step: 'tower', tower: null, floor: null, unit: null, hoverT: null, hoverF: null, hoverU: null, filter: 'all',
  prevView: VIEW_IDX('front'), tags: {}, tip: null, sheetMin: false, imgState: {}, off: [0, 0], offNow: [0, 0],
  list: false, cutY: null, cutYT: null, cutT: null, cutQ: new Float32Array(16),
  pHidden: true, pIn: false, rn: 0 };   // pHidden / pIn: the list panel's presence and its slide-in (React: ResPanel)   // list: the brochure list/plan panel (optional); cut*: the tower opened above the chosen floor
const CFG_ORDER = ['3 BHK', '3.5 BHK', '4 BHK', '4.5 BHK', '4.5 BHK Grand', '5.5 BHK', '4.5 BHK Duplex', '6.5 BHK Duplex'];
const cfgShort = c => !c ? '–' : c.replace(' BHK Duplex', 'D').replace(' BHK Grand', 'G').replace(' BHK', '');
const floorY = f => f === 'D' ? [STACK.FL0 + STACK.levels * STACK.FH, STACK.FL0 + (STACK.levels + STACK.dupLevels) * STACK.FH] : [STACK.FL0 + (f - 1) * STACK.FH, STACK.FL0 + f * STACK.FH];
const floorAlt = f => floorY(f)[0];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmtUpdated = s => { // the feed's ISO time ('2026-11-22T04:30:00Z') in India time; anything else is shown as given
  if (!/^\d{4}-\d\d-\d\dT/.test(s)) return s; const d = new Date(s); if (isNaN(d)) return s;
  try { return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) + ' IST'; } catch (err) { return s; } };
const unitTitle = u => `Unit ${u.pos} · ${ord(u.floor)} · Tower ${u.tower}`;
function statusTxt(u) {
  if (u.missing) return 'Not shown in the brochure';
  if (!u.status) return 'Availability on request';
  return STATUS[u.status] + (INV.sample ? ' · sample' : '');
}
function priceTxt(u) {
  if (u.price && INV.source === 'live') { const cr = u.price / 1e7; return '₹ ' + (cr >= 1 ? cr.toFixed(2) + ' Cr' : (u.price / 1e5).toFixed(1) + ' Lakh') + ' · live price list'; }
  return 'Price on request';
}
const viewTxt = u => (u.view === 'hill' ? 'Hill-view side' : 'City-view side') + ' · ' + (u.outer ? 'outer end of Tower ' + u.tower : 'beside ' + TOWERS[u.tower].adj);
const poly = pts => pts.map(p => p.join(',')).join(' ');
function centroid(pts) { let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } return [x / pts.length, y / pts.length]; }
const sheetMode = () => matchMedia('(max-width: 760px) and (min-height: 501px)').matches;   // phones held upright: panels are bottom sheets
const dockMode = () => sheetMode() || matchMedia('(max-height: 500px)').matches;   // phones on their side as well: the residence card is docked, not floating
const resDirty = () => { if (typeof M !== 'undefined') M.dirty = true; };

/* ---------- panel ---------- */
function resInit() {
  for (const t of ['A', 'B']) { const b = document.createElement('button'); b.className = 'hs tw'; b.innerHTML = `<b>${TOWERS[t].name}</b><small>Select</small>`;
    b.onclick = () => resTower(t); b.onmouseenter = () => { RES.hoverT = t; resDirty(); }; b.onmouseleave = () => { RES.hoverT = null; resDirty(); };
    $('#hotspots').appendChild(b); RES.tags[t] = b; }
  RES.tip = $('#resTip');
  setupPicking();
  window.addEventListener('popstate', () => { if ((location.hash || '') === resRouteHash()) return;   // already showing this address (a dialog closing with Back)
    applyRoute(parseRoute(location.hash), true); });
  window.addEventListener('resize', () => { if (RES.open && S.mode === 'ext') { if (!flight) resFly(RES.step, true); resStage(); } });   // turning a phone: panels re-dock at once, the camera re-frames once any flight has landed
}
const RP = () => $('#resPanel');
function resGrab() { RES.sheetMin = !RES.sheetMin; uiNotify(); setTimeout(() => resFly(RES.step, false), 30); }   // the phone sheet's handle
function resCrumb(g) { if (g === 'master') resGoto({ tower: null }); else if (g === 'tower') resGoto({ tower: RES.tower, floor: null }); else if (g === 'floor') resGoto({ tower: RES.tower, floor: RES.floor, unit: null }); }
function resHover(k, v) { if (RES[k] === v) return; RES[k] = v; resDirty(); if (k === 'hoverU') uiNotify(); }   // hoverT / hoverF / hoverU from the panel, bar and floor scale
function resFilter(c) { RES.filter = c; resRender(); }
function panelHide() { RES.pIn = false; setTimeout(() => { if (!RES.open || !RES.list) { RES.pHidden = true; uiNotify(); } }, 380); }

function resOpen(push = true) {
  stopAuto();
  RES.open = true; resShowPanel(RES.list);
  if (INV.loadedAt && !INV.loading && Date.now() - INV.loadedAt > 120000) loadInventory(new URLSearchParams(location.search)).then(() => { if (RES.open) resRender(); selCard(); });   // availability older than 2 minutes: fetch it again
  tourEl.classList.add('res'); S.view = VIEW_IDX('aerial');          // limits of the aerial view while exploring (full orbit range)
  if (!RES.tower) RES.step = 'tower'; else if (RES.floor == null) RES.step = 'floor'; else RES.step = 'plan';
  resRender(); resFly(RES.step, false); if (push) resPush(); buildUI();
}
function resClose(silent) {
  RES.open = false; RES.hoverT = RES.hoverF = RES.hoverU = null; panelHide(); tourEl.classList.remove('res');
  tipHide(); resDirty(); resStage();
  if (!silent) { resPush(); if (S.mode === 'ext') goView(RES.prevView != null ? RES.prevView : VIEW_IDX('front')); }
  buildUI();
}
function resGoto(st, push = true) { // the single entry point for selection changes
  if ('tower' in st) { RES.tower = st.tower; if (!st.tower) { RES.floor = null; RES.unit = null; } }
  if ('floor' in st) { RES.floor = st.floor; if (st.floor == null) RES.unit = null; }
  if ('unit' in st) RES.unit = st.unit;
  if (RES.unit && (!INV.units[RES.unit] || INV.units[RES.unit].tower !== RES.tower)) RES.unit = null;
  RES.step = !RES.tower ? 'tower' : RES.floor == null ? 'floor' : 'plan';
  RES.hoverF = RES.hoverU = null;
  if (!RES.open) { resOpen(push); return; }
  resRender(); resFly(RES.step, false); resDirty(); if (push) resPush();
}
function resShowPanel(on) {
  if (on) { RES.pHidden = false; uiNotify(); requestAnimationFrame(() => { if (RES.open && RES.list) { RES.pIn = true; uiNotify(); } }); }
  else { panelHide(); uiNotify(); } }
function resList(on) { // the brochure list and floor plans beside the tower (optional; the selection itself happens on the building)
  RES.list = !!on; if (!RES.open) return; resShowPanel(RES.list); resRender(); resStage(); if (S.mode === 'ext' && !flight) resFly(RES.step, false); }
const resTower = t => resGoto({ tower: t, floor: null, unit: null });
const resFloor = f => resGoto({ floor: f, unit: null });
const resUnit = id => { const u = INV.units[id]; resGoto({ tower: u.tower, floor: u.floor, unit: id }); };

function resRender() {
  RES.rn++; resStage();   // resStage draws (ui) and then places the bar and panel
  const body = $('#rpBody'); if (!body) return;
  body.scrollTop = 0;
  if (RES.step === 'plan' && RES.unit) { const c = $('#rpUnit'); if (c) requestAnimationFrame(() => body.scrollTo({ top: Math.max(0, c.offsetTop - body.offsetTop - (sheetMode() ? 8 : 150)), behavior: 'smooth' })); }
}
/* ---------- 3D: camera, highlight, tower tags, facade picking ---------- */
function resHighlight() {
  if (!(RES.open || RES.flyIn) || S.mode !== 'ext') return null;
  const t = RES.hoverT || RES.tower; if (!t) return null;
  const T = TOWERS[t], hd = 14.6, top = floorY('D')[1];
  const hi = { tMin: [T.x0 - (t === 'A' ? 1.8 : .02), 0, -hd], tMax: [T.x1 + (t === 'B' ? 1.8 : .02), top + 4, hd], k: 1 };
  if (RES.hoverT && RES.hoverT !== RES.tower) return hi;
  const f = RES.hoverF != null ? RES.hoverF : RES.floor; if (f == null) return hi;
  const [y0, y1] = floorY(f); let x0 = hi.tMin[0], x1 = hi.tMax[0], z0 = -hd, z1 = hd;
  const pos = RES.hoverU || (RES.hoverF == null && RES.unit ? INV.units[RES.unit].pos : null);
  if (pos) { const mid = (T.x0 + T.x1) / 2, outer = T.outer.includes(pos);
    if ((t === 'A') === outer) x1 = mid; else x0 = mid;
    if (VIEW_SIDE(pos) === 'hill') z1 = 0; else z0 = 0; }
  hi.fMin = [x0, y0 + .03, z0]; hi.fMax = [x1, y1 - .03, z1];
  return hi;
}
function resPose(step) {
  let eye, target, fov = 40;
  if (step === 'tower' || !RES.tower) { target = [0, 54, 0]; eye = [-70, 132, 292]; }
  else { const T = TOWERS[RES.tower], xc = (T.x0 + T.x1) / 2, sx = RES.tower === 'A' ? -1 : 1;
    if (step === 'floor') { target = [xc, 60, 0]; eye = [xc + sx * 92, 74, 196]; }
    else { const y1 = floorY(RES.floor)[1], u = RES.unit && INV.units[RES.unit], side = u && u.view === 'hill' ? -1 : 1;   // looking down into the opened floor
      const c = u ? unitXZ(u) : [xc, side * 2];
      target = [(c[0] + xc) / 2, y1 - 1.5, c[1] * .55]; eye = [target[0] + sx * 30, y1 + 44, target[2] + side * 62]; fov = 38; } }
  return orbitFromView({ eye, target, fov });
}
function resFly(step, instant) {
  if (S.mode !== 'ext' || !RES.open) return;
  const to = resPose(step), r = RP().getBoundingClientRect(), tr = tourEl.getBoundingClientRect(), W = tr.width || 1, H = tr.height || 1;
  let ox = 0, oy = 0;   // off-axis framing (NDC): the subject sits beside the panel on wide screens, above the sheet on phones
  if (!RES.list) { const rl = $('#floorRail').getBoundingClientRect(), cd = $('#unitCard').getBoundingClientRect();
    if (sheetMode()) { oy = step === 'plan' ? .02 : step === 'floor' ? .1 : .04; }
    else if (dockMode()) { if (step !== 'tower') { const L = Math.min(tr.right, ...[rl, cd].filter(b => b.width).map(b => b.left)); ox = -clamp((tr.right - L) / W, 0, .6) * .9; } }   // short screens: card and floor scale docked on the right
    else if (step !== 'tower' && rl.width) ox = -clamp(rl.width / W, 0, .3) * .9; }
  else if (sheetMode()) { const c = clamp((tr.bottom - r.top) / H, 0, .85); oy = c; to.r /= Math.pow(Math.max(.2, 1 - c), step === 'plan' ? .55 : 1); }
  else if (r.left + r.right > tr.left + tr.right) { const c = clamp((tr.right - r.left) / W, 0, .7); ox = -c; to.r /= Math.pow(1 - c, .35); }   // list panel on the right (short screens)
  else { const c = clamp((r.right - tr.left) / W, 0, .7); ox = c; to.r /= Math.pow(1 - c, .35); }
  RES.off = [ox, oy];
  if (instant) { Object.assign(orbit, to); flight = null; RES.offNow = RES.off.slice(); return; }
  flight = { from: { target: orbit.target.slice(), r: orbit.r, yaw: orbit.yaw, pitch: orbit.pitch, fov: orbit.fov }, to, t: 0, dur: step === 'plan' ? 1.6 : 2.2, lift: .06 };
}
function resTags() { // "Tower A / Tower B" over the towers while choosing one
  const show = RES.open && RES.step === 'tower' && S.mode === 'ext' && !flight && eng && eng.vp;
  const W = cssW || canvas.clientWidth, H = cssH || canvas.clientHeight, top = floorY('D')[1] + 9;
  for (const t of ['A', 'B']) { const el = RES.tags[t]; if (!el) continue;
    if (!show) { el.classList.remove('vis'); continue; }
    const T = TOWERS[t], q = M4.xf(eng.vp, [t === 'A' ? -24 : 24, top, 0]), vis = q[3] > 0 && Math.abs(q[0]) < .96 && Math.abs(q[1]) < .94;
    el.classList.toggle('vis', vis); el.classList.toggle('on', RES.hoverT === t); el._x = (q[0] * .5 + .5) * W;
    if (vis) el.style.transform = `translate3d(${el._x}px, ${(.5 - q[1] * .5) * H}px, 0)`; }
  if (show && Math.abs(RES.tags.A._x - RES.tags.B._x) < 118) { RES.tags.A.classList.remove('vis'); RES.tags.B.classList.remove('vis'); }   // too far away to label apart (small screens): the master plan in the sheet does it
  resCardPlace();
}
function pickFacade(cx, cy) { // the towers' storeys under a screen point → tower, floor and unit position
  if (!eng || !eng.vp || S.mode !== 'ext') return null;
  const r = canvas.getBoundingClientRect(), nx = (cx - r.left) / r.width * 2 - 1, ny = 1 - (cy - r.top) / r.height * 2;
  const inv = M4.inv(eng.vp), a = M4.xf(inv, [nx, ny, -1]), b = M4.xf(inv, [nx, ny, 1]);
  const o = a.slice(0, 3), d = V3.norm(V3.sub(b.slice(0, 3), o)), mn = [-38.1, STACK.FL0, -14.1], mx = [40.75, floorY('D')[1], 14.1];
  if (RES.cutY != null && RES.cutT && RES.floor != null && Math.abs(d[1]) > 1e-4) { // the opened floor plate: its four residences
    const tq = (RES.cutY - o[1]) / d[1], q = V3.add(o, V3.scl(d, tq)), T = TOWERS[RES.cutT];
    if (tq > 0 && q[0] > T.x0 - 1 && q[0] < T.x1 + 1 && Math.abs(q[2]) < 14.2) { const pos = posAt(RES.cutT, q[0], q[2]), u = INV.units[RES.cutT + '-' + RES.floor + '-' + pos];
      if (u) return { tower: RES.cutT, floor: RES.floor, pos, u }; } }
  let t0 = 0, t1 = 1e9;
  for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-9) { if (o[k] < mn[k] || o[k] > mx[k]) return null; continue; }
    let u = (mn[k] - o[k]) / d[k], v = (mx[k] - o[k]) / d[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return null; }
  const p = V3.add(o, V3.scl(d, t0)), t = p[0] < 0 ? 'A' : 'B', T = TOWERS[t];
  const lv = clamp(Math.floor((p[1] - STACK.FL0) / STACK.FH) + 1, 1, STACK.levels + STACK.dupLevels), f = lv > STACK.levels ? 'D' : lv;
  const pos = posAt(t, p[0], p[2]);
  const u = INV.units[t + '-' + f + '-' + pos];
  return u ? { tower: t, floor: f, pos, u } : null;
}
function posAt(t, x, z) { // unit position (01–04) of a point of tower t's floor plate
  const T = TOWERS[t], outer = t === 'A' ? x < (T.x0 + T.x1) / 2 : x > (T.x0 + T.x1) / 2, hill = z < 0;
  return hill ? (outer === (t === 'A') ? '01' : '02') : (outer === (t === 'A') ? '04' : '03'); }
function unitXZ(u) { // centre of a residence on its floor plate (plan quadrant of the tower)
  const T = TOWERS[u.tower], mid = (T.x0 + T.x1) / 2, outer = T.outer.includes(u.pos);
  return [((u.tower === 'A') === outer) ? (T.x0 + mid) / 2 : (mid + T.x1) / 2, (u.view === 'hill' ? -1 : 1) * 6]; }
function setupPicking() {
  let dn = null;
  canvas.addEventListener('pointerdown', e => { dn = RES.open ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
  canvas.addEventListener('pointerup', e => {
    if (!dn || !RES.open || S.mode !== 'ext') return; const still = Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 7 && performance.now() - dn.t < 400; dn = null;
    if (!still) return; const h = pickFacade(e.clientX, e.clientY); if (!h) return; e.preventDefault();
    if (RES.step === 'tower' || h.tower !== RES.tower) resTower(h.tower);
    else if (RES.step === 'floor' || h.floor !== RES.floor) resFloor(h.floor);
    else if (!h.u.missing) resUnit(h.u.id); });
  canvas.addEventListener('pointermove', e => {
    if (!RES.open || S.mode !== 'ext' || e.pointerType !== 'mouse' || e.buttons) { tipHide(); return; }
    const h = pickFacade(e.clientX, e.clientY);
    let ht = null, hf = null, hu = null;
    if (h) { if (RES.step === 'tower' || h.tower !== RES.tower) ht = h.tower; else if (RES.step === 'floor' || h.floor !== RES.floor) hf = h.floor; else hu = h.pos; }
    if (ht !== RES.hoverT || hf !== RES.hoverF || hu !== RES.hoverU) { const cu = hu !== RES.hoverU; RES.hoverT = ht; RES.hoverF = hf; RES.hoverU = hu; resDirty(); if (cu) resCard(); }
    if (!h || (RES.step === 'plan' && !RES.list && h.tower === RES.tower && h.floor === RES.floor)) { tipHide(); return; }
    const u = h.u, tr = tourEl.getBoundingClientRect();
    RES.tip.innerHTML = RES.step === 'tower' || h.tower !== RES.tower ? `<b>${TOWERS[h.tower].name}</b><span>Click to explore its floors</span>`
      : `<b>${ord(h.floor)} · Unit ${u.pos}</b><span>${esc(u.cfg || 'Not shown in the brochure')}${u.plan ? ' · ' + fmtSqft(u.plan.sqft) + ' sq.ft.' : ''} · ${esc(statusTxt(u))}</span>`;
    RES.tip.style.transform = `translate3d(${e.clientX - tr.left + 16}px, ${e.clientY - tr.top + 14}px, 0)`; RES.tip.classList.add('vis'); });
  canvas.addEventListener('pointerleave', () => { tipHide(); if (RES.hoverF != null || RES.hoverU || RES.hoverT) { RES.hoverT = RES.hoverF = RES.hoverU = null; resDirty(); resCard(); } });
}
function tipHide() { if (RES.tip) RES.tip.classList.remove('vis'); }

/* ---------- the selected residence in 3D ---------- */
/* ---------- the whole floor inside the tower: every residence's plan-exact model at its CAD position, with the lift lobby and core ----------
   world = [X + sx·x, y + h, Z + sz·z]. X and Z come from fitting each plan's walls to the wall lines of the CAD typical floor
   (CORE_DWG.anchors; 72–95 % of the wall area coincides within 2.5 cm). The flip of each unit is the hand recorded against its brochure
   page (same / mirror / rotated). */
function unitXf(u) {
  const P = u && u.plan, meta = P && P.tour && (FLATS[P.tour] || (typeof FLAT_META !== 'undefined' && FLAT_META[P.tour]));
  if (!P || !P.tour || !meta) return null;
  const A = typeof CORE_DWG !== 'undefined' && CORE_DWG.anchors[P.tour]; if (!A) return null;
  const rear = u.view === 'hill', outer = TOWERS[u.tower].outer.includes(u.pos);
  const flip = rear ? P.hand === 'mirror' : P.hand === 'rotated'; if (!flip && !(rear ? P.hand === 'same' : P.hand === 'mirror')) return null;
  if (u.tower === 'A' ? flip : (!flip && !(outer && rear))) return null;   // Tower A plans run +x from its end; Tower B's are mirrored, except the rear outer residence, drawn un-mirrored
  const sx = flip ? -1 : 1, X = (u.tower === 'A' ? -1 : 1) * A[0], Z = rear ? -A[1] : A[1], sz = rear ? 1 : -1, y = floorY(u.floor)[0] + .02;
  const bx = meta.bbox || (meta.levels || [meta])[0].walls.reduce((a, w) => [Math.min(a[0], w[0]), Math.min(a[1], w[1]), Math.max(a[2], w[2]), Math.max(a[3], w[3])], [1e9, 1e9, -1e9, -1e9]);
  const xa = X + sx * bx[0], xb = X + sx * bx[2], za = Z + sz * bx[1], zb = Z + sz * bx[3];
  return { X, sx, Z, sz, y, rear, tower: u.tower, box: [Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb)] };
}
const INS = { key: null, geos: new Map(), q: [], busy: false };
function insGeo(key, build) { // an uploaded mesh by key; built one at a time between frames, so opening a floor never stalls the camera
  const e = INS.geos.get(key); if (e) { e.t = performance.now(); return e.geo; }
  INS.geos.set(key, { geo: null, t: performance.now() }); INS.q.push([key, build]); insPump(); return null;
}
function insPump() {
  if (INS.busy || !INS.q.length) return; INS.busy = true;
  setTimeout(() => { const [key, build] = INS.q.shift(), e = INS.geos.get(key);
    try { if (e) { const a = build(); e.geo = { opaque: eng.uploadGrouped(a.o), trans: a.t && a.t.length ? eng.uploadGrouped(a.t) : null, verts: (a.o.length + (a.t ? a.t.length : 0)) / 13 }; } }
    catch (err) { console.error('explorer: floor model failed', key, err); if (e) e.failed = true; }
    INS.busy = false; INS.key = null; resDirty(); insPump(); }, 0);
}
function insTrim(parts) { // video memory: detailed residences are large, keep only what the open floor uses plus a small reserve
  const used = new Set(parts.map(p => p.geo)), keep = DEV.tier === 'high' ? 8 : DEV.tier === 'mid' ? 5 : 3;
  const idle = [...INS.geos].filter(([k, e]) => e.geo && !used.has(e.geo)).sort((a, b) => a[1].t - b[1].t);
  while (idle.length > keep) { const [k, e] = idle.shift(); eng.dropGeo(e.geo); INS.geos.delete(k); }
}
function resInsertSel() { // the residence chosen on the open floor (or shown in the tower after Explore)
  if (S.mode === 'int') return inTower() ? S.sel.id : null;
  if (RES.flyIn && S.sel && S.sel.xf) return S.sel.id;
  return RES.open && RES.step === 'plan' ? RES.unit : null;
}
function resInsertSync() {
  if (typeof extScene === 'undefined' || !extScene) return;
  const on = RES.cutT && RES.cutY != null && RES.floor != null && (inTower() || (S.mode === 'ext' && (RES.flyIn || (RES.open && RES.step === 'plan'))));
  if (!on) { if (extScene.insert) { extScene.insert = null; extScene.insertFull = false; resDirty(); } INS.key = null; return; }
  const t = RES.cutT, sel = resInsertSel(), hov = S.mode === 'ext' && RES.hoverU ? t + '-' + RES.floor + '-' + RES.hoverU : null, key = [t, RES.floor, sel, hov, DEV.tier].join('|');
  if (key === INS.key) return;
  const parts = [], y = floorY(RES.floor)[0] + .02; let all = true;
  const cg = insGeo('core:' + t, () => coreGeo(t)); if (cg) parts.push({ geo: cg, M: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, y, 0, 1]), dim: sel ? .3 : 0 }); else all = false;
  for (const pos of ['01', '02', '03', '04']) { const u = INV.units[t + '-' + RES.floor + '-' + pos], xf = u && !u.missing && unitXf(u); if (!xf) continue;
    const ui = UNITS.findIndex(x => x.id === u.plan.tour); if (ui < 0) continue;
    if (!FLATS[u.plan.tour]) { ensureUnitSpec(u.plan.tour).then(() => resDirty()); all = false; continue; }
    const full = DEV.tier === 'high' || (u.id === sel && !DEV.phone), kl = u.plan.tour + ':l';
    let g = full ? insGeo(u.plan.tour + ':f', () => towerGeo(UNITS[ui], false)) : insGeo(kl, () => towerGeo(UNITS[ui], true));
    if (!g && full) { g = (INS.geos.get(kl) || {}).geo; all = false; }   // the lighter model stands in until the detailed one is ready
    if (!g) { all = false; continue; }
    parts.push({ geo: g, id: u.id, M: new Float32Array([xf.sx, 0, 0, 0, 0, 1, 0, 0, 0, 0, xf.sz, 0, xf.X, xf.y, xf.Z, 1]), dim: sel ? (u.id === sel ? -1 : .5) : hov ? (u.id === hov ? -1 : .2) : 0 }); }
  extScene.insert = parts.length ? parts : null; extScene.insertFull = !!cg;
  if (all && !INS.q.length && !INS.busy) INS.key = key;   // otherwise re-evaluated as the models arrive
  resDirty(); insTrim(parts);
}
function inTower() { return S.mode === 'int' && planView() && !!(S.sel && S.sel.xf); }
function inTowerCaption(su) { // the caption of the in-tower stage: what is actually drawn on that floor (residences without a placed 3D model are named, not faked)
  const fl = INV.floors[su.tower + '-' + su.floor], others = fl ? fl.units.filter(x => x.id !== su.id) : [];
  const nm = l => (l.length === 1 ? 'Unit ' : 'Units ') + l.map(x => x.pos).join(' and '), is = l => l.length === 1 ? 'is' : 'are';
  const unshown = others.filter(x => x.missing), nomodel = others.filter(x => !x.missing && !unitXf(x));
  const where = su.floor === 'D' ? 'the duplex level' : 'the ' + ord(su.floor);
  return `Unit ${su.pos} is shown in place on ${where} of Tower ${su.tower}, with its neighbouring residences and the lift lobby and staircases, positioned from the CAD floor plan.`
    + (nomodel.length ? ` ${nm(nomodel)} ${nomodel.length === 1 ? 'has' : 'have'} no 3D model yet and ${is(nomodel)} not drawn.` : '')
    + (unshown.length ? ` ${nm(unshown)} ${is(unshown)} not shown in the brochure and ${is(unshown)} not drawn.` : '');
}
function inTowerOrbit(xf) { const b = xf.box, o = { target: [(b[0] + b[2]) / 2, xf.y + .3, (b[1] + b[3]) / 2], yaw: (xf.rear ? Math.PI : 0) + (xf.tower === 'A' ? -.32 : .32), pitch: .96, fov: 40, r: 30 };
  o.r = fitOrbit(Object.assign({}, o, { target: [o.target[0], 0, o.target[2]] }), b) * ((cssW || canvas.clientWidth) > 760 ? 1.24 : 1.2); o.box = b; return o; }
function resEnter3D(id, room) {
  const u = INV.units[id]; if (!u || !u.plan || !u.plan.tour) return;
  const ui = UNITS.findIndex(x => x.id === u.plan.tour); if (ui < 0) { console.error('explorer: no 3D residence', u.plan.tour); return; }
  S.sel = { id, tour: u.plan.tour, mirror: u.plan.hand === 'mirror', view: u.view, alt: floorAlt(u.floor), xf: unitXf(u), auto: !room };
  RES.tower = u.tower; RES.floor = u.floor; RES.unit = id;
  RES.open = false; RES.hoverT = RES.hoverF = RES.hoverU = null; panelHide(); tourEl.classList.remove('res'); tipHide();
  resStage(); flyIntoResidence(ui, room || 'plan', S.sel); resPush();
}
function resTourType(i) { // a residence type's 3D tour: shown in the tower at a representative unit of that type (lowest typical floor from the 10th up)
  { const tid = UNITS[i] && UNITS[i].id, c = Object.values(INV.units).filter(u => u.plan && u.plan.tour === tid && unitXf(u)).sort((a, b) => (Math.abs((+a.floor || 99) - 12)) - (Math.abs((+b.floor || 99) - 12)))[0];
    if (c) { resEnter3D(c.id); return; } }
  S.sel = null; RES.open = false; panelHide(); tourEl.classList.remove('res'); tipHide();
  resStage(); flyIntoResidence(i, 'plan'); resPush();
}
function resReturn() { // from a residence's 3D tour back to its floor plan
  const id = S.sel && S.sel.id; S.sel = null;
  if (id) { const u = INV.units[id]; RES.tower = u.tower; RES.floor = u.floor; RES.unit = id; }
  fade(() => { if (DEV.phone && typeof evictInt === 'function') evictInt(); S.mode = 'ext'; curScene = ensureExtScene(); flight = null; cam.near = .5; S.camEpoch++;
    RES.open = true; if (RES.list) { RES.pHidden = false; RES.pIn = true; } tourEl.classList.add('res'); S.view = VIEW_IDX('aerial');
    RES.step = !RES.tower ? 'tower' : RES.floor == null ? 'floor' : 'plan'; resRender(); resFly(RES.step, true);
    if (RES.step === 'plan') { RES.cutT = RES.tower; RES.cutY = RES.cutYT = floorY(RES.floor)[0] + CUT_H; }   // the tower is still open at its floor
    buildUI(); resPush(); });
}
function selCard() { uiNotify(); }   // React: SelCard (the chosen residence while its 3D tour is open)
function selCardData() {
  const dh = planView(), on = S.mode === 'int' && !!(S.sel || dh); if (!on) return null;
  const u = S.sel && INV.units[S.sel.id], T = UNITS[S.unit];
  return { dh, title: u ? `Unit ${u.pos} · ${ord(u.floor)} · Tower ${u.tower}` : T.name,
    meta: u ? `${u.cfg} · ${fmtSqft(u.plan.sqft)} sq.ft. carpet · ${statusTxt(u)}${S.sel.mirror ? ' · shown mirrored, as built' : ''}` : T.area,
    back: dh ? (u ? '‹ Back to the tower' : '‹ Residences') : S.sel && S.sel.xf ? '‹ Back to its floor' : '‹ The residence',
    rooms: dh ? ROOM_KEYS.filter(k => k !== 'plan' && T.rooms && T.rooms[k]).map(k => ({ key: k, name: ROOM_NAMES[k] })) : [] };
}
function selBack() { // rooms → the cut-away model; the model → back onto the opened tower
  const uid = UNITS[S.unit] && UNITS[S.unit].id;
  if (S.mode === 'int' && !planView() && (FLATS[uid] || (typeof FLAT_META !== 'undefined' && FLAT_META[uid]))) { S.introNext = true; goRoom(S.unit, 'plan'); }
  else resReturn(); }
/* ---------- on the tower: bar, floor scale and residence card (the selection happens on the building itself) ---------- */
const CUT_COL = { none: [.66, .63, .58], available: [.30, .62, .38], reserved: [.80, .60, .28], sold: [.38, .38, .37], hold: [.36, .46, .68], miss: [.26, .26, .28] };
const STEP_HINT = { tower: 'Choose a tower — tap it on the building.', floor: 'Choose a floor — on the tower or on the scale.', plan: 'The tower is open at this floor: its residences, lift lobby and staircases as the CAD plan sets them out. Choose a residence.' };
function resStage() {
  const bar = $('#resBar'), rail = $('#floorRail'); if (!bar) return;
  const on = RES.open && S.mode === 'ext' && !RES.list;
  tourEl.classList.toggle('stage', on);
  uiNotify();   // React: ResBar, FloorRail, UnitCard, ResPanel
  if (!RES.open || S.mode !== 'ext') return;
  bar.style.top = ''; { const tr = tourEl.getBoundingClientRect(), br = bar.getBoundingClientRect();   // below the section switch and the tools wherever they share its columns (phones, tablets)
    const lo = Math.max(0, ...['.modes', '#tools'].map(q => { const e = $(q), r = e && e.getBoundingClientRect(); return r && r.width && r.right > br.left && r.left < br.right && r.bottom > tr.top ? r.bottom : 0; }));
    if (lo && lo + 8 > br.top) bar.style.top = Math.round(lo - tr.top + 8) + 'px'; }
  requestAnimationFrame(() => { const P = RP(); if (!P) return;   // the list panel opens below the bar, never under it (its own close button stays reachable)
    if (RES.list && !dockMode() && !bar.hidden) { const tr = tourEl.getBoundingClientRect(); P.style.top = Math.round(bar.getBoundingClientRect().bottom - tr.top + 10) + 'px'; } else P.style.top = ''; });
  if (RES.tower && !RES.list) { const onb = rail.querySelector('.fr-f.on'); if (onb) requestAnimationFrame(() => onb.scrollIntoView({ block: 'nearest', inline: 'center' })); }
}
function resCard() { uiNotify(); }   // React: UnitCard (the residence under the pointer or the chosen one)
function resCardPlace() { // follows the residence on screen (desktop); docked as a sheet on phones
  const card = $('#unitCard'); if (!card || card.hidden || dockMode() || !eng || !eng.vp) { if (card) card.style.transform = ''; return; }
  const id = card.dataset.u, u = id && INV.units[id], W = cssW || canvas.clientWidth, H = cssH || canvas.clientHeight;
  let x = W * .5, y = H * .5;
  if (u && RES.floor != null) { const c = unitXZ(u), q = M4.xf(eng.vp, [c[0], floorY(RES.floor)[1], c[1]]); if (q[3] > 0) { x = (q[0] * .5 + .5) * W; y = (.5 - q[1] * .5) * H; } }   // M4.xf returns normalised coordinates already
  const cw = card.offsetWidth || 300, ch = card.offsetHeight || 180, rl = $('#floorRail').offsetWidth || 0;
  let px = x + 36; if (px + cw > W - rl - 24) px = x - 36 - cw; px = clamp(px, 16, W - cw - 16); const py = clamp(y - ch * .5, 86, H - ch - 16);
  card.style.transform = `translate3d(${Math.round(px)}px, ${Math.round(py)}px, 0)`; }
const CUT_H = 1.47;
function resTick(dt) { // the tower opens at the chosen floor: the cut plane glides down from above the roof (and back up when leaving)
  const inT = inTower(); if (inT) { const su = INV.units[S.sel.id]; RES.tower = su.tower; RES.floor = su.floor; }
  const want = inT || (S.mode === 'ext' && (RES.open || RES.flyIn) && RES.tower && RES.floor != null && RES.step === 'plan'), top = floorY('D')[1] + 16;
  if (want) { const yT = floorY(RES.floor)[0] + CUT_H; if (RES.cutT !== RES.tower || RES.cutY == null) { RES.cutT = RES.tower; RES.cutY = inT ? yT : top; } RES.cutYT = yT; }   // back from a room the camera is already at the unit: the floor is open at once, no glide past the facade   // the floor is cut at the height of the residence model's walls
  else if (RES.cutY != null) RES.cutYT = top;
  resInsertSync();
  if (RES.cutY == null) return;
  const d = RES.cutYT - RES.cutY;
  if (Math.abs(d) < .02) { if (RES.cutY !== RES.cutYT) { RES.cutY = RES.cutYT; resDirty(); } if (!want) { RES.cutY = RES.cutT = null; resDirty(); } }
  else { RES.cutY += d * (1 - Math.exp(-dt * 3.4)); resDirty(); if (typeof M !== 'undefined') M.moveT = performance.now(); }   // animated: light motion frames
  if (RES.cutT && RES.floor != null) { const Q = RES.cutQ, sel = RES.unit && INV.units[RES.unit];
    for (let q = 0; q < 4; q++) { const T = TOWERS[RES.cutT], x = q & 1 ? T.x1 - 1 : T.x0 + 1, z = q & 2 ? 5 : -5, pos = posAt(RES.cutT, x, z), u = INV.units[RES.cutT + '-' + RES.floor + '-' + pos];
      const c = !u || u.missing ? CUT_COL.miss : CUT_COL[u.status] || CUT_COL.none; Q.set(c, q * 4);
      Q[q * 4 + 3] = sel && sel.pos === pos && sel.tower === RES.cutT ? 2 : RES.hoverU === pos ? 1 : 0; } }
}
function resCut() {
  if ((S.mode !== 'ext' && !inTower()) || RES.cutY == null || !RES.cutT) return null;
  const T = TOWERS[RES.cutT];
  return { x0: T.x0 - (RES.cutT === 'A' ? 3.5 : 1.2), x1: T.x1 + (RES.cutT === 'B' ? 3.5 : 1.2), y: RES.cutY, k: 1, mid: (T.x0 + T.x1) / 2, zh: 24.0, cw: 7.2, cd: 8.4, q: RES.cutQ,
    cx0: T.x0 + .05, cx1: T.x1 - .05, czh: 13.95, plain: !!(extScene && extScene.insertFull) };   // cap = the floor plate inside the envelope
}

/* ---------- address bar: back / forward and shareable selections ---------- */
function resRouteHash() {
  if (S.sel) return '#residences/' + S.sel.id.split('-').join('/') + '/3d';
  if (!RES.open) return '';
  let h = '#residences'; if (RES.tower) h += '/' + RES.tower; if (RES.floor != null) h += '/' + RES.floor; if (RES.unit) h += '/' + INV.units[RES.unit].pos; return h;
}
function resPush() {
  const h = resRouteHash(); if ((location.hash || '') === h) return;
  try { history.pushState({ res: 1 }, '', h || location.pathname + location.search); }
  catch (err) { console.warn('explorer: the address bar could not be updated', err); }   // sandboxed embeds forbid it; the tour keeps working
  try { sessionStorage.setItem('elenor.sel', h); } catch (err) { console.warn('explorer: selection not saved', err); }
}
function parseRoute(h) {
  const m = (h || '').replace(/^#/, '').split('/').filter(Boolean); if (m[0] !== 'residences') return null;
  const t = m[1] && TOWERS[m[1]] ? m[1] : null, fl = t && m[2] ? INV.floors[t + '-' + m[2]] : null;
  const u = fl && m[3] ? INV.units[fl.id + '-' + m[3]] : null;
  return { tower: t, floor: fl ? fl.n : null, unit: u && !u.missing ? u.id : null, tour: !!(u && m[4] === '3d' && u.plan && u.plan.tour) };
}
function applyRoute(r, fromPop) {
  if (!r) { if (S.mode === 'int' && S.sel) { S.sel = null; goView(RES.prevView); } else if (RES.open) { resClose(true); goView(RES.prevView); } return; }
  if (r.tour) { RES.tower = r.tower; RES.floor = r.floor; RES.unit = r.unit; if (!(S.mode === 'int' && S.sel && S.sel.id === r.unit)) resEnter3DFromRoute(r.unit); return; }
  if (S.mode === 'int') { S.sel = null; RES.tower = r.tower; RES.floor = r.floor; RES.unit = r.unit;
    fade(() => { if (DEV.phone && typeof evictInt === 'function') evictInt(); S.mode = 'ext'; curScene = ensureExtScene(); flight = null; cam.near = .5; resOpen(false); if (RES.step === 'plan') { RES.cutT = RES.tower; RES.cutY = RES.cutYT = floorY(RES.floor)[0] + CUT_H; } }); return; }   // same opening height as resTick / resReturn
  RES.tower = r.tower; RES.floor = r.floor; RES.unit = r.unit;
  if (!RES.open) resOpen(!fromPop); else resGoto({ tower: r.tower, floor: r.floor, unit: r.unit }, false);
}
function resEnter3DFromRoute(id, instant) { // a shared / reloaded '…/3d' link: the residence in place on its open floor, as Explore residence shows it
  const u = INV.units[id]; const ui = UNITS.findIndex(x => x.id === u.plan.tour); if (ui < 0) { console.error('explorer: no 3D residence', u.plan.tour); return; }
  const xf = typeof extScene !== 'undefined' && extScene ? unitXf(u) : null;
  S.sel = { id, tour: u.plan.tour, mirror: u.plan.hand === 'mirror', view: u.view, alt: floorAlt(u.floor), xf };
  RES.tower = u.tower; RES.floor = u.floor; RES.unit = id;
  if (xf) { RES.cutT = u.tower; RES.cutY = RES.cutYT = floorY(u.floor)[0] + CUT_H; }   // the tower already open at the floor the residence stands on
  RES.open = false; RES.hoverT = RES.hoverF = RES.hoverU = null; RES.pHidden = true; RES.pIn = false; tourEl.classList.remove('res'); tipHide(); resStage(); goRoom(ui, 'plan', instant); }

/* ---------- enquiry: the selection travels into the booking form ---------- */
function bookingSelection() { // the residence on show travels into the booking form (React: BookingModal)
  const id = (S.mode === 'int' && S.sel && S.sel.id) || (RES.open && RES.unit) || null;
  return id ? INV.units[id] : null;
}

/* ---------- boot ---------- */
function resBoot(q) { // brochure inventory at once; live availability (if configured) updates the panel when it arrives
  buildInventory(); resInit();
  const probs = checkInventory(); if (probs.length) console.error('inventory checks failed:', probs);
  const r = parseRoute(location.hash) || (q.get('res') ? parseRoute('#residences/' + q.get('res')) : null);
  if (r) { RES.tower = r.tower; RES.floor = r.floor; RES.unit = r.unit;
    if (r.tour) resEnter3DFromRoute(r.unit, true); else { resOpen(false); resFly(RES.step, true); }
    const h = resRouteHash(); if (location.hash && location.hash !== h) {   // a link to a unit the brochure does not show, or '…/3d' of a plan without a 3D model: the address shows what is open
      try { history.replaceState(history.state, '', h || location.pathname + location.search); } catch (err) { console.warn('explorer: the address bar could not be updated', err); } } }
  loadInventory(q).then(() => { if (RES.open) resRender(); selCard(); });
}
