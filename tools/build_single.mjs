import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const FRONTEND = path.join(ROOT, 'frontend');
const DIST = path.join(FRONTEND, 'dist-single');
const OUT_HTML = path.join(ROOT, 'Nyati_Elenor_3D_Virtual_Tour.html');

const MIME = {
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.ktx2': 'image/ktx2',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

function mimeOf(file) {
  return MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

function walk(dir, base = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? base + '/' + ent.name : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full, rel));
    else out.push({ rel, full, size: fs.statSync(full).size });
  }
  return out;
}

function packFiles(entries) {
  const chunks = [];
  for (const e of entries) {
    const pBuf = Buffer.from(e.rel, 'utf8');
    const mBuf = Buffer.from(e.mime, 'utf8');
    const hdr = Buffer.allocUnsafe(12 + pBuf.length + mBuf.length);
    hdr.writeUInt32LE(pBuf.length, 0);
    pBuf.copy(hdr, 4);
    hdr.writeUInt32LE(mBuf.length, 4 + pBuf.length);
    mBuf.copy(hdr, 8 + pBuf.length);
    hdr.writeUInt32LE(e.data.length, 8 + pBuf.length + mBuf.length);
    chunks.push(hdr, e.data);
  }
  return Buffer.concat(chunks);
}

function chunkStage(entries, maxRawBytes = 6 * 1024 * 1024) {
  const batches = [];
  let cur = [], sum = 0;
  for (const e of entries) {
    if (cur.length && sum + e.data.length > maxRawBytes) {
      batches.push(cur);
      cur = [];
      sum = 0;
    }
    cur.push(e);
    sum += e.data.length;
  }
  if (cur.length) batches.push(cur);
  return batches;
}

