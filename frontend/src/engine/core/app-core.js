'use strict';
/* =====================================================================
   APP CORE · camera choreography, streaming, frame loop and tour state.
   React (src/components) renders every panel, button and form from this state: wherever the page used to be written
   here, the state is changed and uiNotify() asks React to draw it. Elements that move every frame (hotspots, progress bar,
   cross-fade, tower tags, tooltips, the residence card's position) are still placed directly, by id.
   ===================================================================== */
/* Where "Book your private tour" requests go (JSON POST). Set in config.js (web build) or with build.py --booking (single file);
   the Elenor backend (backend/) answers 201 {reference}. Left empty, the form says plainly that nothing was sent. */
const TOUR_CONFIG = (typeof window !== 'undefined' && window.ELENOR_CONFIG) || {};
const BOOKING_ENDPOINT = typeof TOUR_CONFIG.booking === 'string' ? TOUR_CONFIG.booking.trim() : '';
const PHONE = '+91 89564 19999';

const TOUR_LITE = matchMedia('(pointer: coarse)').matches || window.innerWidth < 800 || new URLSearchParams(location.search).get('q') === 'low';
window.__EMB = [24, 24, 897, 896]; // E emblem crop inside the hi-res NYATI ELENOR logo
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const tourEl = $('#tour'), canvas = $('#gl');
const S = { mode: 'ext', view: 1, unit: 0, room: 'living', tod: 'dusk', cloud: 0, busy: false, auto: false, autoT: 0, idle: 0, t0: performance.now(), camEpoch: 0, immersive: false };
let eng, extScene, curScene, intCache = {};
const cam = { eye: [0, 0, 0], target: [0, 0, 0], fov: 45, near: .5, far: 9000 };
const orbit = { target: [0, 50, 0], r: 200, yaw: 0, pitch: .1, fov: 42 };
const look = { eye: [0, 1.6, 0], yaw: 0, pitch: 0, fov: 70, base: 0 };
let flight = null;

/* ---------- atlas (signage + art), drawn from brochure assets ---------- */
function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
function leafSprite(g, ox, oy, S, o) {
  const R = RNG(o.seed); g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip();
  const cl = []; for (let i = 0; i < 7; i++) { const a = R() * Math.PI * 2, r = R() * S * .19; cl.push([ox + S / 2 + Math.cos(a) * r, oy + S / 2 + Math.sin(a) * r * .9, S * (.17 + R() * .12)]); }
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < o.n; i++) {
    const c = cl[Math.floor(R() * cl.length)], a = R() * Math.PI * 2, rr = Math.sqrt(R()) * c[2];
    const x = c[0] + Math.cos(a) * rr, y = c[1] + Math.sin(a) * rr; const dy = (y - (oy + S / 2)) / (S / 2), dx = (x - (ox + S / 2)) / (S / 2);
    let l = pass === 0 ? .18 + R() * .22 : .38 + .5 * clamp(.55 - dy * .45 - dx * .2, 0, 1) * (.6 + R() * .4);
    if (pass === 1 && R() < .5) continue;
    const v = Math.round(clamp(l, 0, 1) * 255); g.fillStyle = `rgb(${v},${v},${v})`;
    const Lf = S * o.len * (.7 + R() * .6); g.save(); g.translate(x, y); g.rotate(R() * Math.PI * 2); g.beginPath(); g.ellipse(0, 0, Lf, Lf * o.wid, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = `rgba(0,0,0,.18)`; g.fillRect(-Lf, -.6, Lf * 2, 1.2); g.restore();
  }
  g.restore();
}
function frondSprite(g, ox, oy, W, H) {
  const R = RNG(9); g.save(); g.beginPath(); g.rect(ox, oy, W, H); g.clip(); const cy = oy + H / 2;
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) { const t = i / 90, x = ox + 12 + t * (W - 24); const len = H * .47 * (1 - Math.pow(t, 1.7)) * (.8 + R() * .25) + 6;
    for (const s of [-1, 1]) { const v = Math.round((.4 + R() * .45 + (s < 0 ? .1 : 0)) * 255); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 7 * (1 - t * .6) + 2;
      g.beginPath(); g.moveTo(x, cy); g.quadraticCurveTo(x + len * .2, cy + s * len * .6, x + len * .5, cy + s * len); g.stroke(); } }
  g.strokeStyle = 'rgb(150,140,110)'; g.lineWidth = 7; g.beginPath(); g.moveTo(ox + 8, cy); g.lineTo(ox + W - 8, cy); g.stroke();
  g.restore();
}
function grassSprite(g, ox, oy, W, H) {
  const R = RNG(31); g.save(); g.beginPath(); g.rect(ox, oy, W, H); g.clip(); g.lineCap = 'round';
  for (let i = 0; i < 900; i++) { const x = ox + 6 + R() * (W - 12), h = H * (.35 + R() * .62), lean = (R() - .5) * h * .5, v = Math.round((.3 + R() * .62) * 255);
    g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2 + R() * 3.5;
    g.beginPath(); g.moveTo(x, oy + H); g.quadraticCurveTo(x + lean * .3, oy + H - h * .6, x + lean, oy + H - h); g.stroke(); }
  g.restore();
}
function flowerSprite(g, ox, oy, S) { // R = shading, G = petal mask
  const R = RNG(47); g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip();
  for (let i = 0; i < 520; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * S * .42, x = ox + S / 2 + Math.cos(a) * r, y = oy + S / 2 + Math.sin(a) * r * .85;
    const v = Math.round((.25 + R() * .45) * 255); g.fillStyle = `rgb(${v},0,0)`; g.save(); g.translate(x, y); g.rotate(R() * 6.3); g.beginPath(); g.ellipse(0, 0, S * .028, S * .012, 0, 0, 6.3); g.fill(); g.restore(); }
  for (let i = 0; i < 340; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * S * .4, x = ox + S / 2 + Math.cos(a) * r, y = oy + S / 2 + Math.sin(a) * r * .85;
    const v = Math.round((.6 + R() * .4) * 255); g.fillStyle = `rgb(${v},255,0)`; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.57) * S * .008, y + Math.sin(k * 1.57) * S * .008, S * .009, 0, 6.3); g.fill(); } }
  g.restore();
}
async function makeAtlas() {
  const [logo, motif] = await Promise.all([loadImg(ASSETS.logo), loadImg(ASSETS.motif)]);
  const c0 = document.createElement('canvas'); c0.width = c0.height = DEV.phone ? 1024 : 2048; const g = c0.getContext('2d'); if (!DEV.phone) g.scale(2, 2);
  // crown sign: the original NYATI channel-letter wordmark (traced from the brochure's vector logo)
  const [nw, lh] = await Promise.all([loadImg(ASSETS.nyatiWord), loadImg(ASSETS.logoHi)]);
  if (nw) { const sc = Math.min(984 / nw.width, 236 / nw.height); g.drawImage(nw, (1024 - nw.width * sc) / 2, (256 - nw.height * sc) / 2, nw.width * sc, nw.height * sc); }
  // gate sign: NYATI ELENOR emblem logo at full brochure resolution (tinted by the sign colour)
  const lg = lh || logo;
  if (lg) { const sc = Math.min(1000 / lg.width, 244 / lg.height); g.drawImage(lg, (1024 - lg.width * sc) / 2, 256 + (256 - lg.height * sc) / 2, lg.width * sc, lg.height * sc); }
  window.__emblemSrc = lh;
  g.save(); g.beginPath(); g.rect(0, 512, 512, 512); g.clip();
  g.fillStyle = '#E9E1D3'; g.fillRect(0, 512, 512, 512);
  const gr = g.createRadialGradient(300, 700, 20, 300, 700, 210); gr.addColorStop(0, '#E8CF92'); gr.addColorStop(1, '#B98E45');
  g.fillStyle = gr; g.beginPath(); g.arc(300, 700, 170, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#475941'; g.beginPath(); g.arc(170, 860, 120, Math.PI, Math.PI * 2); g.fill(); g.fillRect(50, 860, 240, 164);
  g.strokeStyle = '#1F2B55'; g.lineWidth = 6; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(380, 940, 60 + i * 26, Math.PI * 1.05, Math.PI * 1.6); g.stroke(); }
  const R0 = RNG(3); g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 400; i++) g.fillRect(R0() * 512, 512 + R0() * 512, 2, 2);
  g.restore();
  g.save(); g.beginPath(); g.rect(512, 512, 512, 512); g.clip();
  g.fillStyle = '#18244D'; g.fillRect(512, 512, 512, 512);
  if (motif) { const t = document.createElement('canvas'); t.width = motif.width; t.height = motif.height; const tg = t.getContext('2d');
    tg.drawImage(motif, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#D9B96E'; tg.fillRect(0, 0, t.width, t.height);
    for (let r = 0; r < 4; r++) g.drawImage(t, 512 - r * 140, 560 + r * 118, 1100, 155); }
  g.fillStyle = '#C7A553'; g.fillRect(560, 960, 416, 6);
  g.restore();
  const AS = DEV.phone ? .5 : 2; const c = document.createElement('canvas'); c.width = Math.round(2048 * AS); c.height = Math.round(2560 * AS); /* + photo-tree band */ const G = c.getContext('2d'); G.scale(AS, AS); G.imageSmoothingQuality = 'high';
  G.drawImage(c0, 0, 0, 1024, 1024);
  if (window.__emblemSrc) { const L = window.__emblemSrc, E = window.__EMB || [0, 0, 1, 1]; G.drawImage(L, E[0], E[1], E[2], E[3], 8, 1544, 496, 496); }
  leafSprite(G, 1024, 0, 512, { n: 1100, len: .05, wid: .5, seed: 11 });
  leafSprite(G, 1536, 0, 512, { n: 1700, len: .036, wid: .32, seed: 23 });
  frondSprite(G, 1024, 512, 1024, 256); grassSprite(G, 1024, 768, 1024, 256); flowerSprite(G, 1536, 1024, 512);
  const [tc, ta, tp] = await Promise.all([loadImg(ASSETS.tex.canopy), loadImg(ASSETS.tex.aerial), loadImg(ASSETS.tex.palm)]);
  if (tc) G.drawImage(tc, 0, 1024, 512, 512); if (ta) G.drawImage(ta, 512, 1024, 512, 512); if (tp) G.drawImage(tp, 1024, 1024, 512, 250);
  const tsrc = AS <= 1 && ASSETS.tex.treesHalf || ASSETS.tex.trees, tt = tsrc && await loadImg(tsrc);   // smaller atlas: the half-size band they draw anyway
  if (tt) G.drawImage(tt, 0, 2048, 2048, 512); else console.warn('atlas: photo-tree band missing');
  return c;
}

/* ---------- materials and skies: progressive streaming (instant first view, detail sharpens in the background) ----------
   The same code serves the web build (URLs, cached by the service worker) and the single-file build (data URIs). */
const DEV = (() => { const coarse = matchMedia('(pointer: coarse)').matches, sw = Math.min(screen.width, screen.height), mem = navigator.deviceMemory || 8;
  const shortSide = Math.min(window.innerWidth || sw, window.innerHeight || screen.height);
  const touchCap = (navigator.maxTouchPoints > 0) || shortSide < 900;
  const phone = (coarse && sw < 600) || window.innerWidth < 600, tablet = coarse && !phone, q = new URLSearchParams(location.search);
  let maxTex = phone ? 1024 : tablet ? 2048 : 4096; if (mem <= 4) maxTex = Math.min(maxTex, phone ? 1024 : 2048);
  if (phone && mem <= 3) maxTex = 512;   // 2–3 GB Android phones: the 1K set (~190 MB of GPU memory) is what gets them closed
  if (+q.get('tex')) maxTex = +q.get('tex');
  // On phones (hosted build), swap UI/plan/core images to 50% variants (all <= 1024px)
  if (phone && typeof ASSETS !== 'undefined' && ASSETS.web) {
    const toPhone = u => typeof u === 'string' ? u.replace(/^(assets\/v11\/(?:core|img)\/)(?!phone\/)/, '$1phone/') : u;
    ASSETS.logo = toPhone(ASSETS.logo); ASSETS.logoHi = toPhone(ASSETS.logoHi);
    ASSETS.motif = toPhone(ASSETS.motif); ASSETS.nyatiWord = toPhone(ASSETS.nyatiWord);
    if (ASSETS.tex) for (const k of Object.keys(ASSETS.tex)) if (k !== 'trees') ASSETS.tex[k] = toPhone(ASSETS.tex[k]);
    if (ASSETS.img) for (const k of Object.keys(ASSETS.img)) ASSETS.img[k] = toPhone(ASSETS.img[k]);
  }
  return { phone, tablet, touchCap, coarse, mem, maxTex, maxTex0: maxTex, sky: phone ? '2k' : '8k' }; })();
/* Memory guard. Safari closes a page that outgrows the memory of a 3–4 GB iPad or iPhone, and Chrome does the same on low-memory Android
   phones; the browser then reloads it. While the tour is on screen it notes the material size it runs (or is loading) at, and clears the note
   when the page is hidden or left. A note still there on the next visit means the last one was stopped while showing: from then on this
   browser opens the tour one size smaller, for a week (so a device that cannot hold the larger size is not stopped on every other visit). */
const MEMKEY = 'elenor.running', CAPKEY = 'elenor.cap';
const memGuard = (() => { let prev = null, kept = null;
  try { prev = JSON.parse(localStorage.getItem(MEMKEY) || 'null'); kept = JSON.parse(localStorage.getItem(CAPKEY) || 'null'); } catch (err) { console.warn('memory guard: storage unavailable', err); }
  let cap = 0;
  if (prev && prev.tex >= 1024 && Date.now() - prev.t < 864e5) { cap = prev.tex / 2;
    try { localStorage.setItem(CAPKEY, JSON.stringify({ tex: Math.min(cap, kept && kept.tex || cap), t: Date.now() })); } catch (err) { console.warn('memory guard: storage unavailable', err); }
    console.warn('memory guard: the last visit stopped while showing', prev.tex + ' px materials; opening at', cap, 'for the next week'); }
  else if (kept && Date.now() - kept.t < 6048e5) cap = kept.tex;
  if (cap && !new URLSearchParams(location.search).get('tex')) { DEV.maxTex0 = Math.min(DEV.maxTex0, cap); DEV.maxTex = Math.min(DEV.maxTex, cap); DEV.memCap = cap; }
  let want = 0;
  const note = n => { if (n != null) want = Math.max(want, n); try { if (document.visibilityState === 'visible' && want >= 1024) localStorage.setItem(MEMKEY, JSON.stringify({ tex: want, t: Date.now() })); else localStorage.removeItem(MEMKEY); } catch (err) { console.warn('memory guard: storage unavailable', err); } };
  const clear = () => { try { localStorage.removeItem(MEMKEY); } catch (err) { console.warn('memory guard: storage unavailable', err); } };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' ? note() : clear());
  addEventListener('pagehide', clear);
  return { note, done: n => { want = n; note(); } }; })();
const BMO = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
const frameTick = () => new Promise(r => { let done = false; const cb = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(cb); setTimeout(cb, 30); });
// big GPU uploads (material layers, mip generation, skies) wait until the view has been still for a moment, so they never
// land in the middle of a drag or flight; after 4 s they go ahead anyway
const calmTick = (maxMs = 4000) => new Promise(res => { const t0 = performance.now();
  const f = () => { const n = performance.now(); if (typeof M === 'undefined' || (n - M.moveT > 300 && !flight) || n - t0 > maxMs) res(); else requestAnimationFrame(f); };
  requestAnimationFrame(f); });
/* The single-file build carries its images as data: URIs. Viewers that restrict network requests (a sandboxed preview pane, a strict
   content-security policy) refuse fetch() on those, which left the tour on its smallest textures with no sky and retrying forever.
   Embedded assets are therefore decoded here, in slices so that a large image never blocks a frame; only real URLs go to fetch(). */
async function dataBytes(u) {
  const i = u.indexOf(','), head = u.slice(5, i), mime = head.split(';')[0] || 'application/octet-stream';
  if (!/;base64/i.test(head)) return { mime, parts: [new TextEncoder().encode(decodeURIComponent(u.slice(i + 1)))] };
  const parts = [], STEP = 1 << 20; let t = performance.now();   // 1 MiB of base64 at a time (a multiple of 4 characters)
  for (let o = i + 1; o < u.length; o += STEP) { const seg = u.slice(o, Math.min(u.length, o + STEP));
    if (Uint8Array.fromBase64) parts.push(Uint8Array.fromBase64(seg));
    else { const b = atob(seg), a = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) a[k] = b.charCodeAt(k); parts.push(a); }
    if (performance.now() - t > 6) { await new Promise(r => setTimeout(r, 0)); if (typeof M !== 'undefined' && performance.now() - M.moveT < 200) await calmTick(2500); t = performance.now(); } }   // never in the middle of a drag
  return { mime, parts }; }
async function fetchBlob(url) {
  if (url.startsWith('data:')) { const d = await dataBytes(url); return new Blob(d.parts, { type: d.mime }); }
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' → ' + r.status); return r.blob(); }
async function fetchBuf(url) { return (await fetchBlob(url)).arrayBuffer(); }
async function fetchBitmap(url) { return createImageBitmap(await fetchBlob(url), BMO); }
let texLevel = 0;
function fitBitmap(b, N) { // a decoded layer at exactly N×N (when the browser ignored the resize hint)
  if (b.width === N && b.height === N) return b;
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(N, N) : Object.assign(document.createElement('canvas'), { width: N, height: N });
  const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, N, N); if (b.close) b.close(); return c; }
