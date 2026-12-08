import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUB = path.join(ROOT, 'frontend', 'public');
const V11 = path.join(PUB, 'assets', 'v11');
const ASSETS_JSON = path.join(ROOT, 'frontend', 'src', 'engine', 'assets.json');
const ENCODER_JS = pathToFileURL(path.join(ROOT, 'frontend', 'node_modules', 'ktx2-encoder', 'dist', 'node', 'index.js')).href;

// Materials that carry sharp alpha cutouts or high-relief normal/height edges use UASTC+RDO+zstd;
// smooth albedo/height layers & skies use high-quality ETC1S with full mipmaps.
const UASTC_MATS = new Set(['trees_imp', 'water', 'mosaic', 'city_facades', 'pavers']);

if (!isMainThread) {
  const require = createRequire(path.join(ROOT, 'frontend', 'package.json'));
  const sharp = require('sharp');
  const { encodeToKTX2 } = await import(ENCODER_JS);

  parentPort.on('message', async job => {
    try {
      let rgba, w, h;
      if (job.kind === 'mat') {
        const N = job.size;
        const rgb = await sharp(job.albedo).resize(N, N, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
        const ht = await sharp(job.height).resize(N, N, { kernel: 'lanczos3' }).extractChannel(0).raw().toBuffer();
        const out = Buffer.allocUnsafe(N * N * 4);
        for (let i = 0, j = 0; i < N * N; i++, j += 3) {
          out[i * 4] = rgb[j];
          out[i * 4 + 1] = rgb[j + 1];
          out[i * 4 + 2] = rgb[j + 2];
          out[i * 4 + 3] = ht[i];
        }
        rgba = new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
        w = h = N;
      } else {
        const meta = await sharp(job.src).metadata();
        w = meta.width; h = meta.height;
        const buf = await sharp(job.src).ensureAlpha().raw().toBuffer();
        rgba = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      }

      const opts = job.uastc
        ? {
            isUASTC: true,
            needSupercompression: true,
            uastcLDRQualityLevel: job.uastcLevel ?? 1,
            enableRDO: job.rdo !== false,
            rdoQualityLevel: job.rdo ?? 0.9,
            isSetKTX2SRGBTransferFunc: true,
            isPerceptual: job.perceptual ?? true,
            generateMipmap: true,
            imageDecoder: async () => ({ data: rgba, width: w, height: h }),
          }
        : {
            isUASTC: false,
            needSupercompression: true,
            qualityLevel: job.quality ?? 220,
            compressionLevel: 2,
            isSetKTX2SRGBTransferFunc: true,
            isPerceptual: true,
            generateMipmap: true,
            imageDecoder: async () => ({ data: rgba, width: w, height: h }),
          };

      const t0 = Date.now();
      const ktx2 = await encodeToKTX2(rgba, opts);
      fs.mkdirSync(path.dirname(job.out), { recursive: true });
      fs.writeFileSync(job.out, ktx2);
      parentPort.postMessage({ ok: true, id: job.id, out: job.out, bytes: ktx2.length, ms: Date.now() - t0 });
    } catch (err) {
      parentPort.postMessage({ ok: false, id: job.id, out: job.out, error: String(err && err.stack || err) });
    }
  });
} else {
  const assets = JSON.parse(fs.readFileSync(ASSETS_JSON, 'utf8'));
  const jobs = [];
  let idx = 0;

  // Material tiers: 512, 1024 (1k), 2048 (2k) — 4K remains untouched on high profile (>12 Mpix WASM limit)
  for (const [size, sub] of [[512, 'tex/512_ktx2'], [1024, 'tex/1k_ktx2'], [2048, 'tex/2k_ktx2']]) {
    for (const mat of assets.texOrder) {
      const p4k = path.join(V11, 'tex', '4k', `${mat}.webp`);
      const p2k = path.join(V11, 'tex', '2k', `${mat}.webp`);
      const albedo = fs.existsSync(p4k) ? p4k : p2k;
      const height = path.join(V11, 'tex', '2k', `${mat}_h.webp`);
      const out = path.join(V11, sub, `${mat}.ktx2`);
      const uastc = UASTC_MATS.has(mat);
      jobs.push({
        id: idx++,
        kind: 'mat',
        size,
        mat,
        albedo,
        height,
        out,
        uastc,
        rdo: mat === 'trees_imp' ? 0.75 : 1.0,
        quality: 220,
      });
    }
  }

  // Sky panoramas: 2k and 4k (8k stays .webp for high profile >12 Mpix)
  for (const [tod, entry] of Object.entries(assets.sky || {})) {
    for (const lv of ['2k', '4k']) {
      if (!entry[lv]) continue;
      const src = path.join(PUB, entry[lv] || entry[`${lv}_ktx2`].replace(/\.ktx2$/i, '.webp'));
      const outRel = (entry[lv] || entry[`${lv}_ktx2`]).replace(/\.webp$/i, '.ktx2');
      jobs.push({
        id: idx++,
        kind: 'sky',
        tod,
        lv,
        src,
        out: path.join(PUB, outRel),
        outRel,
        uastc: tod === 'studio',
        uastcLevel: 2,
        rdo: false,
        perceptual: tod !== 'studio',
        quality: 210,
      });
    }
  }

  const todo = jobs.filter(j => !fs.existsSync(j.out) || fs.statSync(j.out).size < 256);
  console.log(`[encode_ktx2] Total targets: ${jobs.length}, encoding ${todo.length} missing/pending files across ${Math.min(6, Math.max(1, os.cpus().length - 1))} workers...`);

  if (todo.length > 0) {
    const nWorkers = Math.min(6, Math.max(1, os.cpus().length - 1), todo.length);
    let cursor = 0, done = 0;
    await new Promise((resolve, reject) => {
      const workers = [];
      let failed = null;
      const next = w => {
        if (failed) return;
        if (cursor >= todo.length) {
          w.terminate();
          return;
        }
        w.postMessage(todo[cursor++]);
      };
      for (let i = 0; i < nWorkers; i++) {
        const w = new Worker(new URL(import.meta.url));
        workers.push(w);
        w.on('message', m => {
          if (!m.ok) {
            failed = new Error(`Encode failed ${m.out}: ${m.error}`);
            workers.forEach(x => x.terminate());
            reject(failed);
            return;
          }
          done++;
          const rel = path.relative(V11, m.out).replace(/\\/g, '/');
          console.log(`  [${done}/${todo.length}] ${rel} ${(m.bytes / 1024).toFixed(1)} KB (${m.ms} ms)`);
          if (done === todo.length) {
            workers.forEach(x => x.terminate());
            resolve();
          } else next(w);
        });
        w.on('error', reject);
        next(w);
      }
    });
  }

  // Pack 512 KTX2 files into single tex512.ktx2.bin for 1-request boot & offline Stage 1
  const packParts = [];
  const ktx2Index = {};
  let off = 0;
  for (const mat of assets.texOrder) {
    const p = path.join(V11, 'tex', '512_ktx2', `${mat}.ktx2`);
    const buf = fs.readFileSync(p);
    packParts.push(buf);
    ktx2Index[mat] = [off, buf.length];
    off += buf.length;
  }
  const packPath = path.join(V11, 'tex512.ktx2.bin');
  fs.writeFileSync(packPath, Buffer.concat(packParts));
  console.log(`[encode_ktx2] Wrote ${path.relative(ROOT, packPath)} (${(off / 1048576).toFixed(2)} MB, ${assets.texOrder.length} layers)`);

  // Clean up loose 512_ktx2 directory so dist only ships tex512.ktx2.bin
  fs.rmSync(path.join(V11, 'tex', '512_ktx2'), { recursive: true, force: true });

  // Update assets.json with ktx2Pack / ktx2Index / ktx2Base / 2k_ktx2 / 4k_ktx2
  const t512 = assets.tiers.find(t => t.size === 512);
  if (t512) { t512.ktx2Pack = 'assets/v11/tex512.ktx2.bin'; t512.ktx2Index = ktx2Index; }
  const t1k = assets.tiers.find(t => t.size === 1024);
  if (t1k) { t1k.ktx2Base = 'assets/v11/tex/1k_ktx2/'; }
  const t2k = assets.tiers.find(t => t.size === 2048);
  if (t2k) { t2k.ktx2Base = 'assets/v11/tex/2k_ktx2/'; }
  for (const [tod, entry] of Object.entries(assets.sky || {})) {
    for (const lv of ['2k', '4k']) {
      if (entry[lv]) entry[`${lv}_ktx2`] = entry[lv].replace(/\.webp$/i, '.ktx2');
    }
  }
  fs.writeFileSync(ASSETS_JSON, JSON.stringify(assets), 'utf8');
  console.log(`[encode_ktx2] Updated ${path.relative(ROOT, ASSETS_JSON)}`);
}