function buildBootstrapper(entryRel, chunkOrder, allPaths) {
  // Pure-JS RFC 1951 + gzip fallback runs automatically when DecompressionStream is absent.
  return `<script>
(function(){
  'use strict';
  window.__ELENOR_SINGLE_FILE = true;
  var CHUNKS = ${JSON.stringify(chunkOrder)};
  var PENDING = new Set(${JSON.stringify(allPaths)});
  var VFS = new Map();
  var WAITERS = new Map();

  function norm(u) {
    if (!u || typeof u !== 'string') return '';
    if (/^(blob:|data:|https?:)/i.test(u)) return '';
    try { u = decodeURIComponent(new URL(u, location.href).pathname); } catch (_) {}
    u = u.replace(/^\\/+/, '');
    var m = u.match(/(?:^|\\/)(assets\\/v11\\/.+|basis\\/.+|poster_[^/]+\\.webp|icon-\\d+\\.png|config\\.js|app\\/.+)$/);
    return m ? m[1] : u;
  }

  function putVfs(rel, u8, mime) {
    var rec = VFS.get(rel);
    if (!rec) {
      var blob = new Blob([u8], { type: mime });
      rec = { u8: u8, mime: mime, blob: blob, url: mime.indexOf('image/') === 0 ? URL.createObjectURL(blob) : null };
      VFS.set(rel, rec);
    }
    var w = WAITERS.get(rel);
    if (w) { WAITERS.delete(rel); for (var i = 0; i < w.length; i++) w[i](rec); }
    return rec;
  }

  function getVfsAsync(rel) {
    var r = VFS.get(rel);
    if (r) return Promise.resolve(r);
    if (!PENDING.has(rel)) return Promise.reject(new Error('Missing single-file asset: ' + rel));
    return new Promise(function(res) {
      var a = WAITERS.get(rel);
      if (!a) { a = []; WAITERS.set(rel, a); }
      a.push(res);
    });
  }

  function getImgUrlAsync(rel) {
    return getVfsAsync(rel).then(function(r) {
      if (!r.url) r.url = URL.createObjectURL(r.blob);
      return r.url;
    });
  }

  // RFC 1951 + gzip fallback for browsers lacking DecompressionStream
  function gunzipJS(src) {
    if (src[0] !== 0x1f || src[1] !== 0x8b || src[2] !== 8) throw new Error('Bad gzip');
    var flg = src[3], p = 10;
    if (flg & 4) { var xl = src[p] | (src[p + 1] << 8); p += 2 + xl; }
    if (flg & 8) while (src[p++]) {}
    if (flg & 16) while (src[p++]) {}
    if (flg & 2) p += 2;
    var bp = p * 8;
    function bits(n) {
      var v = 0;
      for (var i = 0; i < n; i++) { v |= ((src[bp >> 3] >> (bp & 7)) & 1) << i; bp++; }
      return v;
    }
    function buildTree(lens) {
      var maxB = 0, i;
      for (i = 0; i < lens.length; i++) if (lens[i] > maxB) maxB = lens[i];
      var bl = new Int32Array(maxB + 1);
      for (i = 0; i < lens.length; i++) if (lens[i]) bl[lens[i]]++;
      var nextC = new Int32Array(maxB + 1), code = 0;
      for (var b = 1; b <= maxB; b++) { code = (code + bl[b - 1]) << 1; nextC[b] = code; }
      var map = new Map();
      for (i = 0; i < lens.length; i++) {
        var l = lens[i];
        if (l) { map.set((l << 16) | nextC[l]++, i); }
      }
      return { map: map, maxB: maxB };
    }
    function sym(t) {
      var c = 0;
      for (var l = 1; l <= t.maxB; l++) {
        c = (c << 1) | ((src[bp >> 3] >> (bp & 7)) & 1); bp++;
        var v = t.map.get((l << 16) | c);
        if (v !== undefined) return v;
      }
      throw new Error('Bad Huffman');
    }
    var FIX_L = new Uint8Array(288), FIX_D = new Uint8Array(32), k;
    for (k = 0; k <= 143; k++) FIX_L[k] = 8;
    for (k = 144; k <= 255; k++) FIX_L[k] = 9;
    for (k = 256; k <= 279; k++) FIX_L[k] = 7;
    for (k = 280; k <= 287; k++) FIX_L[k] = 8;
    for (k = 0; k < 32; k++) FIX_D[k] = 5;
    var T_FIX_L = buildTree(FIX_L), T_FIX_D = buildTree(FIX_D);
    var CL_ORD = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
    var L_BASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
    var L_EXT = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
    var D_BASE = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
    var D_EXT = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
    var isize = (src[src.length-4] | (src[src.length-3]<<8) | (src[src.length-2]<<16) | (src[src.length-1]<<24)) >>> 0;
    var out = new Uint8Array(isize || 65536), op = 0;
    function grow(need) { if (op + need <= out.length) return; var n = new Uint8Array(Math.max(out.length * 2, op + need)); n.set(out); out = n; }
    var bfinal = 0;
    while (!bfinal) {
      bfinal = bits(1);
      var btype = bits(2);
      if (btype === 0) {
        bp = (bp + 7) & ~7;
        var o = bp >> 3, len = src[o] | (src[o + 1] << 8); bp = (o + 4) * 8;
        grow(len); out.set(src.subarray(o + 4, o + 4 + len), op); op += len; bp += len * 8;
      } else {
        var lt, dt;
        if (btype === 1) { lt = T_FIX_L; dt = T_FIX_D; }
        else {
          var hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
          var cl = new Uint8Array(19);
          for (var j = 0; j < hclen; j++) cl[CL_ORD[j]] = bits(3);
          var ct = buildTree(cl), lens = new Uint8Array(hlit + hdist), li = 0;
          while (li < lens.length) {
            var s = sym(ct);
            if (s < 16) lens[li++] = s;
            else {
              var rep = s === 16 ? bits(2) + 3 : s === 17 ? bits(3) + 3 : bits(7) + 11;
              var val = s === 16 ? lens[li - 1] : 0;
              while (rep--) lens[li++] = val;
            }
          }
          lt = buildTree(lens.subarray(0, hlit));
          dt = buildTree(lens.subarray(hlit));
        }
        for (;;) {
          var v = sym(lt);
          if (v === 256) break;
          if (v < 256) { grow(1); out[op++] = v; }
          else {
            var lc = v - 257, l = L_BASE[lc] + bits(L_EXT[lc]);
            var dc = sym(dt), d = D_BASE[dc] + bits(D_EXT[dc]);
            grow(l);
            for (var q = 0; q < l; q++) { out[op] = out[op - d]; op++; }
          }
        }
      }
    }
    return op === out.length ? out : out.subarray(0, op);
  }

  function b64ToU8(b64) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64);
    var bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  async function gunzip(b64) {
    var gz = b64ToU8(b64);
    if (typeof DecompressionStream === 'function' && !window.__ELENOR_FORCE_JS_INFLATE) {
      try {
        var ds = new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Uint8Array(await new Response(ds).arrayBuffer());
      } catch (_) {}
    }
    return gunzipJS(gz);
  }

  async function unpackElement(el) {
    var raw = await gunzip(el.textContent.trim());
    el.textContent = '';
    var dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    var td = new TextDecoder(), p = 0, items = [];
    while (p < raw.length) {
      var plen = dv.getUint32(p, true); p += 4;
      var rel = td.decode(raw.subarray(p, p + plen)); p += plen;
      var mlen = dv.getUint32(p, true); p += 4;
      var mime = td.decode(raw.subarray(p, p + mlen)); p += mlen;
      var dlen = dv.getUint32(p, true); p += 4;
      var data = raw.slice(p, p + dlen); p += dlen;
      items.push({ rel: rel, mime: mime, data: data });
    }
    return items;
  }

  function installVFS() {
    var origFetch = window.fetch.bind(window);
    window.fetch = function(input, init) {
      var urlStr = typeof input === 'string' ? input : (input && input.url) || '';
      var rel = norm(urlStr);
      if (rel && (VFS.has(rel) || PENDING.has(rel))) {
        return getVfsAsync(rel).then(function(r) {
          return new Response(r.blob, { status: 200, headers: { 'Content-Type': r.mime } });
        });
      }
      return origFetch(input, init);
    };

    var imgDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (imgDesc && imgDesc.set) {
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        configurable: true,
        enumerable: true,
        get: function() { return imgDesc.get.call(this); },
        set: function(v) {
          var rel = norm(v);
          if (rel && (VFS.has(rel) || PENDING.has(rel))) {
            var self = this;
            self._vfsTarget = rel;
            var hit = VFS.get(rel);
            if (hit) {
              if (!hit.url) hit.url = URL.createObjectURL(hit.blob);
              imgDesc.set.call(self, hit.url);
            } else {
              getImgUrlAsync(rel).then(function(u) { if (self._vfsTarget === rel) imgDesc.set.call(self, u); });
            }
            return;
          }
          this._vfsTarget = null;
          imgDesc.set.call(this, v);
        }
      });
    }

    var origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function(name, val) {
      if ((name === 'src' || name === 'href') && typeof val === 'string') {
        var rel = norm(val);
        if (rel && (VFS.has(rel) || PENDING.has(rel))) {
          var self = this;
          self._vfsTarget = rel;
          var hit = VFS.get(rel);
          if (hit) {
            if (!hit.url) hit.url = URL.createObjectURL(hit.blob);
            return origSetAttr.call(self, name, hit.url);
          }
          getImgUrlAsync(rel).then(function(u) { if (self._vfsTarget === rel) origSetAttr.call(self, name, u); });
          return;
        }
      }
      return origSetAttr.call(this, name, val);
    };
  }

  async function bootSingle() {
    installVFS();
    var packs = Array.from(document.querySelectorAll('script.epk'));
    var s0 = packs.filter(function(x) { return x.dataset.stage === '0'; });
    var s1 = packs.filter(function(x) { return x.dataset.stage === '1'; });
    var s2 = packs.filter(function(x) { return x.dataset.stage === '2'; });

    var td = new TextDecoder();
    var jsMap = new Map();
    for (var i = 0; i < s0.length; i++) {
      var items = await unpackElement(s0[i]);
      for (var j = 0; j < items.length; j++) {
        var it = items[j];
        if (it.mime === 'application/javascript') jsMap.set(it.rel, td.decode(it.data));
        else putVfs(it.rel, it.data, it.mime);
      }
    }

    var urlByBase = new Map();
    for (var k = 0; k < CHUNKS.length; k++) {
      var crel = CHUNKS[k], code = jsMap.get(crel);
      if (code != null) {
        urlByBase.forEach(function(bUrl, baseName) {
          code = code.split('./' + baseName).join(bUrl).split('app/' + baseName).join(bUrl);
        });
        code = code.replace(/"app\\/[^"]+\\.css"/g, '""');
        var bUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
        urlByBase.set(crel.replace(/^app\\//, ''), bUrl);
      }
    }
    var entryUrl = urlByBase.get(${JSON.stringify(entryRel.replace(/^app\//, ''))});

    // Unpack Stage 1 (critical first view assets: tex512, dusk_2k, core/*) in parallel with entry module
    var s1Done = (async function() {
      for (var i = 0; i < s1.length; i++) {
        var items = await unpackElement(s1[i]);
        for (var j = 0; j < items.length; j++) putVfs(items[j].rel, items[j].data, items[j].mime);
      }
    })();

    import(entryUrl);

    // Unpack Stage 2 progressively after Stage 1, yielding between packs
    s1Done.then(async function() {
      for (var i = 0; i < s2.length; i++) {
        await new Promise(function(r) { setTimeout(r, 8); });
        var items = await unpackElement(s2[i]);
        for (var j = 0; j < items.length; j++) putVfs(items[j].rel, items[j].data, items[j].mime);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootSingle);
  else bootSingle();
})();
</script>`;
}

