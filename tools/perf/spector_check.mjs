import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIST = path.join(ROOT, 'frontend/dist');
const SPECTOR_JS = path.join(import.meta.dirname, 'node_modules/spectorjs/dist/spector.bundle.js');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.bin': 'application/octet-stream',
};

const srv = http.createServer((req, res) => {
  const u = decodeURIComponent((req.url || '/').split('?')[0]);
  let fp = path.join(DIST, u === '/' ? 'index.html' : u);
  if (!fp.startsWith(DIST) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) fp = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise(r => srv.listen(4179, '127.0.0.1', r));

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profileDir = path.join(ROOT, 'tools/perf/.chrome-profile');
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
  await ctx.addInitScript({ path: SPECTOR_JS });
  const page = ctx.pages()[0] || await ctx.newPage();

  const requestedImgs = [];
  page.on('request', r => {
    const url = r.url();
    if (/\.(webp|jpg|png)(\?|$)/i.test(url)) requestedImgs.push(url.replace('http://127.0.0.1:4179', ''));
  });

  await page.goto('http://127.0.0.1:4179/?debug=1&immersive=0', { waitUntil: 'domcontentloaded' });
  const hasSpector = await page.evaluate(() => !!window.SPECTOR);
  if (!hasSpector) await page.addScriptTag({ path: SPECTOR_JS });
  await page.evaluate(() => { try { localStorage.removeItem('elenor.running'); localStorage.removeItem('elenor.cap'); } catch (e) {} });

  for (let i = 0; i < 40; i++) {
    const ok = await page.evaluate(() => !!(window.S?.ready && window.texLevel >= (window.DEV?.maxTex || 512))).catch(() => false);
    if (ok) break;
    await page.waitForTimeout(1500);
  }

  // 1. Check resting DPR & texture inventory
  const restState = await page.evaluate(() => {
    const cw = window.canvas.clientWidth || 390;
    return {
      restDPR: +(window.canvas.width / cw).toFixed(2),
      canvas: [window.canvas.width, window.canvas.height],
      texLevel: window.texLevel,
      skyLevel: window.skyLevel,
      inv: window.__tour.gpuInventory(),
    };
  });
  console.log('Phone Rest State:', JSON.stringify({ restDPR: restState.restDPR, canvas: restState.canvas, texLevel: restState.texLevel, skyLevel: restState.skyLevel }));
  const over2048 = restState.inv.filter(t => t.w > 2048 || t.h > 2048);
  const over1024 = restState.inv.filter(t => t.w > 1024 || t.h > 1024);
  console.log('Textures > 2048 on phone:', over2048.length, over2048.map(t => `${t.tag}:${t.w}x${t.h}`));
  console.log('Textures > 1024 on phone:', over1024.map(t => `${t.tag}:${t.w}x${t.h}`));

  // 2. Spector.js capture of a rendered frame
  const spectorAudit = await page.evaluate(() => new Promise(resolve => {
    const spector = new window.SPECTOR.Spector();
    spector.onCapture.add(capture => {
      const cmds = capture.commands || [];
      const fboSizes = [];
      for (const c of cmds) {
        if (c.name === 'viewport' && c.commandArguments) {
          fboSizes.push(`${c.commandArguments[2]}x${c.commandArguments[3]}`);
        }
      }
      resolve({
        totalCommands: cmds.length,
        drawCommands: cmds.filter(c => c.name.startsWith('draw')).length,
        uniqueViewports: [...new Set(fboSizes)],
        canvas: capture.canvas ? `${capture.canvas.width}x${capture.canvas.height}` : null,
      });
    });
    spector.captureCanvas(window.canvas, 0, true);
    window.M.dirty = true;
    window.HOST && window.HOST.wake && window.HOST.wake();
  }));
  console.log('Spector.js Phone Capture:', JSON.stringify(spectorAudit));

  // 3. Test adaptive DPR (simulate slow moving frames -> drops to 1.0 -> returns to 1.5 at rest)
  await page.evaluate(() => {
    window.M.moveT = performance.now();
    window.M.moveFtEma = 30;
    window.M.slowMoveT = 60;
    window.M.dynDpr = 1.0;
    window.M.dirty = true;
    window.HOST && window.HOST.wake && window.HOST.wake();
  });
  await page.waitForTimeout(80);
  const movingDpr = await page.evaluate(() => ({
    dynDpr: window.M.dynDpr,
    renderDPR: +(window.canvas.width / (window.canvas.clientWidth || 390)).toFixed(2),
    canvas: [window.canvas.width, window.canvas.height],
  }));
  console.log('Phone Moving (fps<45) DPR:', JSON.stringify(movingDpr));
  await page.waitForTimeout(300);
  const backToRestDpr = await page.evaluate(() => ({
    dynDpr: window.M.dynDpr,
    renderDPR: +(window.canvas.width / (window.canvas.clientWidth || 390)).toFixed(2),
    canvas: [window.canvas.width, window.canvas.height],
  }));
  console.log('Phone Restored Rest DPR:', JSON.stringify(backToRestDpr));

  // Also grab a phone 1080p-width? Wait: take phone screenshot for visual inspection
  fs.mkdirSync(path.join(ROOT, 'screenshots/m1'), { recursive: true });
  await page.evaluate(() => { window.eng.present(); });
  await page.screenshot({ path: path.join(ROOT, 'screenshots/m1/phone_390x844.png') });
  console.log('Phone requested images:', requestedImgs);
} finally {
  await ctx.close();
  srv.close();
}