async function loadTier(t, onP, cap) { // one resolution tier of the 16 material layers (albedo + height); swaps in atomically when complete
  const order = ASSETS.texOrder, N = Math.min(t.size, cap || t.size); let set; memGuard.note(N);   // the size being loaded counts too: memory peaks while both sets exist   // cap: decode a larger tier down to what this device should hold
  const useKtx2 = N === t.size && !!(t.ktx2Pack || t.ktx2Base);
  if (useKtx2) {
    try {
      const { fmtRGBA } = await eng.initBasis();
      set = eng.beginCompressedTexSet(8, N, Math.max(0, order.length - 16), fmtRGBA.glFmt);
      const packBuf = t.ktx2Pack ? await fetchBuf(t.ktx2Pack) : null;
      for (let i = 0; i < order.length; i++) {
        const name = order[i];
        const ab = packBuf ? new Uint8Array(packBuf, t.ktx2Index[name][0], t.ktx2Index[name][1]) : await fetchBuf(t.ktx2Base + name + '.ktx2');
        const { mips } = await eng.transcodeKtx2(ab, false);
        await calmTick(); eng.uploadCompressedLayerTo(set, i < 16 ? i >> 3 : 1, i < 16 ? i & 7 : i - 8, mips);
        if (onP) onP((i + 1) / order.length); await frameTick();
      }
      await calmTick(); eng.commitTexSet(set, ASSETS.gainA, ASSETS.gainB); texLevel = N; memGuard.done(N);
      const err = eng.gl.getError(); if (err) console.warn('GL error after KTX2 tier', t.size, err);
      return true;
    } catch (err) {
      console.warn('KTX2 tier ' + t.size + ' fallback to WebP:', err);
      if (set) { eng.dropTexSet(set); set = null; }
    }
  }
  const bo = N < t.size ? Object.assign({ resizeWidth: N, resizeHeight: N, resizeQuality: 'high' }, BMO) : BMO;
  try {
    set = eng.beginTexSet(8, N, Math.max(0, order.length - 16));   // layers past the 16 materials (tree impostors) extend the second array
    let blobs;
    if (t.pack) { const buf = await fetchBuf(t.pack);
      blobs = order.map(n => [0, 1].map(k => Promise.resolve(new Blob([new Uint8Array(buf, t.index[n][k * 2], t.index[n][k * 2 + 1])], { type: 'image/webp' })))); }
    else blobs = order.map(n => [fetchBlob(t.maps ? t.maps[n].a : t.base + n + '.webp'), fetchBlob(t.maps ? t.maps[n].h : t.base + n + '_h.webp')]);
    for (let i = 0; i < order.length; i++) { // decode one material at a time (bounded memory), upload one per frame (no hitching)
      const [ab, hb] = await Promise.all(blobs[i]); blobs[i] = null;
      let [al, ht] = await Promise.all([createImageBitmap(ab, bo), createImageBitmap(hb, bo)]); al = fitBitmap(al, N); ht = fitBitmap(ht, N);
      await calmTick(); eng.uploadLayerTo(set, i < 16 ? i >> 3 : 1, i < 16 ? i & 7 : i - 8, al, ht); if (al.close) al.close(); if (ht.close) ht.close();
      if (onP) onP((i + 1) / order.length); await frameTick(); }
    await calmTick(); eng.commitTexSet(set, ASSETS.gainA, ASSETS.gainB); texLevel = N; memGuard.done(N);
    const err = eng.gl.getError(); if (err) console.warn('GL error after tier', t.size, err);
    return true;
  } catch (err) { console.warn('material tier ' + t.size + ' unavailable', err); if (set) eng.dropTexSet(set); return false; } }
const skyLevel = {}, skyBusy = {}, skyFail = {};
async function loadSky(tod, lv) { const s = (ASSETS.sky || {})[tod], F = skyFail[tod + lv] || (skyFail[tod + lv] = { n: 0, at: 0 });
  if (!s || (!s[lv] && !s[lv + '_ktx2']) || F.n >= 3 || performance.now() < F.at) return false;   // three attempts, 5 s apart; after that the procedural sky stays
  try {
    if (s[lv + '_ktx2']) {
      try {
        const ab = await fetchBuf(s[lv + '_ktx2']);
        const k = await eng.transcodeKtx2(ab, true);
        if (lv !== '2k' || skyLevel[tod]) await calmTick();
        eng.setCompressedPano(tod, k.w, k.h, k.mips, k.glFmt); skyLevel[tod] = lv; return true;
      } catch (e) { if (!s[lv]) throw e; console.warn('sky ktx2 fallback', tod, lv, e); }
    }
    const b = await fetchBitmap(s[lv]); if (lv !== '2k' || skyLevel[tod]) await calmTick(); eng.setPano(tod, b); if (b.close) b.close(); skyLevel[tod] = lv; return true; }
  catch (e) { F.n++; F.at = performance.now() + 5000; console.warn('sky', tod, lv, 'attempt', F.n, 'of 3', e); return false; } }
const skyLv = k => { const s = (ASSETS.sky || {})[k] || {}, L = ['2k', '4k', '8k'], cap = DEV.phone ? '2k' : (DEV.tablet || DEV.tier !== 'high') ? '4k' : DEV.sky; for (let i = L.indexOf(cap); i > 0; i--) if (s[L[i]] || s[L[i] + '_ktx2']) return L[i]; return '2k'; };   // the device's sky size, or the largest this build carries
function ensurePano(k) { // switching time of day: low-res sky at once, full resolution right after
  if (skyLevel[k] || skyBusy[k] || !eng) return; const F = skyFail[k + '2k']; if (F && (F.n >= 3 || performance.now() < F.at)) return; skyBusy[k] = true;
  loadSky(k, '2k').then(() => k === 'studio' || skyLv(k) === '2k' || loadSky(k, skyLv(k))).finally(() => { skyBusy[k] = false; }); }
let chipBy = null;   // who shows the chip: 'tex' (material downloads) or 'gl' (full shader still building)
function chip(text, p, by) { const c = $('#hdChip'); if (!c) return; if (text == null) { if (by && chipBy !== by) return; chipBy = null; c.classList.remove('on'); return; }
  chipBy = by || 'tex'; c.classList.add('on'); c.querySelector('b').textContent = text; c.querySelector('i').style.transform = `scaleX(${p || 0})`; }
async function enhance(t0) { // background: material tiers up to what this device can hold, then the full-resolution sky
  const ladder = DEV.phone ? [1024] : DEV.tablet ? [1024, 2048] : [2048, 4096];   // phones stop at 1K, desktops jump 512 → 2K → 4K
  const avail = ASSETS.tiers.filter(t => t.size > texLevel && t.size <= DEV.maxTex);
  let tiers = avail.filter(t => ladder.includes(t.size)); if (!tiers.length && avail.length) tiers = [avail[avail.length - 1]];
  if (!tiers.length && texLevel < DEV.maxTex) { const big = ASSETS.tiers.find(t => t.size > DEV.maxTex); if (big) tiers = [Object.assign({}, big, { cap: DEV.maxTex })]; }
  for (const t of tiers) { const n = Math.min(t.size, t.cap || t.size), lab = (n >= 4096 ? '4K' : n >= 2048 ? '2K' : n >= 1024 ? 'HD' : '') + ' materials';
    await loadTier(t, p => chip('Sharpening · ' + lab, p), t.cap); }
  chip(null);
  console.log((texLevel >= 4096 ? '4K' : texLevel + 'px') + ' materials on loaded in', Math.round(performance.now() - t0), 'ms');
  if (skyLv(S.tod) !== '2k') await loadSky(S.tod, skyLv(S.tod));
  if (!DEV.phone) {
    for (const k of ['dusk', 'night', 'day']) if (!skyLevel[k]) await loadSky(k, '2k');
    if (ASSETS.img && ASSETS.img.sky_dusk) { const [sd, sn] = await Promise.all([loadImg(ASSETS.img.sky_dusk), loadImg(ASSETS.img.sky_night)]); if (sd) eng.setSky('dusk', sd); if (sn) eng.setSky('night', sn); }
  } else if (ASSETS.img && ASSETS.img['sky_' + S.tod]) {
    const sc = await loadImg(ASSETS.img['sky_' + S.tod]); if (sc) eng.setSky(S.tod, sc);
  }
}

let texQueue = Promise.resolve();
function retexture() { // after a profile change: stream up to the new ceiling, or re-decode at the lower one to free video memory
  texQueue = texQueue.then(async () => {
    if (!eng || !ASSETS.tiers) return;
    if (texLevel > DEV.maxTex) { const t = ASSETS.tiers.find(x => x.size === DEV.maxTex) || ASSETS.tiers.find(x => x.size > DEV.maxTex);
      if (t) { await loadTier(t, p => chip('Adjusting materials', p), DEV.maxTex); chip(null); console.log('materials now', texLevel); } }
    else if (texLevel < DEV.maxTex) await enhance(performance.now());
  }).catch(e => console.warn('retexture', e)); }
/* ?stats=1: live frame time, profile, motion step, GPU time, scene size and memory (performance testing on target devices) */
function startStats() {
  const el = $('#stats'); if (!el) return; el.hidden = false; let n = 0, t0 = performance.now(), fps = 0, lastF = 0, ft = [];
  const tick = now => { n++; if (lastF) ft.push(now - lastF); lastF = now; if (ft.length > 120) ft.shift();
    if (now - t0 > 500) { fps = n * 1000 / (now - t0); n = 0; t0 = now; const s = ft.slice().sort((a, b) => a - b), p95 = s[Math.floor(s.length * .95)] || 0;
      const mem = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(0) + ' MB JS' : '';
      el.textContent = `${QNAME[DEV.tier]} (${QUAL.mode})  ${fps.toFixed(0)} fps  p95 ${p95.toFixed(1)} ms\nmotion step ${M.lv}/${LADDER.length - 1}  gpu ${M.tq ? M.gpu.toFixed(1) + ' ms' : 'n/a'}  still ${M.accN}/${P.accum}\n` +
        `${canvas.width}×${canvas.height}  materials ${texLevel}px  verts ${curScene ? (curScene.verts / 1e6).toFixed(2) + 'M' : '-'}  drawn ${eng.lastDrawn ? (eng.lastDrawn / 1e6).toFixed(2) + 'M' : '-'}\n${mem}`; }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick); }

/* ---------- camera helpers ---------- */
function orbitFromView(v) { const d = V3.sub(v.eye, v.target), r = V3.len(d);
  return { target: v.target.slice(), r, yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1] / r), fov: v.fov }; }
function orbitEye(o) { const cp = Math.cos(o.pitch); return [o.target[0] + o.r * cp * Math.sin(o.yaw), o.target[1] + o.r * Math.sin(o.pitch), o.target[2] + o.r * cp * Math.cos(o.yaw)]; }
function lookFrom(c) { const d = V3.norm(V3.sub(c.target, c.eye)); // interiors: a ~20 mm architectural lens instead of the extreme wide angle
  return { eye: c.eye.slice(), yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1]), fov: c.fov * (c.fov > 78 ? .9 : .88), base: Math.atan2(d[0], d[2]) }; }
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
/* 3D plan stop: an orbit around the cut-away model of the flat */
const porb = { target: [0, 0, 0], r: 24, yaw: .35, pitch: .95, fov: 40, L: { rMin: 5, rMax: 70, pMin: .28, pMax: 1.52 }, box: [-1, -1, 1, 1] };
const planView = () => S.mode === 'int' && S.room === 'plan';
const roomName = k => k === 'plan' && S.sel && S.sel.xf ? ROOM_NAMES.inTower : ROOM_NAMES[k];   // the plan stop of a placed residence is the floor in the tower, not a separate model
const curOrb = () => S.mode === 'ext' ? orbit : porb;
const curLim = () => S.mode === 'ext' ? viewLimits(EXTERIOR_VIEWS[S.view].key) : porb.L;
function fitOrbit(o, e) { // smallest orbit radius that keeps the whole model (plan box e, walls 1.5 m high) on screen
  const asp = (cssW || canvas.clientWidth || 16) / Math.max(1, cssH || canvas.clientHeight || 9), ty = Math.tan(viewFov(o.fov) * Math.PI / 360) * .9, tx = ty * asp;
  const C = []; for (const x of [e[0], e[2]]) for (const z of [e[1], e[3]]) for (const y of [0, 1.5]) C.push([x, y, z]);
  for (let r = 6; r < 200; r *= 1.04) { const q = Object.assign({}, o, { r }), eye = orbitEye(q), f = V3.norm(V3.sub(q.target, eye)), rt = V3.norm(V3.cross(f, [0, 1, 0])), up = V3.cross(rt, f);
    if (C.every(c => { const d = V3.sub(c, eye), z = V3.dot(d, f); return z > .5 && Math.abs(V3.dot(d, rt)) / z < tx && Math.abs(V3.dot(d, up)) / z < ty; })) return r; }
  return 60; }
/* how far each view pulls back: far enough to take in the whole project, never so far that the towers shrink into the generic surroundings
   (aerial home 331 m, front 113 m, back 233 m; measured frames in tools/zoomcheck.py) */
const viewLimits = k => { const RMAX = REAL_CTX ? { aerial: 360, front: 150, back: 270 } : { aerial: 440, front: 205, back: 300 };
  return k === 'roof' ? { rMin: 22, rMax: 95, pMin: .14, pMax: 1.25 } : { rMin: 28, rMax: RMAX[k] || 440, pMin: -.12, pMax: 1.48 }; };
/* the exterior camera stays inside the modelled context: above the ground everywhere and, once it has left the site, above the trees and the
   neighbouring blocks. Pulling back from an eye-level view therefore rises over them (a crane move) instead of passing through trunks,
   roofs or the hill behind. The authored home views all sit above this floor, so none of them changes. */
function eyeFloor(e) { const d = Math.hypot(e[0] + 20, e[2]), g = typeof terrH === 'function' ? Math.max(0, terrH(e[0], e[2])) : 0;
  let floor = g + 1.4;
  if (REAL_CTX) floor += ctxRoof(e[0], e[2]);
  else floor += 18 * smooth(118, 175, d) + 34 * smooth(215, 300, d);
  if (Math.abs(e[0]) < 42 && Math.abs(e[2]) < 14) floor = Math.max(floor, 115.2);
  return floor; }

