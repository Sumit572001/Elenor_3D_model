import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIST = path.join(ROOT, 'frontend/dist');
const SINGLE_HTML = path.join(ROOT, 'Nyati_Elenor_3D_Virtual_Tour.html');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profileDir = path.join(ROOT, 'tools/perf/.chrome-profile');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.bin': 'application/octet-stream',
};

function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let fp = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
      if (!fp.startsWith(DIST) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) fp = path.join(DIST, 'index.html');
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(4179, '127.0.0.1', () => resolve({ srv, url: 'http://127.0.0.1:4179' }));
  });
}

async function testSingleHtml(forceFallback) {
  const ctx = await chromium.launchPersistentContext(profileDir, {
    executablePath: chromePath,
    headless: true,
    viewport: { width: 1280, height: 720 },
    args: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const errors = [];
  try {
    const page = ctx.pages()[0] || await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.removeItem('elenor.running'); localStorage.removeItem('elenor.cap'); } catch (_) {} });
    if (forceFallback) await page.addInitScript(() => { window.__ELENOR_FORCE_FLAG = true; window.__ELENOR_FORCE_JS_INFLATE = true; });
    await page.addInitScript(() => {
      try { localStorage.removeItem('elenor.running'); localStorage.removeItem('elenor.cap'); } catch (_) {}
      if (window.__ELENOR_FORCE_FLAG) window.__ELENOR_FORCE_JS_INFLATE = true;
    });
    page.on('pageerror', e => { console.error('[single pageerror]', e.message); errors.push('pageerror: ' + e.message); });
    page.on('console', m => { if (m.type() === 'error') { console.error('[single console.error]', m.text()); errors.push('console: ' + m.text()); } else if (m.type() === 'warning') console.warn('[single warn]', m.text()); });

    const t0 = Date.now();
    await page.goto(pathToFileURL(SINGLE_HTML).href + '?immersive=0', { waitUntil: 'domcontentloaded' });
    for (let i = 0; i < 30; i++) {
      const st = await page.evaluate(() => ({
        single: !!window.__ELENOR_SINGLE_FILE,
        ready: !!(window.__tour && window.__tour.S && window.__tour.S.ready),
        loadMsg: document.getElementById('loadMsg')?.textContent || '',
        nogl: document.querySelector('.nogl')?.textContent || '',
      }));
      if (st.ready) break;
      if (i % 4 === 0) console.log('[single poll]', st);
      await page.waitForTimeout(1000);
    }
    const readyNow = await page.evaluate(() => !!(window.__tour && window.__tour.S && window.__tour.S.ready));
    if (!readyNow) throw new Error('Single HTML failed to ready; errors=' + JSON.stringify(errors));
    const firstViewMs = Date.now() - t0;
    const state = await page.evaluate(() => ({
      singleFlag: !!window.__ELENOR_SINGLE_FILE,
      scene: window.curScene?.id,
      texLevel: window.texLevel,
      verts: window.curScene?.verts,
    }));
    // Wait briefly so stage 2 / lazy unit chunk import can be exercised cleanly
    await page.waitForFunction(() => typeof window.ensureUnitSpec === 'function', null, { timeout: 20000 });
    const unitLoaded = await page.evaluate(async () => {
      await window.ensureUnitSpec('u45');
      return !!window.FLATS?.u45;
    });
    return { forceFallback, firstViewMs, unitLoaded, state, errors };
  } finally {
    await ctx.close();
  }
}

