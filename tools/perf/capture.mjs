import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIST = path.join(ROOT, 'frontend/dist');
const OUT = path.join(ROOT, 'screenshots', process.argv[2] || 'baseline');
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
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(4179, '127.0.0.1', () => {
      const { port } = srv.address();
      resolve({ srv, url: `http://127.0.0.1:${port}` });
    });
  });
}

const STOPS = [
  { id: '01_ext_aerial', type: 'ext', key: 'aerial' },
  { id: '02_ext_front', type: 'ext', key: 'front' },
  { id: '03_ext_back', type: 'ext', key: 'back' },
  { id: '04_ext_roof', type: 'ext', key: 'roof' },
  { id: '05_u45_living', type: 'room', unit: 'u45', room: 'living' },
  { id: '06_u45_bedroom', type: 'room', unit: 'u45', room: 'bedroom' },
  { id: '07_u45_kitchen', type: 'room', unit: 'u45', room: 'kitchen' },
  { id: '08_u45_bath', type: 'room', unit: 'u45', room: 'bath' },
  { id: '09_u45_lobby', type: 'room', unit: 'u45', room: 'lobby' },
  { id: '10_u45_plan', type: 'room', unit: 'u45', room: 'plan' },
];

const { srv, url } = await startServer();
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profileDir = path.join(ROOT, 'tools/perf/.chrome-profile');
fs.mkdirSync(profileDir, { recursive: true });
const ctx = await chromium.launchPersistentContext(profileDir, {
  executablePath: chromePath,
  headless: true,
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  args: [
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--window-size=1920,1080',
  ],
});

try {
  const page = ctx.pages()[0] || await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => { console.error('PAGEERROR:', e.message); errors.push('pageerror: ' + e.message); });
  page.on('console', m => {
    if (m.type() === 'error') errors.push('console.error: ' + m.text());
    console.log(`[browser:${m.type()}]`, m.text());
  });

  await page.goto(`${url}/?perf=high&tex=4096&immersive=0`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { try { localStorage.removeItem('elenor.running'); localStorage.removeItem('elenor.cap'); } catch (e) {} });

  // Wait for tour ready and texture streaming to settle (reaches maxTex)
  for (let i = 0; i < 60; i++) {
    const st = await page.evaluate(() => {
      if (window.P) window.P.roam = false;
      if (window.S) window.S.idle = 0;
      return {
        ready: !!(window.S && window.S.ready),
        texLevel: window.texLevel,
        maxTex: window.DEV?.maxTex,
        tier: window.DEV?.tier,
        gpu: window.DEV?.gpu,
        chip: document.getElementById('hdChip')?.textContent || '',
        accN: window.M?.accN,
        sky: window.skyLevel?.[window.S?.tod],
        miReady: !!(window.eng?.vars?.['mi1:int']?.prog),
      };
    }).catch(() => null);
    if (st) console.log(`[poll ${i * 5}s]`, JSON.stringify(st));
    if (st && st.ready && st.texLevel >= Math.min(4096, st.maxTex || 4096) && st.sky === '8k') break;
    await page.waitForTimeout(5000);
  }

  const info = await page.evaluate(() => ({
    gpu: window.DEV?.gpu,
    tier: window.DEV?.tier,
    maxTex: window.DEV?.maxTex,
    texLevel: window.texLevel,
    skyLevel: window.skyLevel,
    canvas: [window.canvas?.width, window.canvas?.height],
  }));
  console.log('Tour ready:', JSON.stringify(info));

  for (const s of STOPS) {
    await page.evaluate(stop => {
      window.stopAuto && window.stopAuto();
      if (window.P) window.P.roam = false;
      window.S.idle = 0;
      window.S.hintGone = true;
      window.uiNotify && window.uiNotify();
      if (stop.type === 'ext') {
        const idx = window.EXTERIOR_VIEWS.findIndex(v => v.key === stop.key);
        window.goView(idx, true);
      } else {
        const ui = window.UNITS.findIndex(u => u.id === stop.unit);
        window.goRoom(ui, stop.room, true);
      }
      window.M.dirty = true;
      window.HOST && window.HOST.wake && window.HOST.wake();
    }, s);

    // Wait for shaders ready + still accumulation converged + fader off
    const expectedScene = s.type === 'ext' ? 'ext' : `${s.unit}:${s.room}`;
    for (let w = 0; w < 250; w++) {
      const st = await page.evaluate(exp => {
        if (window.P) window.P.roam = false;
        window.S.idle = 0;
        const f = document.getElementById('fader');
        const loader = document.getElementById('loader');
        const scMatch = window.curScene?.id === exp;
        const okReady = window.eng.ready(window.eng.mainKeys(window.curScene, window.eng.texOn));
        const skyOk = window.eng.ready([window.eng.skyKey(window.eng.texOn)]);
        const accT = Math.max(4, Math.min(window.P?.accum || 8, Math.round(800 / Math.max(16, window.M.restMs || 16))));
        const accOk = window.M.accN >= accT && window.M.idleT > 0 && !window.M.dirty;
        const faderOff = (!f || !f.classList.contains('on')) && (!loader || loader.classList.contains('done'));
        return {
          done: scMatch && okReady && skyOk && accOk && faderOff && window.eng.lastDrawn > 0,
          scMatch, okReady, skyOk, accN: window.M.accN, accT, idleT: window.M.idleT, dirty: window.M.dirty,
          faderOff, drawn: window.eng.lastDrawn, scene: window.curScene?.id,
        };
      }, expectedScene);
      if (st.done) break;
      if (w > 0 && w % 25 === 0) console.log(`  waiting ${s.id} (${(w * 0.4).toFixed(0)}s):`, JSON.stringify(st));
      await page.waitForTimeout(400);
    }

    // Present cleanly right before screenshot (since preserveDrawingBuffer: false)
    await page.evaluate(() => {
      window.eng.present();
    });
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      window.eng.present();
    });

    const outPath = path.join(OUT, `${s.id}.png`);
    await page.screenshot({ path: outPath });
    const stats = await page.evaluate(() => ({
      mode: window.S.mode,
      view: window.S.view,
      room: window.S.room,
      verts: window.curScene?.verts,
      drawn: window.eng?.lastDrawn,
      accN: window.M.accN,
      canvas: [window.canvas.width, window.canvas.height],
    }));
    console.log(`Captured ${s.id}:`, JSON.stringify(stats));
  }

  console.log('Console/Page errors:', errors.length, errors);
} finally {
  await ctx.close();
  srv.close();
}
