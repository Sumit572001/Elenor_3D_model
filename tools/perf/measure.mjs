import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIST = path.join(ROOT, 'frontend/dist');
const TAG = process.argv[2] || 'm0';
const OUT = path.join(ROOT, 'screenshots', TAG);
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.ktx2': 'image/ktx2',
  '.webmanifest': 'application/manifest+json',
};

function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let fp = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
      if (!fp.startsWith(DIST) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        fp = path.join(DIST, 'index.html');
      }
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(4179, '127.0.0.1', () => resolve({ srv, url: 'http://127.0.0.1:4179' }));
  });
}

function diskAudit() {
  const walk = dir => {
    const res = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) res.push(...walk(p));
      else res.push({ path: path.relative(DIST, p).replace(/\\/g, '/'), bytes: fs.statSync(p).size });
    }
    return res;
  };
  const files = walk(DIST);
  const totalBytes = files.reduce((s, f) => s + f.bytes, 0);
  const groups = {};
  for (const f of files) {
    const parts = f.path.split('/');
    const g = parts[0] === 'assets' ? (parts[2] || 'assets_root') : parts[0];
    groups[g] = (groups[g] || 0) + f.bytes;
  }
  const builtSingle = path.join(ROOT, 'Nyati_Elenor_3D_Virtual_Tour.html');
  const legacySingle = 'C:\\Users\\sumit verma\\Downloads\\Nyati_Elenor_3D_Tour.html';
  const offlinePath = fs.existsSync(builtSingle) ? builtSingle : legacySingle;
  const offlineBytes = fs.existsSync(offlinePath) ? fs.statSync(offlinePath).size : 0;
  return {
    hostedMB: +(totalBytes / 1048576).toFixed(2),
    offlineMB: +(offlineBytes / 1048576).toFixed(2),
    groupsMB: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, +(v / 1048576).toFixed(2)])),
    topFiles: files.slice().sort((a, b) => b.bytes - a.bytes).slice(0, 20).map(f => ({ path: f.path, MB: +(f.bytes / 1048576).toFixed(2) })),
  };
}

const PROFILES = [
  { name: 'Desktop_1080p', label: 'Real Windows Chrome (Intel Iris Xe)', width: 1920, height: 1080, dpr: 1, touch: false, cpuThrottle: 1, query: '?debug=1&perf=high&tex=4096&immersive=0', runFlow: true, collectInventory: true },
  { name: 'Laptop_768p', label: 'Emulated Windows Laptop 1366x768', width: 1366, height: 768, dpr: 1, touch: false, cpuThrottle: 1, query: '?debug=1&immersive=0', runFlow: true },
  { name: 'iPad_820x1180', label: 'Emulated iPad 820x1180 @2x', width: 820, height: 1180, dpr: 2, touch: true, cpuThrottle: 1, query: '?debug=1&immersive=0', runFlow: true },
  { name: 'iPhone_390x844', label: 'Emulated iPhone 390x844 @3x', width: 390, height: 844, dpr: 3, touch: true, cpuThrottle: 1, query: '?debug=1&immersive=0', runFlow: true },
  { name: 'Android_360x800_4x', label: 'Emulated Mid Android 360x800 @2.75x (4x CPU)', width: 360, height: 800, dpr: 2.75, touch: true, cpuThrottle: 4, query: '?debug=1&immersive=0', runFlow: true },
];

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profileDir = path.join(ROOT, 'tools/perf/.chrome-profile');
fs.mkdirSync(profileDir, { recursive: true });

const { srv, url } = await startServer();
const results = { tag: TAG, disk: diskAudit(), profiles: [], gpuInventory: [], flatGeometry: {} };