/* ---------- UI builders ---------- */
function buildUI() {   // the view chips, section switch, residence rail and caption are React components (ViewChips, Header, UnitRail, Caption)
  tourEl.classList.toggle('mir', S.mode === 'int' && !!(S.sel && S.sel.mirror)); tourEl.classList.toggle('sel', S.mode === 'int' && !!S.sel);
  tourEl.classList.toggle('int', S.mode === 'int'); tourEl.classList.toggle('dhv', planView());
  updateCaption();
}
function updateCaption() { S.capN = (S.capN || 0) + 1; uiNotify(); }   // a new caption: React replays its entrance
function captionData() { // what the caption shows for the current stop
  let idx, total, title, line, meta, kicker, btn;
  if (S.mode === 'ext') { const v = EXTERIOR_VIEWS[S.view]; idx = S.view + 1; total = EXTERIOR_VIEWS.length; title = v.title; line = v.cap; meta = v.meta; kicker = 'The Towers';
    btn = v.key === 'aerial' ? 'View master plan' : (v.key === 'front' ? 'View elevation' : 'View rendition'); }
  else { const u = UNITS[S.unit], r = u.rooms[S.room], su = S.sel && INV.units[S.sel.id]; idx = ROOM_KEYS.indexOf(S.room) + 1; total = ROOM_KEYS.length; title = roomName(S.room); line = r.cap; meta = r.meta;
    if (S.room === 'plan' && su && S.sel.xf) { line = inTowerCaption(su); meta = `${su.plan.title} · ${fmtSqft(su.plan.sqft)} sq.ft. · Brochure p. ${su.page} · Drag to turn · Scroll or pinch to zoom`; }   // in the tower: this unit's own brochure plan
    kicker = su ? `Unit ${su.pos} · ${ord(su.floor)} · Tower ${su.tower}` : `${u.name} · ${u.area}`; if (su && S.sel.mirror) meta += ' · Shown mirrored, as this unit is built';
    btn = 'View unit plan'; }
  return { n: S.capN || 0, kicker, idx: `${String(idx).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, title, line, meta, btn };
}
function viewChips() { // the row of stops along the bottom
  if (S.mode === 'ext') return EXTERIOR_VIEWS.map((v, i) => ({ key: 'v' + i, n: '0' + (i + 1), label: v.chip, on: i === S.view }));
  return ROOM_KEYS.map((k, i) => ({ key: k, n: '0' + (i + 1), label: roomName(k), on: k === S.room }));
}
function pickChip(key) { stopAuto();
  if (key[0] === 'v' && S.mode === 'ext') { goView(+key.slice(1)); return; }
  if (planView() && key !== 'plan') diveTo(key); else goRoom(S.unit, key); }
function pickType(i) { stopAuto(); S.sel = null; goRoom(i, S.room); }   // the residence rail (types without a chosen unit)

/* ---------- navigation ---------- */
/* ---- rendered stops (see RENDER_STOPS): the panorama replaces the live room at that stop; live 3D stays one tap away ---- */
const RTEX = {};
/* a rendered image that fails to load is retried twice, a few seconds apart, then left alone: the live 3D view simply stays (the error is logged each time) */
function mayLoad(G) { return (G.fails || 0) < 3 && performance.now() >= (G.retryAt || 0); }
function loadFailed(G) { G.fails = (G.fails || 0) + 1; G.retryAt = performance.now() + 4000; }
function rstopSpec() { const u = UNITS[S.unit]; return u && typeof RENDER_STOPS !== 'undefined' ? RENDER_STOPS[u.id + ':' + S.room] : null; }
function rstopKey() {
  if (S.mode !== 'int' || planView() || !S.room || S.room === 'plan') return null;
  const R = rstopSpec(), k = R && R.tods.includes(S.tod) ? UNITS[S.unit].id + ':' + S.room + ':' + S.tod : null;
  return k && (ASSETS.renders || {})[k] ? k : null; }
function rstopLoad(k, then) { // fetch and upload once; `then` runs when it is on the GPU
  const A = (ASSETS.renders || {})[k]; if (!A || !eng) return; const R = RTEX[k] || (RTEX[k] = { tex: null, busy: false, wait: [] });
  if (R.tex) { if (then) then(R); return; } if (then) R.wait.push(then); if (R.busy || !mayLoad(R)) return; R.busy = true;
  const url = DEV.phone ? (A['2k'] || A['4k']) : (A['4k'] || A['2k']);
  fetchBitmap(url).then(b => { R.tex = eng.panoTexture(b); if (b.close) b.close(); const w = R.wait; R.wait = []; w.forEach(f => f(R)); })
    .catch(e => { loadFailed(R); console.error('rendered stop', k, e); }).finally(() => { R.busy = false; }); }
function rstopPreload() { // on the plan stage: this residence's rendered stops come down in the background
  if (S.mode !== 'int' || !planView()) return; const u = UNITS[S.unit]; if (!u || typeof RENDER_STOPS === 'undefined') return;
  for (const [k, R] of Object.entries(RENDER_STOPS)) { if (!k.startsWith(u.id + ':')) continue;
    for (const t of R.tods) { const kk = k + ':' + t; if ((ASSETS.renders || {})[kk] && !(RTEX[kk] && (RTEX[kk].tex || RTEX[kk].busy))) rstopLoad(kk); } } }
/* ---- baked light probes (live rooms): path-traced indirect light for this residence, see engine giIrr ---- */
const GIT = {}, GI_OFF = new URLSearchParams(location.search).get('gi') === '0';
function giNow() {
  if (GI_OFF || S.mode !== 'int' || planView() || !curScene || !curScene.interior) return null;
  const u = UNITS[S.unit], k = u.id + ':' + S.tod, A = (ASSETS.gi || {})[k]; if (!A) return null;
  const G = GIT[k] || (GIT[k] = { busy: false, tex: null });
  if (!G.tex && !G.busy) { G.busy = true;
    fetchBitmap(A.url).then(b => { G.tex = eng.giTexture(b); if (b.close) b.close(); const m = A.meta;
      Object.assign(G, { mn: new Float32Array(m.mn), n: new Float32Array(m.n), step: m.step, cols: m.cols, k: m.k || 1 }); M.dirty = true; })
      .catch(e => console.error('baked light', k, e)).finally(() => { G.busy = false; }); }
  if (!G.tex) return null;
  const F = FLATS[u.id], st = F && F.stops[S.room], Q = ROT[(st && st.rot) || 0]; G.rot = new Float32Array([Q[0], Q[2], Q[1], Q[3]]);
  G.k = ((A.meta.stopK || {})[S.room] || 1) * (A.meta.k || 1); return G; }
/* ---- rendered stills on exterior views (RENDER_VIEWS) ---- */
const STX = {}; let SV_AMT = 0, SV_HOME = 0;
function stillSpec() {
  if (S.mode !== 'ext' || flight || typeof RENDER_VIEWS === 'undefined') return null; const v = EXTERIOR_VIEWS[S.view], R = v && RENDER_VIEWS[v.key];
  if (!R || !R.tods.includes(S.tod)) return null; const k = 'ext:' + v.key + ':' + S.tod; return (ASSETS.renders || {})[k] ? { R, k } : null; }
function stillNow(dt) { // the still to lay over this frame (with its fade), or null
  const sp = S.rview === false ? null : stillSpec(); let home = false, T = null;
  if (sp) { const G = STX[sp.k] || (STX[sp.k] = { tex: null, busy: false });
    if (!G.tex && !G.busy && mayLoad(G)) { G.busy = true; const A = ASSETS.renders[sp.k], url = DEV.phone ? (A['2k'] || A['4k']) : (A['4k'] || A['2k']);
      fetchBitmap(url).then(b => { G.tex = eng.stillTexture(b); if (b.close) b.close(); const c = sp.R.cam;
        const pr = M4.persp(c.fov * Math.PI / 180, c.aspect, .5, 9000); pr[9] = pr[5] * c.shiftTan; G.svp = M4.mul(pr, M4.lookAt(c.eye, c.target, [0, 1, 0])); G.cam = c; })
        .catch(e => { loadFailed(G); console.error('rendered view', sp.k, e); }).finally(() => { G.busy = false; }); }
    if (G.tex) { T = G; const c = G.cam, d0 = V3.norm(V3.sub(c.target, c.eye)), d1 = V3.norm(V3.sub(cam.target, cam.eye));
      home = V3.len(V3.sub(cam.eye, c.eye)) < .15 && (d0[0] * d1[0] + d0[1] * d1[1] + d0[2] * d1[2]) > .99999 && Math.abs((cam.shiftTan || 0) - c.shiftTan) < .003 && !cam.offX && !cam.offY; } }
  SV_HOME = home ? SV_HOME + dt : 0;
  const want = home && SV_HOME > .35 ? 1 : 0, prev = SV_AMT;
  SV_AMT = want ? Math.min(1, SV_AMT + dt / .7) : Math.max(0, SV_AMT - dt / .2);
  if (SV_AMT !== prev) M.dirty = true;
  return T && SV_AMT > .001 ? T : null; }
let RSHOW = null;   // the key whose panorama is on screen (it is switched in under a cross-fade, never popped)
function rstopNow() { // the panorama to draw this frame, if any
  const k = S.rview === false ? null : rstopKey();
  if (!k) { RSHOW = null; return null; }
  const R = RTEX[k];
  if (RSHOW === k && R && R.tex) return R;
  if (R && R.tex && S.intro && S.intro.drop) { RSHOW = k; return R; }   // arriving in the room: the panorama is ready, so the room arrives rendered
  if (!(R && R.busy) && !(R && R.tex)) rstopLoad(k);
  else if (R && R.tex && RSHOW !== k && !rstopNow.fading) { rstopNow.fading = true; fade(() => { RSHOW = k; M.dirty = true; rstopNow.fading = false; }); }
  return null; }
/* hero still of a rendered stop: its opening view path-traced again from the same eye at several times the panorama's pixel density.
   It is a patch of the same sphere, so it stays in register with the panorama as the visitor looks around; it fades in once loaded. */
const HTEX = {}; let HERO_AMT = 0;
function heroNow(dt, RS) {
  const R = RS ? rstopSpec() : null, k = R && R.hero ? UNITS[S.unit].id + ':' + S.room + '.hero:' + S.tod : null, A = k && (ASSETS.renders || {})[k];
  if (!A) { HERO_AMT = 0; return null; }
  const G = HTEX[k] || (HTEX[k] = { tex: null, busy: false });
  if (!G.tex && !G.busy && mayLoad(G)) { G.busy = true; const url = A['4k'] || A['2k'];   // 3 megapixels: the same file on every device
    fetchBitmap(url).then(b => { G.tex = eng.stillTexture(b); if (b.close) b.close(); M.dirty = true; })
      .catch(e => { loadFailed(G); console.error('hero still', k, e); }).finally(() => { G.busy = false; }); }
  if (!G.tex) { HERO_AMT = 0; return null; }
  if (HERO_AMT < 1) { HERO_AMT = Math.min(1, HERO_AMT + dt / .45); M.dirty = true; }
  const h = R.hero, m = rstopM3(), e = cam.eye;
  const dirOnly = M4.mul([m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -e[0], -e[1], -e[2], 1]);   // live room frame about the eye → rendered unit's frame
  return { tex: G.tex, svp: M4.mul(M4.mul(M4.persp(h.fov * Math.PI / 180, h.aspect, .05, 2000), M4.lookAt([0, 0, 0], h.dir, [0, 1, 0])), dirOnly), amt: HERO_AMT }; }
function rstopM3() { // live room frame (the plan turned by the stop's rotation) → the frame the panorama was rendered in
  const R = rstopSpec(), F = FLATS[UNITS[S.unit].id], st = F && F.stops[S.room], Q = ROT[(st && st.rot) || 0], sx = R.sx, sz = R.sz;
  return new Float32Array([sx * Q[0], 0, sz * Q[1], 0, 1, 0, sx * Q[2], 0, sz * Q[3]]); }
/* ---- Render option: one path-traced image for each exterior view and each room, shown on its own in place of the 3D view.
   It is a separate choice beside "3D view" (never laid over the live scene): the picture fills the stage, and can be dragged where
   the screen crops it. Images load on demand; one that cannot be loaded is retried twice and then the option is withdrawn. ---- */
const SHOT = { img: {}, key: null, pan: [.5, .5], t0: 0, shown: false };
function shotKey() { const A = ASSETS.shots || {}; let k = null;
  if (S.mode === 'ext') { if (!RES.open) k = 'ext:' + EXTERIOR_VIEWS[S.view].key; }
  else if (!planView() && S.room && S.room !== 'plan') k = UNITS[S.unit].id + ':' + S.room;
  return k && A[k] ? k : null; }
function shotLoad(k) { const G = SHOT.img[k] || (SHOT.img[k] = { el: null, busy: false });
  if (G.el || G.busy || !mayLoad(G)) return G; G.busy = true;
  const A = ASSETS.shots[k], im = new Image(); im.decoding = 'async'; im.alt = ''; im.draggable = false;
  im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { G.el = im; G.busy = false; }); };
  im.onerror = () => { G.busy = false; loadFailed(G); console.error('rendered view', k, 'could not be loaded (attempt ' + G.fails + ' of 3)'); };
  im.src = DEV.phone ? (A['2k'] || A['4k']) : (A['4k'] || A['2k']); return G; }
function shotThru(k) { return !!k && (ASSETS.shotThru || []).includes(k); }   // a room picture that is clear where its windows are
function shotOutlook(nowMs) {   // the outlook of the residence behind its rendered picture, through the camera the picture was taken with and the part of it on screen
  const k = SHOT.key, box = $('#shot'), im = box && box.firstElementChild; if (!shotThru(k) || !im || !im.naturalWidth || S.mode !== 'int') return;
  const time = (nowMs - S.t0) / 1000; let ok = false; try { ok = outReady(time, 'day'); } catch (err) { console.error(err); }
  box.classList.toggle('thru', ok); if (!ok) return;
  const W = box.clientWidth, H = box.clientHeight, iw = im.naturalWidth, ih = im.naturalHeight, kk = Math.max(W / iw, H / ih), du = W / (iw * kk), dv = H / (ih * kk), u0 = (1 - du) * SHOT.pan[0], v0 = (1 - dv) * SHOT.pan[1];
  const sig = [k, OUT.key, W, H, canvas.width, canvas.height, u0.toFixed(4), v0.toFixed(4)].join('|'); if (SHOT.outSig === sig) return; SHOT.outSig = sig;
  const P0 = OUT.at, st = P0.st, ty = Math.tan((Math.min(st.fov || 70, 72) - 6) * Math.PI / 360), tx = ty * iw / ih;   // the camera of the rendered pictures: the room's stop, 6° tighter (render/shots.py)
  const q = { eye: st.eye, target: st.target, tanY: dv * ty, asp: (du * tx) / (dv * ty), cx: (2 * (u0 + du / 2) - 1) * tx, cy: (1 - 2 * (v0 + dv / 2)) * ty };
  const env = Object.assign(extEnv(time, 'day'), { out: { M: new Float32Array([P0.xf.sx, 0, 0, 0, 1, 0, 0, 0, P0.xf.sz]), k: 1.42 } });   // the pictures are day-lit rooms exposed for the interior: the daylight outside stands a good stop brighter
  try { eng.renderOutlook(q, env); } catch (err) { console.error('outlook behind the picture could not be drawn', err); box.classList.remove('thru'); } }
function shotPan(dx, dy) { // drag: move the picture inside the stage along whichever side the screen crops
  const box = $('#shot'), im = box && box.firstElementChild; if (!im || !im.naturalWidth) return;
  const W = box.clientWidth, H = box.clientHeight, k = Math.max(W / im.naturalWidth, H / im.naturalHeight), ox = im.naturalWidth * k - W, oy = im.naturalHeight * k - H;
  const mir = tourEl.classList.contains('mir') ? -1 : 1;
  if (ox > 1) SHOT.pan[0] = clamp(SHOT.pan[0] - mir * dx / ox, 0, 1); if (oy > 1) SHOT.pan[1] = clamp(SHOT.pan[1] - dy / oy, 0, 1);
  im.style.objectPosition = (SHOT.pan[0] * 100).toFixed(2) + '% ' + (SHOT.pan[1] * 100).toFixed(2) + '%';
  box.classList.toggle('pan', ox > 1 || oy > 1); }
const RV = { sig: '', avail: false, on: false, busy: false };   // the 3D View / Render switch (React: RenderSwitch)
function rviewUI() {
  const box = $('#shot'); if (!box) return;
  const k = shotKey(), G0 = k ? SHOT.img[k] : null, avail = !!k && !(G0 && !G0.el && (G0.fails || 0) >= 3);
  const want = avail && S.shot ? k : null, G = want ? shotLoad(want) : null, ready = G && G.el ? want : null;
  const sig = [avail ? 1 : 0, S.shot ? 1 : 0, want || '', ready ? 'R' : ''].join('|');
  if (RV.sig === sig) return; RV.sig = sig;
  RV.avail = avail; RV.on = !!want; RV.busy = !!want && !ready; uiNotify();
  if (ready && SHOT.key !== ready) { box.replaceChildren(G.el); SHOT.key = ready; SHOT.pan = (SHOT_FOCUS[ready] || [.5, .5]).slice(); }
  if (ready) { shotPan(0, 0); if (!SHOT.shown) SHOT.t0 = performance.now(); }
  if (!ready) { box.classList.remove('thru'); SHOT.outSig = null; }
  SHOT.shown = !!ready; tourEl.classList.toggle('shot', !!ready); M.dirty = true; }
/* Some phones (iPhone Safari, WebGL over Metal) accept the main shader yet draw no geometry with it: only the sky shows and the towers
   are missing. Once the tour is up, a small off-screen render checks the towers really appear; if not, the lighter shader is swapped in,
   and if even that draws nothing the rendered pictures of each view are shown instead, so the building is always there.
   ?gltest=fail / fail2 simulate the first / both failures; ?diag=1 shows the result on screen. */
const GLCHECK = { stage: 'pending' };
async function glSelfCheck() {
  if (!eng || !extScene || GLCHECK.stage !== 'pending') return; GLCHECK.stage = 'testing';
  const q = new URLSearchParams(location.search).get('gltest') || '';
  const test = () => { try { return eng.selfTest(extScene, makeEnv(M.restT)); } catch (e) { console.warn('3D self-test failed to run', e); return 1; } };
  let a = test(); if (q.startsWith('fail')) a = 0; GLCHECK.main = +a.toFixed(3);
  if (a < .01) {
    console.warn('3D self-test: the main shader drew nothing on this device (' + (DEV.gpu || 'unknown GPU') + '); switching to the lighter shader');
    try { await eng.safeMain(); } catch (e) { console.warn('lighter shader unavailable', e); }
    let b = eng.safe ? test() : 0; if (q === 'fail2') b = 0; GLCHECK.safe = +b.toFixed(3);
    if (b < .01) { GLCHECK.stage = 'pictures'; console.warn('3D self-test: geometry still missing; showing the rendered pictures'); setShot(true); }
    else GLCHECK.stage = 'safe';
  } else GLCHECK.stage = 'ok';
  M.dirty = true;
  if (new URLSearchParams(location.search).get('diag') === '1') { const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:rgba(0,0,0,.8);color:#fff;font:12px/1.4 monospace;padding:8px;border-radius:6px;white-space:pre-wrap';
    const gl = eng.gl; d.textContent = '3D check: ' + JSON.stringify(GLCHECK) + '\nGPU: ' + (DEV.gpu || '?') + '\nunits ' + gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) + ' · frag vec ' + gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) + ' · hdr ' + eng.hdr + ' · ' + navigator.userAgent;
    d.onclick = () => d.remove(); document.body.appendChild(d); }
}
function setShot(on) { if (!!S.shot === on) return; S.shot = on; if (on && S.auto) stopAuto(); M.dirty = true; rviewUI(); }
let FADE_N = 0;
const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function fade(cb, push) {   // push: the outgoing still keeps moving in while the next view is prepared, then gives way to it (plan → room)
  const x = $('#xfade'), n = ++FADE_N; let ok = false;
  try { if (!eng.present()) { const bf = cam.fov; cam.fov = viewFov(bf); eng.render(curScene, cam, makeEnv(M.restT), { scale: 1, samples: P.msaa }); cam.fov = bf; M.dirty = true; }
    x.width = canvas.width; x.height = canvas.height; const g = x.getContext('2d'); g.drawImage(canvas, 0, 0); ok = true; } catch (e) { ok = false; }
  if (!ok) { const f = $('#fader'); f.classList.add('on'); setTimeout(() => { cb(); requestAnimationFrame(() => setTimeout(() => f.classList.remove('on'), 60)); }, 380); return; }
  const mir = tourEl.classList.contains('mir'); x.classList.toggle('mir', mir); x.classList.remove('go', 'zm'); x.style.opacity = 1; x.style.transform = mir ? 'scaleX(-1)' : 'none';
  if (push && !CALM) {
    // the scale runs on the compositor, so it stays fluid while the room's geometry is built and its first frames are drawn underneath
    void x.offsetWidth; x.classList.add('zm'); x.style.transform = (mir ? 'scaleX(-1) ' : '') + 'scale(1.4)';
    const done = () => { if (n !== FADE_N) return; x.classList.remove('zm'); x.style.opacity = ''; x.style.transform = ''; };
    setTimeout(() => { cb(); if (n !== FADE_N) return; requestAnimationFrame(() => requestAnimationFrame(() => { if (n !== FADE_N) return; x.style.opacity = 0; setTimeout(done, 1150); })); }, 120);
    return; }
  setTimeout(() => { cb(); if (n !== FADE_N) return; requestAnimationFrame(() => requestAnimationFrame(() => { if (n !== FADE_N) return; x.style.opacity = ''; x.style.transform = ''; x.classList.add('go'); })); }, 30); }
function ensureExtScene() {
  if (!eng) return null;
  if (!extScene || extScene._dropped) {
    extScene = eng.makeScene(buildExterior(), { id: 'ext', interior: false, shadowMin: [-150, -2, -110], shadowMax: [80, 131, 84] });
    extScene._dropped = false;
  }
  return extScene;
}
function evictInt() {
  for (const [k0, g0] of GEO) { GEO.delete(k0); if (eng) eng.dropGeo(g0); }
  for (const id in intCache) delete intCache[id];
  if (typeof clearFlatCaches === 'function') clearFlatCaches();
  for (const k in _preCPU) delete _preCPU[k];
  for (const k in RTEX) { const r = RTEX[k]; if (r && r.tex && eng) eng.dropTexture(r.tex); delete RTEX[k]; }
  for (const k in HTEX) { const h = HTEX[k]; if (h && h.tex && eng) eng.dropTexture(h.tex); delete HTEX[k]; }
  for (const k in GIT) { const g = GIT[k]; if (g && g.tex && eng) eng.dropTexture(g.tex); delete GIT[k]; }
  OUT.key = null; OUT.ok = false; OUT.at = null;
  if (eng) { eng.dropOut(true); eng.dropCube(); }
}
function goView(i, instant) {
  _navTok++;
  stopFlightHooks(); RES.flyIn = false; const v = EXTERIOR_VIEWS[i]; S.view = i; S.idle = 0; S.camEpoch++; S.sel = null; RES.prevView = i; if (RES.open) resClose(true);
  const to = orbitFromView(v);
  if (S.mode !== 'ext' || instant) {
    const enter = () => { if (S.mode !== 'ext' && DEV.phone) evictInt(); S.mode = 'ext'; curScene = ensureExtScene(); Object.assign(orbit, to); flight = null; cam.near = .5; S.cloud = 0; buildUI(); };
    if (instant) enter(); else fade(enter); return; }
  const from = { target: orbit.target.slice(), r: orbit.r, yaw: orbit.yaw, pitch: orbit.pitch, fov: orbit.fov };
  const lift = (v.key === 'roof' || EXTERIOR_VIEWS[S.prevView || 0]?.key === 'roof') ? .55 : .18;
  flight = { from, to, t: 0, dur: 3.0, lift }; S.prevView = i; buildUI();
}
/* plan-exact flats: the whole flat is uploaded once per unit and turn; each stop shares it with its own lighting region */
const GEO = new Map(), _preCPU = {}, _stopInflight = {};
let _urgentUnit = null, _navTok = 0;
const _idleSlice = () => new Promise(res => {
  const step = () => {
    if (typeof M !== 'undefined' && (performance.now() - M.moveT < 160 || flight)) { requestAnimationFrame(step); return; }
    res();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => step(), { timeout: 60 });
  else setTimeout(step, 4);
});
function _yieldFor(uid) { return () => (_urgentUnit === uid ? Promise.resolve() : _idleSlice()); }
function stopScene(ui, key) {
  const isLow = !!(DEV.phone || DEV.tier === 'low');
  const u = UNITS[ui], sp = stopParams(u, key), gk = u.id + ':' + sp.rot + (isLow ? ':L' : ':H');
  let G = GEO.get(gk);
  if (G) { GEO.delete(gk); GEO.set(gk, G); }
  else {
    const pre = _preCPU[gk]; if (pre) delete _preCPU[gk];
    const a = pre || sp.geo();
    G = {
      opaque: eng.uploadRoomMerged(a.o, sp.roomBoxes),
      trans: a.t.length ? eng.uploadRoomMerged(a.t, sp.roomBoxes) : null,
      instO: eng.uploadInstanced(a.insts, false, sp.roomBoxes),
      instT: eng.uploadInstanced(a.insts, true, sp.roomBoxes),
      verts: (a.o.length + a.t.length) / 13
    }; GEO.set(gk, G);
    geoTrim(gk);
  }
  return Object.assign({ opaque: G.opaque, trans: G.trans, instO: G.instO, instT: G.instT, verts: G.verts, geoKey: gk, visMask: sp.visMask, hasWin: sp.hasWin }, sp.params);
}
async function stopSceneAsync(ui, key, preGpu = true) {
  const isLow = !!(DEV.phone || DEV.tier === 'low');
  const u = UNITS[ui]; if (!u) return null;
  await ensureUnitSpec(u.id);
  const sp = await stopParamsAsync(u, key, _yieldFor(u.id));
  if (!sp) return null;
  const gk = u.id + ':' + sp.rot + (isLow ? ':L' : ':H');
  if (GEO.get(gk)) return stopScene(ui, key);
  if (!preGpu) {
    if (!_preCPU[gk]) { for (const k in _preCPU) delete _preCPU[k]; _preCPU[gk] = sp.geo(); }
    return null;
  }
  if (!_stopInflight[gk]) {
    const yieldFn = _yieldFor(u.id);
    _stopInflight[gk] = (async () => {
      const pre = _preCPU[gk]; if (pre) delete _preCPU[gk];
      if (!pre) await yieldFn();
      const a = pre || sp.geo();
      await yieldFn();
      const opq = eng.uploadRoomMergedAsync ? await eng.uploadRoomMergedAsync(a.o, sp.roomBoxes, yieldFn) : eng.uploadRoomMerged(a.o, sp.roomBoxes);
      const trn = a.t.length ? (eng.uploadRoomMergedAsync ? await eng.uploadRoomMergedAsync(a.t, sp.roomBoxes, yieldFn) : eng.uploadRoomMerged(a.t, sp.roomBoxes)) : null;
      await yieldFn();
      const instO = eng.uploadInstanced(a.insts, false, sp.roomBoxes);
      await yieldFn();
      const instT = eng.uploadInstanced(a.insts, true, sp.roomBoxes);
      const gNew = { opaque: opq, trans: trn, instO, instT, verts: (a.o.length + a.t.length) / 13 };
      GEO.set(gk, gNew);
      geoTrim(gk);
      return gNew;
    })().finally(() => { delete _stopInflight[gk]; });
  }
  await _stopInflight[gk];
  return stopScene(ui, key);
}
const _prefetchState = { q: Promise.resolve(), seen: new Set() };
function prefetchUnit(uiOrId) {
  if (!eng || typeof ensureUnitSpec !== 'function') return;
  const ui = typeof uiOrId === 'number' ? uiOrId : UNITS.findIndex(x => x.id === uiOrId);
  const u = UNITS[ui]; if (!u) return;
  const key = 'u:' + u.id + ':' + S.mode;
  if (_prefetchState.seen.has(key)) return;
  _prefetchState.seen.add(key);
  _prefetchState.q = _prefetchState.q.then(async () => {
    await ensureUnitSpec(u.id);
    const keep = DEV.tier === 'high' ? 3 : DEV.tier === 'mid' ? 2 : 1;
    const canUploadGpu = S.mode === 'ext' || GEO.size < keep || (UNITS[S.unit] && UNITS[S.unit].id === u.id);
    if (canUploadGpu) await stopSceneAsync(ui, S.room && S.room !== 'plan' ? S.room : 'living', true);
    else await flatGeoAsync(u, _yieldFor(u.id));
  }).catch(() => {}).finally(() => { setTimeout(() => _prefetchState.seen.delete(key), 3000); });
}
function prefetchRoom(roomKey) {
  if (!eng || !roomKey || roomKey === S.room || roomKey[0] === 'v') return;
  const u = UNITS[S.unit]; if (!u) return;
  const pk = 'r:' + u.id + ':' + roomKey;
  if (_prefetchState.seen.has(pk)) return;
  _prefetchState.seen.add(pk);
  _prefetchState.q = _prefetchState.q.then(async () => {
    await ensureUnitSpec(u.id);
    if (roomKey === 'plan') {
      if (!inTower() && !(DEV.phone || DEV.tier === 'low')) planScene(S.unit);
      return;
    }
    const canGpu = (DEV.tier === 'high' || DEV.tier === 'mid') && !DEV.phone;
    await stopSceneAsync(S.unit, roomKey, canGpu);
  }).catch(() => {}).finally(() => { setTimeout(() => _prefetchState.seen.delete(pk), 3000); });
}
function geoTrim(protectKey) { // whole flats are large: phones and small chips keep one in video memory (never evicting active or target scenes)
  const keep = DEV.tier === 'high' ? 3 : DEV.tier === 'mid' ? 2 : 1;
  const curKey = curScene && curScene.geoKey;
  for (const [k0, g0] of GEO) {
    if (GEO.size <= keep) break;
    if (k0 === curKey || k0 === protectKey) continue;
    GEO.delete(k0); eng.dropGeo(g0);
    for (const id in intCache) if (intCache[id].geoKey === k0) delete intCache[id];
  }
}
function planScene(ui) {
  const isLow = !!(DEV.phone || DEV.tier === 'low');
  const u = UNITS[ui], gk = u.id + ':plan:' + (isLow ? 'L' : 'H'); let G = GEO.get(gk);
  if (G) { GEO.delete(gk); GEO.set(gk, G); }
  else { const a = planGeo(u); G = { opaque: eng.uploadGrouped(a.o), trans: a.t.length ? eng.uploadGrouped(a.t) : null, verts: (a.o.length + a.t.length) / 13 }; GEO.set(gk, G); geoTrim(gk); }
  return Object.assign({ opaque: G.opaque, trans: G.trans, verts: G.verts, geoKey: gk }, planParams(u));
}
function _finishGoRoom(ui, kUse, sc, inT, was) {
  const u = UNITS[ui];
  if (inT && DEV.phone) evictInt();
  S.mode = 'int'; S.unit = ui; S.room = kUse; S.idle = 0;
  curScene = sc;
  geoTrim();
  if (inT) { const o = inTowerOrbit(S.sel.xf); Object.assign(porb, { target: o.target, yaw: o.yaw, pitch: o.pitch, fov: o.fov, r: o.r }); porb.box = o.box; porb.L.rMax = porb.r * 1.9; cam.near = .25; resInsertSync(); }
  else if (kUse === 'plan') { const P0 = curScene.plan; Object.assign(porb, { target: P0.centre.slice(), yaw: .32, pitch: .96, fov: 40 }); porb.r = fitOrbit(porb, P0.ext) * ((cssW || canvas.clientWidth) > 760 ? 1.24 : 1.2);
    porb.box = [P0.ext[0], P0.ext[1], P0.ext[2], P0.ext[3]]; porb.L.rMax = porb.r * 1.9; cam.near = .25; }
  else { Object.assign(look, lookFrom(curScene.cam)); cam.near = .05; }
  flight = null; S.camEpoch++;
  const back = kUse === 'plan' && was ? roomOrbit(ui, was, { target: porb.target.slice(), r: porb.r, yaw: porb.yaw, pitch: porb.pitch, fov: porb.fov }, inT ? S.sel.xf : null) : null;
  if (back) { S.intro = { kind: 'plan', t: 0, dur: 1.7, from: { target: back.target, r: back.r, pitch: back.pitch, yaw: back.yaw } }; S.introNext = false; }
  else if (S.introNext) { S.intro = kUse === 'plan' ? { kind: 'plan', t: 0, dur: S.introTower ? 1.5 : 1.7, from: S.introTower ? { r: porb.r * 1.45, pitch: Math.min(1.42, porb.pitch + .12), yaw: porb.yaw - .35 } : { r: porb.r * 2.3, pitch: Math.min(1.42, porb.pitch + .38), yaw: porb.yaw + .7 } } : { kind: 'room', t: 0, dur: S.introDrop ? 2.2 : 1.3, drop: !!S.introDrop }; S.introNext = false; } else S.intro = null;
  S.introTower = false; S.introDrop = false; S.dive = null;
  buildUI(); M.dirty = true; if (HOST && HOST.wake) HOST.wake();
  const rIdx = ROOM_KEYS.indexOf(kUse);
  if (rIdx >= 0 && rIdx + 1 < ROOM_KEYS.length) setTimeout(() => prefetchRoom(ROOM_KEYS[rIdx + 1]), 120);
}
function goRoom(ui, key, instant) {
  const tok = ++_navTok, u = UNITS[ui];
  const enter = async () => {
    if (_navTok !== tok) return;
    _urgentUnit = u.id;
    try {
      const flatReady = typeof FLATS !== 'undefined' && FLATS[u.id];
      if (!flatReady) await ensureUnitSpec(u.id);
      if (_navTok !== tok) return;
      const flat = typeof FLATS !== 'undefined' && FLATS[u.id];
      let kUse = key;
      if (kUse === 'plan' && !flat) kUse = 'living';
      if (S.sel && u.id !== S.sel.tour) S.sel = null;
      const was = S.mode === 'int' && S.unit === ui && S.room !== 'plan' ? S.room : null;
      const inT = kUse === 'plan' && S.sel && S.sel.xf && (extScene || ensureExtScene());
      const id = u.id + ':' + kUse;
      let sc = inT ? ensureExtScene() : intCache[id];
      if (!sc && !inT) {
        if (kUse === 'plan') intCache[id] = Object.assign(planScene(ui), { id });
        else if (flat) intCache[id] = Object.assign(await stopSceneAsync(ui, kUse, true), { id });
        else { const r = buildInterior(u, kUse); intCache[id] = eng.makeScene(r.b, Object.assign(r, { id })); delete intCache[id].b; }
        sc = intCache[id];
      }
      if (_navTok !== tok || !sc) return;
      _finishGoRoom(ui, kUse, sc, inT, was);
    } finally { if (_urgentUnit === u.id) _urgentUnit = null; }
  };
  if (instant) {
    if (typeof FLATS !== 'undefined' && FLATS[u.id]) {
      let kUse = key;
      if (S.sel && u.id !== S.sel.tour) S.sel = null;
      const was = S.mode === 'int' && S.unit === ui && S.room !== 'plan' ? S.room : null;
      const inT = kUse === 'plan' && S.sel && S.sel.xf && (extScene || ensureExtScene());
      const id = u.id + ':' + kUse;
      const sc = inT ? ensureExtScene() : intCache[id];
      if (sc) { _finishGoRoom(ui, kUse, sc, inT, was); return; }
    }
    enter();
  } else fade(() => { enter(); });
}
/* exterior → residence: the camera flies to the residence's own floor and side of the tower, then the view dissolves
   into its cut-away model (or room), which settles into place — one continuous move instead of a cut */
function flyIntoResidence(ui, room, sel) {
  stopFlightHooks();
  if (S.mode !== 'ext' || !extScene) { S.introNext = true; goRoom(ui, room || 'plan'); return; }
  const u = UNITS[ui], su = sel && INV.units[sel.id];
  let x, y0, y1, side;
  if (su) { const T = TOWERS[su.tower], mid = (T.x0 + T.x1) / 2, outer = T.outer.includes(su.pos);
    x = ((su.tower === 'A') === outer) ? (T.x0 + mid) / 2 : (mid + T.x1) / 2; [y0, y1] = floorY(su.floor); side = su.view === 'hill' ? -1 : 1; }
  else { x = -19.25; y0 = (u.alt || 40); y1 = y0 + 3.2; side = u.view === 'hill' ? -1 : 1; }
  const yc = (y0 + y1) / 2, open = su && RES.cutY != null && RES.cutT === su.tower;
  const xfT = sel && sel.xf && inTowerOrbit(sel.xf);
  const to = xfT ? { target: xfT.target, r: xfT.r, yaw: xfT.yaw, pitch: xfT.pitch, fov: xfT.fov }   // straight to the view the residence is then shown from, inside the tower
    : open ? { target: [x, y1 - 1.2, side * 7.5], r: 34, yaw: (side > 0 ? 0 : Math.PI) + (su.tower === 'A' ? -.32 : .32), pitch: .96, fov: 40 }   // the opened floor: straight down onto the residence, as its cut-away will be seen
    : orbitFromView({ eye: [x + 6, yc + 4, side * 58], target: [x, yc, side * 15], fov: 40 });
  S.introTower = !!open;
  S.busy = true; S.introNext = true; tourEl.classList.add('res');   // the intro caption and chips step aside for the fly-in
  flight = { from: { target: orbit.target.slice(), r: orbit.r, yaw: orbit.yaw, pitch: orbit.pitch, fov: orbit.fov }, to, t: 0, dur: 1.9, lift: .04,
    then: () => { S.busy = false; RES.flyIn = false; resDirty(); const tw = !!xfT && (room || 'plan') === 'plan'; if (tw) { S.introNext = false; }
      goRoom(ui, room || 'plan', tw);   // inside the tower the camera is already in place: no dissolve
      if (tw && S.sel && S.sel.auto) { S.sel.auto = false; setTimeout(() => { if (inTower() && !S.dive) diveTo('living'); }, 650); }   // Explore residence: carry on into the living room
      setTimeout(() => { if (!RES.open) tourEl.classList.remove('res'); }, 60); } };
  RES.flyIn = !!su;
}
function stopFlightHooks() { if (flight && flight.then) flight.then = null; if (S.busy && !RES.open) tourEl.classList.remove('res'); S.busy = false; }
function setTod(t) { if (!TOD[t]) return; S.tod = t; if (ASSETS.img && ASSETS.img['sky_' + t] && eng && !eng.skyTex[t]) loadImg(ASSETS.img['sky_' + t]).then(s => { if (s) { eng.setSky(t, s); M.dirty = true; } }); uiNotify(); }
function setMode(m) { stopAuto();
  if (m === 'res') { if (S.mode === 'int') resReturn(); else if (!RES.open) resOpen(); return; }
  if (m === 'ext') { if (RES.open) { resClose(); return; } if (S.mode === 'ext') return; S.sel = null; goView(S.view); resPush(); return; }
  if (m === S.mode) return; goRoom(S.unit, S.room); }

/* ---------- autoplay tour ---------- */
function startAuto() { if (RES.open) resClose(true); S.shot = false; S.auto = true; S.autoT = 0; uiNotify(); }
function stopAuto() { const was = S.auto; S.auto = false; const p = $('#progress'); if (p) p.style.transform = 'scaleX(0)'; if (was) uiNotify(); }
function toggleAuto() { if (S.auto) stopAuto(); else startAuto(); }
function autoStep(dt) {
  if (!S.auto) return; S.autoT += dt; const D = 8;
  $('#progress').style.transform = `scaleX(${Math.min(1, S.autoT / D)})`;
  if (S.autoT < D) return; S.autoT = 0;
  if (S.mode === 'ext') { if (S.view < EXTERIOR_VIEWS.length - 1) goView(S.view + 1); else flyIntoResidence(S.unit, 'plan'); }
  else { const k = ROOM_KEYS.indexOf(S.room); if (k < ROOM_KEYS.length - 1) goRoom(S.unit, ROOM_KEYS[k + 1]); else if (S.unit < UNITS.length - 1) goRoom(S.unit + 1, 'living'); else { S.unit = 0; goView(0); } }
}

/* ---------- input ---------- */
const inertia = { x: 0, y: 0, on: false };
function setupInput() {
  let drag = null; const pts = new Map(); let pinch = null;
  const down = e => { if (e.target !== canvas) return; if (e.cancelable) e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} pts.set(e.pointerId, [e.clientX, e.clientY]); M.hold = pts.size;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), r: curOrb().r, fov: look.fov }; drag = null; }
    else { drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey, t: performance.now(), n: 0 }; inertia.x = inertia.y = 0; } interact(); };
  const move = e => { if (!pts.has(e.pointerId)) return; if (e.cancelable) e.preventDefault(); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const k = pinch.d / Math.max(1, d);
      if (S.mode === 'ext' || planView()) { const L = curLim(); curOrb().r = clamp(pinch.r * k, L.rMin, L.rMax); } else look.fov = clamp(pinch.fov * k, 30, 90); interact(); return; }
    if (!drag) return; const dx = (e.clientX - drag.x) * (S.mode !== 'ext' && S.sel && S.sel.mirror ? -1 : 1), dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.pan) { const tn = performance.now(), dtm = Math.min(80, Math.max(4, tn - (drag.t || tn - 16))); drag.t = tn;   // flick velocity in px/s
      const k = drag.n++ ? .45 : 1; inertia.x += (dx * 1000 / dtm - inertia.x) * k; inertia.y += (dy * 1000 / dtm - inertia.y) * k; inertia.on = false; }
    if (S.mode === 'ext') {
      if (flight) { orbit.target = flight.to.target.slice(); Object.assign(orbit, flight.to); const th = flight.then; flight = null; if (th) th(); }
      if (drag.pan) { const fwd = V3.norm(V3.sub(orbit.target, orbitEye(orbit))); const right = V3.norm(V3.cross(fwd, [0, 1, 0])); const k = orbit.r * .0016;
        orbit.target = V3.add(orbit.target, V3.add(V3.scl(right, -dx * k), [0, dy * k, 0]));
        orbit.target[0] = clamp(orbit.target[0], -260, 260); orbit.target[1] = clamp(orbit.target[1], 0, 140); orbit.target[2] = clamp(orbit.target[2], -260, 260); }
      else { const L = viewLimits(EXTERIOR_VIEWS[S.view].key); orbit.yaw -= dx * .0052; orbit.pitch = clamp(orbit.pitch + dy * .0042, L.pMin, L.pMax); }
    } else if (planView()) {
      if (drag.pan) { const fwd = V3.norm(V3.sub(porb.target, orbitEye(porb))), right = V3.norm(V3.cross(fwd, [0, 1, 0])), fz = V3.norm([fwd[0], 0, fwd[2]]), k = porb.r * .0016, B = porb.box;
        porb.target = V3.add(porb.target, V3.add(V3.scl(right, -dx * k), V3.scl(fz, dy * k))); porb.target[0] = clamp(porb.target[0], B[0], B[2]); porb.target[2] = clamp(porb.target[2], B[1], B[3]); }
      else { porb.yaw -= dx * .0052; porb.pitch = clamp(porb.pitch + dy * .0042, porb.L.pMin, porb.L.pMax); }
    } else { look.yaw -= dx * .0042 * (look.fov / 70); look.pitch = clamp(look.pitch + dy * .0036 * (look.fov / 70), -1.1, 1.1); look.base = look.yaw; }
    interact(); };
  const up = e => { pts.delete(e.pointerId); M.hold = pts.size; if (pts.size < 2) pinch = null;
    if (!pts.size) { if (drag && !drag.pan && performance.now() - drag.t < 90 && Math.hypot(inertia.x, inertia.y) > 120) inertia.on = true; drag = null; } };
  canvas.addEventListener('pointerdown', () => { inertia.on = false; });
  canvas.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault();   // lines/pages (Firefox, some mice) normalised to pixels; zoom then eases in
    const k = Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), -360, 360) * .0011);
    if (S.mode === 'ext') { if (flight) { Object.assign(orbit, flight.to); const th = flight.then; flight = null; if (th) th(); } const L = viewLimits(EXTERIOR_VIEWS[S.view].key); orbit.r = clamp(orbit.r * k, L.rMin, L.rMax); }
    else if (planView()) porb.r = clamp(porb.r * k, porb.L.rMin, porb.L.rMax);
    else look.fov = clamp(look.fov * k, 30, 90); interact(); }, { passive: false });
  window.addEventListener('keydown', e => { if (modalOpen()) { if (e.key === 'Escape') closeModals(); return; }
    if (e.target.closest('input,select,textarea')) return;
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { toggleFS(); return; }
    if (e.key === 'Escape' && S.immersive && !fsEl()) { setImmersive(false); return; }
    if (RES.open && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) return;
    if (e.key === 'ArrowRight') { stopAuto(); if (S.mode === 'ext') goView((S.view + 1) % EXTERIOR_VIEWS.length); else goRoom(S.unit, ROOM_KEYS[(ROOM_KEYS.indexOf(S.room) + 1) % ROOM_KEYS.length]); }
    if (e.key === 'ArrowLeft') { stopAuto(); if (S.mode === 'ext') goView((S.view + EXTERIOR_VIEWS.length - 1) % EXTERIOR_VIEWS.length); else goRoom(S.unit, ROOM_KEYS[(ROOM_KEYS.indexOf(S.room) + ROOM_KEYS.length - 1) % ROOM_KEYS.length]); } });
}
function interact() { S.idle = 0; if (S.auto) stopAuto(); if (!S.hintGone) { S.hintGone = true; uiNotify(); } }

/* ---------- full screen ----------
   The whole page goes full screen, so the header, booking form and plan viewer keep working. The 3D view runs edge to edge under a
   translucent header, and after 3 s without input the controls step aside (mouse move, tap or any key brings them back).
   Where the browser has no full-screen API for pages (iPhone), the same immersive layout is used inside the browser window. */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
function toggleFS() {
  if (fsEl()) { const x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { const r = x.call(document); if (r && r.catch) r.catch(() => {}); } return; }
  if (S.immersive) { immF11 = false; setImmersive(false); return; }
  const de = document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen;
  if (!req) { setImmersive(true); return; }
  try { const r = req.call(de, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => setImmersive(true)); } catch (e) { setImmersive(true); } }
function setImmersive(on) {
  S.immersive = on; const d = document.documentElement; d.classList.toggle('fs', on); if (!on) d.classList.remove('calm');
  M.dirty = true; wake(); uiNotify(); }
let calmT = 0, overUI = false;
function wake() { const d = document.documentElement; d.classList.remove('calm'); clearTimeout(calmT);
  if (S.immersive) calmT = setTimeout(() => { if (!overUI && !modalOpen()) d.classList.add('calm'); else wake(); }, 3000); }
function setupImmersive() {
  const onFS = () => setImmersive(!!fsEl());
  document.addEventListener('fullscreenchange', onFS); document.addEventListener('webkitfullscreenchange', onFS);
  const UI = '#tools,#caption,#views,#unitRail,.hdr,.hs,.modal,#resPanel,#selCard';
  let tap = null;
  window.addEventListener('pointermove', e => { overUI = !!(e.target.closest && e.target.closest(UI));
    if (e.pointerType === 'mouse' && !e.buttons) wake(); }, { passive: true });   // dragging the view leaves the controls hidden
  window.addEventListener('pointerdown', e => { overUI = !!(e.target.closest && e.target.closest(UI));
    if (e.target !== canvas) wake(); else tap = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
  window.addEventListener('pointerup', e => { if (!tap || e.target !== canvas || !S.immersive) { tap = null; return; }   // a tap on the view toggles the controls
    const still = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8 && performance.now() - tap.t < 300; tap = null;
    if (still) { const d = document.documentElement; if (d.classList.contains('calm')) wake(); else if (e.pointerType !== 'mouse') { clearTimeout(calmT); d.classList.add('calm'); } } }, { passive: true });
  window.addEventListener('keydown', () => wake(), { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && typeof M !== 'undefined') M.dirty = true; });
  // browser full screen (F11) or the installed app running full screen get the same immersive layout
  const mm = matchMedia('(display-mode: fullscreen)');
  const f11 = () => { if (fsEl()) return;
    const full = mm.matches || (!DEV.coarse && Math.abs(innerWidth - screen.width) < 3 && Math.abs(innerHeight - screen.height) < 3);
    if (full && !S.immersive) { immF11 = true; setImmersive(true); } else if (!full && S.immersive && immF11) { immF11 = false; setImmersive(false); } };
  if (new URLSearchParams(location.search).get('immersive') === '0') return;   // embeds / tests can opt out of the automatic layout
  if (mm.addEventListener) mm.addEventListener('change', f11); window.addEventListener('resize', f11); f11(); }
let immF11 = false;

/* ---------- hotspots ---------- */
function buildHotspots() {
  const wrap = $('#hotspots');
  HOTSPOTS.forEach((h, i) => { const b = document.createElement('button'); b.className = 'hs'; b.innerHTML = `<i></i><span>${h.label}</span>`;
    b.onclick = () => openMedia(ASSETS.img[h.rend], h.label, h.cap + ' · Architectural rendition'); h.el = b; wrap.appendChild(b); });
}
function segHitsBox(a, b, mn, mx) { let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { const d = b[k] - a[k];
    if (Math.abs(d) < 1e-6) { if (a[k] < mn[k] || a[k] > mx[k]) return false; continue; }
    let u = (mn[k] - a[k]) / d, v = (mx[k] - a[k]) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; }
  return t1 > .02 && t0 < .97; }
function updateHotspots() {
  resTags(); const show = S.mode === 'ext' && !flight && !RES.open && !S.busy; const W = cssW || canvas.clientWidth, H = cssH || canvas.clientHeight;
  for (const h of HOTSPOTS) { const el = h.el; if (!show) { el.classList.remove('vis'); continue; }
    const q = M4.xf(eng.vp, h.p), x = (q[0] * .5 + .5) * W, y = (.5 - q[1] * .5) * H;   // M4.xf has already divided by w
    const vis = q[3] > 0 && x > 26 && x < W - 26 && y > 26 && y < H - 34;   // the whole 44 px touch target on screen, or not shown
    const occl = segHitsBox(cam.eye, h.p, [-38.4, 0, -14.9], [38.4, 112.2, 14.9]) || V3.len(V3.sub(cam.eye, h.p)) > 700;
    el.classList.toggle('vis', vis && !occl);
    if (vis) el.style.transform = `translate3d(${(q[0] * .5 + .5) * W}px, ${(.5 - q[1] * .5) * H}px, 0)`; }
}

/* ---------- modals ---------- */
const MEDIA = { open: false, src: '', title: '', cap: '', rows: null, links: null };
const BOOK = { open: false, n: 0, sel: null, type: null, t0: 0, date: false };
const modalOpen = () => MEDIA.open || BOOK.open;
function openMedia(src, title, cap, extra) {   // extra: { rows: [[room, sizes], …], links: [{ img, title }, …] }
  Object.assign(MEDIA, { open: true, src, title, cap: cap || '', rows: (extra && extra.rows) || null, links: (extra && extra.links) || null }); dlgPush(); uiNotify();
}
function mediaShow(img, title) { MEDIA.src = ASSETS.img[img]; MEDIA.title = title; uiNotify(); }   // "See also" floor plates
function openCapMedia() {
  if (S.mode === 'ext') { const v = EXTERIOR_VIEWS[S.view]; openMedia(ASSETS.img[v.rend], v.title, v.rendCap); }
  else { const u = UNITS[S.unit];
    const rows = ROOM_KEYS.filter(k => k !== 'plan').map(k => [ROOM_NAMES[k], u.rooms[k].meta]);
    const links = FLOORPLATES.map(f => ({ img: f.img, title: f.title }));
    const su = S.sel && INV.units[S.sel.id];
    if (su) openMedia(ASSETS.img['plan' + su.page], `Tower ${su.tower} · ${su.plan.title}`, `Unit ${su.pos} · ${ord(su.floor)} · ${fmtSqft(su.plan.sqft)} sq.ft. total carpet · brochure p. ${su.page}`, { rows });
    else openMedia(ASSETS.img[u.plan], u.planTitle, `${u.name} · ${u.area} · ${u.where}`, { rows, links }); }
}
function openBooking(opts) {   // opts.date: "Book site visit" (the form opens at its date field)
  stopAuto(); const picked = bookingSelection();
  Object.assign(BOOK, { open: true, n: BOOK.n + 1, sel: picked ? picked.id : null, type: !picked && S.mode === 'int' ? UNITS[S.unit].name : null, t0: performance.now(), date: !!(opts && opts.date) });
  dlgPush(); uiNotify();
}
/* The Back button (Android) and the back swipe (iOS) close an open dialog instead of leaving the tour: a dialog takes one history step */
let dlgHist = false;
function dlgPush() { if (dlgHist) return; try { history.pushState({ dlg: 1 }, '', location.href); dlgHist = true; } catch (err) { console.warn('dialogs: no history step, so Back will not close them', err); } }
function shutModals() { if (!MEDIA.open && !BOOK.open) return; MEDIA.open = false; BOOK.open = false; uiNotify(); }
function closeModals() { shutModals(); if (dlgHist) { dlgHist = false; history.back(); } }
window.addEventListener('popstate', () => { if (dlgHist) { dlgHist = false; shutModals(); } });

/* ---------- main loop ---------- */
const INT_LOOK = { // interior photographic balance per time of day (expK: exposure relative to the authored exterior)
  day: { skyAmb: [.42, .41, .41], gndAmb: [.26, .21, .17], bloom: .1, bloomThresh: 2.4, lampGain: .45, expK: 2.15, dayW: 1, sunK: .6, winK: 1.9, pull: .9, tone: .5, lampE: .5, spotK: .3, coveK: .2, artInd: 1, indK: .6,
    ledC: [1, .84, .66], coveCol: [1, .76, .52], lampTint: [1, .96, .9], stripC: [1, .86, .68],
    grade: { sat: 1.03, contrast: .17, lift: [.003, .002, .002], gain: [1.0, 1.0, .985], vig: .17 } },
  // blue hour (the reference renders): the sun has set, so no sun patches; warm 3000 K downlights, coves and lamps carry the room
  dusk: { sunCol: [2.2, 1.3, 0.85], skyAmb: [.30, .27, .30], gndAmb: [.2, .15, .11], bloom: .16, bloomThresh: 1.9, lampGain: .8, expK: 1.34, dayW: .2, sunK: 0, winK: .16, pull: .95, tone: .5, lampE: 1.0, spotK: .72, coveK: .5, artInd: 1.0, indK: .8,
    ledC: [1, .82, .62], coveCol: [1, .72, .45], lampTint: [1, .95, .86], stripC: [1, .84, .64],
    grade: { sat: 1.06, contrast: .3, lift: [.001, .001, .001], gain: [1.0, 1.0, 1.0], vig: .17 } },
  night: { skyAmb: [.10, .10, .12], gndAmb: [.08, .06, .045], bloom: .16, bloomThresh: 1.8, lampGain: .6, expK: 1.0, dayW: .2, sunK: 1, winK: .7, pull: 1, tone: .5, lampE: .85, spotK: .6, coveK: .42, artInd: .9, indK: .75,
    ledC: [1, .82, .62], coveCol: [1, .72, .45], lampTint: [1, .95, .86], stripC: [1, .84, .64],
    grade: { sat: 1.04, contrast: .24, lift: [.002, .002, .003], gain: [1.0, 1.0, 1.0], vig: .2 } } };   // same warm fittings as twilight; only the sky changes
// interior exposure = time-of-day look × room compensation (dark baths, foyers) × daylight metering (weighted by how much daylight drives the shot)
function intExp(IL) { const dw = IL.dayW == null ? 1 : IL.dayW; return IL.expK * (curScene.expK || 1) * (1 + ((curScene.dayExp || 1) - 1) * dw); }
/* ---------- performance profile + frame scheduler ----------
   Moving: lighter frames at an adaptive internal resolution, so dragging, flights and inertia stay smooth on modest GPUs.
   Still: full-quality frames with sub-pixel jitter are averaged into a supersampled image (sharper than MSAA), then the GPU rests. */
function gpuTier() { // coarse class of the graphics chip (WebGL renderer string); ?perf=low|mid|high overrides
  const q = new URLSearchParams(location.search).get('perf'); if (q === 'low' || q === 'mid' || q === 'high') return q;
  let r = ''; try { const gl = eng.gl, x = gl.getExtension('WEBGL_debug_renderer_info'); r = (x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || ''; } catch (e) {}
  DEV.gpu = r; const g = r.toLowerCase();
  if (DEV.phone || DEV.tablet) return 'low';
  if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(g)) return 'low';
  if (/gtx\s?(1050|1650)|radeon rx\s?(4\d0|5[0-6]0)\b|arc(\(tm\))? a3/.test(g)) return 'mid';   // 2–4 GB cards: the 4K material set is about 1.5 GB (1.84 GB of GPU memory measured in all), so they stay at 2K
  if (/rtx|gtx\s?(1[0-9]{3}|16\d\d)|radeon rx|radeon pro (w|vega|5[5-9]\d\d)|apple m\d (pro|max|ultra)|arc\(tm\) a[3-7]|arc a[3-7]/.test(g)) return 'high';
  if (/iris|geforce|quadro|nvidia|radeon|vega|apple|arc/.test(g)) return 'mid';
  if (/intel|uhd|hd graphics|mali|adreno|powervr/.test(g)) return 'low';
  return (navigator.hardwareConcurrency || 4) >= 8 ? 'mid' : 'low';
}
/* Motion-frame ladder, best first. Each step gives up what is least visible while the view moves: internal resolution and MSAA
   first (motion frames without MSAA get FXAA); only the last two steps drop the floor reflection pass and use the lighter interior
   shading (single-tap soft light, 12 downlights). SSAO and the mirror pass stay on throughout, so the look never changes character.
   c = relative GPU cost, used to predict whether a step up fits the budget. */
const FADE_IN = 8;   // still frames over which a refined still fades in after motion (engine: FADE_W)
const LADDER = [
  { s: 1, m: 4, c: 1 }, { s: .85, m: 4, c: .78 }, { s: .85, m: 2, c: .62 }, { s: .72, m: 2, c: .5 }, { s: .72, m: 1, c: .36 },
  { s: .62, m: 1, c: .28 }, { s: .54, m: 1, c: .22 }, { s: .46, m: 1, noRefl: 1, lite: 1, c: .15 }, { s: .4, m: 1, noRefl: 1, lite: 1, c: .12 } ];
const PERF = { // canvas DPR cap · canvas pixel budget · MSAA ceiling · first motion step · stills averaged · texture ceiling · idle auto-motion
  high: { cap: 2, budget: 8.4e6, msaa: 4, start: 0, accum: 8, tex: 4096, roam: true },   // native 4K stills (3840×2160 at 1×, or 1920×1080 at 2×) on capable GPUs
  mid:  { cap: 1.5, budget: 3.3e6, msaa: 2, start: 2, accum: 10, tex: 2048, roam: false },
  low:  { cap: 1.35, budget: 2.3e6, msaa: 1, start: 4, accum: 12, tex: 2048, roam: false } };
let P = PERF.high;
const PROF_GPU = { high: { shadow: 4096, cube: 384 }, mid: { shadow: 3072, cube: 320 }, low: { shadow: 2048, cube: 256 } };
/* ---------- graphics quality: Auto (detected, then adapted to measured frame times) or a fixed High / Balanced / Performance ----------
   Only rendering fidelity changes between profiles (resolution caps, MSAA, motion-frame step, texture tier, shadow-map and
   room-capture size); geometry, finishes and lighting are the same in every profile. */
const QNAME = { high: 'High', mid: 'Balanced', low: 'Performance' }, QORDER = ['low', 'mid', 'high'];
const QUAL = { mode: 'auto', detected: 'low', slow: 0, fast: 0, upAt: 0, upBlock: 60000, changes: 0, why: '' };
function qualityStart() {
  let m = 'auto'; try { m = localStorage.getItem('elenor.quality') || 'auto'; } catch (e) {}
  const q = new URLSearchParams(location.search).get('perf'); if (q === 'low' || q === 'mid' || q === 'high') m = q;
  QUAL.detected = gpuTier(); QUAL.mode = QORDER.includes(m) ? m : 'auto';
  setTier(QUAL.mode === 'auto' ? QUAL.detected : QUAL.mode); QUAL.why = QUAL.mode === 'auto' ? 'detected' : 'chosen';
}
function qualityUI() { uiNotify(); }   // React: QualityMenu reads QUAL and DEV.tier
function setQuality(mode) {
  QUAL.mode = mode; try { localStorage.setItem('elenor.quality', mode); } catch (e) {}
  QUAL.slow = QUAL.fast = 0; QUAL.upBlock = 60000; changeTier(mode === 'auto' ? QUAL.detected : mode, mode === 'auto' ? 'detected' : 'chosen'); qualityUI(); }
function changeTier(t, why) { // switch profile live: render settings at once, materials re-streamed (or dropped to free video memory) in the background
  QUAL.why = why; if (t === DEV.tier) { qualityUI(); return; }
  const wasLow = !!(DEV.phone || DEV.tier === 'low'), nowLow = !!(DEV.phone || t === 'low');
  setTier(t); QUAL.changes++;
  if (wasLow !== nowLow) {
    for (const [k0, g0] of GEO) { GEO.delete(k0); eng.dropGeo(g0); }
    for (const id in intCache) delete intCache[id];
  } else geoTrim();
  M.dirty = true; retexture(); qualityUI(); }
/* Auto mode watches the motion frames: if even the lightest step of the ladder cannot hold ~30 fps for 2.5 s of movement, the
   profile drops one level (smaller textures, shadow map and room capture); after a long run of easy frames at the top step it
   climbs back toward the detected profile. Each failed climb doubles the wait (1, 2, 4 … min), so quality never flickers. */
function qualityWatch(ft, ok, now) {
  if (QUAL.mode !== 'auto' || !ok) return;
  const budget = Math.max(M.vs, 16.7), i = QORDER.indexOf(DEV.tier);
  if (M.lv === LADDER.length - 1 && ft > 33) { QUAL.slow += ft; QUAL.fast = 0;
    if (QUAL.slow > 2500 && i > 0) { QUAL.slow = 0; QUAL.upAt = now + QUAL.upBlock; QUAL.upBlock = Math.min(QUAL.upBlock * 2, 480000); changeTier(QORDER[i - 1], 'adapted'); console.log('graphics profile lowered (sustained slow frames)'); } }
  else if (M.lv === 0 && ft < budget * 1.1 && (!M.tq || M.gpu < budget * .45)) { QUAL.fast += ft; QUAL.slow = 0;
    if (QUAL.fast > 8000 && now > QUAL.upAt && i < QORDER.indexOf(QUAL.detected)) { QUAL.fast = 0; QUAL.upAt = now + QUAL.upBlock; changeTier(QORDER[i + 1], 'adapted'); console.log('graphics profile raised (headroom)'); } }
  else QUAL.slow = Math.max(0, QUAL.slow - ft * .5); }
function setTier(t) {
  DEV.tier = t; P = Object.assign({}, PERF[t]);
  if (DEV.phone) Object.assign(P, { cap: 1.5, budget: 1.5e6, msaa: 1, start: 4, accum: 8, tex: 1024 });
  else if (DEV.tablet) Object.assign(P, { cap: 1.5, budget: 2.6e6, msaa: 2, start: 3, accum: 8 });
  else if (DEV.touchCap) P.cap = Math.min(P.cap, 1.5);
  DEV.maxTex = Math.min(DEV.maxTex0, P.tex);
  eng.aniso = t === 'low' && !DEV.phone ? 8 : 16;
  if (DEV.phone) { eng.setShadowSize(1024); eng.setOccSize(256); eng.setCubeSize(128); }
  else if (DEV.tablet) { eng.setShadowSize(2048); eng.setOccSize(1024); eng.setCubeSize(256); }
  else { const g = PROF_GPU[t]; eng.setShadowSize(g.shadow); eng.setCubeSize(g.cube); }   // sun shadow map and room capture sized per profile
  document.documentElement.classList.toggle('lowfx', t === 'low' && !DEV.phone);
  eng.Q.lite = false; eng.Q.mirror = true;   // stills always get the full shading path and the mirror pass; motion frames follow the ladder
  { const ep = !(DEV.phone || t === 'low'); if (eng.Q.extProbe !== ep) { eng.Q.extProbe = ep; eng._prepKey = null; } }   // context reflection probes: capable devices only (sky reflections otherwise)
  M.lv = P.start; M.block = {}; M.fails = {}; M.dirty = true; console.log('graphics profile', t, DEV.gpu || '');
  // idle auto-rotate keeps the GPU busy, so even capable machines skip it while running on battery
  if (P.roam && navigator.getBattery) navigator.getBattery().then(b => { const u = () => { P.onBattery = !b.charging; }; u(); b.addEventListener('chargingchange', u); }).catch(() => {});
}
const DBG_MODE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
const M = { lv: 0, ema: 0, good: 0, bad: 0, vs: 16.7, block: {}, fails: {}, skip: 0, camSig: '', sceneSig: '', moveT: -1e9, seen: false,
  accN: 0, restT: 0, restMs: 0, drewRest: false, dirty: true, hold: 0, drew: false, idleT: 0, tq: null, tqBad: 0, qs: [], gpu: 0, gpuN: 0, gpuLast: 0, gpuSamples: [],
  dynDpr: null, moveFtEma: 0, slowMoveT: 0 };
let TAA_ON = !/[?&]taa=off/.test(location.search);   // ?taa=off: motion frames without temporal anti-aliasing (for comparison)
const HAL = i => { let a = 0, b = 0, f = .5, j = i + 1; while (j) { a += f * (j % 2); j = Math.floor(j / 2); f /= 2; } f = 1 / 3; j = i + 1; while (j) { b += f * (j % 3); j = Math.floor(j / 3); f /= 3; } return [a - .5, b - .5]; };
// GPU timer (where the browser exposes it) measures motion frames (and all frames under ?debug) exactly; otherwise frame pacing is used
function gpuBegin() { if (!M.tq || M.qs.length > 4) return null; const gl = eng.gl, q = gl.createQuery(); gl.beginQuery(M.tq.TIME_ELAPSED_EXT, q); return q; }
function gpuEnd(q, ok) { if (!q) return; const gl = eng.gl; gl.endQuery(M.tq.TIME_ELAPSED_EXT); M.qs.push({ q, lv: M.lv, ok }); }
function gpuPoll() { if (!M.tq) return; const gl = eng.gl;
  while (M.qs.length) { const e = M.qs[0]; if (!gl.getQueryParameter(e.q, gl.QUERY_RESULT_AVAILABLE)) break;
    const now = performance.now(); if (now - (M.disT || 0) > 1000) { M.dis = gl.getParameter(M.tq.GPU_DISJOINT_EXT); M.disT = now; }   // a synchronous query: at most once a second
    const dis = M.dis, ns = gl.getQueryParameter(e.q, gl.QUERY_RESULT); gl.deleteQuery(e.q); M.qs.shift(); M.dis = false;
    if (dis || !(ns > 0)) { if (++M.tqBad > 30) { M.tq = null; M.qs.length = 0; } continue; }   // unreliable timer → fall back to pacing
    M.tqBad = 0;
    const ms = ns / 1e6; M.gpuLast = ms;
    if (DBG_MODE) { M.gpuSamples.push(ms); if (M.gpuSamples.length > 240) M.gpuSamples.shift(); }
    if (e.ok && e.lv === M.lv) { M.gpu = M.gpuN ? M.gpu * .7 + ms * .3 : ms; M.gpuN++; } } }
function setLevel(lv, now, down) {
  if (down) { const k = M.lv; M.fails[k] = (M.fails[k] || 0) + 1; M.block[k] = now + 2500 * Math.pow(2, Math.min(4, M.fails[k] - 1)); }
  M.lv = lv; M.good = M.bad = 0; M.ema = 0; M.gpu = 0; M.gpuN = 0; M.skip = 3; }
// keeps motion frames inside a 60 fps budget: steps down fast, steps up cautiously (a failed step up is retried after 2.5 s, 5 s, 10 s …)
const canUp = now => M.lv > 0 && now >= (M.block[M.lv - 1] || 0);
function governGpu(now) { // measured GPU milliseconds of motion frames at the current step
  if (M.gpuN < 3) return; const budget = Math.max(M.vs, 16.7); M.half = M.vs < 12.5 && M.gpu > M.vs * .8; qualityWatch(M.gpu, true, now);
  if (M.gpu > budget * .8 && M.lv < LADDER.length - 1) setLevel(M.lv + 1, now, true);
  else if (M.gpuN >= 8 && canUp(now) && M.gpu * LADDER[M.lv - 1].c / LADDER[M.lv].c < budget * .62) M.wantUp = true; }
function governPace(ft, now) { // no GPU timer: the frame interval right after a motion frame shows whether the GPU kept up
  if (M.skip > 0) { M.skip--; return; } if (ft <= 0 || ft > 300) return; qualityWatch(ft, true, now);
  const budget = Math.max(M.vs, 16.7); M.ema = M.ema ? M.ema * .75 + ft * .25 : ft;
  if (M.ema > budget * 1.35) { M.bad += ft; M.good = 0; } else if (M.ema < budget * 1.12) { M.good += ft; M.bad = 0; }
  if (M.bad > 200 && M.lv < LADDER.length - 1) setLevel(M.lv + 1, now, true); else if (M.good > 2200 && canUp(now)) M.wantUp = true; }
// canvas size from a ResizeObserver (no layout read every frame); resolution = device pixels up to the profile's cap and pixel
// budget, so full screen on a large or high-density display costs no more than the profile allows
let cssW = 0, cssH = 0;
if (window.ResizeObserver) new ResizeObserver(en => { const r = en[en.length - 1].contentRect; cssW = r.width; cssH = r.height; }).observe(canvas);
function resize() { const w = cssW || canvas.clientWidth, h = cssH || canvas.clientHeight;
  let cap = P.cap; if (DEV.touchCap) cap = Math.min(cap, 1.5); if (DEV.touchCap && M.dynDpr) cap = Math.min(cap, M.dynDpr);
  let dpr = Math.min(window.devicePixelRatio || 1, cap);
  const px = w * h * dpr * dpr; if (px > P.budget) dpr *= Math.sqrt(P.budget / px);
  const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; M.dirty = true;
    const f = cw * ch / (M.px || cw * ch); M.px = cw * ch;   // bigger canvas (e.g. full screen): start motion frames correspondingly lighter
    if (f > 1.3 || f < .77) { M.lv = clamp(M.lv + Math.round(Math.log(f) / Math.log(1.35)), 0, LADDER.length - 1); M.gpu = 0; M.gpuN = 0; M.skip = 3; } } }
/* Rendered camera pose eases toward the pose that input sets (≈70 ms for turning, ≈110 ms for zoom): uneven mouse/touch
   events and frame times no longer show up as jitter. Flights, view and room changes snap. */
const VP = { o: { target: [0, 0, 0], r: 1, yaw: 0, pitch: 0, fov: 50 }, l: { yaw: 0, pitch: 0, fov: 60 }, scene: null, epoch: -1 };
function easePose(dt) {
  const snap = STILL || flight || S.dive || VP.scene !== curScene || VP.epoch !== S.camEpoch; VP.scene = curScene; VP.epoch = S.camEpoch;
  const k = snap ? 1 : 1 - Math.exp(-dt / .06), kz = snap ? 1 : 1 - Math.exp(-dt / .1), near = (a, b, t) => Math.abs(b - a) < t;   // sub-pixel tails snap
  if (S.mode === 'ext' || planView()) { const v = VP.o, orbit = curOrb();
    v.yaw = near(v.yaw, orbit.yaw, 3e-4) ? orbit.yaw : v.yaw + angDiff(v.yaw, orbit.yaw) * k;
    v.pitch = near(v.pitch, orbit.pitch, 3e-4) ? orbit.pitch : v.pitch + (orbit.pitch - v.pitch) * k;
    v.r = near(v.r, orbit.r, orbit.r * 3e-4) ? orbit.r : Math.exp(Math.log(v.r) + (Math.log(orbit.r) - Math.log(v.r)) * kz);
    v.fov = near(v.fov, orbit.fov, 2e-3) ? orbit.fov : v.fov + (orbit.fov - v.fov) * kz;
    v.target = V3.len(V3.sub(v.target, orbit.target)) < 2e-3 ? orbit.target.slice() : V3.lerp(v.target, orbit.target, k); return v; }
  const v = VP.l;
  v.yaw = near(v.yaw, look.yaw, 3e-4) ? look.yaw : v.yaw + angDiff(v.yaw, look.yaw) * k;
  v.pitch = near(v.pitch, look.pitch, 3e-4) ? look.pitch : v.pitch + (look.pitch - v.pitch) * k;
  v.fov = near(v.fov, look.fov, 2e-3) ? look.fov : v.fov + (look.fov - v.fov) * kz; return v; }
function viewFov(f) { // portrait screens: widen the vertical angle so the authored horizontal framing survives (capped at 80°)
  const asp = (cssW || canvas.clientWidth) / Math.max(1, cssH || canvas.clientHeight);
  return asp < 1.25 ? Math.min(80, 2 * Math.atan(Math.tan(f * Math.PI / 360) * (asp < .8 ? 1.04 : 1.25) / asp) * 180 / Math.PI) : f; }
/* ---- the outlook of a residence ----
   What is seen through the windows of a room is the tour's own surroundings (the real context, the other tower, the podium, the far country)
   drawn from that residence's place in its tower and at its floor's height: each tower, facing and level has its own view. It is drawn once
   into a cube when the room is entered (and again when the time of day or the material tier changes), then shown behind the live room and
   behind the room's rendered picture, which is clear where its windows are. A residence type opened without choosing a unit looks out from
   the representative unit of that type (the one its tower tour uses). */
const OUT = { key: null, at: null, typ: {} };
const OUT_M = 4;   // the residence's own box (its walls with 4 m around, 1 m under its floor to 1 m over its ceiling) is cleared out of the tower; the rendered pictures were made with the same box
function outPlace() {
  if (S.mode !== 'int' || S.room === 'plan' || typeof unitXf !== 'function') return null;
  const u = UNITS[S.unit], F = u && ((typeof FLATS !== 'undefined' && FLATS[u.id]) || (typeof FLAT_META !== 'undefined' && FLAT_META[u.id])), st = F && F.stops && F.stops[S.room]; if (!st) return null;
  let xf = S.sel && S.sel.tour === u.id ? S.sel.xf : null, id = xf ? S.sel.id : null;
  if (!xf) { let c = OUT.typ[u.id]; if (c === undefined) { c = null; try { const L = Object.values(INV.units).filter(q => q.plan && q.plan.tour === u.id && unitXf(q)).sort((a, b) => Math.abs((+a.floor || 99) - 12) - Math.abs((+b.floor || 99) - 12)); if (L[0]) c = { id: L[0].id, xf: unitXf(L[0]) }; }
      catch (err) { console.warn('outlook: no placed unit found for', u.id, err); } if (Object.keys(INV.units).length) OUT.typ[u.id] = c; }
    if (!c) return null; xf = c.xf; id = c.id; }
  const lvs = F.lvY || (F.levels || []).map(l => l.y || 0), top = Math.max(0, ...lvs) + 2.85, e = st.eye;
  const topPad = lvs.length > 1 ? 0.35 : 1; // keep duplex roof slab above ceiling intact so rooftop solar/coping doesn't float ungrounded
  return { id, xf, st, eye: [xf.X + xf.sx * e[0], xf.y + e[1], xf.Z + xf.sz * e[2]],
    box: [[xf.box[0] - OUT_M, xf.y - 1, xf.box[1] - OUT_M], [xf.box[2] + OUT_M, xf.y + top + topPad, xf.box[3] + OUT_M]] }; }
function extEnv(time, tod) { const k = tod || S.tod, T = TOD[k]; return Object.assign({}, T, { time, groundY: 0, hi: null, expRef: T.exposure, sceneK: 1, hill: .6, city: .55, cloud: S.cloud, key: k, exposure: T.exposure, cut: null }); }
function outReady(time, tod) {   // true when the cube holds the outlook of the room on show (drawing it first if need be); tod: the hour it is wanted at (the rendered pictures are day-lit)
  if (curScene && curScene.interior && curScene.hasWin === false) return false;
  const P0 = outPlace(); if (!P0 || !eng.hdr) return false; tod = tod || S.tod; if (tod !== S.tod) ensurePano(tod);
  const key = [P0.id, UNITS[S.unit].id, S.room, tod, texLevel, S.cloud, skyLevel[tod] || 0].join('|');
  if (OUT.key !== key) { const size = DEV.phone ? 256 : DEV.tablet ? 768 : DEV.tier === 'high' ? 1280 : 1024; let ok = false;   // cube face in pixels: 3 MB on phones, 28 MB on tablets, 50 MB and 79 MB on desktops
    try { ok = eng.captureOut(ensureExtScene(), extEnv(time, tod), P0.eye, P0.box, size); } catch (err) { console.error('outlook: could not be drawn; the painted distance stays', err); }
    OUT.key = key; OUT.ok = ok; OUT.at = P0; M.dirty = true; }
  return OUT.ok; }
const OUT_GAIN = { day: 1.18, dusk: 1.1, night: 1.05 };   // seen from a room exposed for its interior, the daylight outside is a little bright
function outEnv(M3) { return { M: M3, k: OUT_GAIN[S.tod] || 1 }; }
function outM3room() { const P0 = OUT.at, Q = ROT[(P0.st && P0.st.rot) || 0], sx = P0.xf.sx, sz = P0.xf.sz;   // a direction in the live room's frame (the plan turned by the stop's rotation) → the world
  return new Float32Array([sx * Q[0], 0, sz * Q[1], 0, 1, 0, sx * Q[2], 0, sz * Q[3]]); }
function makeEnv(time) {
  const T = TOD[S.tod], interior = S.mode === 'int' && S.room !== 'plan', u = UNITS[S.unit], IL = INT_LOOK[S.tod], sel = S.mode === 'int' && S.sel;
  const alt = sel ? sel.alt : u.alt, view = sel ? sel.view : u.view;
  // interiors are exposed like a photographer opening up for the room (expK); the view and the city outside keep the authored exterior exposure
  return Object.assign({}, T, interior ? IL : {}, { sunDir: interior ? TOD_INT[S.tod] : T.sunDir, time, groundY: interior ? -alt : 0, hi: resHighlight(),
    expRef: T.exposure, sceneK: interior ? 1 / intExp(IL) : 1,
    hill: interior ? (view === 'hill' ? 1 : .35) : .6, city: interior ? (view === 'city' ? 1 : .25) : .55, cloud: S.cloud,
    key: S.tod, exposure: T.exposure * (interior ? intExp(IL) : S.mode === 'int' && !inTower() ? .58 : 1), cut: resCut(),
    out: interior && curScene && curScene.interior && outReady(time) ? outEnv(outM3room()) : null }, planView() && !inTower() ? STUDIO : {}); }   // the 3D plan model: studio-lit cut-away
/* the cut-away model in a dark studio (reference look): warm key light, soft fill from the Poly Haven studio HDRI (CC0), warm lamps inside */
const STUDIO = { studio: true, key: 'studio', sunDir: V3.norm([-0.42, 0.84, 0.34]), sunCol: [1.75, 1.52, 1.24], skyAmb: [0.30, 0.29, 0.31], gndAmb: [0.05, 0.055, 0.075],
  night: 0.55, exposure: 0.86, fog: 0, lampGain: 0.95, sky: null, hill: 0, city: 0, groundY: -50, cloud: 0, bloom: 0.12, bloomThresh: 2.2,
  grade: { sat: 1.06, contrast: 0.2, lift: [0.002, 0.003, 0.008], gain: [1.03, 1.0, 0.96], vig: 0.34 } };
/* from the plan stage (the residence on its floor, or the cut-away model) into a room. The camera never goes down among the cut walls:
   it closes in on the room from above, still accelerating, and the picture carries that move on while it gives way to the finished
   room, which arrives already moving and settles. One push-in from the floor to the room, with nothing sliced or half-drawn on the way. */
function roomOrbit(ui, key, base, xf) {   // the room seen from above in the plan stage: xf = the residence's place in the tower, else the studio model
  const u = UNITS[ui], F = typeof FLATS !== 'undefined' && FLATS[u.id], st = F && F.stops[key]; if (!st) return null;
  const lv = F.levels, li = Math.max(0, lv.findIndex((l, i) => st.eye[1] >= (l.y || 0) && (i === lv.length - 1 || st.eye[1] < (lv[i + 1].y || 0))));
  let b = [1e9, 1e9, -1e9, -1e9];
  for (const k of st.main || []) { const q = k.split('@'); if ((+q[1] || 0) !== li) continue; const r = lv[li].rooms[q[0]]; if (r) b = [Math.min(b[0], r.r[0]), Math.min(b[1], r.r[1]), Math.max(b[2], r.r[2]), Math.max(b[3], r.r[3])]; }
  if (b[0] > b[2]) b = [st.eye[0] - 2, st.eye[2] - 2, st.eye[0] + 2, st.eye[2] + 2];
  let D = V3.norm(V3.sub(st.target, st.eye)), y = 0;
  if (xf) { const xa = xf.X + xf.sx * b[0], xb = xf.X + xf.sx * b[2], za = xf.Z + xf.sz * b[1], zb = xf.Z + xf.sz * b[3];
    b = [Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb)]; D = [xf.sx * D[0], D[1], xf.sz * D[2]]; y = xf.y; }
  else { const g = planGeo(u), dx = (g.dz && g.dz[li]) || 0; b[0] += dx; b[2] += dx; }   // the studio model lays the storeys side by side
  const cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2;
  const o = { target: [cx, 0, cz], fov: base.fov, pitch: 1.16, r: base.r, yaw: base.yaw + clamp(angDiff(base.yaw, Math.atan2(-D[0], -D[2])), -.75, .75) };   // turns towards the way the room is then seen, without swinging round
  o.r = Math.min(base.r * .85, Math.max(7.5, fitOrbit(o, b) * 1.3)); o.target = [cx, y + .6, cz]; return o; }
function diveTo(key) {
  if (!planView() || S.dive) return; const u = UNITS[S.unit], st = typeof FLATS !== 'undefined' && FLATS[u.id] && FLATS[u.id].stops[key];
  if (!st) { goRoom(S.unit, key); return; }
  const from = { target: porb.target.slice(), r: porb.r, yaw: porb.yaw, pitch: porb.pitch, fov: porb.fov }, to = roomOrbit(S.unit, key, from, inTower() ? S.sel.xf : null);
  S.dive = { key, t: 0, dur: CALM ? .01 : 1.25, from, to }; S.intro = null; stopAuto(); }
function diveStep(dt) {
  const D = S.dive; if (D.done) return; D.t = Math.min(1, D.t + dt / D.dur); const u = D.t, t = u * u * (2 - u), f = D.from, to = D.to;   // eases in and is still moving when the room takes over
  porb.target = V3.lerp(f.target, to.target, t); porb.r = Math.exp(Math.log(f.r) + (Math.log(to.r) - Math.log(f.r)) * t);
  porb.yaw = f.yaw + angDiff(f.yaw, to.yaw) * t; porb.pitch = f.pitch + (to.pitch - f.pitch) * t; porb.fov = f.fov + (to.fov - f.fov) * t;
  if (D.t >= 1) { D.done = true; const key = D.key, ui = S.unit; fade(() => { if (S.dive !== D) return; if (!planView()) { S.dive = null; return; }   // left the plan stage meanwhile
      S.introNext = true; S.introDrop = true; goRoom(ui, key, true); }, true); } }
function bench(o, n = 3, spots = 24) { // test hook: GPU-synchronised cost of one frame of the current view with render options o
  const gl = eng.gl, px = new Uint8Array(4), env = makeEnv(M.restT), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  eng.Q.spots = spots; eng.render(curScene, cam, env, o); sync(); const t = [];
  for (let i = 0; i < n; i++) { const a = performance.now(); eng.render(curScene, cam, env, o); sync(); t.push(performance.now() - a); }
  eng.Q.spots = TOUR_LITE ? 12 : 24; t.sort((a, b) => a - b); return Math.round(t[n >> 1]); }
let last = performance.now(), glChipT = 0, glWait = false;
/* A view is only ever drawn with its real material programs. While they are still being built (a residence reached within its first
   minute on a Windows PC, where Direct3D compiles slowly, or materials that arrived late) the fader covers the view with a note, and
   lifts the moment they are ready; material downloads keep the chip when they need it. */
function glChipTick(now) {
  const wait = !!curScene && !(eng.ready(eng.mainKeys(curScene, eng.texOn)) && eng.ready([eng.skyKey(eng.texOn)])), f = $('#fader');
  if (wait && !glWait) { glWait = true; f.classList.add('on'); }
  else if (!wait && glWait) { glWait = false; f.classList.remove('on'); M.dirty = true; }
  else if (wait && !f.classList.contains('on')) f.classList.add('on');   // a transition lifted it meanwhile
  if (now - glChipT < 400) return; glChipT = now;
  if (wait && chipBy !== 'tex') chip(curScene.interior ? 'Preparing residence' : 'Preparing 3D view', 0, 'gl');
  else if (!wait) chip(null, 0, 'gl');
}
function frame(now) {
  const rawFt = now - last, dt = Math.min(.05, rawFt / 1000); last = now; S.idle += dt;
  if (M.drew) {
    M.drew = false;
    if (!M.tq) governPace(rawFt, now);
    if (DEV.touchCap && !STILL) {
      M.moveFtEma = M.moveFtEma ? M.moveFtEma * .6 + rawFt * .4 : rawFt;
      const effFt = (M.tq && M.gpu > 0) ? Math.max(M.moveFtEma, M.gpu) : M.moveFtEma;
      if (effFt > 22.22) { M.slowMoveT += rawFt; if (M.slowMoveT > 45) M.dynDpr = 1.0; }
    }
  }
  if (DEV.touchCap && M.dynDpr && (now - M.moveT >= (M.hold ? 700 : 160))) {
    M.dynDpr = null; M.moveFtEma = 0; M.slowMoveT = 0;
  }
  resize(); resTick(dt); glChipTick(now);
  if (M.drewRest) { M.drewRest = false; if (rawFt < 1000) M.restMs = M.restMs ? M.restMs * .7 + rawFt * .3 : rawFt; }
  const roam = P.roam && !P.onBattery && !STILL;
  if (inertia.on && !flight) { const k = Math.exp(-dt * 4.2); inertia.x *= k; inertia.y *= k; const ix = inertia.x * dt, iy = inertia.y * dt;
    if (S.mode === 'ext') { const L = viewLimits(EXTERIOR_VIEWS[S.view].key); orbit.yaw -= ix * .0052; orbit.pitch = clamp(orbit.pitch + iy * .0042, L.pMin, L.pMax); }
    else if (planView()) { porb.yaw -= ix * .0052; porb.pitch = clamp(porb.pitch + iy * .0042, porb.L.pMin, porb.L.pMax); }
    else { look.yaw -= ix * .0042 * (look.fov / 70); look.pitch = clamp(look.pitch + iy * .0036 * (look.fov / 70), -1.1, 1.1); look.base = look.yaw; }
    if (Math.hypot(inertia.x, inertia.y) < 4) inertia.on = false; }
  if (S.mode === 'ext') {
    if (flight) { flight.t += dt / flight.dur; const t = ease(Math.min(1, flight.t)), f = flight.from, to = flight.to;
      orbit.target = V3.lerp(f.target, to.target, t); orbit.r = Math.exp(Math.log(f.r) + (Math.log(to.r) - Math.log(f.r)) * t);
      orbit.yaw = f.yaw + angDiff(f.yaw, to.yaw) * t; orbit.pitch = f.pitch + (to.pitch - f.pitch) * t + Math.sin(Math.PI * t) * flight.lift; orbit.fov = f.fov + (to.fov - f.fov) * t;
      if (flight.t >= 1) { orbit.pitch = to.pitch; const then = flight.then; flight = null; if (then) then(); } }
    else if (roam && S.idle > 5 && !S.busy && !RES.open && !SHOT.shown) orbit.yaw += dt * (EXTERIOR_VIEWS[S.view].key === 'roof' ? .02 : .028) * smooth(5, 8, S.idle);
    const o = easePose(dt); const e = orbitEye(o); e[1] = Math.max(e[1], eyeFloor(e)); cam.eye = e;
    { // depth precision: the near plane moves out with the room the camera has around it. From the air the facade's thin layers (frames, light lines,
      // slab edges a few centimetres apart) used to share depth values and flicker as the view zoomed; at 330 m they are now resolved ~35 times finer
      const dx = Math.max(-45 - e[0], 0, e[0] - 46), dy = Math.max(-e[1], 0, e[1] - 124), dz = Math.max(-20 - e[2], 0, e[2] - 64);
      cam.near = clamp(.15 * Math.min(Math.hypot(dx, dy, dz), e[1] - eyeFloor(e) + 1.2), .5, 18); } cam.target = o.target; cam.fov = o.fov; cam.shiftTan = 0;
    { const w = RES.open ? RES.off : [0, 0], k = Math.min(1, dt * 4.5); for (let i = 0; i < 2; i++) { RES.offNow[i] += (w[i] - RES.offNow[i]) * k; if (Math.abs(w[i] - RES.offNow[i]) < 2e-4) RES.offNow[i] = w[i]; }
      cam.offX = RES.offNow[0]; cam.offY = RES.offNow[1]; }
    { // eye-level views looking up at the towers: rising-front shift keeps the facades plumb (fades out for aerial heights)
      const dv = V3.norm(V3.sub(o.target, e)), pitch = Math.asin(clamp(dv[1], -1, 1)), k = smooth(70, 25, e[1]), ps = clamp(pitch, 0, .3) * k;
      if (ps > 1e-4) { const pr = pitch - ps, hd = Math.hypot(dv[0], dv[2]) || 1; cam.target = [e[0] + dv[0] / hd * Math.cos(pr), e[1] + Math.sin(pr), e[2] + dv[2] / hd * Math.cos(pr)]; cam.shiftTan = Math.tan(ps); } }
    S.cloud = 0;
  } else if (planView()) {
    if (S.dive) diveStep(dt);
    else if (roam && S.idle > 6 && !S.busy) porb.yaw += dt * .035 * smooth(6, 9, S.idle);
    let o = easePose(dt);
    if (S.intro && S.intro.kind === 'plan') { const I = S.intro; I.t = Math.min(1, I.t + dt / I.dur); const e = ease(I.t), F = I.from;
      o = Object.assign({}, o, { r: Math.exp(Math.log(F.r) + (Math.log(o.r) - Math.log(F.r)) * e), pitch: F.pitch + (o.pitch - F.pitch) * e, yaw: F.yaw + angDiff(F.yaw, o.yaw) * e, target: F.target ? V3.lerp(F.target, o.target, e) : o.target }); if (I.t >= 1) S.intro = null; }
    cam.eye = orbitEye(o); cam.target = o.target; cam.fov = o.fov; cam.shiftTan = 0; S.cloud = 0;
    { const sc = $('#selCard'), W = cssW || canvas.clientWidth, H = cssH || canvas.clientHeight, w = !sc.hidden && sc.classList.contains('dh') ? sc.getBoundingClientRect() : null;   // the model sits beside its card
      const tx = w && w.width && W > 760 ? -clamp((w.width + 24) / W, 0, .4) : 0, ty = w && w.height && W <= 760 ? clamp((w.height + 10) / H, 0, .5) * .9 : 0;
      const mir = S.sel && S.sel.mirror ? -1 : 1;   // the canvas is shown mirrored for mirror-image units
      cam.offX = mir * tx * (S.dive ? 1 - ease(S.dive.t) : 1); cam.offY = ty * (S.dive ? 1 - ease(S.dive.t) : 1); }
  } else {
    const sway = roam && S.idle > 4 ? Math.sin((S.idle - 4) * .22) * .14 * smooth(4, 7, S.idle) : 0;
    // rising-front lens shift absorbs moderate tilt so walls stay plumb (two-point perspective); steeper looks tilt the camera as before
    let l = easePose(dt);
    let lift = 0;
    if (S.intro && S.intro.kind === 'room') { const I = S.intro; I.t = Math.min(1, I.t + dt / I.dur);
      if (I.drop) { const e = 1 - Math.pow(1 - I.t, 3); l = Object.assign({}, l, { fov: l.fov * (1 + .17 * (1 - e)), pitch: l.pitch - .075 * (1 - e) }); lift = .14 * (1 - e); }   // arriving from above: already moving, it only slows into the room's own viewpoint
      else l = Object.assign({}, l, { fov: l.fov * (1 + .14 * (1 - ease(I.t))) });
      if (I.t >= 1) S.intro = null; }
    const ps = clamp(l.pitch, -.34, .34), pr = l.pitch - ps, yaw = l.yaw + sway, cp = Math.cos(pr);
    cam.eye = lift ? [look.eye[0], look.eye[1] + lift, look.eye[2]] : look.eye; cam.target = [look.eye[0] + Math.sin(yaw) * cp, look.eye[1] + lift + Math.sin(pr), look.eye[2] + Math.cos(yaw) * cp]; cam.fov = l.fov; cam.shiftTan = Math.tan(ps); cam.offX = cam.offY = 0;
    S.cloud = 0;
  }
  ensurePano(planView() && !inTower() ? 'studio' : S.tod);
  const baseFov = cam.fov; cam.fov = viewFov(baseFov);
  // ---- what changed since the last rendered frame? camera motion → motion frames; anything else → restart the progressive still ----
  // high-refresh displays (120/144 Hz) whose GPU cannot keep up: draw every other refresh (even 60 fps beats uneven 70–100)
  const halfSkip = !STILL && M.half && performance.now() - M.moveT < 130 && ((M.fc = (M.fc || 0) + 1) & 1);
  const cs = halfSkip ? M.camSig : [...cam.eye, ...cam.target, cam.fov, cam.shiftTan || 0, cam.offX || 0, cam.offY || 0, S.cloud].map(v => v.toFixed(4)).join(',');
  const RS = rstopNow(); rviewUI(); if (planView()) rstopPreload(); eng.gi = giNow(); const SV = stillNow(dt), HS = heroNow(dt, RS);
  const ss = [curScene && curScene.id, S.tod, eng.gen || 0, canvas.width, canvas.height, RS ? 'R' + RSHOW : '', eng.gi ? 'G' : ''].join('|');
  const nowMs = performance.now(), camChanged = cs !== M.camSig, sceneChanged = !halfSkip && (ss !== M.sceneSig || M.dirty);
  if (camChanged) { M.camSig = cs; if (M.seen) M.moveT = nowMs; M.accN = 0; }
  if (sceneChanged) { M.sceneSig = ss; M.dirty = false; M.accN = 0; }
  M.seen = true;
  const moving = !STILL && nowMs - M.moveT < (M.hold ? 700 : 160);
  if (moving && !M.wasMoving && M.wantUp) { M.wantUp = false; if (canUp(nowMs)) setLevel(M.lv - 1, nowMs, false); }   // a sharper motion step is taken between gestures, never in the middle of one
  M.wasMoving = moving;
  // a still averages up to P.accum frames, fewer where each full-quality frame is slow (≈0.8 s of GPU work at most)
  if (!moving && M.accN === 0) { M.fadeN = M.motionKept && !sceneChanged && !STILL ? FADE_IN : 0; }
  const accT = (STILL ? P.accum : Math.max(4, Math.min(P.accum, Math.round(800 / Math.max(16, M.restMs || 16))))) + (M.fadeN || 0);
  let idleNow = false;   // this frame draws nothing
  if (RS && (camChanged || sceneChanged || M.accN < accT)) {   // rendered stop: one draw per change, nothing to refine
    try { eng.renderPano(cam, RS.tex, rstopM3()); if (HS) eng.renderStill(cam, HS.tex, HS.svp, HS.amt, .05); } catch (err) { console.error(err); }
    M.accN = accT; updateHotspots(); M.idleT = 0;
  } else if (RS) { M.idleT = now; idleNow = true; }
  else if (SHOT.shown && nowMs - SHOT.t0 > 800) { shotOutlook(nowMs); M.idleT = now; M.dirty = true; }   // the picture covers the stage (its windows show the outlook drawn here): the live view is drawn again when it is left
  else if (moving ? (camChanged || sceneChanged) : M.accN < accT) {
    if (moving) M.restT = (nowMs - S.t0) / 1000;
    const L = LADDER[M.lv], env = makeEnv(M.restT);
    // motion frames: each is drawn a fraction of a pixel off the last and resolved against the frames before it (temporal anti-aliasing: no crawling
    // edges or sparkling foliage while zooming and orbiting). The two cheapest steps of the ladder run at a low frame rate, so they lean on fewer past frames.
    const taa = TAA_ON ? (L.lite ? .2 : .1) : 0; if (moving) M.taaN = ((M.taaN || 0) + 1) % 8;
    const o = moving
      ? (DEV.phone
          ? { scale: 1, samples: P.msaa, noRefl: !!L.noRefl, noBloom: true, noAO: true, lite: true, keep: true, taa, jitter: taa ? HAL(M.taaN).map(v => v * .7) : null, taaReset: sceneChanged }
          : { scale: 1, samples: P.msaa, noRefl: false, noBloom: false, noAO: false, lite: false, keep: true, taa: 0, jitter: null, taaReset: sceneChanged })
      : { scale: 1, samples: P.msaa, jitter: M.accN ? HAL(M.accN) : null, accum: M.accN, fadeIn: 0 };
    eng.Q.spots = TOUR_LITE ? 12 : 24; eng.prepFrame = false;
    const q = (moving || DBG_MODE) ? gpuBegin() : null;
    try { eng.render(curScene, cam, env, o); if (SV) eng.renderStill(cam, SV.tex, SV.svp, SV_AMT); } catch (err) { console.error(err); }
    gpuEnd(q, !eng.prepFrame);
    if (DEV.phone && S.mode === 'int' && S.room !== 'plan' && curScene && curScene !== extScene && curScene.interior && extScene && !extScene._dropped && (!curScene.hasWin || OUT.ok)) {
      if ((eng.gpuStats() || {}).totalMB > 142) { eng.dropGeo(extScene); extScene._dropped = true; }
    }
    if (moving) { M.motionKept = !!eng.accKept; if (eng.prepFrame) M.skip = 3; else { M.drew = true; if (M.tq) governGpu(nowMs); } }
    else { M.accN++; M.drewRest = true; M.motionKept = false; }
    updateHotspots(); M.idleT = 0;
  } else { // nothing to draw: the finished image stays on screen and the GPU rests (idle intervals give the display refresh)
    idleNow = true;
    if (!moving && M.idleT && now - M.idleT > 4 && now - M.idleT < 40) M.vs = M.vs * .95 + (now - M.idleT) * .05; M.idleT = now; }
  gpuPoll();
  cam.fov = baseFov;
  autoStep(dt);
  if (STILL) { S.stillN = (S.stillN || 0) + 1; console.log('frame ms', Math.round(performance.now() - now)); if (S.stillN >= STILL) return false; }
  // nothing drawn and nothing in motion: the canvas slows its loop until input (or a change found on a slow tick) wakes it (TourCanvas.jsx)
  if (HOST && idleNow && !moving && !flight && !inertia.on && !S.auto && !roam && !S.intro && !S.dive) return 'idle';
  if (!HOST) requestAnimationFrame(frame);   // in the React Three Fiber canvas its frame loop calls frame() (TourCanvas.jsx)
}
const STILL = +(new URLSearchParams(location.search).get('still') || 0);

/* ---------- boot ---------- */
const NOGL = { show: false, title: '', html: '' };   // React: NoGL (empty title = the standard "needs WebGL 2" text)
function notice(title, html) { Object.assign(NOGL, { show: true, title, html }); $('#loader').classList.add('done'); uiNotify(); }
/* HOST: the React Three Fiber canvas that runs the tour — its WebGL2 context (renderer.getContext()) and its frame loop.
   The engine draws every pass itself through that context; three.js itself draws nothing, so the GL state stays the engine's. */
let HOST = null;
async function boot(host) {
  HOST = host || null;
  const T0 = performance.now();
  if (ASSETS.web && !window.__ELENOR_SINGLE_FILE && location.protocol === 'file:') { // the hosted build streams its files, which browsers refuse to do from a local folder
    notice('This folder is the web version of the tour', 'Browsers only run it from a web address, so opening <b>index.html</b> straight from your computer cannot load the 3D scene.<br><br>' +
      '<b>To view it on this computer:</b> open <b>Nyati_Elenor_3D_Virtual_Tour.html</b>, the single-file offline version.<br>' +
      '<b>To publish it:</b> upload this whole folder to your website or any static host (see README.txt).'); return; }
  let shown = 0;
  const prog = p => {   // only ever forward (the material download reports its own share after the scene step has passed it)
    p = shown = Math.max(shown, p); const i = $('#loadBar i'); if (i) i.style.width = Math.round(p * 100) + '%';
    const t = $('#loadPct'); if (t) t.textContent = Math.round(p * 100) + '%';
  };
  window.__prog = prog;
  prog(.02);
  const msg = t => { $('#loadMsg').textContent = t; };
  msg('Preparing 3D engine…');
  await frameTick();
  const q0 = new URLSearchParams(location.search);
  if (q0.get('tod') && TOD[q0.get('tod')]) S.tod = q0.get('tod');
  const noTex = q0.get('tex') === 'off';
  let tAtlas, tCtx, tTex, tSky;
  try {
    eng = new Engine(canvas, HOST && HOST.gl);
    eng.setMobile(DEV.phone);
    qualityStart(); try { M.tq = eng.gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch (e) {}
    eng.impS = impTable();
    // Overlap network/VFS fetches, Basis WASM init, atlas drawing, and ext-context chunk loading with initShaders
    tAtlas = makeAtlas().then(c => eng.setAtlas(c));
    tCtx = typeof ensureExtContext === 'function' ? ensureExtContext() : Promise.resolve();
    tTex = noTex ? Promise.resolve(false) : loadTier(ASSETS.tiers[0], p => prog(.10 + .5 * p));
    tSky = loadSky(S.tod, '2k');
    await eng.initShaders(frameTick, (p, m) => { prog(p); if (m) msg(m); });
  }
  catch (err) { console.error('3D engine initialization failed:', err); $('#loader').classList.add('done'); NOGL.show = true; uiNotify(); return; }
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); console.warn('WebGL context lost: reloading with lighter materials'); const q = new URLSearchParams(location.search);
    if (q.get('tex') !== '512') { q.set('tex', '512'); location.search = q.toString(); } }, false);
  msg('Preparing your tour…');
  // the exterior's material and sky programs build in parallel with remaining assets; the first view waits for them (engine.js, "shader variants")
  const glKeys = [...eng.mainKeys(null, !noTex), eng.skyKey(!noTex)]; eng.ready(glKeys);
  await frameTick();
  msg('Composing Towers A & B…');
  if (q0.get('q') === 'low') { eng.Q.ssao = false; eng.Q.refl = false; eng.Q.bloom = false; }
  if (TOUR_LITE) { eng.Q.cloudHQ = false; eng.Q.prepass = false; eng.Q.spots = 12; }
  await tCtx;
  const t0 = performance.now();
  const b = buildExterior();
  extScene = eng.makeScene(b, { id: 'ext', interior: false, shadowMin: [-150, -2, -110], shadowMax: [80, 131, 84] });
  console.log('exterior verts', extScene.verts, 'built in', Math.round(performance.now() - t0), 'ms');
  prog(.7);
  // a stalled download (slow Wi-Fi, a phone on the LAN dev server) must never hold the loader: after 20 s the tour opens with what it has;
  // the late atlas, materials and sky still apply when they land (each sets itself on the engine)
  { let to; const cap = new Promise(r => { to = setTimeout(() => { console.warn("loading: assets still pending after 20 s, opening the tour"); r(); }, 20000); });
    await Promise.race([Promise.all([tAtlas, tTex, tSky]).catch(err => console.warn("loading: an asset failed", err)), cap]); clearTimeout(to); }
  try { await eng.whenReady(glKeys, f => { prog(.72 + .17 * f); msg('Preparing 3D view (' + Math.round(f * glKeys.length) + '/' + glKeys.length + ')…'); }); }
  catch (err) { console.error('3D programs unavailable:', err); $('#loader').classList.add('done'); NOGL.show = true; uiNotify(); return; }
  prog(.9);
  curScene = extScene;
  buildHotspots(); setupInput(); resBoot(q0);
  { const box = $('#shot'); let last = null;   // drag the picture where the screen crops it
    box.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; box.setPointerCapture(e.pointerId); });
    box.addEventListener('pointermove', e => { if (!last) return; shotPan(e.clientX - last[0], e.clientY - last[1]); last = [e.clientX, e.clientY]; });
    const end = () => { last = null; }; box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    addEventListener('resize', () => { if (SHOT.shown) shotPan(0, 0); }); }
  if (q0.get('unit') !== null && q0.get('room')) { S.unit = clamp(+q0.get('unit'), 0, UNITS.length - 1); goRoom(S.unit, q0.get('room'), true); }
  else if (!RES.open && !S.sel) goView(q0.get('view') !== null ? clamp(+q0.get('view'), 0, EXTERIOR_VIEWS.length - 1) : VIEW_IDX('front'), true);
  setupImmersive(); if (q0.get('stats') === '1') startStats(); if (DBG_MODE) startDebugOverlay(); if (q0.get('cull') === '0') eng.noCull = true;
  if (q0.get('immersive') === '1') setImmersive(true);   // kiosk screens: controls auto-hide (pair with the browser's kiosk / F11 mode)
  if (q0.get('autoplay') === '1') startAuto();
  if (HOST) { last = performance.now(); HOST.run(frame); } else requestAnimationFrame(t => { last = t; frame(t); });
  S.ready = true; uiNotify(); prog(1); setTimeout(() => $('#loader').classList.add('done'), 120);
  console.log('first view in', Math.round(performance.now() - T0), 'ms (materials ' + (texLevel || 'procedural') + ')');
  window.__tour = { S, goView, goRoom, eng, cam, orbit, look, porb, fitOrbit, DEV, M, setTier, bench, QUAL, setQuality, changeTier, getFlight: () => flight,
    evictInt, prefetchUnit, prefetchRoom, ensureExtScene,
    gpuStats: () => eng && eng.gpuStats ? eng.gpuStats() : null,
    gpuInventory: () => eng && eng.gpuInventory ? eng.gpuInventory() : [],
    runDebugTest: () => runDebugTest(),
    redraw: n => { M.dirty = true; S.stillN = STILL - (n || 2); if (HOST) { last = performance.now() - 16; HOST.run(frame); } else requestAnimationFrame(t => { last = t - 16; frame(t); }); } };
  // the full shaders build in the background now, one after another (sky, exterior, then interiors), never holding up the page.
  // Each one that lands re-renders the view; the exterior one is then checked to really draw the towers on this GPU (iPhone Safari over Metal)
  eng.onUpgrade = () => { M.dirty = true; };
  setTimeout(glSelfCheck, 1200);   // after the first frames: confirm the towers really draw on this GPU (iPhone Safari over Metal)
  for (const k of eng.mainKeys({ interior: true }, !noTex)) eng.variant(k, false);   // the residences' program builds in the background
  eng.variant(eng.skyKey(!noTex, true), false);   // interior ray-marched city horizon sky builds in the background
  if (!noTex) texQueue = texQueue.then(() => tTex).then(() => enhance(T0));   // after the first tier, even if it arrived after the loader cap
  if (ASSETS.web && 'serviceWorker' in navigator && location.protocol.startsWith('http')) setTimeout(() => navigator.serviceWorker.register('sw.js').catch(err => console.warn('offline cache unavailable:', err)), 4000);
}

/* ---------- ?debug overlay + scripted flow test ---------- */
let dbgRunning = false;
function pct(arr, q) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))];
}
async function runDebugTest(onStatus) {
  if (dbgRunning || !eng) return window.__tour?.lastTestReport || null;
  dbgRunning = true;
  const log = [];
  const u45Idx = Math.max(0, UNITS.findIndex(u => u.id === 'u45'));
  const steps = [
    ...EXTERIOR_VIEWS.map((v, i) => ({ label: `ext:${v.key}`, run: () => goView(i, true) })),
    ...['living', 'bedroom', 'kitchen', 'bath', 'lobby', 'plan'].map(r => ({ label: `u45:${r}`, run: () => goRoom(u45Idx, r, true) })),
    { label: 'back:front', run: () => goView(VIEW_IDX('front'), true) },
  ];
  const prevRoam = P.roam; P.roam = false;
  try {
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      if (onStatus) onStatus(`Running (${i + 1}/${steps.length}): ${st.label}…`);
      const t0 = performance.now();
      M.accN = 0; M.dirty = true; M.gpuLast = 0;
      st.run();
      M.dirty = true; if (HOST && HOST.wake) HOST.wake();
      for (let w = 0; w < 240; w++) {
        const scOk = st.label.startsWith('u45:') ? (curScene && (curScene.id === st.label || (st.label === 'u45:plan' && curScene === extScene))) : (curScene && curScene.id === 'ext');
        const ok = scOk && eng.ready(eng.mainKeys(curScene, eng.texOn)) && eng.ready([eng.skyKey(eng.texOn)]) && !M.dirty && eng.lastDrawn > 0 && M.accN >= 2;
        if (ok) break;
        await new Promise(r => setTimeout(r, 100));
      }
      const switchMs = Math.round(performance.now() - t0);
      // Sample one timed frame on this exact stop so drawCalls, triangles, and GPU ms belong to this stop
      const syncMs = bench({ scale: 1, samples: P.msaa }, 2);
      if (M.tq) {
        const q = gpuBegin();
        eng.render(curScene, cam, makeEnv(M.restT), { scale: 1, samples: P.msaa });
        gpuEnd(q, true);
        for (let w = 0; w < 20; w++) { gpuPoll(); if (M.gpuLast > 0) break; await new Promise(r => setTimeout(r, 25)); }
      }
      const gs = eng.gpuStats() || {};
      const gpuMs = M.tq && M.gpuLast > 0 ? +M.gpuLast.toFixed(2) : null;
      log.push({
        stop: st.label,
        switchMs,
        drawCalls: gs.drawCalls || 0,
        triangles: gs.triangles || 0,
        gpuMs,
        syncMs,
        gpuMB: +(gs.totalMB || 0).toFixed(1),
        texMB: +(gs.texMB || 0).toFixed(1),
        pixels: canvas.width * canvas.height,
      });
    }
    const gpus = log.map(x => x.gpuMs).filter(v => v != null);
    const syncs = log.map(x => x.syncMs);
    const report = {
      profile: DEV.tier,
      texLevel,
      dpr: +(canvas.width / Math.max(1, cssW || canvas.clientWidth)).toFixed(2),
      canvas: [canvas.width, canvas.height],
      gpuP50: gpus.length ? +pct(gpus, 0.5).toFixed(2) : null,
      gpuP95: gpus.length ? +pct(gpus, 0.95).toFixed(2) : null,
      syncP50: +pct(syncs, 0.5).toFixed(1),
      syncP95: +pct(syncs, 0.95).toFixed(1),
      peakTriangles: Math.max(...log.map(x => x.triangles)),
      peakDrawCalls: Math.max(...log.map(x => x.drawCalls)),
      peakGpuMB: Math.max(...log.map(x => x.gpuMB)),
      peakTexMB: Math.max(...log.map(x => x.texMB)),
      stops: log,
    };
    window.__tour.lastTestReport = report;
    if (onStatus) onStatus(report);
    return report;
  } finally {
    P.roam = prevRoam;
    dbgRunning = false;
  }
}
function startDebugOverlay() {
  if ($('#debugHud')) return;
  const el = document.createElement('div');
  el.id = 'debugHud';
  el.style.cssText = 'position:fixed;right:12px;top:76px;z-index:99998;width:min(320px,calc(100vw - 24px));max-height:calc(100vh - 96px);overflow:auto;background:rgba(12,15,12,.88);border:1px solid rgba(199,165,83,.45);border-radius:6px;padding:10px 12px;color:#E9E6DD;font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;box-shadow:0 8px 28px rgba(0,0,0,.45);backdrop-filter:blur(6px)';
  el.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;border-bottom:1px solid rgba(255,255,255,.12);padding-bottom:6px">
    <b style="color:#E2C98A;letter-spacing:.04em">ELENOR ?DEBUG</b>
    <div style="display:flex;gap:4px">
      <button id="dbgRunBtn" style="background:#475941;color:#F6F5F1;border:1px solid #C7A553;border-radius:3px;padding:2px 7px;cursor:pointer;font:inherit">Run test</button>
      <button id="dbgInvBtn" style="background:#222B1F;color:#E9E6DD;border:1px solid rgba(255,255,255,.2);border-radius:3px;padding:2px 7px;cursor:pointer;font:inherit">Inv</button>
      <button id="dbgMinBtn" style="background:transparent;color:#8C9283;border:1px solid rgba(255,255,255,.18);border-radius:3px;padding:2px 6px;cursor:pointer;font:inherit">_</button>
    </div>
  </div>
  <pre id="dbgStats" style="margin:0;white-space:pre-wrap"></pre>
  <div id="dbgExtra" style="margin-top:6px;font-size:10.5px;color:#CFCBC0"></div>`;
  document.body.appendChild(el);
  const pre = el.querySelector('#dbgStats'), extra = el.querySelector('#dbgExtra');
  let collapsed = false, showInv = false, fps = 0, n = 0, t0 = performance.now(), lastF = 0, fts = [];
  el.querySelector('#dbgMinBtn').onclick = () => { collapsed = !collapsed; pre.style.display = collapsed ? 'none' : ''; extra.style.display = collapsed ? 'none' : ''; };
  el.querySelector('#dbgInvBtn').onclick = () => { showInv = !showInv;
    if (!showInv) { extra.textContent = ''; return; }
    const inv = eng.gpuInventory ? eng.gpuInventory() : [];
    const lines = inv.slice(0, 20).map(x => `${x.tag.padEnd(18)} ${x.target.padEnd(8)} ${x.w}x${x.h}${x.d > 1 ? 'x' + x.d : ''} ${x.format.padEnd(11)} ${x.gpuMB.toFixed(1)} MB`);
    extra.innerHTML = `<div style="border-top:1px solid rgba(255,255,255,.12);padding-top:6px;white-space:pre;overflow-x:auto">${lines.join('\n')}</div>`;
  };
  el.querySelector('#dbgRunBtn').onclick = () => {
    const btn = el.querySelector('#dbgRunBtn'); btn.disabled = true; btn.textContent = 'Running…';
    runDebugTest(res => {
      if (typeof res === 'string') { extra.textContent = res; return; }
      const rows = res.stops.map(s => `${s.stop.padEnd(12)} ${(s.triangles / 1e3).toFixed(0).padStart(4)}k tris  ${String(s.drawCalls).padStart(3)} dc  ${(s.gpuMs ?? s.syncMs).toFixed(1).padStart(5)}ms  ${s.gpuMB}MB`);
      extra.innerHTML = `<div style="border-top:1px solid rgba(255,255,255,.12);padding-top:6px;white-space:pre;overflow-x:auto">` +
        `TEST SUMMARY (${res.profile}, ${res.texLevel}px, DPR ${res.dpr}):\n` +
        `GPU p50/p95: ${res.gpuP50 ?? res.syncP50}/${res.gpuP95 ?? res.syncP95} ms  Peak: ${(res.peakTriangles / 1e3).toFixed(0)}k tris, ${res.peakDrawCalls} dc, ${res.peakGpuMB} MB\n` +
        rows.join('\n') + `</div>`;
    }).finally(() => { btn.disabled = false; btn.textContent = 'Run test'; });
  };
  const tick = now => {
    n++; if (lastF) fts.push(now - lastF); lastF = now; if (fts.length > 120) fts.shift();
    if (now - t0 > 450) {
      fps = n * 1000 / (now - t0); n = 0; t0 = now;
      if (!collapsed && eng) {
        const gs = eng.gpuStats ? eng.gpuStats() : null;
        const cw = cssW || canvas.clientWidth || 1, rdpr = canvas.width / cw;
        const gp50 = M.gpuSamples.length ? pct(M.gpuSamples, 0.5).toFixed(1) : null;
        const gp95 = M.gpuSamples.length ? pct(M.gpuSamples, 0.95).toFixed(1) : null;
        const fp95 = fts.length ? pct(fts, 0.95).toFixed(1) : '0.0';
        const gpuStr = M.tq ? `${M.gpuLast.toFixed(1)} ms` + (gp50 ? ` (p50/95 ${gp50}/${gp95})` : '') : `n/a (p95 frame ${fp95}ms)`;
        const mpx = ((canvas.width * canvas.height) / 1e6).toFixed(2);
        const jsMB = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(0) + 'MB JS' : '';
        pre.textContent =
          `FPS     : ${fps.toFixed(0)} fps (frame p95 ${fp95} ms)\n` +
          `GPU ms  : ${gpuStr}\n` +
          `Draw    : ${gs ? gs.triangles.toLocaleString() : '-'} tris · ${gs ? gs.drawCalls : '-'} calls\n` +
          `GPU MB  : ${gs ? gs.totalMB.toFixed(1) : '-'} MB (Tex ${gs ? gs.texMB.toFixed(1) : '-'} · Buf ${gs ? gs.bufMB.toFixed(1) : '-'} · RB ${gs ? gs.rbMB.toFixed(1) : '-'})\n` +
          `Objects : ${gs ? `${gs.texCount} tex · ${gs.bufCount} buf · ${gs.fbCount} fb · ${gs.vaoCount} vao` : '-'}\n` +
          `DPR     : dev ${(window.devicePixelRatio || 1).toFixed(2)} → ren ${rdpr.toFixed(2)} (${canvas.width}×${canvas.height}, ${mpx} Mpx)\n` +
          `Profile : ${QNAME[DEV.tier]} (${QUAL.mode}) · ${texLevel || 'proc'}px · step ${M.lv}/${LADDER.length - 1} ${jsMB}`;
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