console.log('[build_single] Building single-file bundle with Vite...');
execSync('npm run build', {
  cwd: FRONTEND,
  stdio: 'inherit',
  env: { ...process.env, VITE_SINGLE: '1' },
});

const all = walk(DIST).filter(f => f.rel !== 'index.html' && f.rel !== 'sw.js' && f.rel !== 'manifest.webmanifest');
const cssFile = all.find(f => /^app\/.+\.css$/.test(f.rel));
const configFile = all.find(f => f.rel === 'config.js');
const jsFiles = all.filter(f => /^app\/.+\.js$/.test(f.rel));
const entryJs = jsFiles.find(f => /^app\/index-/.test(f.rel));
const jsDeps = new Map();
for (const f of jsFiles) {
  const s = fs.readFileSync(f.full, 'utf8');
  const deps = new Set();
  for (const m of s.matchAll(/["']\.\/([^"']+\.js)["']/g)) {
    const dep = 'app/' + m[1];
    if (dep !== f.rel && jsFiles.some(x => x.rel === dep)) deps.add(dep);
  }
  jsDeps.set(f.rel, [...deps]);
}
const chunkOrder = [], visiting = new Set(), visited = new Set();
function topoVisit(rel) {
  if (visited.has(rel)) return;
  if (visiting.has(rel)) throw new Error('Circular JS chunk dependency in dist-single involving ' + rel);
  visiting.add(rel);
  for (const d of jsDeps.get(rel) || []) topoVisit(d);
  visiting.delete(rel);
  visited.add(rel);
  chunkOrder.push(rel);
}
for (const f of jsFiles) topoVisit(f.rel);
console.log('[build_single] Chunk topological order:', chunkOrder.map(c => c.replace(/^app\//, '')).join(' -> '));

const toEntry = f => ({ rel: f.rel, mime: mimeOf(f.rel), data: fs.readFileSync(f.full) });

// Inline CSS url("/...") assets directly so CSS needs zero network requests on file://
let cssText = cssFile ? fs.readFileSync(cssFile.full, 'utf8') : '';
cssText = cssText.replace(/url\((['"]?)\/([^)'"]+)\1\)/g, (m, _q, rel) => {
  const f = path.join(DIST, rel);
  if (!fs.existsSync(f)) return m;
  const b64 = fs.readFileSync(f).toString('base64');
  return `url("data:${mimeOf(rel)};base64,${b64}")`;
});

const isStage1 = r => r.startsWith('basis/') || r === 'assets/v11/tex512.ktx2.bin' || r === 'assets/v11/tex512.bin' || r === 'assets/v11/sky/dusk_2k.ktx2' || r === 'assets/v11/sky/dusk_2k.webp' || r.startsWith('assets/v11/core/');
const isStage0Img = r => /^poster_[^/]+\.webp$/.test(r) || /^icon-\d+\.png$/.test(r);

const stage0Files = [...jsFiles, ...all.filter(f => isStage0Img(f.rel))].map(toEntry);
const stage1Files = all.filter(f => isStage1(f.rel)).map(toEntry);

const stage2Priority = r => {
  if (r.startsWith('assets/v11/sky/')) return 1;
  if (r.startsWith('assets/v11/tex/1k')) return 2;
  if (r.startsWith('assets/v11/img/')) return 3;
  if (r.startsWith('assets/v11/gi/')) return 4;
  if (r.startsWith('assets/v11/tex/2k')) return 5;
  if (r.startsWith('assets/v11/tex/4k/')) return 6;
  return 7; // shots/
};
const stage2Files = all
  .filter(f => f.rel.startsWith('assets/v11/') && !isStage1(f.rel))
  .sort((a, b) => stage2Priority(a.rel) - stage2Priority(b.rel) || a.rel.localeCompare(b.rel))
  .map(toEntry);

const packs = [];
const packRaw0 = packFiles(stage0Files);
const packGz0 = zlib.gzipSync(packRaw0, { level: 9 });
packs.push({ stage: 0, raw: packRaw0.length, gz: packGz0.length, b64: packGz0.toString('base64') });

const packRaw1 = packFiles(stage1Files);
const packGz1 = zlib.gzipSync(packRaw1, { level: 9 });
packs.push({ stage: 1, raw: packRaw1.length, gz: packGz1.length, b64: packGz1.toString('base64') });

for (const batch of chunkStage(stage2Files, 6 * 1024 * 1024)) {
  const raw = packFiles(batch);
  const gz = zlib.gzipSync(raw, { level: 9 });
  packs.push({ stage: 2, raw: raw.length, gz: gz.length, b64: gz.toString('base64') });
}

const allPendingPaths = [...stage0Files, ...stage1Files, ...stage2Files]
  .filter(f => f.mime !== 'application/javascript')
  .map(f => f.rel);

const configScript = configFile ? `<script>${fs.readFileSync(configFile.full, 'utf8')}</script>` : '';
const packTags = packs
  .map((p, i) => `<script type="text/plain" class="epk" data-stage="${p.stage}" data-idx="${i}">${p.b64}</script>`)
  .join('\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Nyati Elenor, Lulla Nagar · 3D Virtual Tour (Offline)</title>
<meta name="description" content="Explore Nyati Elenor, Lulla Nagar, South Pune in 3D: Towers A & B, rooftop retreats and residences from 3 BHK to 6.5 BHK duplexes.">
<meta name="theme-color" content="#34422F">
<link href="https://fonts.googleapis.com/css2?family=Gilda+Display&family=Montserrat:wght@300;400;500;600&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<style>${cssText}</style>
${configScript}
</head>
<body>
<div id="root"></div>
${packTags}
${buildBootstrapper(entryJs.rel, chunkOrder, allPendingPaths)}
</body>
</html>`;

fs.writeFileSync(OUT_HTML, html, 'utf8');
const totalMB = fs.statSync(OUT_HTML).size / (1024 * 1024);
const s0MB = packs.filter(p => p.stage === 0).reduce((a, p) => a + p.gz, 0) / (1024 * 1024);
const s1MB = packs.filter(p => p.stage === 1).reduce((a, p) => a + p.gz, 0) / (1024 * 1024);
const s2MB = packs.filter(p => p.stage === 2).reduce((a, p) => a + p.gz, 0) / (1024 * 1024);
console.log(`[build_single] Wrote ${OUT_HTML}`);
console.log(`  Total HTML: ${totalMB.toFixed(2)} MB (${packs.length} gzip packs)`);
console.log(`  Stage 0 (shell): ${s0MB.toFixed(2)} MB gz | Stage 1 (first view): ${s1MB.toFixed(2)} MB gz | Stage 2 (bg): ${s2MB.toFixed(2)} MB gz`);