try {
  for (const prof of PROFILES) {
    console.log(`\n=== Measuring ${prof.name} (${prof.label}) ===`);
    const ctx = await chromium.launchPersistentContext(profileDir, {
      executablePath: chromePath,
      headless: true,
      viewport: { width: prof.width, height: prof.height },
      deviceScaleFactor: prof.dpr,
      hasTouch: prof.touch,
      isMobile: prof.touch && prof.width < 600,
      args: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--enable-webgl', '--ignore-gpu-blocklist'],
    });
    const page = ctx.pages()[0] || await ctx.newPage();
    if (prof.cpuThrottle > 1) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: prof.cpuThrottle });
    }
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

    const navStart = Date.now();
    await page.goto(`${url}/${prof.query}`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => { try { localStorage.removeItem('elenor.running'); localStorage.removeItem('elenor.cap'); } catch (e) {} });

    let loadMs = 0;
    for (let i = 0; i < 60; i++) {
      const st = await page.evaluate(() => {
        if (window.P) window.P.roam = false;
        if (window.S) window.S.idle = 0;
        const done = !!(window.S && window.S.ready && window.texLevel >= (window.DEV?.maxTex || 512));
        return {
          ready: !!(window.S && window.S.ready),
          done,
          texLevel: window.texLevel,
          maxTex: window.DEV?.maxTex,
        };
      }).catch(() => null);
      if (st && st.ready && !loadMs) loadMs = Date.now() - navStart;
      if (st && st.done) break;
      await page.waitForTimeout(2000);
    }

    // Trigger ?debug "Run test" button
    await page.waitForSelector('#dbgRunBtn', { timeout: 15000 });
    await page.click('#dbgRunBtn');
    await page.waitForFunction(() => !!(window.__tour && window.__tour.lastTestReport), null, { timeout: 180000 });

    const report = await page.evaluate(() => window.__tour.lastTestReport);
    if (prof.name === 'Desktop_1080p') {
      await page.evaluate(() => { window.eng && window.eng.present && window.eng.present(); });
      await page.screenshot({ path: path.join(OUT, 'debug_overlay_1080p.png') });
    }

    let inv = [], flats = {};
    if (prof.collectInventory) {
      inv = await page.evaluate(() => window.__tour.gpuInventory());
      flats = await page.evaluate(async () => {
        const out = {};
        if (window.extScene) out.exterior = { verts: window.extScene.verts, cats: window.extScene.cats };
        for (const u of window.UNITS) {
          if (typeof window.ensureUnitSpec === 'function') await window.ensureUnitSpec(u.id);
          const g = window.flatGeo(u);
          out[u.id] = {
            name: u.name,
            verts: ((g.o.length + g.t.length) / 13) | 0,
            tris: (((g.o.length + g.t.length) / 39) | 0),
            cats: g.cats,
          };
        }
        return out;
      });
      results.gpuInventory = inv;
      results.flatGeometry = flats;
    }

    const roomStops = report.stops.filter(s => s.stop.startsWith('u45:') && s.stop !== 'u45:plan');
    const avgRoomMs = roomStops.length ? Math.round(roomStops.reduce((s, x) => s + x.switchMs, 0) / roomStops.length) : 0;

    results.profiles.push({
      name: prof.name,
      label: prof.label,
      profile: report.profile,
      texLevel: report.texLevel,
      dpr: report.dpr,
      canvas: report.canvas,
      pixelsPerFrame: report.canvas[0] * report.canvas[1],
      loadMs,
      avgRoomSwitchMs: avgRoomMs,
      gpuP50: report.gpuP50,
      gpuP95: report.gpuP95,
      syncP50: report.syncP50,
      syncP95: report.syncP95,
      peakTriangles: report.peakTriangles,
      peakDrawCalls: report.peakDrawCalls,
      peakGpuMB: report.peakGpuMB,
      peakTexMB: report.peakTexMB,
      errors: errors.length,
      stops: report.stops,
    });
    console.log(`  Done ${prof.name}:`, JSON.stringify({
      tier: report.profile, tex: report.texLevel, dpr: report.dpr, px: report.canvas,
      loadMs, avgRoomMs, gpuP50: report.gpuP50, gpuP95: report.gpuP95, syncP50: report.syncP50,
      tris: report.peakTriangles, dc: report.peakDrawCalls, gpuMB: report.peakGpuMB, texMB: report.peakTexMB, errors: errors.length,
    }));
    await ctx.close();
  }
} finally {
  srv.close();
}

const outJson = path.join(ROOT, `tools/perf/${TAG}_audit.json`);
fs.writeFileSync(outJson, JSON.stringify(results, null, 2));
console.log('\nSaved full audit ->', outJson);