async function testHostedM3() {
  const { srv, url } = await startServer();
  const ctx = await chromium.launchPersistentContext(profileDir, {
    executablePath: chromePath,
    headless: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
    args: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  try {
    const page = ctx.pages()[0] || await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.removeItem('elenor.running'); localStorage.removeItem('elenor.cap'); } catch (_) {} });
    const errors = [];
    const reqs = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('response', async res => {
      try {
        const u = new URL(res.url()).pathname;
        const len = +(res.headers()['content-length'] || 0) || (await res.body()).length;
        reqs.push({ url: u, bytes: len });
      } catch (_) {}
    });

    const tNav = Date.now();
    await page.goto(`${url}/?debug=1&immersive=0`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => { try { localStorage.removeItem('elenor.running'); localStorage.removeItem('elenor.cap'); } catch (e) {} });
    await page.waitForFunction(() => !!(window.S && window.S.ready), null, { timeout: 45000 });
    const firstViewMs = Date.now() - tNav;
    const shellBytesAtFirstView = reqs.reduce((s, r) => s + r.bytes, 0);

    // Wait for enhance (1K phone tier) to finish
    for (let i = 0; i < 30; i++) {
      const done = await page.evaluate(() => window.texLevel >= (window.DEV?.maxTex || 1024));
      if (done) break;
      await page.waitForTimeout(500);
    }

    const extMem = await page.evaluate(() => window.__tour.gpuStats());

    // Measure RAF deltas while prefetching u65d (largest unit) in idle slices
    await page.evaluate(() => {
      window.__rafDeltas = [];
      window.__rafPrev = performance.now();
      window.__rafOn = true;
      function tick(now) {
        window.__rafDeltas.push(now - window.__rafPrev);
        window.__rafPrev = now;
        if (window.__rafOn) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      window.__tour.prefetchUnit('u65d');
    });
    await page.waitForTimeout(1800);
    const prefetchStats = await page.evaluate(() => {
      window.__rafOn = false;
      const ds = window.__rafDeltas || [];
      const maxDelta = ds.length ? Math.max(...ds) : 0;
      const over50 = ds.filter(d => d > 50).length;
      return { maxDelta: +maxDelta.toFixed(1), over50, frames: ds.length, u65dLoaded: !!window.FLATS?.u65d };
    });

    // Measure room switch time (prefetched unit -> living -> bedroom -> return to ext & check GPU MB drop)
    await page.evaluate(() => { window.__tour.prefetchUnit('u45'); });
    await page.waitForTimeout(1500);
    const tRoom0 = Date.now();
    await page.evaluate(() => { window.goRoom(window.UNITS.findIndex(u => u.id === 'u45'), 'living', true); });
    await page.waitForFunction(() => window.curScene?.id === 'u45:living' && window.eng?.lastDrawn > 0, null, { timeout: 45000 });
    const livingSwitchMs = Date.now() - tRoom0;
    await page.waitForTimeout(800);
    await page.evaluate(() => window.eng?.present && window.eng.present());
    await page.screenshot({ path: path.join(ROOT, 'screenshots/m3_phone_390x844.png') });
    const livingMem = await page.evaluate(() => window.__tour.gpuStats());

    const tRoom1 = Date.now();
    await page.evaluate(() => { window.goRoom(window.UNITS.findIndex(u => u.id === 'u45'), 'bedroom', true); });
    await page.waitForFunction(() => window.curScene?.id === 'u45:bedroom' && window.eng?.lastDrawn > 0, null, { timeout: 45000 });
    const bedroomSwitchMs = Date.now() - tRoom1;
    await page.waitForTimeout(600);
    const bedroomMem = await page.evaluate(() => window.__tour.gpuStats());

    // Return to exterior -> evictInt() should run and GPU MB should drop back near ext baseline
    await page.evaluate(() => { window.goView(1, true); });
    await page.waitForFunction(() => window.curScene?.id === 'ext' && window.eng?.lastDrawn > 0, null, { timeout: 20000 });
    await page.waitForTimeout(400);
    const afterEvictMem = await page.evaluate(() => window.__tour.gpuStats());

    return {
      firstViewMs,
      shellMB_raw: +(shellBytesAtFirstView / 1048576).toFixed(2),
      extMem: { totalMB: +extMem.totalMB.toFixed(1), texMB: +extMem.texMB.toFixed(1), bufMB: +extMem.bufMB.toFixed(1), rbMB: +extMem.rbMB.toFixed(1) },
      livingMem: { totalMB: +livingMem.totalMB.toFixed(1), texMB: +livingMem.texMB.toFixed(1), bufMB: +livingMem.bufMB.toFixed(1), rbMB: +livingMem.rbMB.toFixed(1) },
      bedroomMem: { totalMB: +bedroomMem.totalMB.toFixed(1), texMB: +bedroomMem.texMB.toFixed(1), bufMB: +bedroomMem.bufMB.toFixed(1), rbMB: +bedroomMem.rbMB.toFixed(1) },
      afterEvictMem: { totalMB: +afterEvictMem.totalMB.toFixed(1), texMB: +afterEvictMem.texMB.toFixed(1), bufMB: +afterEvictMem.bufMB.toFixed(1), rbMB: +afterEvictMem.rbMB.toFixed(1) },
      prefetchStats,
      livingSwitchMs,
      bedroomSwitchMs,
      errors,
    };
  } finally {
    await ctx.close();
    srv.close();
  }
}

console.log('--- M3 Single HTML test (DecompressionStream) ---');
console.log(JSON.stringify(await testSingleHtml(false), null, 2));
console.log('--- M3 Single HTML test (JS inflate fallback) ---');
console.log(JSON.stringify(await testSingleHtml(true), null, 2));
console.log('--- M3 Hosted Phone Memory, Eviction & Prefetch test ---');
console.log(JSON.stringify(await testHostedM3(), null, 2));
