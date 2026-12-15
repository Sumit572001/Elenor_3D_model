'use strict';
/* =====================================================================
   NYATI ELENOR · 3D VIRTUAL TOUR — WebGL2 engine
   HDR pipeline: MSAA → SSAO → bloom → filmic tonemap + colour grade
   No external libraries; geometry and materials are procedural.
   ===================================================================== */

/* ---------------- math ---------------- */
const SEG = 65535;   // most vertices one draw addresses (a multiple of 3: triangles are never split); see Engine.upload
const M4 = {
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), nf = 1 / (n - f);
    return new Float32Array([t / asp,0,0,0, 0,t,0,0, 0,0,(f + n) * nf,-1, 0,0,2 * f * n * nf,0]); },
  ortho(l, r, b, t, n, f) { const lr = 1 / (l - r), bt = 1 / (b - t), nf = 1 / (n - f);
    return new Float32Array([-2 * lr,0,0,0, 0,-2 * bt,0,0, 0,0,2 * nf,0, (l + r) * lr,(t + b) * bt,(f + n) * nf,1]); },
  lookAt(e, c, u) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
      -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]); },
  mul(a, b) { const o = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; }
    return o; },
  inv(m) {
    const a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15];
    const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,
      b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
    let d = b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06; if (!d) return null; d = 1 / d;
    return new Float32Array([(a11*b11-a12*b10+a13*b09)*d,(a02*b10-a01*b11-a03*b09)*d,(a31*b05-a32*b04+a33*b03)*d,(a22*b04-a21*b05-a23*b03)*d,
      (a12*b08-a10*b11-a13*b07)*d,(a00*b11-a02*b08+a03*b07)*d,(a32*b02-a30*b05-a33*b01)*d,(a20*b05-a22*b02+a23*b01)*d,
      (a10*b10-a11*b08+a13*b06)*d,(a01*b08-a00*b10-a03*b06)*d,(a30*b04-a31*b02+a33*b00)*d,(a21*b02-a20*b04-a23*b00)*d,
      (a11*b07-a10*b09-a12*b06)*d,(a00*b09-a01*b07+a02*b06)*d,(a31*b01-a30*b03-a32*b00)*d,(a20*b03-a21*b01+a22*b00)*d]); },
  xf(m, p) { const x = p[0], y = p[1], z = p[2]; const w = m[3]*x + m[7]*y + m[11]*z + m[15];
    return [(m[0]*x + m[4]*y + m[8]*z + m[12]) / w, (m[1]*x + m[5]*y + m[9]*z + m[13]) / w, (m[2]*x + m[6]*y + m[10]*z + m[14]) / w, w]; }
};
const V3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  scl: (a, s) => [a[0] * s, a[1] * s, a[2] * s], len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function RNG(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; }
function fbm(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s; }
const _cc = {};
function col(h) { if (Array.isArray(h)) return h; if (_cc[h]) return _cc[h];
  const n = parseInt(h.slice(1), 16); const c = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255].map(v => Math.pow(v, 2.2));
  return (_cc[h] = c); }
function mixc(a, b, t) { a = col(a); b = col(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

/* ---------------- materials ---------------- */
const MAT = { PLAIN:0, GLASS:1, EMIT:2, MARBLE:3, WOOD:4, WATER:5, LEAF:6, HERRING:7, TILE:8, FABRIC:9, METAL:10, JAALI:11, SOLAR:12,
  SIGN:13, RAIL:14, WIN:15, ROADX:16, ROADZ:17, LOUVER:18, LED:19, CITY:20, TERRAIN:21, PAVER:22, SHADE:23, FIN:24, SOFFIT:25,
  SHOP:26, FLUTED:27, MIRROR:28, CERAMIC:29, SCREEN:30, FOLIAGE:31, ONYX:32, SHEER:33, VELVET:34, RIDGE:35, LAWN:36, TREE:37, PALM:38, POOLFLOOR:39, POOLWATER:40, GRASS:41, IMP:42, PAINT:43 };
const FADE_W = [.2, .22, .25, .27, .3, .3, .3, .3];   // weight of each of the first stills after motion; averaging then goes on with that blend counted as three frames (the motion frame ends under 3 % of the picture)
const TRANSPARENT = new Set([MAT.RAIL, MAT.WIN, MAT.SHEER, MAT.POOLWATER]);
const ZSEP = { [MAT.PLAIN]: 0, [MAT.MARBLE]: .0012, [MAT.TILE]: .0012, [MAT.ONYX]: .0014, [MAT.CERAMIC]: .0014, [MAT.FABRIC]: .0012, [MAT.VELVET]: .0012, [MAT.WOOD]: .002, [MAT.HERRING]: .0006, [MAT.FLUTED]: .002, [MAT.MIRROR]: .0026, [MAT.METAL]: .003, [MAT.PAINT]: .003, [MAT.SCREEN]: .003, [MAT.LED]: .0038, [MAT.EMIT]: .0038, [MAT.WIN]: 0, [MAT.RAIL]: 0, [MAT.SHEER]: 0 };   // see Builder.box

/* ---------------- geometry builder ---------------- */
class FBuf { // growable Float32 vertex stream (13 floats per vertex)
  constructor(n = 1 << 16) { this.a = new Float32Array(n); this.length = 0; }
  push(...v) { for (const x of v) this.push1(x); }
  push1(x) { if (this.length >= this.a.length) this.grow(); this.a[this.length++] = x; }
  grow() { const n = new Float32Array(this.a.length * 2); n.set(this.a); this.a = n; }
  push13(x, y, z, nx, ny, nz, r, g, b, m0, m1, u, v) { let L = this.length; if (L + 13 > this.a.length) this.grow(); const a = this.a;
    a[L] = x; a[L + 1] = y; a[L + 2] = z; a[L + 3] = nx; a[L + 4] = ny; a[L + 5] = nz; a[L + 6] = r; a[L + 7] = g; a[L + 8] = b; a[L + 9] = m0; a[L + 10] = m1; a[L + 11] = u; a[L + 12] = v; this.length = L + 13; }
  view() { return this.a.subarray(0, this.length); }
  some(f) { for (let i = 0; i < this.length; i++) if (f(this.a[i])) return true; return false; }
}
class Builder {
  constructor(lowGeo, useInst) { this.o = new FBuf(1 << 18); this.t = new FBuf(1 << 12); this.X = null; this.stack = []; this.catVerts = {}; this._catStack = []; this.lowGeo = !!lowGeo; this.useInst = !!useInst; this.insts = null; }
  inst(key, fn, cat) {
    if (!this.useInst) { if (cat) this.cat(cat, fn); else fn(); return; }
    if (!this.insts) this.insts = new Map();
    let rec = this.insts.get(key);
    if (!rec) {
      const o0 = new FBuf(1 << 11), t0 = new FBuf(1 << 10);
      const sv = [this.o, this.t, this.X, this.stack, this._catStack];
      this.o = o0; this.t = t0; this.X = null; this.stack = []; this._catStack = [];
      try { fn(); }
      finally { [this.o, this.t, this.X, this.stack, this._catStack] = sv; }
      rec = { o: o0.length ? o0.view().slice() : null, t: t0.length ? t0.view().slice() : null, list: [], cat: cat || null };
      this.insts.set(key, rec);
    }
    const X = this.X || [1,0,0, 0,1,0, 0,0,1, 0,0,0];
    rec.list.push(X.slice());
    if (cat) {
      const v = ((rec.o ? rec.o.length : 0) + (rec.t ? rec.t.length : 0)) / 13;
      this.catVerts[cat] = (this.catVerts[cat] || 0) + v;
    }
  }
  cat(name, fn) {
    const o0 = this.o.length, t0 = this.t.length;
    const node = { name, child: 0 };
    this._catStack.push(node);
    try { fn(); }
    finally {
      this._catStack.pop();
      const tot = ((this.o.length - o0) + (this.t.length - t0)) / 13;
      const self = Math.max(0, tot - node.child);
      this.catVerts[name] = (this.catVerts[name] || 0) + self;
      if (this._catStack.length) this._catStack[this._catStack.length - 1].child += tot;
    }
  }
  push(X) { this.stack.push(this.X); this.X = this.X ? Builder.compose(this.X, X) : X; }
  pop() { this.X = this.stack.pop(); }
  static compose(A, B) { const r = new Array(12);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
    for (let i = 0; i < 3; i++) r[9 + i] = A[i * 3] * B[9] + A[i * 3 + 1] * B[10] + A[i * 3 + 2] * B[11] + A[9 + i];
    return r; }
  static T(x, y, z) { return [1,0,0, 0,1,0, 0,0,1, x,y,z]; }
  static RY(a, x = 0, y = 0, z = 0) { const c = Math.cos(a), s = Math.sin(a); return [c,0,s, 0,1,0, -s,0,c, x,y,z]; }
  static RX(a, x = 0, y = 0, z = 0) { const c = Math.cos(a), s = Math.sin(a); return [1,0,0, 0,c,-s, 0,s,c, x,y,z]; }
  static RZ(a, x = 0, y = 0, z = 0) { const c = Math.cos(a), s = Math.sin(a); return [c,-s,0, s,c,0, 0,0,1, x,y,z]; }
  at(x, y, z, ry, fn) { this.push(Builder.RY(ry || 0, x, y, z)); fn(); this.pop(); }
  _v(arr, x, y, z, nx, ny, nz, c, m0, m1, u, v) {
    const X = this.X;
    if (X) { const px = X[0]*x + X[1]*y + X[2]*z + X[9], py = X[3]*x + X[4]*y + X[5]*z + X[10], pz = X[6]*x + X[7]*y + X[8]*z + X[11];
      const qx = X[0]*nx + X[1]*ny + X[2]*nz, qy = X[3]*nx + X[4]*ny + X[5]*nz, qz = X[6]*nx + X[7]*ny + X[8]*nz;
      x = px; y = py; z = pz; nx = qx; ny = qy; nz = qz; }
    arr.push13(x, y, z, nx, ny, nz, c[0], c[1], c[2], m0, m1, u, v);
  }
  quad(p, n, c, m, prm = 0, uv) { c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o; const U = uv || [[0,0],[1,0],[1,1],[0,1]];
    for (const i of [0, 1, 2, 0, 2, 3]) this._v(arr, p[i][0], p[i][1], p[i][2], n[0], n[1], n[2], c, m, prm, U[i][0], U[i][1]); }
  imp(x, y, z, k, sp, turn, rnd, c) { c = col(c); const X = this.X; if (X) { const px = X[0]*x + X[1]*y + X[2]*z + X[9], py = X[3]*x + X[4]*y + X[5]*z + X[10], pz = X[6]*x + X[7]*y + X[8]*z + X[11]; x = px; y = py; z = pz; }
    (this.imps = this.imps || []).push([x, y, z, k, sp, turn]);   // every tree placed: the offline renders stand the real models here
    (this.impAt = this.impAt || []).push(this.o.length);
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) this.o.push13(x, y, z, cx, cy, k, c[0], c[1], c[2], MAT.IMP, sp, turn, rnd); }
  /* Trees keep clear of everything built and of one another. A tree whose crown or trunk would pass through a building, a wall, a canopy,
     a lamp or any other object is first made smaller (to 66 %); if it still touches, it is taken out. Of two trees whose crowns would run
     into each other, the smaller goes. The ground and low planting under a crown do not count: the crown starts well above the foot. */
  clearTrees(SP) {
    const I = this.imps || [], n = I.length, at = this.impAt || []; if (!n) return { trees: 0 };
    const skip = new Set([MAT.IMP, MAT.TERRAIN, MAT.LAWN, MAT.GRASS, MAT.ROADX, MAT.ROADZ, MAT.LEAF, MAT.FOLIAGE, MAT.POOLWATER, MAT.POOLFLOOR]);
    const G = new Array(n), st = new Float32Array(n).fill(1), CELL = 6, key = (i, j) => (i + 4096) * 8192 + (j + 4096);
    const shape = i => { const [x, y, z, k, sp] = I[i], t = SP[sp], H = t.h * k, palm = t.kind === 'palm', wide = t.kind === 'shade' || t.kind === 'spread';
      const r = t.hor * k * .5 * (palm ? .72 : wide ? .8 : .9), y0 = y + H * (palm ? .6 : .32), y1 = y + H * 1.02;
      G[i] = { x, y, z, r, y0, y1, yc: (y0 + y1) / 2, ry: (y1 - y0) / 2, tr: palm ? .28 : Math.max(.2, .03 * H), palm }; };
    for (let i = 0; i < n; i++) shape(i);
    const why = this.treeWhy = new Float32Array(n).fill(-1), GN = 368, G0 = -1104, cellOf = v => Math.min(GN - 1, Math.max(0, Math.floor((v - G0) / CELL)));
    let cand = null;   // triangles that came near any tree in the first pass: the second pass looks at these only
    const scan = (list, first) => { const head = new Int32Array(GN * GN).fill(-1), nxt = [], who = [], hit = new Uint8Array(n), keep = first ? [[], []] : null;
      for (const i of list) { const g = G[i]; for (let a = cellOf(g.x - g.r); a <= cellOf(g.x + g.r); a++) for (let c = cellOf(g.z - g.r); c <= cellOf(g.z + g.r); c++) { const k = a * GN + c; who.push(i); nxt.push(head[k]); head[k] = who.length - 1; } }
      [this.o, this.t].forEach((buf, bi) => { const A = buf.a, N = buf.length, L = first ? null : cand[bi], cnt = first ? Math.floor(N / 39) : L.length;
        for (let q = 0; q < cnt; q++) { const p = first ? q * 39 : L[q]; if (first && skip.has(A[p + 9])) continue;
          const ax = A[p], ay = A[p + 1], az = A[p + 2], bx = A[p + 13], by = A[p + 14], bz = A[p + 15], cx = A[p + 26], cy = A[p + 27], cz = A[p + 28];
          const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz), yl = Math.min(ay, by, cy), yh = Math.max(ay, by, cy);
          if (x1 < G0 || z1 < G0 || x0 > -G0 || z0 > -G0) continue;
          const i0 = cellOf(x0), i1 = cellOf(x1), j0 = cellOf(z0), j1 = cellOf(z1); if ((i1 - i0 + 1) * (j1 - j0 + 1) > 4000) continue;
          let m = 0, near = false;
          for (let a = i0; a <= i1; a++) for (let c = j0; c <= j1; c++) for (let e = head[a * GN + c]; e >= 0; e = nxt[e]) { const i = who[e], g = G[i]; near = true; if (hit[i]) continue;
              if (x1 < g.x - g.r || x0 > g.x + g.r || z1 < g.z - g.r || z0 > g.z + g.r || yh < g.y + .7 || yl > g.y1) continue;
              if (!m) m = Math.min(22, Math.max(1, Math.ceil(Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz)) / .45)));
              search: for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const s = u / m, t = v / m, w = 1 - s - t, px = ax * w + bx * s + cx * t - g.x, py = ay * w + by * s + cy * t, pz = az * w + bz * s + cz * t - g.z, d2 = px * px + pz * pz;
                if (py > g.y + .7 && py < g.y0 + g.ry * .5 && d2 < g.tr * g.tr) { hit[i] = 1; why[i] = A[p + 9]; break search; }
                const e2 = (py - g.yc) / g.ry; if (d2 / (g.r * g.r) + e2 * e2 < .5) { hit[i] = 1; why[i] = A[p + 9]; break search; } } }   // well inside the crown (0.7 of its radius): leaves brushing a wall are left alone
          if (near && first) keep[bi].push(p); } });
      if (first) cand = keep; return hit; };
    const all = Array.from({ length: n }, (_, i) => i); let small = 0, out = 0, merged = 0;
    const h1 = scan(all, true), again = all.filter(i => h1[i]);
    for (const i of again) { st[i] = .66; I[i][3] *= .66; shape(i); }
    if (again.length) { const h2 = scan(again, false); for (const i of again) { if (h2[i]) { st[i] = 0; out++; } else small++; } }
    { const grid = new Map(), ord = all.filter(i => st[i] > 0).sort((a, b) => G[b].r - G[a].r), C2 = 14;   // crowns that would merge: largest first, later ones give way
      for (const i of ord) { const g = G[i], a0 = Math.floor(g.x / C2), c0 = Math.floor(g.z / C2); let ok = true;
        for (let a = a0 - 1; a <= a0 + 1 && ok; a++) for (let c = c0 - 1; c <= c0 + 1 && ok; c++) { const L = grid.get(key(a, c)); if (!L) continue;
          for (const j of L) { const q = G[j], d = Math.hypot(q.x - g.x, q.z - g.z); if (d < (q.r + g.r) * (g.palm && q.palm ? .3 : .4) && g.y0 < q.y1 && q.y0 < g.y1) { ok = false; break; } } }
        if (!ok) { if (st[i] < 1) small--; st[i] = 0; merged++; continue; } const k = key(a0, c0), L = grid.get(k); if (L) L.push(i); else grid.set(k, [i]); } }
    const A = this.o.a; for (let i = 0; i < n; i++) if (st[i] !== 1) for (let v = 0; v < 6; v++) A[at[i] + v * 13 + 5] = st[i] ? I[i][3] : 0;   // a removed tree keeps its place in the stream as an empty quad
    this.treeLog = I.map((t, i) => [Math.round(t[0]), Math.round(t[1]), Math.round(t[2]), t[4], st[i], why[i]]);
    this.imps = I.filter((_, i) => st[i] > 0);
    return { trees: n, smaller: small, removedForObjects: out, removedForCrowns: merged };
  }
  card(p, n, c, m, prm, uv) { c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o;
    for (const i of [0, 1, 2, 0, 2, 3]) this._v(arr, p[i][0], p[i][1], p[i][2], n[i][0], n[i][1], n[i][2], c, m, prm, uv[i][0], uv[i][1]); }
  tri(a, b, d, n, c, m, prm = 0) { c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o;
    for (const p of [a, b, d]) this._v(arr, p[0], p[1], p[2], n[0], n[1], n[2], c, m, prm, 0, 0); }
  box(x0, y0, z0, x1, y1, z1, c, m = 0, prm = 0, skip = 0) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    if (this.zsep) {   // interiors are assembled from boxes that often share a plane (a lining on a wall, a light strip on a splashback, a bulkhead flush
      // with a wall). Two different faces in one plane flicker, so every box is grown by a hair that depends on what it is made of: fittings and
      // finishes sit in front of plain structure, by under 4 mm, and boxes of the same kind are told apart by a few steps of 0.12 mm
      const d = (ZSEP[m] === undefined ? .001 : ZSEP[m]) + ((this._nb = (this._nb || 0) + 1) * 5 % 8) * .00012;
      x0 -= d; y0 -= d; z0 -= d; x1 += d; y1 += d; z1 += d; }
    if (!(skip & 1)) this.quad([[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0]], [0,1,0], c, m, prm);
    if (!(skip & 2)) this.quad([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]], [0,-1,0], c, m, prm);
    if (!(skip & 4)) this.quad([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]], [0,0,1], c, m, prm);
    if (!(skip & 8)) this.quad([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]], [0,0,-1], c, m, prm);
    if (!(skip & 16)) this.quad([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]], [1,0,0], c, m, prm);
    if (!(skip & 32)) this.quad([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]], [-1,0,0], c, m, prm);
  }
  boxC(cx, cy, cz, sx, sy, sz, c, m, prm, skip) { this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, c, m, prm, skip); }
  /* rounded box: soft edges and corners with smooth normals */
  rbox(x0, y0, z0, x1, y1, z1, r, c, m = 0, prm = 0) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const C = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
    r = Math.max(1e-4, Math.min(r, h[0], h[1], h[2]) * .999); const ii = h.map(v => v - r);
    const L = this.lowGeo ? (k => [-h[k], -ii[k], ii[k], h[k]]) : (k => [-h[k], -(ii[k] + r * .62), -ii[k], ii[k], ii[k] + r * .62, h[k]]);
    c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o;
    const vert = q => { const inn = [clamp(q[0], -ii[0], ii[0]), clamp(q[1], -ii[1], ii[1]), clamp(q[2], -ii[2], ii[2])];
      let n = [q[0] - inn[0], q[1] - inn[1], q[2] - inn[2]]; const l = Math.hypot(n[0], n[1], n[2]); n = l > 1e-7 ? [n[0] / l, n[1] / l, n[2] / l] : null;
      return n ? [[C[0] + inn[0] + n[0] * r, C[1] + inn[1] + n[1] * r, C[2] + inn[2] + n[2] * r], n] : null; };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const b1 = (a + 1) % 3, b2 = (a + 2) % 3, A = L(b1), B = L(b2);
      for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) {
        if (A[i + 1] - A[i] < 1e-6 || B[j + 1] - B[j] < 1e-6) continue;
        const P = [[A[i], B[j]], [A[i + 1], B[j]], [A[i + 1], B[j + 1]], [A[i], B[j + 1]]].map(([u, v]) => { const q = [0, 0, 0]; q[a] = s * h[a]; q[b1] = u; q[b2] = v;
          const r2 = vert(q); if (r2) return r2; const nn = [0, 0, 0]; nn[a] = s; return [[C[0] + q[0], C[1] + q[1], C[2] + q[2]], nn]; });
        for (const k of [0, 1, 2, 0, 2, 3]) this._v(arr, P[k][0][0], P[k][0][1], P[k][0][2], P[k][1][0], P[k][1][1], P[k][1][2], c, m, prm, 0, 0);
      }
    }
  }
  /* upholstered cushion: rounded box whose faces crown outward, with seat sag and soft fabric wrinkles (smooth normals) */
  pillow(x0, y0, z0, x1, y1, z1, r, c, m = MAT.FABRIC, prm = 0, o = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const C = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
    r = Math.max(1e-3, Math.min(r, h[0], h[1], h[2]) * .98); const ii = h.map(v => Math.max(v - r, 1e-4));
    const puff = o.puff == null ? Math.min(h[1] * .3, .025) : o.puff, side = o.side == null ? puff * .45 : o.side;
    const sag = o.sag || 0, wr = o.wr == null ? .0025 : o.wr, sd = (o.seed || 1) * 13.7, n0 = o.n || Math.max(3, Math.round(6 * (this.lod || 1))), n = this.lowGeo ? Math.max(1, Math.round(n0 * .45)) : n0, top = o.top == null ? 1 : o.top, ax = o.ax == null ? 1 : o.ax;
    const F = (p) => {
      const q = [p[0] * h[0], p[1] * h[1], p[2] * h[2]];
      const inn = [clamp(q[0], -ii[0], ii[0]), clamp(q[1], -ii[1], ii[1]), clamp(q[2], -ii[2], ii[2])];
      let nv = [q[0] - inn[0], q[1] - inn[1], q[2] - inn[2]]; let l = Math.hypot(nv[0], nv[1], nv[2]);
      if (l < 1e-7) { const a = [Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])]; const k = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2; nv = [0, 0, 0]; nv[k] = Math.sign(p[k]) || 1; l = 1; }
      nv = [nv[0] / l, nv[1] / l, nv[2] / l];
      const ux = clamp(q[0] / h[0], -1, 1), uy = clamp(q[1] / h[1], -1, 1), uz = clamp(q[2] / h[2], -1, 1);
      const cy = (1 - ux * ux) * (1 - uz * uz), cx = (1 - uy * uy) * (1 - uz * uz), cz = (1 - uy * uy) * (1 - ux * ux);
      const cr = [cx, cy, cz], amt = k => k === ax ? puff * (k === 1 ? (nv[1] > 0 ? top : .6) : 1) : side;
      let d = Math.abs(nv[0]) * amt(0) * cx + Math.abs(nv[1]) * amt(1) * cy + Math.abs(nv[2]) * amt(2) * cz - (ax === 1 && nv[1] > 0 ? Math.abs(nv[1]) * sag * cy * cy : 0);
      const wx = q[0] + sd, wy = q[1] * 1.3 + q[2] * .7, wz = q[2] - sd * .5;
      d += wr * ((vnoise(wx * 9, wy * 9 + wz * 4) - .5) * 1.6 + (vnoise(wx * 23 + 3, wz * 23 + wy * 9) - .5) * .7) * (.4 + .6 * (1 - Math.max(cx, cy, cz) * .5));
      return [C[0] + inn[0] + nv[0] * (r + d), C[1] + inn[1] + nv[1] * (r + d), C[2] + inn[2] + nv[2] * (r + d)];
    };
    c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o;
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const b1 = (a + 1) % 3, b2 = (a + 2) % 3;
      const g = this.lowGeo
        ? (k => { const e = ii[k] / h[k]; const pts = [-1]; for (let i = 0; i <= n; i++) pts.push(-e + 2 * e * i / n); pts.push(1); return pts; })
        : (k => { const e = ii[k] / h[k]; const pts = [-1, -(e + (1 - e) * .55)]; for (let i = 0; i <= n; i++) pts.push(-e + 2 * e * i / n); pts.push(e + (1 - e) * .55, 1); return pts; });
      const A = g(b1), B = g(b2);
      const P = A.map(u => B.map(v => { const p = [0, 0, 0]; p[a] = s; p[b1] = u; p[b2] = v; return p; }));
      const pos = P.map(row => row.map(F));
      const nrm = P.map((row, i) => row.map((p, j) => {
        const e = .004, pu = p.slice(), pv = p.slice(), mu = p.slice(), mv = p.slice(); pu[b1] += e; mu[b1] -= e; pv[b2] += e; mv[b2] -= e;
        const du = V3.sub(F(pu), F(mu)), dv = V3.sub(F(pv), F(mv)); let nn = V3.norm(V3.cross(du, dv));
        const out = [0, 0, 0]; out[a] = s; const fp = pos[i][j], rough = [fp[0] - C[0], fp[1] - C[1], fp[2] - C[2]];
        if (nn[0] * rough[0] + nn[1] * rough[1] + nn[2] * rough[2] < 0) nn = [-nn[0], -nn[1], -nn[2]]; return nn; }));
      for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) {
        if (A[i + 1] - A[i] < 1e-6 || B[j + 1] - B[j] < 1e-6) continue;
        const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        for (const k of [0, 1, 2, 0, 2, 3]) { const [ii2, jj] = Q[k]; const v = pos[ii2][jj], nn = nrm[ii2][jj]; this._v(arr, v[0], v[1], v[2], nn[0], nn[1], nn[2], c, m, prm, 0, 0); }
      }
    }
  }
  /* pleated fabric panel hanging in the x–y plane at depth z (sheers and drapes); pleats deepen toward the hem */
  pleat(xa, xb, z, y0, y1, amp, per, c, m, prm = 0, seed = 1) {
    c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o;
    const nx = this.lowGeo ? Math.max(5, Math.round((xb - xa) / per * 5)) : Math.max(8, Math.round((xb - xa) / per * 10)), ny = this.lowGeo ? 4 : 14, ph = seed * 1.7;
    const F = (x, y) => { const t = (y1 - y) / (y1 - y0); const k = (x - xa) / per;
      const wv = Math.sin(k * 6.2832 + ph + .5 * vnoise(k * .7 + seed, t * 2)) * (.82 + .3 * vnoise(k * 1.3 + seed * 3, 1.7));
      const a = amp * (.7 + .45 * t) * (.92 + .08 * Math.sin(x * 3.1 + seed));
      return [x, y + (t > .97 ? -.008 * Math.sin(k * 6.2832 + ph) : 0), z + wv * a + .012 * t * vnoise(x * 2 + seed, 4)]; };
    const P = [], N = [];
    for (let i = 0; i <= nx; i++) { P.push([]); N.push([]); for (let j = 0; j <= ny; j++) { const x = xa + (xb - xa) * i / nx, y = y0 + (y1 - y0) * j / ny;
      P[i].push(F(x, y)); const e = .002; const du = V3.sub(F(x + e, y), F(x - e, y)), dv = V3.sub(F(x, y + e), F(x, y - e)); N[i].push(V3.norm(V3.cross(du, dv))); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const [a, b2] = Q[k]; const v = P[a][b2], nn = N[a][b2]; this._v(arr, v[0], v[1], v[2], nn[0], nn[1], nn[2], c, m, prm, 0, 0); } }
  }
  /* draped cloth (duvet, throw) laid over a rectangular top at height yt: rolls over the side/foot edges and hangs in soft folds */
  cloth(x0, x1, z0, z1, yt, drop, R, c, m, prm = 0, o = {}) {
    c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o;
    const seed = o.seed || 1, foot = o.foot !== false, wr = o.wr == null ? .012 : o.wr, arc = R * Math.PI / 2;
    const W = (x1 - x0) / 2, cxm = (x0 + x1) / 2, Lz = z1 - z0;
    const side = (a, flat) => { if (a <= flat) return [a, 0, 0]; if (a <= flat + arc) { const f = (a - flat) / R; return [flat + R * Math.sin(f), R - R * Math.cos(f), 0]; }
      const v = a - flat - arc; return [flat + R + .014 * Math.min(1, v / Math.max(drop, .01)) + .004, R + v, v]; };
    const Ls = W + arc + drop, Lt = Lz + (foot ? arc + drop : 0);
    const F = (s, t) => {
      const sg = s < 0 ? -1 : 1; const [xa, dyx, hx] = side(Math.abs(s), W - R);
      let zz = z0 + t, dyz = 0, hz = 0; if (foot) { const r = side(t, Lz - R); zz = z0 + r[0]; dyz = r[1]; hz = r[2]; }
      const dy = Math.max(dyx, dyz) + .35 * Math.min(dyx, dyz);
      const hang = Math.min(1, Math.max(hx, hz) / Math.max(drop, .01));
      const fx = hx > 0 ? Math.sin(t * 17 + seed + 2.2 * vnoise(t * 2.5 + seed, 1.3)) * .016 * hang * hang : 0;
      const fz = hz > 0 ? Math.sin(s * 15 + seed * 2 + 2.2 * vnoise(s * 2.5 + seed, 2.7)) * .016 * hang * hang : 0;
      const onTop = dy < .004 ? 1 : Math.max(0, 1 - dy / .06);
      const lump = (vnoise(s * 3.1 + seed, t * 3.1) - .5) * wr + (vnoise(s * 7.3 + seed * 2, t * 6.1) - .5) * wr * .4;
      const crease = -.007 * Math.exp(-Math.pow((s * .75 - t * .55 + .4 * Math.sin(seed * 1.3)) * 8, 2)) - .005 * Math.exp(-Math.pow((s * .5 + t * .8 - 1.1 - .3 * Math.cos(seed)) * 9, 2));
      return [cxm + sg * xa + sg * fx * (hx > 0 ? 1 : 0), yt - dy + (lump + crease) * onTop + lump * .25, zz + fz + (hz > 0 ? .01 * hang : 0)]; };
    const stp = (this.lowGeo ? .115 : .04) / (this.lod || 1), ns = Math.max(this.lowGeo ? 8 : 16, Math.round(Ls * 2 / stp)), nt = Math.max(this.lowGeo ? 6 : 12, Math.round(Lt / stp)), P = [], N = [];
    for (let i = 0; i <= ns; i++) { P.push([]); N.push([]); const s = -Ls + 2 * Ls * i / ns;
      for (let j = 0; j <= nt; j++) { const t = Lt * j / nt; P[i].push(F(s, t)); const e = .003;
        const du = V3.sub(F(s + e, t), F(s - e, t)), dv = V3.sub(F(s, t + e), F(s, Math.max(0, t - e))); N[i].push(V3.norm(V3.cross(dv, du))); } }
    for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) { const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const [a, b2] = Q[k]; const v = P[a][b2], nn = N[a][b2]; this._v(arr, v[0], v[1], v[2], nn[0], nn[1], nn[2], c, m, prm, 0, 0); } }
  }
  /* surface of revolution from an (r, y) profile, optionally elliptical (sx, sz), smooth normals */
  lathe(cx, cy, cz, prof, c, m = 0, prm = 0, seg = 32, sx = 1, sz = 1) {
    if (this.lowGeo) seg = Math.max(10, Math.round(seg * .45));
    c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o; const n = prof.length;
    const tn = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b2 = prof[Math.min(n - 1, i + 1)]; const dr = b2[0] - a[0], dy = b2[1] - a[1]; const l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      for (let j = 0; j < n - 1; j++) { const V = [[a0, j], [a1, j], [a1, j + 1], [a0, j + 1]].map(([a, k]) => { const [r, y] = prof[k], [nr, ny] = tn[k];
          const cs = Math.cos(a), sn = Math.sin(a); return [[cx + cs * r * sx, cy + y, cz + sn * r * sz], V3.norm([cs * nr / sx, ny, sn * nr / sz])]; });
        for (const k of [0, 2, 1, 0, 3, 2]) this._v(arr, V[k][0][0], V[k][0][1], V[k][0][2], V[k][1][0], V[k][1][1], V[k][1][2], c, m, prm, 0, 0); } } }
  /* tube swept along a polyline (spouts, rails, handles) */
  tube(pts, r, c, m = MAT.METAL, prm = 0, seg = 12) {
    if (this.lowGeo) seg = Math.max(5, Math.round(seg * .5));
    c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o; const n = pts.length;
    const T = pts.map((p, i) => V3.norm(V3.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
    let up = Math.abs(T[0][1]) > .9 ? [1, 0, 0] : [0, 1, 0]; const fr = [];
    for (let i = 0; i < n; i++) { const b1 = V3.norm(V3.cross(T[i], up)); const b2 = V3.cross(b1, T[i]); fr.push([b1, b2]); up = b2; }
    const ring = i => Array.from({ length: seg + 1 }, (_, k) => { const a = k / seg * Math.PI * 2, [b1, b2] = fr[i]; const nn = V3.add(V3.scl(b1, Math.cos(a)), V3.scl(b2, Math.sin(a))); return [V3.add(pts[i], V3.scl(nn, r)), nn]; });
    for (let i = 0; i < n - 1; i++) { const A = ring(i), B = ring(i + 1);
      for (let k = 0; k < seg; k++) { const Q = [A[k], A[k + 1], B[k + 1], B[k]]; for (const j of [0, 1, 2, 0, 2, 3]) this._v(arr, Q[j][0][0], Q[j][0][1], Q[j][0][2], Q[j][1][0], Q[j][1][1], Q[j][1][2], c, m, prm, 0, 0); } }
    for (const [i, s] of [[0, -1], [n - 1, 1]]) { const A = ring(i); const tn = V3.scl(T[i], s); for (let k = 0; k < seg; k++) this.tri(pts[i], A[s > 0 ? k : k + 1][0], A[s > 0 ? k + 1 : k][0], tn, c, m, prm); } }
  cyl(cx, y0, cz, r0, y1, c, m = 0, prm = 0, seg = 16, r1 = null, caps = true) {
    if (this.lowGeo) seg = Math.max(7, Math.round(seg * .45));
    if (r1 === null) r1 = r0; c = col(c); const slope = (r0 - r1) / Math.max(1e-4, (y1 - y0));
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1); const nl = Math.hypot(1, slope);
      const n0 = [c0 / nl, slope / nl, s0 / nl], n1 = [c1 / nl, slope / nl, s1 / nl]; const arr = TRANSPARENT.has(m) ? this.t : this.o;
      const P = [[cx + c0 * r0, y0, cz + s0 * r0], [cx + c1 * r0, y0, cz + s1 * r0], [cx + c1 * r1, y1, cz + s1 * r1], [cx + c0 * r1, y1, cz + s0 * r1]];
      const N = [n0, n1, n1, n0];
      for (const k of [0, 2, 1, 0, 3, 2]) this._v(arr, P[k][0], P[k][1], P[k][2], N[k][0], N[k][1], N[k][2], c, m, prm, 0, 0);
      if (caps) { if (r1 > 0) this.tri([cx, y1, cz], [cx + c1 * r1, y1, cz + s1 * r1], [cx + c0 * r1, y1, cz + s0 * r1], [0, 1, 0], c, m, prm);
        if (r0 > 0) this.tri([cx, y0, cz], [cx + c0 * r0, y0, cz + s0 * r0], [cx + c1 * r0, y0, cz + s1 * r0], [0, -1, 0], c, m, prm); }
    }
  }
  ell(cx, cy, cz, rx, ry, rz, c, m = 0, prm = 0, sg = 12, rg = 8) {
    if (this.lowGeo) { sg = Math.max(6, Math.round(sg * .5)); rg = Math.max(4, Math.round(rg * .5)); }
    c = col(c); const arr = TRANSPARENT.has(m) ? this.t : this.o;
    const pt = (i, j) => { const th = j / rg * Math.PI, ph = i / sg * Math.PI * 2; const sx = Math.sin(th) * Math.cos(ph), sy = Math.cos(th), sz = Math.sin(th) * Math.sin(ph);
      const n = V3.norm([sx / rx, sy / ry, sz / rz]); return [[cx + sx * rx, cy + sy * ry, cz + sz * rz], n]; };
    for (let j = 0; j < rg; j++) for (let i = 0; i < sg; i++) { const a = pt(i, j), b = pt(i + 1, j), d = pt(i + 1, j + 1), e = pt(i, j + 1);
      for (const v of [a, d, b, a, e, d]) this._v(arr, v[0][0], v[0][1], v[0][2], v[1][0], v[1][1], v[1][2], c, m, prm, 0, 0); }
  }
  blob(cx, cy, cz, rx, ry, rz, c, m = MAT.LEAF, prm = 0, sub = 0) { // icosahedral ellipsoid; sub 1 = 80 faces (round silhouettes for near canopies)
    c = col(c); const t = (1 + Math.sqrt(5)) / 2;
    const V = [[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(V3.norm);
    let F = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]].map(f => f.map(k => V[k]));
    if (sub) F = F.flatMap(([a, b2, d]) => { const ab = V3.norm(V3.add(a, b2)), bd = V3.norm(V3.add(b2, d)), da = V3.norm(V3.add(d, a)); return [[a, ab, da], [ab, b2, bd], [da, bd, d], [ab, bd, da]]; });
    for (const f of F) for (const v of f) { const n = V3.norm([v[0] / rx, v[1] / ry, v[2] / rz]);
      this._v(this.o, cx + v[0] * rx, cy + v[1] * ry, cz + v[2] * rz, n[0], n[1], n[2], c, m, prm, 0, 0); }
  }
  /* foliage: leaf-cluster cards around a canopy centre, textured from the atlas */
  canopy(cx, cy, cz, rx, ry, n, c, R, rect, coreC, prm = 0) {
    if (coreC) this.blob(cx, cy, cz, rx * .62, ry * .6, rx * .62, coreC, MAT.TREE);
    const C = [cx, cy, cz]; c = col(c);
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, e = (R() * 2 - 1) * .9, rr = Math.cbrt(R()) * .62;
      const p = [cx + Math.cos(a) * Math.sqrt(1 - e * e) * rx * rr, cy + e * ry * rr * .8, cz + Math.sin(a) * Math.sqrt(1 - e * e) * rx * rr];
      const s = (rx + ry) * .5 * (.85 + R() * .5);
      const yaw = R() * Math.PI, tilt = (R() - .5) * 1.4;
      const ux = [Math.cos(yaw), 0, Math.sin(yaw)], uy = V3.norm([-Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt)]);
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [p[0] + (ux[0] * u + uy[0] * v) * s * .5, p[1] + (ux[1] * u + uy[1] * v) * s * .5, p[2] + (ux[2] * u + uy[2] * v) * s * .5]);
      const N = P.map(q => V3.norm([(q[0] - C[0]) / rx, (q[1] - C[1]) / ry * .8 + .25, (q[2] - C[2]) / rx]));
      const k = .82 + R() * .3; const cc = [c[0] * k, c[1] * k, c[2] * k];
      this.card(P, N, prm ? c : cc, MAT.FOLIAGE, prm, [[rect[0], rect[3]], [rect[2], rect[3]], [rect[2], rect[1]], [rect[0], rect[1]]]);
    }
  }
  prism(pts, y0, y1, c, m = 0, prm = 0, caps = 3) {
    let A = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; }
    if (A < 0) pts = pts.slice().reverse();
    let cx = 0, cz = 0; pts.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= pts.length; cz /= pts.length;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; const dx = q[0] - p[0], dz = q[1] - p[1]; const l = Math.hypot(dx, dz) || 1;
      this.quad([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [dz / l, 0, -dx / l], c, m, prm);
      if (caps & 1) this.tri([cx, y1, cz], [q[0], y1, q[1]], [p[0], y1, p[1]], [0, 1, 0], c, m, prm);
      if (caps & 2) this.tri([cx, y0, cz], [p[0], y0, p[1]], [q[0], y0, q[1]], [0, -1, 0], c, m, prm); }
  }
  ring(outer, inner, y0, y1, c, m = 0, prm = 0) {
    const n = outer.length;
    for (let i = 0; i < n; i++) { const a = outer[i], b = outer[(i + 1) % n], e = inner[i], f = inner[(i + 1) % n];
      this.quad([[a[0], y1, a[1]], [b[0], y1, b[1]], [f[0], y1, f[1]], [e[0], y1, e[1]]], [0, 1, 0], c, m, prm);
      this.quad([[a[0], y0, a[1]], [e[0], y0, e[1]], [f[0], y0, f[1]], [b[0], y0, b[1]]], [0, -1, 0], c, m, prm);
      let dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      this.quad([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [dz / l, 0, -dx / l], c, m, prm);
      dx = f[0] - e[0]; dz = f[1] - e[1]; l = Math.hypot(dx, dz) || 1;
      this.quad([[e[0], y0, e[1]], [f[0], y0, f[1]], [f[0], y1, f[1]], [e[0], y1, e[1]]], [-dz / l, 0, dx / l], c, m, prm); }
  }
  sign(p, n, c, rect, glow) { this.quad(p, n, c, MAT.SIGN, glow, [[rect[0], rect[3]], [rect[2], rect[3]], [rect[2], rect[1]], [rect[0], rect[1]]]); }
}
function rrect(cx, cz, w, d, r, seg = 6) {
  const pts = [], hw = w / 2 - r, hd = d / 2 - r;
  const C = [[hw, hd, 0], [-hw, hd, Math.PI / 2], [-hw, -hd, Math.PI], [hw, -hd, Math.PI * 1.5]];
  for (const [x, z, a0] of C) for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI / 2; pts.push([cx + x + Math.cos(a) * r, cz + z + Math.sin(a) * r]); }
  return pts;
}

const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/* ---------------- GLSL ---------------- */
const GLSL_NOISE = `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 invAces(vec3 y){ y=clamp(y,0.,.985); vec3 a=2.43*y-2.51, b=.59*y-.03, c=.14*y; return (-b-sqrt(max(b*b-4.*a*c,0.)))/(2.*a); }
`;
const GLSL_SKY = `
uniform vec3 uSunDir,uSunCol,uSkyTop,uSkyMid,uSkyHor,uSkyAmb,uGndAmb;
uniform float uNight,uTime,uGroundY,uHill,uCity,uExposure,uSkyOn,uSkyEl,uSkyRot,uSceneK; uniform vec3 uSkyZen;
uniform sampler2D uSkyTex; uniform sampler2D uPano; uniform float uPanoOn,uStudio;
precision highp sampler2DArray; uniform sampler2DArray uTA,uTB; uniform float uTexOn,uMarch;
vec2 panoUV(vec3 d){ float el=asin(clamp(d.y,-1.,1.)); float t=clamp((el+.06)/1.6307963,0.,1.); return vec2(fract(atan(d.z,d.x)*.15915494),1.-pow(t,.5882353)); }
vec3 panoLod(vec3 d, float lod){ return invAces(textureLod(uPano,panoUV(d),lod).rgb)/uExposure; }
vec3 skyLite(vec3 d){ float h=d.y; vec3 up=mix(uSkyMid,uSkyTop,smoothstep(.12,.75,h)); vec3 c=mix(uSkyHor,up,smoothstep(-.02,.3,h));
  float sd=max(dot(d,uSunDir),0.); c+=uSunCol*(.10*pow(sd,4.)+.3*pow(sd,40.))*(1.-uNight*.5);
  if(h<0.){ vec3 g=mix(vec3(.05,.07,.04),vec3(.25,.24,.22),uCity*.6)*(0.5+uSkyAmb.g*1.5)+vec3(1.,.72,.42)*uNight*.12*uCity; c=mix(c,g,smoothstep(0.,-.12,h)); }
  return c; }
vec3 studioBg(vec3 d){ // cut-away model: deep navy studio backdrop (reference look), slightly lighter toward the horizon
  float h=d.y; vec3 c=mix(vec3(.030,.044,.080),vec3(.010,.016,.036),smoothstep(-.35,.75,h));
  return c*(.9+.25*exp(-abs(h)*5.))/max(uExposure,1e-3); }
vec3 skyRefl(vec3 d){ if(uStudio>.5){ if(uPanoOn>.5 && d.y>-.06) return panoLod(d,1.5); return studioBg(d)*1.4; }
  vec3 c=skyLite(d);
  if(uPanoOn>.5 && d.y>-.06) c=panoLod(d,1.5);
  else if(uSkyOn>.5 && d.y>-.02){ float el=asin(clamp(d.y,-1.,1.)); float v=(uSkyEl-el)/uSkyEl; float az=atan(d.z,d.x);
    vec2 uv=vec2(az/6.2831853*6.+uSkyRot, clamp(v,.003,.997));
    vec3 tx = v<0. ? textureLod(uSkyTex,uv,clamp(-v*16.,0.,8.)).rgb : textureLod(uSkyTex,uv,1.).rgb;
    vec3 ph=invAces(tx)/uExposure; ph=mix(ph,invAces(uSkyZen)/uExposure*.9,smoothstep(0.,-.4,v)); c=mix(ph,c,smoothstep(.95,1.05,v)); }
  if(d.y<.02){ vec3 g=mix(vec3(.045,.06,.04),vec3(.2,.19,.18),uCity*.5)*(0.45+uSkyAmb.g*1.4)+vec3(1.,.74,.48)*uNight*.08*uCity; c=mix(c,g,smoothstep(.02,-.08,d.y)); }
  return c; }
#ifdef SKY_BG
vec3 groundCol(vec3 ro, vec3 d, out float dist){
  float t=(uGroundY-ro.y)/min(d.y,-1e-4); vec3 p=ro+d*t; dist=t;
  vec2 q=p.xz;
  vec3 Lgt=uSunCol*max(uSunDir.y,0.)*.85+uSkyAmb*1.25;                      // sun + sky on near-horizontal ground
  float f=fbm3(q*.012);
  vec3 forest=uTexOn>.5 ? texture(uTA,vec3(q/48.,7.)).rgb*1.15 : mix(vec3(.03,.055,.022),vec3(.075,.10,.04),f);
  vec3 field=mix(vec3(.09,.12,.045),vec3(.17,.155,.075),h12(floor(q/64.)))*(.88+.24*vn(q*.25));
  float fm=smoothstep(.55,.72,fbm3(q*.0032+11.));
  vec2 wq=q+vec2(fbm3(q*.011),fbm3(q*.011+5.))*36.;
  float sz=mix(22.,36.,step(.5,h12(floor(wq/110.))));
  vec2 cell=floor(wq/sz); vec2 fc=fract(wq/sz);
  float road=clamp(step(fc.x,.11)+step(fc.y,.11),0.,1.);
  float inb=step(.19,fc.x)*step(fc.x,.9)*step(.19,fc.y)*step(fc.y,.9);
  float pk=h12(cell+1.7);
  vec3 roof=pk<.3?vec3(.44,.43,.41):pk<.55?vec3(.66,.64,.6):pk<.75?vec3(.56,.49,.39):pk<.88?vec3(.40,.24,.16):vec3(.37,.40,.44);
  roof*=.82+.32*vn(q*1.1);
  roof=mix(roof,vec3(.07,.08,.09),step(.86,h12(floor(wq/3.6)+cell))*inb*.85);   // rooftop water tanks
  vec2 sx=normalize(uSunDir.xz+1e-4); float sh=step(.9,fc.x+sx.x*.07)*step(fc.x,.97)+step(.9,fc.y+sx.y*.07)*step(fc.y,.97);
  vec3 yard=mix(forest*.95,vec3(.32,.31,.29),step(.55,h12(cell+4.1)));
  vec3 city=mix(yard,roof,inb)*(1.-.45*clamp(sh,0.,1.)*(1.-inb));
  city=mix(city,vec3(.11,.11,.12),road*.92);
  float lt=step(.84,h12(floor(wq/3.1)))*(1.-road)*inb+road*step(.6,h12(floor(wq/7.)))*.5;
  float cm=smoothstep(.38,.62,fbm3(q*.0045+3.)+(uCity-.5)*.9);
  vec3 veg=mix(forest,field,fm*(1.-cm));
  vec3 c=mix(veg,city,cm)*Lgt;
  c+=mix(vec3(1.,.72,.42),vec3(.85,.9,1.),step(.7,h12(floor(wq/3.1)+9.)))*lt*cm*uNight*1.8;
  float det=1.-smoothstep(350.,1500.,t);
  vec3 avgF=uTexOn>.5 ? textureLod(uTA,vec3(q/48.,7.),11.).rgb*1.15 : vec3(.05,.075,.03);
  vec3 avg=mix(mix(avgF,vec3(.13,.135,.06),fm*(1.-cm)),vec3(.36,.34,.31)*.8,cm)*Lgt+vec3(1.,.72,.42)*uNight*.16*cm;
  return mix(avg,c,det);
}

#ifdef SKY_MARCH
// ---- city seen from the residences: DDA ray-march over a block heightfield (facades, roofs, canopy, roads) ----
float cityUse(vec2 cell){ return smoothstep(.38,.62,fbm3(cell*30.*.0045+3.)+(uCity-.5)*.9); }
vec3 cityView(vec3 ro, vec3 d, out float dist){
  const float CS=30.;
  vec3 o=vec3(ro.x,ro.y-uGroundY,ro.z);
  float dy=min(d.y,-1e-4);
  float tG=o.y/(-dy);
  float s=max(0.,(o.y-50.)/(-dy));
  vec3 Lsun=uSunCol*(1.-uNight*.85), Lsky=uSkyAmb*1.25;
  vec2 cell=floor((o.xz+d.xz*s)/CS); vec2 sg=sign(d.xz+1e-6);
  vec2 inv=1./max(abs(d.xz),vec2(1e-5));
  vec2 tMax=s+((cell+max(sg,0.))*CS-(o.xz+d.xz*s))*sg*inv;
  vec2 tD=CS*inv;
  for(int i=0;i<110;i++){
    float tExit=min(tMax.x,tMax.y);
    float cu=cityUse(cell); float hc=h12(cell*1.37+.5);
    float H= cu>.5 ? mix(9.,46.,pow(hc,1.7)) : (h12(cell+9.1)>.3 ? 5.+11.*hc*hc : 0.);   // buildings in the city, tree canopy elsewhere
    bool tree = cu<=.5;
    vec2 j0=vec2(h12(cell+4.4),h12(cell+5.5)), j1=vec2(h12(cell+6.6),h12(cell+7.7));
    vec2 b0=cell*CS+CS*(tree?.02+.28*j0:vec2(.17+.06*hc,.17+.06*h12(cell+2.))), b1=cell*CS+CS*(tree?.98-.28*j1:vec2(.9));
    if(tree && H>0.){ // forest: four overlapping rounded crowns per cell (no box silhouettes)
      float tb=1e9; vec3 nb=vec3(0,1,0), cb=vec3(0.);
      for(int k=0;k<4;k++){ float fk=float(k); vec2 j=vec2(h12(cell+fk*3.1+.7),h12(cell+fk*5.3+1.9));
        vec2 cc=cell*CS+CS*(vec2(.27+.46*mod(fk,2.),.27+.46*floor(fk*.5))+(j-.5)*.2); float rr=CS*(.2+.09*h12(cell+fk*7.7)); float hh=H*(.7+.55*h12(cell+fk*2.9));
        vec3 ce=vec3(cc.x,hh*.5,cc.y), rad=vec3(rr,hh*.5+1.,rr);
        vec3 oc=(o-ce)/rad, dd=d/rad; float qa=dot(dd,dd), qb=dot(oc,dd), qc=dot(oc,oc)-1.; float disc=qb*qb-qa*qc;
        if(disc>0.){ float t=(-qb-sqrt(disc))/qa; if(t>0. && t<tb){ tb=t; nb=normalize((o+d*t-ce)/(rad*rad)); cb=ce; } } }
      if(tb<tExit+4.){ dist=tb; vec3 p=o+d*tb;
        vec3 fo=uTexOn>.5?texture(uTA,vec3(p.xz/38.,7.)).rgb*1.25:vec3(.05,.08,.03);
        float lum=.75+.5*vn(p.xz*.35+p.y*.2); vec3 nn=normalize(nb+vec3(vn(p.xz*.6)-.5,0.,vn(p.zx*.6+3.)-.5)*.5);
        float sl=max(dot(nn,uSunDir),0.)*smoothstep(-.05,.1,uSunDir.y);
        vec3 c=fo*lum*(Lsun*sl*.95+Lsky*(.55+.45*nn.y))*(.72+.28*smoothstep(-.6,.6,nn.y));
        return c; }
    }
    if(H>0. && !tree){
      vec3 bmin=vec3(b0.x,0.,b0.y), bmax=vec3(b1.x,H,b1.y);
      vec3 ivd=1./(d+vec3(1e-6)); vec3 t0=(bmin-o)*ivd, t1=(bmax-o)*ivd; vec3 tn=min(t0,t1), tf=max(t0,t1);
      float tin=max(max(tn.x,tn.y),tn.z), tout=min(min(tf.x,tf.y),tf.z);
      if(tin<tout && tout>0. && tin<tExit+1.){
        dist=max(tin,0.); vec3 p=o+d*dist; vec3 n=tn.y>=max(tn.x,tn.z)?vec3(0,1,0):(tn.x>tn.z?vec3(-sg.x,0,0):vec3(0,0,-sg.y));
        float ndl=max(dot(n,uSunDir),0.)*smoothstep(-.05,.1,uSunDir.y);
        vec3 c;
        if(tree){ vec3 fo=uTexOn>.5?texture(uTA,vec3(p.xz/48.,7.)).rgb*1.3:vec3(.05,.08,.03);
          vec2 lc=(p.xz-b0)/(b1-b0); float rr=length(lc-.5)*2.; float dome=1.-.45*smoothstep(.55,1.05,rr);
          c=fo*(Lsun*(n.y>.5?max(uSunDir.y,0.)*dome:ndl*.5)+Lsky*(n.y>.5?(.75+.25*dome):.5)); }
        else if(n.y>.5){ float pk=h12(cell+1.7); vec3 roof=pk<.35?vec3(.44,.43,.41):pk<.62?vec3(.64,.62,.58):pk<.82?vec3(.55,.48,.38):vec3(.38,.41,.45);
          roof=mix(roof,vec3(.07,.08,.09),step(.85,h12(floor(p.xz/3.4)))*.85); c=roof*(Lsun*max(uSunDir.y,0.)+Lsky); }
        else { float u=dot(p.xz,vec2(abs(n.z),abs(n.x))); vec2 g=vec2(u/2.7,p.y/3.05); vec2 fw=fract(g);
          float win=step(.18,fw.x)*step(fw.x,.82)*step(.32,fw.y)*step(fw.y,.84)*(1.-smoothstep(900.,1800.,dist));
          float pk=h12(cell+3.3); vec3 wall=pk<.4?vec3(.70,.68,.63):pk<.7?vec3(.62,.56,.46):vec3(.55,.57,.58);
          vec3 glass=vec3(.05,.06,.075)+skyLite(reflect(d,n))*.18;
          c=mix(wall*(Lsun*ndl+Lsky*.75),glass,win*.85);
          float s1=h12(floor(g)+cell*7.); c+=mix(vec3(1.,.72,.44),vec3(.9,.92,1.),step(.75,fract(s1*3.7)))*win*step(1.-(.1+uNight*.5),s1)*uNight*1.6;
          c*=.85+.3*step(.88,fract(g.y)); }
        return c;
      }
    }
    if(tG<tExit){ dist=tG; vec3 p=o+d*tG; vec2 fc=fract(p.xz/CS);
      vec2 cl2=floor(p.xz/CS); float road=clamp(step(fc.x,.1)*(cu>.5?1.:step(5.,mod(cl2.x,6.)))+step(fc.y,.1)*(cu>.5?1.:step(5.,mod(cl2.y,7.))),0.,1.);
      vec3 yard=cu>.5?vec3(.30,.29,.27):(uTexOn>.5?texture(uTA,vec3(p.xz/6.,5.)).rgb*vec3(1.37,.93,1.41):vec3(.1,.14,.05));
      vec3 g=mix(yard,vec3(.11,.11,.12),road*.9);
      return g*(Lsun*max(uSunDir.y,0.)*.9+Lsky)+vec3(1.,.74,.48)*road*step(.6,h12(floor(p.xz/7.)))*uNight*.6;
    }
    if(tMax.x<tMax.y){ cell.x+=sg.x; tMax.x+=tD.x; } else { cell.y+=sg.y; tMax.y+=tD.y; }
  }
  return groundCol(ro,d,dist);
}
#endif
vec3 skyCol(vec3 ro, vec3 d){
  if(uStudio>.5) return studioBg(d);
  float h=d.y; vec3 c;
  float sd=max(dot(d,uSunDir),0.);
  vec3 up=mix(uSkyMid,uSkyTop,smoothstep(.12,.75,h));
  c=mix(uSkyHor,up,smoothstep(-.02,.3,h));
  float az=atan(d.z,d.x);
  if(uPanoOn>.5 && h>(uMarch>.5?-.004:-.06)){ // 8K sky panorama, seam-safe gradients across the azimuth wrap
    vec2 uv=panoUV(d); vec2 uv2=vec2(fract(uv.x+.5),uv.y); vec2 dx=dFdx(uv),dy=dFdy(uv),dx2=dFdx(uv2),dy2=dFdy(uv2);
    if(abs(dx2.x)<abs(dx.x)) dx.x=dx2.x; if(abs(dy2.x)<abs(dy.x)) dy.x=dy2.x;
    c=invAces(textureGrad(uPano,uv,dx,dy).rgb)/uExposure;
    if(uMarch<.5) c=mix(panoLod(normalize(vec3(d.x,.03,d.z)),6.),c,smoothstep(-.002,.006,h));   // below the horizon the picture's own flat ground strip is not shown: the haze of the horizon carries down to meet the modelled country
  } else if(uSkyOn>.5 && h>-.06){
    // photographic sky from the brochure renditions (mirror-tiled around the horizon)
    float el=asin(clamp(h,-1.,1.)); float v=(uSkyEl-el)/uSkyEl;
    vec2 uv=vec2(az/6.2831853*6.+uSkyRot, clamp(v,.003,.997));
    vec3 tx = v<0. ? textureLod(uSkyTex,uv,clamp(-v*16.,0.,8.)).rgb : texture(uSkyTex,uv).rgb;
    vec3 ph=invAces(tx)/uExposure;
    vec3 zen=invAces(uSkyZen)/uExposure*.9;
    ph=mix(ph,zen,smoothstep(0.,-.4,v));
    c=mix(ph,c,smoothstep(.97,1.06,v));
    c+=uSunCol*.05*pow(sd,6.)*(1.-uNight);
  } else {
    c+=uSunCol*(.10*pow(sd,4.)+.25*pow(sd,32.))*(1.-uNight*.5);
    c+=uSunCol*2.6*smoothstep(.9993,.9998,sd)*(1.-uNight)+uSunCol*.35*pow(sd,180.)*(1.-uNight);
    if(h>0.){
      vec2 cq=d.xz/(h+.12)*1.3+vec2(uTime*.003,0.);
      vec2 w=vec2(fbm3(cq*.7),fbm3(cq*.7+4.3));
      float cl=fbm(cq*1.1+w*.8);
      float dens=smoothstep(.5,.86,cl)*smoothstep(0.,.22,h);
      vec2 sdir=normalize(uSunDir.xz+vec2(1e-4))*.09;
      float cl2=fbm((cq+sdir)*1.1+w*.8);
      float shade=clamp(.6-(cl2-cl)*4.,0.,1.);
      vec3 lit=uSunCol*.55+uSkyHor*.55; vec3 dark=uSkyAmb*1.1+uSkyMid*.3;
      vec3 cc=mix(dark,lit,clamp(shade*.75+pow(sd,2.)*.35,0.,1.));
      cc+=uSunCol*pow(sd,10.)*(1.-dens)*1.2;
      c=mix(c,cc,dens*.85);
      vec2 sq=floor(d.xz/(h+.4)*260.);
      c+=vec3(step(.9985,h12(sq))*uNight*smoothstep(.1,.5,h))*1.4;
    }
  }
  // distant ridges painted at the horizon (3D ridges sit in front of these)
  float hh=.008+.022*fbm3(vec2(az*3.1,1.7))*(.55+uHill*.9);
  if(uPanoOn<.5 && h<hh && h>-.02){ float k=smoothstep(hh,hh-.012,h); vec3 hc=mix(uSkyHor*.62,uSkyAmb*.6,.45); c=mix(c,hc,k*.8); }
  if(h<0.){
#ifdef SKY_MARCH
    float dist; vec3 g=(uMarch>.5 ? cityView(ro,d,dist) : groundCol(ro,d,dist))*uSceneK;
    if(uMarch>.5 && uHill>1.5){ // hill-view residences (disabled: the forest carpet below reads better): forested ridge (as behind the tower) in front of the city
      float rTop=-.035+.075*fbm3(vec2(az*2.3+1.3,3.1))+.02*fbm3(vec2(az*9.,5.));
      if(h<rTop){ float D=650.+480.*fbm3(vec2(az*3.1,7.)); vec2 hp=normalize(d.xz+1e-5)*D+vec2(az*40.,h*D*2.5);
        vec3 fo=uTexOn>.5?texture(uTA,vec3(hp/48.,7.)).rgb*1.55:vec3(.06,.09,.035);
        vec3 hn=normalize(vec3(-d.x*.45,1.,-d.z*.45)); float hdl=max(dot(hn,uSunDir),0.);
        float rel=fbm3(vec2(az*7.,h*38.)+3.), gul=fbm3(vec2(az*21.,h*9.)+8.);
        g=fo*(uSunCol*(1.-uNight*.85)*hdl*.85*(.45+1.1*rel)+uSkyAmb*1.2*(.7+.5*rel))*(.7+.3*smoothstep(rTop-.05,rTop,h))*(.8+.35*gul)*mix(vec3(1.),vec3(1.08,1.,.82),smoothstep(.55,.8,gul)); dist=D*(.85+.3*rel); } }
#else
    float dist; vec3 g=groundCol(ro,d,dist)*uSceneK;
#endif
    float f=1.-exp(-dist*(uMarch>.5?.00021:.00042)); vec3 fogc=mix(uSkyHor,uSkyMid,.25); if(uPanoOn>.5) fogc=panoLod(normalize(vec3(d.x,.03,d.z)),6.);
    // at night the plains read as dark city haze with sodium glow, never as a blue sea
    float nfg=smoothstep(.8,1.,uNight); fogc=mix(fogc,vec3(dot(fogc,vec3(.3,.5,.2)))*vec3(.5,.5,.56)+vec3(.035,.022,.01),nfg*.85);
    c=mix(mix(g,fogc,clamp(f,0.,1.)),c,smoothstep(uMarch>.5?-.004:-.03,0.,h));
  }
  return c;
}
#endif
`;

/* ---- tree impostors ----
   A tree is one quad that always faces the viewer and shows the picture of the real 3D model taken from the direction it is seen from: eight views
   around it at eye level (512 px), eight from 42° up and one from above (256 px), path-traced from the Poly Haven models (layer 8 of the second
   material array). The two nearest views are cross-faded. The same code runs in the shadow pass with the sun as the viewer, so a tree casts the
   shadow of its real silhouette as seen from the sun.
   Vertex data: aPos = foot of the trunk, aNrm = (corner x, corner y, scale), aMat.y = species, aUV = (turn of the tree, a random number). */
const GLSL_IMP = `
uniform vec3 uEye; uniform vec4 uImpS[6];
vec3 impPos(vec3 base, vec3 nd, vec2 mt, vec2 tv, out vec2 uvA, out vec2 uvB, out vec4 imp, out float size){
  int sp=int(mt.y+.5); vec4 q=uImpS[sp]; float k=nd.z; vec3 C=base+vec3(0.,q.w*k,0.);
  vec3 toC=uEye-C; float dh=max(length(toC.xz),1e-3), el=atan(toC.y,dh), az=atan(-toC.z,toC.x)+tv.x, e=el+(tv.y-.5)*.16;
  float row=e<.42?0.:(e<1.06?1.:2.); float S=(row<.5?q.x:(row<1.5?q.y:q.z))*k; size=S;
  vec3 vd=toC/max(length(toC),1e-3); vec3 rt=normalize(vec3(vd.z,0.,-vd.x)+vec3(1e-5,0.,0.)); vec3 up2=cross(vd,rt);
  vec2 c=nd.xy; vec3 wp=C+rt*(c.x*S*.5)+up2*(c.y*S*.5);
  float fa=az*1.2732395, i0=floor(fa), w=fa-i0, ia=mod(i0,8.), ib=mod(i0+1.,8.), fs=float(sp); vec2 l=vec2(c.x*.5+.5,.5-c.y*.5);
  if(row<.5){ uvA=(vec2(ia,fs)+l)*.125; uvB=(vec2(ib,fs)+l)*.125; imp=vec4(c,w,0.); }
  else if(row<1.5){ vec2 o=vec2(mod(fs,2.)*8.,10.+floor(fs*.5)); uvA=(o+vec2(ia,0.)+l)*.0625; uvB=(o+vec2(ib,0.)+l)*.0625; imp=vec4(c,w,1.); }
  else { float sa=sin(az), ca=cos(az); vec2 r=vec2(-c.x*sa-c.y*ca,c.x*ca-c.y*sa); uvA=(vec2(8.+fs,12.)+vec2(r.x*.5+.5,.5-r.y*.5))*.0625; uvB=uvA; imp=vec4(r,0.,2.); }
  return wp; }`;
const VS_MAIN = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aCol; layout(location=3) in vec2 aMat; layout(location=4) in vec2 aUV;
layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1; layout(location=7) in vec4 aI2;
uniform mat4 uVP, uLVP, uOVP, uSVP, uModel; uniform vec3 uSunDir; uniform float uInstOn;
out vec3 vPos; out vec3 vNrm; out vec3 vCol; out vec2 vMat; out vec2 vUV; out vec4 vLP; out vec4 vOP; out vec4 vSP; out vec4 vImp;
invariant gl_Position;` + GLSL_IMP + `
void main(){
  mat4 M = uInstOn > .5 ? uModel * mat4(aI0.x,aI1.x,aI2.x,0., aI0.y,aI1.y,aI2.y,0., aI0.z,aI1.z,aI2.z,0., aI0.w,aI1.w,aI2.w,1.) : uModel;
  vec3 wp=(M*vec4(aPos,1.)).xyz, wn=mat3(M)*aNrm; vImp=vec4(0.);
  if(aMat.x>41.5&&aMat.x<42.5){ vec2 a,b; vec4 im; float S; wp=impPos(wp,aNrm,aMat,aUV,a,b,im,S); vPos=wp; vNrm=vec3(b,0.); vCol=aCol; vMat=aMat; vUV=a; vImp=im;
    vLP=uLVP*vec4(wp+uSunDir*S*.5,1.); vOP=uOVP*vec4(wp,1.); vSP=uSVP*vec4(wp,1.); gl_Position=uVP*vec4(wp,1.); return; }
  vPos=wp; vNrm=wn; vCol=aCol; vMat=aMat; vUV=aUV; vLP=uLVP*vec4(wp+wn*.04,1.); vOP=uOVP*vec4(wp+wn*.1,1.); vSP=uSVP*vec4(wp+wn*.06,1.); gl_Position=uVP*vec4(wp,1.); }`;

const FS_MAIN = `#version 300 es
precision highp float; precision highp sampler2DShadow; precision highp sampler2DArray; precision highp sampler2D; precision highp samplerCube;
in vec3 vPos; in vec3 vNrm; in vec3 vCol; in vec2 vMat; in vec2 vUV; in vec4 vLP; in vec4 vOP; in vec4 vSP; in vec4 vImp;
uniform vec3 uCam; uniform float uFogDen,uInt,uShadowTexel,uHasOcc,uHDR,uClipY,uReflOn,uFill,uWinZ;
uniform sampler2DShadow uShadow,uOcc; uniform sampler2D uAtlas,uRefl; uniform vec2 uRes;
uniform vec3 uRMin,uRMax; uniform int uNL; uniform vec3 uLP[8]; uniform vec3 uLC[8]; uniform float uLT[8];
uniform int uNS; uniform vec3 uSP[24]; uniform vec3 uSpotC; uniform float uSB[24];
uniform vec3 uGA[8],uGB[8];
// ---- interior photoreal lighting (v6) ----
uniform sampler2DShadow uSkyV,uOcc2; uniform sampler2D uFAO,uSSAO,uRefl2; uniform samplerCube uCube; uniform vec4 uClipP; uniform float uMirOn; uniform vec3 uBoxA,uBoxB; uniform float uBoxOn;
uniform float uV6,uCubeOn,uSSAOOn,uFAOOn,uWinK,uPull,uLampE,uSkyVT,uExpRef,uSunK,uLite;
uniform vec3 uOccB,uCubeP,uIndArt,uBL,uCoveC; uniform vec4 uInd;
uniform int uNW; uniform vec3 uWQ[16];
uniform vec3 uBQ[8];
uniform int uNC; uniform vec4 uCove[2]; uniform float uCoveY[2];
uniform int uNA; uniform vec3 uAQ[24]; uniform vec4 uAN[6]; uniform vec3 uLedT;
uniform float uHi,uHfOn,uDim,uIns; uniform vec3 uHiMin,uHiMax,uHfMin,uHfMax;
uniform samplerCube uEC0,uEC1; uniform float uECOn;
uniform float uGIOn,uGIK; uniform vec3 uGIMin,uGIN; uniform float uGIStep,uGIA; uniform vec4 uGIRot;   // baked light probes (rooms: carried in uEC1's +X face)
uniform vec4 uCut,uCutB,uCutC; uniform vec4 uCutQ[4];   // residences on the tower: cut-away above the chosen floor (x0,x1,y,on) · (mid x, half depth, core w, core d) · unit zones (rgb, emphasis)   // exterior reflection probes: city/road side (0) and hill side (1)   // residence explorer: selected tower / floor or unit (exterior)
out vec4 frag;
${GLSL_NOISE}
${GLSL_SKY}
const float PI=3.14159265;
float fbG(vec2 p){ return fbm3(p)*1.107; }   // broad ground patterns (tens of metres across): three octaves carry them
float fbL(vec2 p){ return uLite>.5 ? fbm3(p)*1.107 : fbm(p); }   // ground patterns: three octaves on the light ladder steps (the two finest are below a pixel there)
vec3 envExt(vec3 P,vec3 R,float lod){ // reflections of the actual surroundings (podium, roads, trees, city, hills) over the sky panorama
  vec3 s=skyRefl(R); if(uECOn<.5) return s;
  vec3 cr=mix(textureLod(uEC1,R,lod).rgb,textureLod(uEC0,R,lod).rgb,smoothstep(-6.,6.,P.z));
  return mix(cr,s,smoothstep(.1,.42,R.y)); }
float D_GGX(float NdH,float a){ float a2=a*a; float d=NdH*NdH*(a2-1.)+1.; return a2/(PI*d*d+1e-7); }
#if INT_PASS
// ---- baked light probes: a grid of ambient cubes (indirect light path-traced offline), tiles of (x,z) per direction and height in one cube face ----
vec3 giTap(float d,float yi,vec2 q){ float idx=d*uGIN.y+yi, col=mod(idx,uGIA), row=floor(idx/uGIA);
  vec2 px=vec2(col*uGIN.x,row*uGIN.z)+clamp(q,vec2(.5),uGIN.xz-.5); vec2 st=px/512.;
  return textureLod(uEC1,vec3(1.,1.-2.*st.y,1.-2.*st.x),0.).rgb*4.; }
vec3 giAt(float d,vec3 g){ float y0=clamp(floor(g.y),0.,uGIN.y-1.), y1=min(y0+1.,uGIN.y-1.), fy=clamp(g.y-y0,0.,1.);
  return mix(giTap(d,y0,g.xz+.5),giTap(d,y1,g.xz+.5),fy); }
vec3 giIrr(vec3 P,vec3 N){ // room frame -> the residence's plan frame (the stop may have turned the plan)
  vec3 Pp=vec3(dot(uGIRot.xy,P.xz),P.y,dot(uGIRot.zw,P.xz)), Np=vec3(dot(uGIRot.xy,N.xz),N.y,dot(uGIRot.zw,N.xz));
  vec3 g=(Pp+Np*.1-uGIMin)/uGIStep, n2=Np*Np;
  return n2.x*giAt(Np.x>0.?0.:1.,g)+n2.y*giAt(Np.y>0.?2.:3.,g)+n2.z*giAt(Np.z>0.?4.:5.,g); }
float V_GGX(float NdV,float NdL,float a){ float a2=a*a; float gv=NdL*sqrt(NdV*NdV*(1.-a2)+a2), gl=NdV*sqrt(NdL*NdL*(1.-a2)+a2); return .5/max(gv+gl,1e-5); }
vec3 F_Sch(vec3 f0,float c){ float k=pow(1.-clamp(c,0.,1.),5.); return f0+(1.-f0)*k; }
// specular radiance factor for a light of unit irradiance-at-normal-incidence (includes N.L and the PI of the Lambert convention)
vec3 ggx(vec3 N,vec3 V,vec3 L,float r,vec3 f0){ vec3 H=normalize(V+L); float NdL=max(dot(N,L),0.); if(NdL<=0.) return vec3(0.);
  float NdV=max(dot(N,V),1e-3), NdH=max(dot(N,H),0.), VdH=max(dot(V,H),0.); float a=max(r*r,.0016);
  return min(D_GGX(NdH,a),300.)*V_GGX(NdV,NdL,a)*F_Sch(f0,VdH)*NdL*PI; }
// cloth sheen (Charlie distribution, Ashikhmin visibility)
float sheenL(vec3 N,vec3 V,vec3 L,float r){ vec3 H=normalize(V+L); float NdL=max(dot(N,L),0.); if(NdL<=0.) return 0.;
  float NdV=max(dot(N,V),1e-3), NdH=max(dot(N,H),0.); float ir=1./max(r,.07); float s2=max(1.-NdH*NdH,1e-4);
  float D=(2.+ir)*pow(s2,ir*.5)/(2.*PI); return D/(4.*(NdL+NdV-NdL*NdV))*NdL*PI; }
vec3 envBRDF(vec3 f0,float r,float NdV){ const vec4 c0=vec4(-1.,-.0275,-.572,.022), c1=vec4(1.,.0425,1.04,-.04); vec4 rr=r*c0+c1;
  float a004=min(rr.x*rr.x,exp2(-9.28*NdV))*rr.x+rr.y; vec2 AB=vec2(-1.04,1.04)*a004+rr.zw; return f0*AB.x+AB.y; }
// irradiance form factor of a planar quad (vector form factor, Lambert 1760)
vec3 ffE(vec3 a,vec3 b){ float c=clamp(dot(a,b),-.9999,.9999); return cross(a,b)*(acos(c)/sqrt(1.-c*c)); }
float quadFF(vec3 P,vec3 N,vec3 q0,vec3 q1,vec3 q2,vec3 q3){
  vec3 a=normalize(q0-P),b=normalize(q1-P),c=normalize(q2-P),d=normalize(q3-P);
  vec3 F=ffE(a,b)+ffE(b,c)+ffE(c,d)+ffE(d,a); vec3 cen=(q0+q1+q2+q3)*.25-P; if(dot(F,cen)<0.) F=-F;
  return max(dot(F,N),0.)*.15915494; }
// top-down occluder maps: uOcc = top surfaces (seen from above), uFAO = baked floor AO / cover / sky visibility
vec2 occUV(vec3 Q){ return vec2(Q.x-uOccB.x,-(Q.z-uOccB.y))/(2.*uOccB.z)+.5; }
float occTop(vec3 Q,float h){ vec2 uv=occUV(Q); if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) return 1.; return texture(uOcc,vec3(uv,(9.-h)/10.)); }
float occBot(vec3 Q,float h){ vec2 uv=vec2(Q.x-uOccB.x,Q.z-uOccB.y)/(2.*uOccB.z)+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) return 1.; return texture(uOcc2,vec3(uv,(h+.5)/4.)); }
// something overhead whose underside is within 1.25 m (cabinets, tables, shelves) blocks the ceiling downlights; high pendants do not
float lowCover(vec3 Q,float y){ return (1.-occTop(Q,y+.05))*(1.-occBot(Q,y+1.25)); }
vec3 boxDir(vec3 P,vec3 R){ vec3 lo=uRMin-vec3(.02), hi=uRMax+vec3(.02);
  if(any(lessThan(P,lo))||any(greaterThan(P,hi))) return R;
  vec3 iR=1./(R+sign(R)*1e-5+vec3(1e-6)); vec3 t1=(hi-P)*iR, t2=(lo-P)*iR; vec3 tm=max(t1,t2); float t=min(min(tm.x,tm.y),tm.z); return P+R*t-uCubeP; }
vec3 envRoom(vec3 P,vec3 R,float r){ if(uCubeOn<.5) return mix(vec3(.55,.5,.45)*(uSkyAmb*1.3+.15), skyLite(R)*.8, smoothstep(.0,.6,-R.z));
  return min(textureLod(uCube,boxDir(P,R),r*5.5).rgb,vec3(4.)); }
vec3 winRad(){ // mean radiance seen through the residence glazing: sky half + sunlit city/ground half
  vec3 sky=uPanoOn>.5 ? invAces(textureLod(uPano,panoUV(normalize(vec3(0.,.42,-1.))),7.).rgb)/uExpRef : mix(uSkyHor,uSkyMid,.4);
  vec3 gnd=(uSunCol*max(uSunDir.y,0.)*.9+uSkyAmb*1.2)*.17*(1.-uNight*.92)+vec3(1.,.72,.45)*uNight*.01;
  return (sky*.62+gnd*.38)*uWinK; }
#endif
float shadowAt(vec4 lp){ vec3 p=lp.xyz/lp.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
  const vec2 PD[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
  float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832; mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
  float s=0.; for(int i=0;i<12;i++) s+=texture(uShadow,vec3(p.xy+rot*PD[i]*uShadowTexel*2.4,p.z-.0006)); return s/12.; }
float occAt(vec4 op){ if(uHasOcc<.5) return 1.; vec3 p=op.xyz/op.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 1.;
  float s=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) s+=texture(uOcc,vec3(p.xy+vec2(x,y)*.006,p.z-.004)); return s/9.; }
vec3 tileTex(vec4 rc, vec2 uv){ vec2 f=fract(uv); vec2 sz=rc.zw-rc.xy; return pow(textureGrad(uAtlas, rc.xy+mix(vec2(.003),vec2(.997),f)*sz, dFdx(uv)*sz, dFdy(uv)*sz).rgb, vec3(2.2)); }
const vec4 RC_CANOPY=vec4(0.,.4,.25,.6), RC_AERIAL=vec4(.25,.4,.5,.6);   // atlas is 2048 × 2560 units (photo-tree band below)
vec3 canopyPhoto(vec3 P, vec3 N, float sc){ vec3 a=abs(N); vec3 top=tileTex(RC_AERIAL,P.xz/sc); vec3 side=tileTex(RC_CANOPY,vec2(P.x+P.z,-P.y*1.25)/sc);
  return mix(side,top,smoothstep(.55,.85,a.y)); }
vec4 tA(float l,vec2 uv){ return texture(uTA,vec3(uv,l)); }
vec4 tB(float l,vec2 uv){ return texture(uTB,vec3(uv,l)); }
vec2 dhA(float l,vec2 uv,float h0,float s){ return s*vec2(texture(uTA,vec3(uv+dFdx(uv),l)).a-h0,texture(uTA,vec3(uv+dFdy(uv),l)).a-h0); }
vec2 dhB(float l,vec2 uv,float h0,float s){ return s*vec2(texture(uTB,vec3(uv+dFdx(uv),l)).a-h0,texture(uTB,vec3(uv+dFdy(uv),l)).a-h0); }
vec3 bump(vec3 N,vec3 p,vec2 dH){ vec3 sx=dFdx(p),sy=dFdy(p); vec3 r1=cross(sy,N),r2=cross(N,sx); float det=dot(sx,r1);
  vec3 g=sign(det)*(dH.x*r1+dH.y*r2); return normalize(abs(det)*N-g); }
// anti-aliased joint line: d = distance to the joint centre (m), hw = half width; fades to its area coverage when thinner than a pixel
float jointAA(float d,float hw){ float w=max(fwidth(d),1e-6); return clamp((hw-d)/w+.5,0.,1.)*clamp(2.*hw/w,0.,1.); }
// Fine repeating patterns (window frames, louvre slats, perforated screens, road markings) used to be drawn with hard steps. Seen from far
// enough that a line or a gap is narrower than a pixel, a hard step lands on some pixels and misses others, and which ones changes with every
// small move of the camera: that is the flicker seen while zooming. These helpers give each pixel the share of the pattern that falls inside
// it, and once the whole repeat is under a pixel they settle to the pattern's mean, so the surface holds still at every distance.
// lineAA: d = distance to the line centre, hw = half width, per = spacing (same units as d)
float lineAA(float d,float hw,float per){ float w=max(fwidth(d),1e-6); float c=clamp((hw-d)/w+.5,0.,1.)*clamp(2.*hw/w,0.,1.); return mix(c,2.*hw/per,smoothstep(.3,.8,w/per)); }
// dutyAA: a band that is on for f < duty in every period; f = fract(x), w = footprint of a pixel in periods
float dutyAA(float f,float duty,float w){ w=max(w,1e-6); float c=clamp((duty-f)/w+.5,0.,1.)*clamp(f/w+.5,0.,1.)+clamp((f-1.)/w+.5,0.,1.); return mix(clamp(c,0.,1.),duty,smoothstep(.3,.8,w)); }
float wh(vec2 p,float t){ return .05*tB(7.,p/8.+vec2(t*.012,t*.008)).a+.016*tB(7.,mat2(.8,-.6,.6,.8)*p/2.6-vec2(t*.02,-t*.013)).a; }
vec3 waterN(vec2 q,float t){ float h0=wh(q,t),hx=wh(q+vec2(.03,0.),t),hz=wh(q+vec2(0.,.03),t); return normalize(vec3(-(hx-h0)/.03,1.,-(hz-h0)/.03)); }
vec3 canopyTex(vec3 P, vec3 N, float sc){ vec3 a=abs(N); vec3 top=tA(7.,P.xz/(sc*6.86)).rgb*.74; vec3 side=tB(0.,vec2(P.x+P.z,-P.y*1.25)/4.).rgb*.72;
  return mix(side,top,smoothstep(.55,.85,a.y)); }
vec3 envInt(vec3 r){ return mix(vec3(.55,.5,.45)*(uSkyAmb*1.3+.15), skyLite(r)*.8, smoothstep(.0,.6,-r.z)); }
void main(){
  if(vPos.y<uClipY || dot(vec4(vPos,1.),uClipP)<0.) discard;
  if(uBoxOn>.5 && all(greaterThan(vPos,uBoxA)) && all(lessThan(vPos,uBoxB))) discard;   // the outlook of a residence: its own box is taken out of the tower
  int id=int(vMat.x+.5); float prm=vMat.y;
#if !INT_PASS
  if(uCut.w>0.){ // residences on the tower: the storeys above the chosen floor are cut away; looking into the shell shows the floor plate as a solid cap
    bool inT=vPos.x>uCut.x && vPos.x<uCut.y && abs(vPos.z)<uCutB.y;
    if(inT && vPos.y>uCut.z+.02) discard;
    if(id==42 || id==38 || id==37 || id==31){
      if(vPos.y>112. && abs(vPos.x-1.3)<45. && abs(vPos.z)<22.) discard;
      if(vPos.x>uCut.x-6. && vPos.x<uCut.y+6. && abs(vPos.z)<uCutB.y+6. && vPos.y>uCut.z-2.) discard;
    }
    if((vPos.x<uCut.x || vPos.x>uCut.y) && abs(vPos.x-1.3)<44.5 && abs(vPos.z)<17.5 && vPos.y>114.8) discard;
    if(inT && uCam.y>uCut.z+.05 && vPos.y<uCut.z){
      vec3 Q=uCam+(vPos-uCam)*((uCut.z-uCam.y)/(vPos.y-uCam.y));
      bool inQ=Q.x>uCutC.x && Q.x<uCutC.y && abs(Q.z)<uCutC.z && !(Q.x>37.93 && Q.z>-1.15);   // Tower B: the front half stops at 37.98 (DWG); only the rear wing runs to 40.63   // the view ray crosses the cut inside the building envelope: the floor plate is in front
      if(inQ && uCutC.w<.5){   // schematic plate only until the floor's own 3D model has arrived; after that the real slab, walls and the storeys below show
        float dm=Q.x-uCutB.x; int q=(dm>0.?1:0)+(Q.z>0.?2:0); vec4 zq=uCutQ[q];
        vec3 base=vec3(.56,.54,.5);
        float core=step(abs(dm),uCutB.z*.5)*step(abs(Q.z),uCutB.w*.5);
        float wall=max(1.-smoothstep(.12,.22,abs(dm)),1.-smoothstep(.12,.22,abs(Q.z)));
        float edge=min(min(Q.x-uCutC.x,uCutC.y-Q.x),uCutC.z-abs(Q.z)); float perim=1.-smoothstep(.22,.4,edge);
        vec2 tg=abs(fract(Q.xz/1.2)-.5); float tile=1.-.05*(1.-smoothstep(.0,.03,min(tg.x,tg.y)));
        vec3 a=mix(base,zq.rgb,.5)*tile; float sel=step(1.5,zq.a), hov=step(.5,zq.a)*(1.-sel);
        vec3 gold=vec3(.93,.66,.30);
        float qx0=(q&1)==1?uCutB.x:uCutC.x, qx1=(q&1)==1?uCutC.y:uCutB.x, qz0=(q&2)==2?0.:-uCutC.z, qz1=(q&2)==2?uCutC.z:0.;
        float dq=min(min(Q.x-qx0,qx1-Q.x),min(Q.z-qz0,qz1-Q.z)), ring=(1.-smoothstep(.3,.5,dq))*smoothstep(.05,.15,dq);
        a=mix(a,mix(a,gold,.45),hov*.7); a=mix(a,gold,sel*.7);
        a=mix(a,vec3(.2,.2,.21),core); a=mix(a,vec3(.12,.12,.13),max(wall*(1.-core),perim));
        float Lm=dot(uSunCol*max(uSunDir.y,.15)*.85+uSkyAmb*1.4,vec3(.3,.6,.1));   // neutral daylight on the plate (no sky tint on the status colours)
        vec3 Lc=vec3(Lm)*vec3(1.,.97,.92)+vec3(.09,.08,.07);
        vec3 c=a*Lc+(gold*(sel*.8+hov*.3)+zq.rgb*.06)*(.2+uNight*1.3)*(1.-core)*(1.-wall)+gold*ring*(sel+hov*.5)*(.9+uNight)*1.6;
        if(uHDR>.5) frag=vec4(c,1.); else { vec3 o=aces(c*uExposure); frag=vec4(pow(o,vec3(1./2.2)),1.); } return; } } }
#endif
  vec3 P=vPos; vec3 N=normalize(vNrm); vec3 V=normalize(uCam-P);
  if(dot(N,V)<0.) N=-N;
  vec3 an=abs(vNrm);
  vec2 fc = an.y>.5 ? P.xz : (an.x>an.z ? P.zy : P.xy);
  vec3 alb=vCol, emi=vec3(0.); float spec=.03, gloss=12., refl=0., alpha=1., transl=0., sheen=0.; vec3 env=vec3(0.);
  float night=uNight;
  if(id==1||id==26){ // glazing with interior-mapped rooms behind it
    bool shop = id==26;
    vec3 T = an.x>an.z ? vec3(0,0,1) : vec3(1,0,0);
    float RW = shop?7.27:3.1, RH = shop?5.4:3.3, RD = shop?7.:4.6, Y0 = shop?0.:7.8;   // storey grid of the towers: 1st floor at 7.80, 3.30 floor to floor (DWG)
    float u = dot(P,T); float cu=floor(u/RW), fu=fract(u/RW)*RW;
    float fl=floor((P.y-Y0)/RH), fv=fract((P.y-Y0)/RH)*RH;
    vec3 rd=-V; float du=dot(rd,T), dv=rd.y, dw=max(dot(rd,-N),1e-3);
    float tu = du>0. ? (RW-fu)/du : fu/max(-du,1e-4);
    float tv = dv>0. ? (RH-fv)/dv : fv/max(-dv,1e-4);
    float tw = RD/dw; float t=min(tu,min(tv,tw));
    vec3 hp=vec3(fu+du*t, fv+dv*t, dw*t);
    float seed=h12(vec2(cu,fl)+prm*17.31);
    vec3 wallC=mix(vec3(.52,.45,.38),vec3(.80,.74,.64),fract(seed*13.7))*mix(1.,.72,night);
    vec3 ic;
    if(t==tw){ ic=wallC*.9;
      float art=step(.22,hp.x/RW)*step(hp.x/RW,.6)*step(.36,hp.y/RH)*step(hp.y/RH,.64)*step(.35,fract(seed*5.1));
      ic=mix(ic,mix(vec3(.28,.2,.13),vec3(.13,.15,.22),fract(seed*3.3)),art);
      if(shop){ float sh=step(.5,fract(hp.y*1.4)); ic=mix(ic,mix(vec3(.7,.5,.3),vec3(.35,.4,.55),fract(seed*7.)),sh*.6); }
    } else if(t==tv){ ic = dv>0. ? vec3(.88,.86,.82) : mix(vec3(.34,.24,.16),vec3(.74,.70,.64),step(.5,fract(seed*2.9))); }
    else ic=wallC*.95;
    if(!shop && t==tv && dv<0. && hp.z>RD*.5 && hp.x>RW*.15 && hp.x<RW*.85) ic*=.55; // furniture shadow
    float lit = shop ? 1. : step(1.-(.12+night*.8),seed);
    float dl=length(hp-vec3(RW*.5,RH-.15,RD*.45));
    vec3 lampC=mix(vec3(1.,.70,.42),vec3(1.,.84,.66),fract(seed*7.3));
    vec3 lamp=lampC*(shop?2.4:1.7)/(1.+dl*dl*.16);
    if(t==tv && dv>0.) lamp*=1.5;
    vec3 roomL=(uSkyAmb*1.4+uSunCol*.05)*clamp(1.-night*1.15,.08,1.)+lamp*lit*(.15+night*.95);
    vec3 inner=ic*roomL*(.72+.28*smoothstep(0.,.7,min(min(hp.x,RW-hp.x),min(hp.y,RH-hp.y))));
    float cr = shop?0.:clamp(smoothstep(.2,.12,fu/RW)+smoothstep(.8,.88,fu/RW),0.,1.)*step(.3,fract(seed*4.1));
    inner=mix(inner,vec3(.93,.89,.81)*(roomL*.95+uSkyAmb*.4),cr*.9);
    float bay=shop?3.635:1.55; float vb=(P.y-Y0)/RH; float ffu=fract(u/bay), ffv=fract(vb);
    float frame=clamp(lineAA(min(ffu,1.-ffu),.025,1.)+lineAA(min(ffv,1.-ffv),.02,1.),0.,1.);
    { float rw=max(fwidth(u)/RW,fwidth(vb)); vec3 meanI=vec3(.6,.55,.48)*((uSkyAmb*1.4+uSunCol*.05)*clamp(1.-night*1.15,.08,1.)+vec3(1.,.77,.54)*(shop?1.5:.9*(.12+night*.8))*(.15+night*.95));
      inner=mix(inner,meanI,smoothstep(.3,.75,rw)); }   // rooms smaller than a few pixels: their average, not a sparkle of lit and unlit cells
    vec2 pane=vec2(floor(u/bay),floor((P.y-Y0)/(RH*.5)));
    vec3 Np=normalize(N+T*(h12(pane)-.5)*.035+vec3(0,1,0)*(h12(pane+7.)-.5)*.025);
    vec3 R=reflect(-V,Np); env=uInt>.5?skyRefl(R):envExt(P,R,0.);
    float fres=.05+.95*pow(1.-max(dot(Np,V),0.),5.);
    alb=mix(vec3(0.),vec3(.05,.05,.055),frame);
    emi=inner*(shop?1.25:(.62+night*.08))*(1.-frame)*(shop?vec3(1.):vec3(.9,.93,1.));
    refl=(1.-frame)*(fres*.68+.06); env*=vec3(.6,.68,.86);
    if(!shop){ float sp=(1.-dutyAA(ffv,.872,fwidth(vb)))*(1.-frame); alb=mix(alb,vec3(.07,.073,.08),sp); emi*=1.-sp; refl*=1.-sp*.8; }   // slab and beam behind the glass (0.42 m below each floor), neutral grey: no blue band
    spec=.5; gloss=160.;
  } else if(id==0){
    if(prm<.01){ // textured acrylic paint (exterior) / smooth plaster (interior)
      if(uInt>.5){ alb=vCol*(.985+.03*fbm(fc*1.3)); spec=.02; gloss=10.; }
      else {
      if(uTexOn>.5){ vec2 uv=fc/1.5; vec4 t=tB(5.,uv); alb=vCol*t.rgb*uGB[5]*(.97+.06*fbm(fc*.3)); if(an.y<.5) N=bump(N,P,dhB(5.,uv,t.a,.0018)); }   // render texture on walls; slab tops and copings stay smooth (the relief sparkled in shade)
      else {
      float sc=2.6; float n1=vn(fc*sc*4.), n2=fbm(fc*sc*.35);
      alb=vCol*(.95+.05*n1)*(.965+.07*n2);
      vec2 e=vec2(.02,0.); float hx=vn((fc+e.xy)*sc*4.)-n1, hy=vn((fc+e.yx)*sc*4.)-n1;
      vec3 Tg=an.y>.5?vec3(1,0,0):(an.x>an.z?vec3(0,0,1):vec3(1,0,0)); vec3 Bg=normalize(cross(N,Tg));
      N=normalize(N-(Tg*hx+Bg*hy)*.9); } }
      if(uInt<.5 && an.y<.5){ // weathering of the painted render: rain streaks under slab edges and sills, patchy tone, splash-back at the base
        float fy=fract((P.y-7.8)/3.3), under=1.-fy;
        float streak=smoothstep(.5,1.,vn(vec2(fc.x*2.3,P.y*.08)))*(.55+.45*vn(vec2(fc.x*11.,P.y*.7)));
        alb*=1.-.1*streak*smoothstep(.55,0.,under)-.04*smoothstep(.6,1.,vn(vec2(fc.x*1.7,P.y*.12)))*smoothstep(.3,0.,fy);
        alb*=.965+.07*fbm(fc*.045);
        alb*=1.-.11*smoothstep(.7,0.,P.y)*(.6+.4*vn(fc*3.)); }
      spec=.03; gloss=14.;
    } else if(prm>.85 && uInt<.5){ // glazed spandrel bands: tinted glass over a dark back-pan, reflecting sky and context
      float pv=floor((P.y-7.8)/1.65); vec3 Tg=an.x>an.z?vec3(0,0,1):vec3(1,0,0);
      vec3 Np=normalize(N+Tg*(h12(vec2(pv,floor(fc.x/1.2)))-.5)*.02+vec3(0,1,0)*(h12(vec2(pv+3.,fc.x))-.5)*.012);
      vec3 R=reflect(-V,Np); env=envExt(P,R,0.); float fr=.04+.96*pow(1.-max(dot(Np,V),0.),5.);
      alb=mix(vCol,vec3(dot(vCol,vec3(.3,.59,.11))),.35)*.34; refl=clamp(fr*.92+.05,0.,.9); spec=.04; gloss=900.; N=Np;
    } else { spec=.08+prm*.25; gloss=40.+prm*160.; vec3 R=reflect(-V,N); env=uInt>.5?envInt(R):envExt(P,R,1.5); refl=.02+prm*.06*(.2+.8*pow(1.-max(dot(N,V),0.),4.)); }
  } else if(id==2){ emi=vCol*prm; alb=vCol*.15; }
  else if((id==3||id==32) && uTexOn>.5){ // 4K imported marble (book-matched slabs) / backlit onyx / quartz / warm crema
    // prm: <1 dressed stone in slabs (floors 1.2 m square, walls 1.2 x 0.6), 1-2 solid slab (tops, no seams),
    //      2-3 warm crema marble with gold-brown veins (toilets: 0.6 x 1.2 m upright wall slabs, 1.2 m floor slabs), 3-4 kitchen quartz
    float var=floor(prm); bool crema=var==2., quartz=var==3.;
    vec2 slab= crema ? (an.y>.5?vec2(1.2,1.2):vec2(.6,1.2)) : (an.y>.5?vec2(1.2,1.2):vec2(1.2,.6));
    vec2 cs=floor(fc/slab), sl=fract(fc/slab);
    float em=min(min(sl.x,1.-sl.x)*slab.x,min(sl.y,1.-sl.y)*slab.y);
    float seam=(var==1.||quartz)?0.:jointAA(em,.0008);
    float lum=dot(vCol,vec3(.3,.6,.1));
    vec2 uv=fc/(quartz?1.15:2.4)+vec2(h12(cs+1.7),h12(cs+8.3))*vec2(7.,5.); if(h12(cs+4.1)>.5) uv.x=-uv.x;
    if(quartz) uv=mat2(.82,-.57,.57,.82)*uv;
    if(id==32){ vec2 ou=fc/1.2+vec2(h12(cs+2.),h12(cs+6.)); vec4 t=tB(3.,ou); vec3 oc=t.rgb*uGB[3];
      alb=vCol*oc*.5; emi=vCol*oc*(.35+.9*t.a)*1.1; spec=.25; gloss=180.; refl=.05; vec3 R=reflect(-V,N); env=envInt(R); }
    else {
      bool dk=lum<.06; float L=dk?1.:0.; vec4 t=tA(L,uv);
      if(dk){ float tl=dot(t.rgb,vec3(.3,.6,.1)); float v=smoothstep(.05,.55,tl); alb=mix(vCol*(.7+14.*tl),vec3(.7,.69,.67),v); }
      else { vec3 tt=t.rgb*uGA[0]; float tl=dot(tt,vec3(.3,.6,.1)); float vein=smoothstep(.04,.5,1.-tl);
        if(crema){ // warm ivory ground, gold-brown veining, faint beige clouding
          float cl=fbm3(fc*.9+cs*3.1);
          alb=vCol*mix(vec3(1.),vec3(.6,.5,.38),vein*.95)*(.95+.1*cl)*mix(1.,tl,.35); }
        else if(quartz){ // engineered quartz: whiter ground, finer softer grey veining, faint grain
          alb=vCol*mix(vec3(1.),vec3(.6,.6,.62),vein*.8); }
        else alb=vCol*clamp(mix(vec3(1.),tt,1.45),0.,1.15); }
      N=bump(N,P,dhA(L,uv,t.a,quartz?.00015:.0003)-vec2(dFdx(seam),dFdy(seam))*.0014);
      alb*=1.-.42*seam;
      spec=.25; gloss=180.; refl=.06*(1.-.6*seam); vec3 R=reflect(-V,N); env=uInt>.5?envInt(R):envExt(P,R,1.);
    }
  } else if(id==3||id==32){ // marble / backlit onyx (procedural fallback)
    vec2 q=fc*(.55*max(prm,.2)); float n=fbm(q*1.2+3.);
    float vein=abs(sin((q.x*1.2+q.y*.7+n*5.)*2.1)); vein=pow(1.-vein,9.)*.7+pow(1.-abs(sin((q.x*.4-q.y+n*3.)*3.)),18.)*.5;
    float lum=dot(vCol,vec3(.3,.6,.1));
    alb=vCol*(.93+.08*fbm(q*7.))+(lum<.06?vein*.10*vec3(.85,.8,.72):-vein*.16*vec3(.75,.72,.70));
    vec2 sl=fract(fc/vec2(1.2,.6)); float seam=step(sl.x,.004)+step(sl.y,.008);
    alb*=1.-.25*clamp(seam,0.,1.);
    spec=.25; gloss=180.; refl=.06; vec3 R=reflect(-V,N); env=uInt>.5?envInt(R):envExt(P,R,1.);
    if(id==32){ float g=.55+.9*fbm(q*2.3+7.)+vein*.6; emi=vCol*g*1.1; alb*=.5; }
  } else if(id==4||id==25){
    vec2 q = prm<.5? P.xz : (prm<1.5? P.zx : vec2(fc.y,fc.x)); if(id==25) q=P.xz;
    float pw=.16; float pl=floor(q.y/pw);
    if(uTexOn>.5 && id==4 && prm>1.5){ // veneered joinery: continuous grain (vertical on fronts, along the length on tops), sheet-matched every 1.2 m
      vec2 vq= an.y>.5 ? P.xz : vec2(fc.y,fc.x);
      float sh=floor(vq.y/1.2); vec2 uv=vec2(vq.x/7.,vq.y/1.4)+vec2(h12(vec2(sh,7.))*5.,h12(vec2(sh,3.))*3.);   // grain drawn out along the sheet: quarter-cut look
      vec4 t=tA(2.,uv); alb=vCol*mix(vec3(1.),t.rgb*uGA[2],.55)*(.92+.16*h12(vec2(sh,9.)));
      N=bump(N,P,dhA(2.,uv,t.a,.00045));
    } else if(uTexOn>.5){ // 4K oak: random board windows, staggered butt joints (anti-aliased)
      float off=h12(vec2(pl,1.3))*2.2; float pli=floor((q.x+off)/2.2);
      vec2 uv=vec2((q.x+off)/2.,q.y/2.)+vec2(h12(vec2(pl,pli))*5.,h12(vec2(pli,pl)+5.)*3.);
      vec4 t=tA(2.,uv);
      alb=vCol*t.rgb*uGA[2]*(.86+.28*h12(vec2(pl,pli)+3.));
      float fy=fract(q.y/pw), fx=fract((q.x+off)/2.2);
      float jt=jointAA(min(min(fy,1.-fy)*pw,min(fx,1.-fx)*2.2),.001);
      alb*=1.-.5*jt;
      N=bump(N,P,dhA(2.,uv,t.a,.0007)-vec2(dFdx(jt),dFdy(jt))*.0012);
    } else {
    float g=fbm(vec2(q.x*.7+pl*7.3,q.y*28.))*.6+.4*vn(vec2(q.x*5.,q.y*60.+pl));
    alb=vCol*(.72+.4*g)*(.88+.24*h12(vec2(pl,3.)));
    alb*=1.-.35*step(fract(q.y/pw),.04); }
    spec=.08; gloss=60.;
    if(id==25){ float d=length(fract(P.xz/1.8)-.5); emi=vec3(1.,.78,.5)*night*(smoothstep(.07,.0,d)*2.5+.12); }
  } else if(id==5){
    vec2 q=P.xz; float t=uTime;
    float a=vn(q*.9+vec2(t*.6,t*.4)), b=vn(q*1.7-vec2(t*.5,-t*.3)), c2=vn(q*.9+vec2(t*.6,t*.4)+vec2(.05,0.)), d2=vn(q*.9+vec2(t*.6,t*.4)+vec2(0.,.05));
    vec3 Nw=uTexOn>.5 ? waterN(q*1.6,t*1.5) : normalize(N+vec3((a-c2)*3.+(b-.5)*.1,0.,(a-d2)*3.));
    vec3 R=reflect(-V,Nw); env=uInt>.5?envInt(R):envExt(P,R,1.);
    float fres=.04+.96*pow(1.-max(dot(Nw,V),0.),5.);
    float caus=pow(vn(q*2.3+vec2(t*.8,0.))*vn(q*2.9-vec2(0.,t*.7)),2.)*1.4;
    alb=vCol*(.7+caus*.6); refl=fres*.9; N=Nw; spec=.8; gloss=220.;
    emi=vCol*night*.6*(.6+caus);
  } else if(id==6||id==37){ // bushes, hedges and tree canopies: photographic foliage from the renditions
    float clump=1.;
    if(id==37 && uInt<.5){ // leaf clumps: lobed silhouette and self-shadowed hollows between clumps (no smooth ellipsoids)
      float ndv=abs(dot(normalize(vNrm),V));
      float lf=vn(vec2(P.x+P.y*.71,P.z-P.y*.53)*.62)*.7+vn(vec2(P.x-P.z,P.y+P.x*.3)*2.1)*.3;
      if(ndv<.32 && lf<(.32-ndv)*2.4) discard;
      clump=.58+.6*smoothstep(.22,.78,lf); }
    vec3 ph=uTexOn>.5 ? canopyTex(P,N,id==37?7.:3.) : canopyPhoto(P,N,id==37?7.:3.);
    if(uTexOn>.5){ float sc=id==37?7.:3.; vec2 tu=P.xz/(sc*6.86); vec2 su=vec2(P.x+P.z,-P.y*1.25)/4.;
      float wt=smoothstep(.55,.85,abs(N.y));
      vec2 dH=mix(dhB(0.,su,tB(0.,su).a,.09),dhA(7.,tu,tA(7.,tu).a,.35),wt); N=bump(N,P,dH); }
    vec3 tint=clamp(vCol/vec3(.055,.11,.03),vec3(.55),vec3(1.9));
    alb=ph*tint*1.3*(.85+.3*vn(P.xz*.7+P.y))*(uTexOn>.5?vec3(.9,1.02,.9):vec3(.68,1.18,.66))*clump;
    spec=.02; gloss=2.; transl=.3;
  } else if(id==36){ // lawn: colour from the brochure aerial, mown stripes
    float st=step(.5,fract((P.x*.8+P.z*.6)/3.2));
    if(uTexOn>.5){ // 4K blade-level lawn, two rotated samples to break tiling
      vec2 uv=P.xz/3.; vec4 t=tA(5.,uv); vec2 uv2=mat2(.8,-.6,.6,.8)*P.xz/4.7+.37; vec4 t2=tA(5.,uv2);
      float m=smoothstep(.3,.7,fbm(P.xz*.11)); vec4 tt=mix(t,t2,m);
      alb=tt.rgb*uGA[5]*vec3(.11,.15,.042)*(.92+.14*st)*(.85+.3*fbm(P.xz*.35))*clamp(vCol.g/.2,.7,1.4);
      N=bump(N,P,mix(dhA(5.,uv,t.a,.018),dhA(5.,uv2,t2.a,.018),m));
    } else
    alb=vec3(.11,.15,.042)*(.9+.12*st)*(.85+.3*fbm(P.xz*.35))*(.9+.2*vn(P.xz*14.))*clamp(vCol.g/.2,.7,1.4);
    spec=.02;
  } else if(id==39){ // pool basin seen through water: mosaic, parallax depth, caustics, absorption
    float dep=max(prm,.3); vec2 par=P.xz-V.xz/max(V.y,.18)*dep*.85;
    vec2 tq=par/.12; vec2 tf=fract(tq); float gr=step(tf.x,.07)+step(tf.y,.07);
    vec3 tile=uTexOn>.5 ? tB(6.,par/1.2).rgb*1.12 : mix(vec3(.22,.55,.66),vec3(.34,.66,.76),h12(floor(tq)))*(1.-.18*clamp(gr,0.,1.));
    float lane=step(abs(fract(par.x/2.5)-.5),.04)*.6; tile=mix(tile,vec3(.05,.12,.25),lane);
    float t=uTime*.7; float ca=pow(vn(par*2.1+vec2(t,t*.6))*vn(par*2.7-vec2(t*.5,-t*.8)),1.6)*2.2;
    float path=dep/max(V.y,.18); vec3 ab=exp(-path*vec3(.55,.16,.1));
    vec3 deepC=vec3(.012,.075,.11);
    alb=tile*ab*(.7+ca*(1.-night*.7));
    emi=deepC*(1.-ab)*(uSkyAmb*2.2+uSunCol*.08) + vec3(.35,.85,1.)*night*.55*(ab+.25)*(.6+.4*ca);
    spec=0.;
  } else if(id==40){ // transparent pool water surface
    vec2 q=P.xz; float t=uTime;
    float a=vn(q*1.1+vec2(t*.5,t*.35)), c2=vn(q*1.1+vec2(t*.5,t*.35)+vec2(.04,0.)), d2=vn(q*1.1+vec2(t*.5,t*.35)+vec2(0.,.04));
    float b2=vn(q*3.1-vec2(t*.6,-t*.4)), c3=vn(q*3.1-vec2(t*.6,-t*.4)+vec2(.03,0.)), d3=vn(q*3.1-vec2(t*.6,-t*.4)+vec2(0.,.03));
    vec3 Nw=uTexOn>.5 ? waterN(q,t) : normalize(vec3((a-c2)*1.6+(b2-c3)*.8,1.,(a-d2)*1.6+(b2-d3)*.8));
    vec3 R=reflect(-V,Nw); env=envExt(P,R,0.);
    float fres=.02+.98*pow(1.-max(dot(Nw,V),0.),5.);
    alpha=clamp(.18+fres*.85,0.,.96); alb=vec3(.02,.06,.07); refl=1.; N=Nw; spec=1.2; gloss=600.;
    emi=vec3(0.);
  } else if(id==41){ vec4 t=texture(uAtlas,vUV); float lod=log2(max(length(dFdx(vUV)),length(dFdy(vUV)))*4096.+1e-6); if(t.a*(1.+max(lod,0.)*.3)<.5) discard;
    alb=vCol*(.45+.85*t.r)*vec3(.9,1.05,.85)*(uTexOn>.5?.82:1.); transl=.5; spec=.04; gloss=30.;
  } else if(id==42){ float lx=vImp.x, ly=vImp.y; if(abs(lx)>1.||abs(ly)>1.) discard; float dC=length(P-uCam), a; vec3 tc;
    if(uTexOn>.5){ vec4 t=mix(texture(uTB,vec3(vUV,8.)),texture(uTB,vec3(vNrm.xy,8.)),smoothstep(.15,.85,vImp.z)); a=t.a; tc=t.rgb*mix(vec3(1.02,.95,.84),vec3(.8,.98,.6),smoothstep(.15,.3,((t.g-t.b)+1.5*(t.g-t.r))/(max(t.r,max(t.g,t.b))+.02)))*1.02; }   // the scanned species are olive-grey; the trees of Pune are a deeper green (leaves only: bark keeps its own colour)
    else { float r=length(vec2(lx,(ly-.12)*1.2)); a=1.-smoothstep(.62,.8,r+.12*vn(vec2(lx,ly)*9.+P.xz)); tc=vec3(.1,.17,.06); }   // before the pictures arrive: a plain crown
    { float mag=max(fwidth(vUV.x),fwidth(vUV.y))*float(textureSize(uTB,0).x), k=uTexOn*clamp(1.15-mag*1.6,0.,1.);   // the picture is being enlarged (a tree close to the eye, or a small texture tier): leaf-sized grain keeps its edge and its shading from going soft
      if(k>0.){ vec2 q=vec2(lx,ly)*vMat.y*0.+vec2(lx,ly); float g=vn(q*70.+vMat.y*7.)*.65+vn(q*150.+3.)*.35; float edge=smoothstep(.12,.5,a)*(1.-smoothstep(.5,.92,a));
        a+=(g-.5)*.9*edge*k; tc*=1.+(g-.5)*.55*k*smoothstep(.3,.7,a); } }
    if(a<mix(.5,.3,smoothstep(120.,700.,dC))) discard;
    vec3 rt=normalize(vec3(V.z,0.,-V.x)+vec3(1e-5,0.,0.)), u2=cross(V,rt);                             // the crown is lit as a rounded body
    N=normalize(rt*lx*.9+u2*(ly*.75+.25)+V*sqrt(max(.04,1.-lx*lx-ly*ly))*.8); an=abs(N);
    { float lm=dot(tc,vec3(.3,.6,.1)); tc*=mix(1.,clamp(.075/max(lm,1e-3),.2,1.),smoothstep(.07,.2,lm)); tc=mix(tc,tc*vec3(.74,1.,.58),.35); }   // pale young foliage comes down to the tone of the mature crowns
    alb=tc*vCol*.86*mix(.6,1.06,smoothstep(-.75,.55,ly))*mix(.82,1.,smoothstep(.0,.75,length(vec2(lx,ly*.8)))); transl=.32; spec=.03;   // the crown is deeper in tone low down and at its heart
  } else if(id==38){ vec4 t=texture(uAtlas,vUV); float dC=length(P-uCam); float thr=mix(.5,.2,smoothstep(120.,700.,dC));   // scanned trees: keep distant crowns solid as the mips thin their alpha
    if(prm>.5){ float upv=abs(normalize(uCam-P).y); if(upv<.34) discard; thr=mix(.92,thr,smoothstep(.34,.58,upv)); }   // canopy-top card: only for views from above
    if(t.a<thr) discard; alb=pow(t.rgb,vec3(2.2))*1.15*vCol; transl=.5; spec=.03; }
  else if(id==7){
    vec2 q=P.xz/.09; float rw=5.; float row=floor(q.y/rw); float sg=mod(row,2.)<1.?1.:-1.;
    float u=q.x+sg*(fract(q.y/rw)*rw); float pid=floor(u); float fu=fract(u);
    if(uTexOn>.5){ // 4K oak herringbone: grain runs along each plank; plank-to-plank tone, anti-aliased joints with a micro bevel
      float a=fract(q.y/rw)*rw; vec2 uv=vec2(a*.045,fu*.045)+vec2(h12(vec2(pid,row))*5.,h12(vec2(row,pid)+2.)*3.);
      vec4 t=tA(2.,uv); float pv=h12(vec2(pid,row)); alb=vCol*t.rgb*uGA[2]*(.8+.4*pv)*mix(vec3(1.),vec3(1.04,.98,.92),h12(vec2(row,pid)+9.));
      float dj=min(min(fu,1.-fu),min(a,rw-a))*.09; float jt=jointAA(dj,.0007), bev=jointAA(dj,.0022);
      alb*=(1.-.55*jt)*(1.-.12*bev);
      N=bump(N,P,dhA(2.,uv,t.a,.0007)-vec2(dFdx(bev),dFdy(bev))*.0008);
    } else {
    alb=vCol*(.78+.34*h12(vec2(pid,row)))*(.86+.28*fbm(vec2(pid*3.1+q.y*.25,fu*12.)));
    alb*=1.-.3*(step(fu,.05)+step(fract(q.y/rw),.03)); }
    spec=.12; gloss=80.;
  } else if(id==8){
    vec2 q=fc/max(prm,.05); vec2 f=fract(q); float gw=.0035/max(prm,.05);
    if(uTexOn>.5){ vec2 cl=floor(q); vec2 uv=fc/2.4+vec2(h12(cl+3.3),h12(cl+7.9))*vec2(5.,3.); vec4 t=tA(3.,uv);
      alb=vCol*t.rgb*uGA[3]*(.95+.1*h12(cl));
      float gl=jointAA(min(min(f.x,1.-f.x),min(f.y,1.-f.y))*max(prm,.05),.0016); alb*=1.-.45*gl;
      N=bump(N,P,dhA(3.,uv,t.a,.00025)-vec2(dFdx(gl),dFdy(gl))*.0016);
    } else {
    alb=vCol*(.94+.08*h12(floor(q)))*(.96+.06*vn(fc*9.));
    if(f.x<gw||f.y<gw) alb*=.55; }
    spec=.06; gloss=40.;
  } else if(id==9||id==34){
    if(uTexOn>.5){ bool vel=id==34; float L=vel?2.:1.; vec2 uv=fc/(vel?.4:.2); vec4 t=tB(L,uv); alb=vCol*t.rgb*(vel?uGB[2]:uGB[1]); N=bump(N,P,dhB(L,uv,t.a,vel?.0003:.0006)); }
    else alb=vCol*(.88+.14*vn(fc*70.)+.06*vn(fc*7.));
    spec=.0; sheen = id==34 ? .55 : .18; }
  else if(id==10||id==28||id==29||id==43){
    vec3 R=reflect(-V,N); env=uInt>.5?envInt(R):envExt(P,R,1.);
    float fres=.1+.9*pow(1.-max(dot(N,V),0.),5.);
    if(id==10){ refl=mix(.75,.3,prm); alb=vCol*.35; spec=.7; gloss=mix(200.,30.,prm); env*=vCol*1.6+.1; }
    if(id==28){ refl=.5; alb=vec3(.02); spec=1.; gloss=300.; env=mix(vec3(.42,.39,.35),vec3(.78,.74,.69),R.y*.5+.5)*(uSkyAmb*1.1+.3)+vec3(.1,.08,.05)*step(.4,fract(R.z*3.)); }
    if(id==29){ refl=fres*.4; spec=.6; gloss=150.; }
    if(id==43){ bool gz=prm>.5; float f5=(fres-.1)/.9; refl=gz? .07+f5*.8 : .03+f5*.45; spec=gz?1.1:.8; gloss=gz?420.:240.; }   // vehicle paintwork under a clear lacquer; prm 1 = its dark glazing
  } else if(id==11){
    vec2 q=fc/max(prm,.2); float jk=1.-smoothstep(.2,.5,max(fwidth(q.x),fwidth(q.y))); vec2 f=fract(q)-.5; float d=abs(f.x)+abs(f.y);
    float hole=step(d,.42*jk)*step(.16,length(f)); vec2 g=fract(q+.5)-.5; hole=max(hole,step(length(g),.1*jk));
    if(hole>.5) discard; alb*=mix(.66,1.,jk); spec=.05; if(uInt<.5) emi=vec3(1.,.86,.66)*smoothstep(.3,1.,night)*.32;
  } else if(id==12){
    vec2 sq=fc/vec2(.17,.17); vec2 f=fract(sq); float ln=dutyAA(f.x,.06,fwidth(sq.x))+dutyAA(f.y,.06,fwidth(sq.y));
    alb=mix(vec3(.02,.04,.12),vec3(.25),clamp(ln,0.,1.)*.4);
    vec3 R=reflect(-V,N); env=skyLite(R); refl=.35; spec=.6; gloss=150.;
  } else if(id==13){ if(dot(vNrm,V)<0.) discard; vec4 t=texture(uAtlas,vUV); if(t.a<.45) discard; alb=vCol*t.rgb; emi=vCol*t.rgb*prm*(uInt>.5?1.:(.12+night*1.1)); }
  else if(id==14||id==15){
    vec3 R=reflect(-V,N); env=uInt>.5? skyLite(R)*.6+.08 : envExt(P,R,0.);
    float fres=.04+.96*pow(1.-max(dot(N,V),0.),5.);
    alpha= id==14 ? (uInt>.5 ? .2+fres*.5 : .1+fres*.62) : .05+fres*.5;
    alb=vec3(.35,.45,.48)*(id==14?(uInt>.5?.6:.32):.3); refl=1.; spec=.5; gloss=150.;
  } else if(id==33){ // sheer curtains
    float f=vn(vec2((an.x>an.z?P.z:P.x)*14.,P.y*.5)); alb=vCol*(.82+.25*f);
    alpha=.55+.25*f; transl=.0; emi=vCol*(uSkyAmb*1.6+uSunCol*.18)*(1.-night*.7)*.55;
  } else if(id==16||id==17){
    if(uTexOn>.5){ vec2 uv=P.xz/4.; vec4 t=tB(4.,uv); alb=vCol*t.rgb*uGB[4]*(.85+.3*fbm(P.xz*.05)); N=bump(N,P,dhB(4.,uv,t.a,.004)); }
    else alb=vCol*(.75+.4*fbm(P.xz*1.3));
    float along= id==16? P.x : P.z; float across= (id==16? P.z : P.x)-prm; float hw=vUV.x;
    float wa=max(fwidth(across),1e-5), al=along/9.;
    float dash=clamp((.12-abs(across))/wa+.5,0.,1.)*clamp(.24/wa,0.,1.)*dutyAA(fract(al),.5,fwidth(al)); float edge=clamp((.1-abs(abs(across)-(hw-.6)))/wa+.5,0.,1.)*clamp(.2/wa,0.,1.);
    alb=mix(alb,vec3(.75),clamp(dash+edge,0.,1.)); spec=.15; gloss=40.;
  } else if(id==18){
    float s=max(prm,.15); float yv=P.y/s, lw=fwidth(yv); float f=fract(yv); float slat=dutyAA(f,.66,lw);
    float g=fbm(vec2((an.x>an.z?P.z:P.x)*.6,P.y*20.));
    if(uTexOn>.5) g=dot(tA(2.,vec2((an.x>an.z?P.z:P.x)/2.,P.y/2.)).rgb*uGA[2],vec3(.3,.6,.1))*.75-.1;
    alb=mix(vec3(.03,.025,.02),vCol*(.7+.3*g)*mix(.65+.4*min(f/.66,1.),.85,smoothstep(.3,.8,lw)),slat);
    emi=vec3(1.,.66,.36)*night*.35*(1.-slat);
  } else if(id==19){ alb=vCol*.85; emi=vCol*prm*(uInt>.5?1.:(.05+night*1.45)); }
  else if(id==20 && prm>99.5){ // a commercial block: curtain wall in bands (vision glass over spandrels, mullions at 1.5 m), roof as below
    if(an.y<.5){ float u=(an.x>an.z?P.z:P.x); vec2 g=vec2(u/1.5,P.y/3.9), f=fract(g); float fwu=fwidth(g.x), fwv=fwidth(g.y);
      float mull=1.-dutyAA(f.x,.94,fwu), sp=1.-dutyAA(f.y,.72,fwv); float s=h12(floor(vec2(u/4.5,P.y/3.9))+7.);
      vec3 glassc=mix(vec3(.035,.05,.065),vec3(.06,.08,.1),s), spc=vec3(.2,.22,.24);
      alb=mix(mix(glassc,spc,sp),vec3(.3,.31,.33),mull*.8);
      vec3 R=reflect(-V,N); env=skyRefl(R); refl=(1.-sp)*(1.-mull)*(.3+.55*pow(1.-max(dot(N,V),0.),4.)); spec=.5; gloss=120.;
      float lt=step(1.-(.03+night*.26),h12(floor(vec2(u/4.5,P.y/3.9))+3.));
      emi=mix(vec3(1.,.84,.62),vec3(.9,.93,.96),step(.6,s))*(1.-sp)*(1.-mull)*lt*(.05+night*.5)*(.5+.6*s);
    } else { float mt=fbG(P.xz*.22); alb=vec3(.3,.3,.31)*(.8+.35*mt); spec=.04; }
  }
  else if(id==20 && uTexOn>.5){ // city buildings: 4K facade atlas (4 Pune mid-rise variants), lit windows at night
    if(an.y<.5){ float u=(an.x>an.z?P.z:P.x);
      float vr=floor(h12(vec2(prm*31.,1.7))*4.); vec2 cu=vec2(u/10.8,1.-P.y/12.2);
      vec2 uv=vec2(mod(vr,2.),floor(vr/2.))*.5+fract(cu)*.5;
      vec4 t=textureGrad(uTA,vec3(uv,6.),dFdx(cu*.5),dFdy(cu*.5)); float win=t.a;
      alb=mix(vCol*t.rgb*1.02,t.rgb*.9,win);
      alb*=.9+.14*fbG(vec2(u*.12,P.y*.05)+prm*3.);                                        // weathered render: patchy tone
      vec2 wc=floor(vec2(u/2.7,P.y/3.05)); float s=h12(wc+prm*31.), flat_=h12(floor(vec2(u/8.1,P.y/3.05))+prm*17.);   // rooms light up flat by flat, not as a scatter
      float lt=step(1.-(.03+night*.34),flat_)*step(.35,s);
      vec3 R=reflect(-V,N); env=skyRefl(R); refl=win*(.18+.45*pow(1.-max(dot(N,V),0.),4.));
      emi=mix(vec3(1.,.7,.42),vec3(.92,.9,.86),step(.82,fract(s*3.7)))*win*lt*(.1+night*1.05)*(.5+.7*fract(s*5.3));
    } else { float mt=fbG(P.xz*.22), mt2=vn(P.xz*1.3); alb=vCol*(.62+.3*mt)*(.94+.1*mt2); alb=mix(alb,alb*vec3(.72,.74,.78),smoothstep(.55,.75,fbG(P.xz*.07+prm))*.6); }   // flat roofs: screed and patched waterproofing
    spec=.04;
  } else if(id==20){ // city buildings: floors, balconies, lit windows
    if(an.y<.5){ float u=(an.x>an.z?P.z:P.x); float fh=3.05; vec2 g=vec2(u/2.7,P.y/fh); vec2 f=fract(g);
      float win=step(.16,f.x)*step(f.x,.84)*step(.3,f.y)*step(f.y,.86);
      float band=step(f.y,.12);
      float s=h12(floor(g)+prm*31.);
      float lt=step(1.-(.08+night*.5),s);
      vec3 wc=mix(vec3(.05,.06,.08),vec3(.18,.2,.24),fract(s*7.))*(1.+uSkyAmb.b);
      alb=mix(vCol*.7,wc,win); alb=mix(alb,vCol*.85,band*.6);
      vec3 R=reflect(-V,N); env=skyLite(R); refl=win*(.25+.4*pow(1.-max(dot(N,V),0.),4.));
      emi=mix(vec3(1.,.72,.44),vec3(.9,.92,1.),step(.75,fract(s*3.7)))*win*lt*(.15+night*1.3)*(.6+.8*fract(s*5.3));
    } else alb=vCol*.75;
    spec=.04;
  } else if(id==21){
    float n=fbG(P.xz*.02), n2=vn(P.xz*.25), n3=vn(P.xz*2.5);
    vec3 grass, forest;
    if(uTexOn>.5){ grass=tA(5.,P.xz/6.).rgb*uGA[5]*mix(vec3(.07,.13,.035),vec3(.13,.19,.05),n)*(.8+.3*n2);
      forest=tA(7.,P.xz/48.).rgb*.92*(.85+.3*n2); }
    else { grass=mix(vec3(.07,.13,.035),vec3(.13,.19,.05),n)*(.8+.3*n2)*(.9+.2*n3); forest=tileTex(RC_AERIAL,P.xz/38.)*1.4*(.85+.3*n2)*vec3(.8,1.12,.8); }
    grass=mix(grass,vec3(.12,.11,.07),smoothstep(.62,.8,fbG(P.xz*.006+7.))*.3);
    if(uInt<.5){ float fw=length(fwidth(P.xz)), far=smoothstep(.04,.5,fw);
      grass=mix(grass,vec3(.095,.14,.04)*(.85+.3*n2),far*.75);                                        // distant blades average out, no speckle
      float dry=smoothstep(.5,.78,fbG(P.xz*.011+3.)), lush=smoothstep(.55,.8,fbG(P.xz*.017+9.));
      grass=mix(grass,grass*vec3(1.45,1.25,.8),dry*.55); grass=mix(grass,grass*vec3(.72,.9,.7),lush*.5);
      grass*=.88+.24*fbL(P.xz*.09); }
    if(prm>.5){ // real context: r = woodland, g = dry scrub (the open land around the plot, as on the aerial survey), b = built-up ground beyond the mapped buildings
      float sc=clamp(vCol.g*1.2,0.,1.), fwp=length(fwidth(P.xz)), n4=fbG(P.xz*.0045+2.), n5=fbG(P.xz*.03+5.);
      vec3 straw=vec3(.235,.215,.105), olive=vec3(.085,.115,.05), soil=vec3(.25,.2,.14);
      vec3 scrub=mix(straw,olive,smoothstep(.36,.64,n4*.62+n5*.38))*(.8+.4*n2);                            // straw grass with darker thorn scrub in drifts
      scrub=mix(scrub,soil*(.85+.3*n2),smoothstep(.57,.76,fbG(P.xz*.035+5.)*.8+n2*.2)*.75);              // bare, stony soil showing through
      float tr=abs(fbG(P.xz*.0065+31.)-.5), track=(1.-smoothstep(.004,.009+fwp*.003,tr))*smoothstep(.42,.58,fbG(P.xz*.0021+9.))*(1.-smoothstep(1.5,6.,fwp));
      scrub=mix(scrub,soil*1.22,track*.65);                                                                 // worn footpaths
      vec2 bq=P.xz/6.5, bc=floor(bq); float bush=(1.-smoothstep(.1,.19,length(fract(bq)-.2-.6*vec2(h12(bc),h12(bc+7.3)))))*step(.5,h12(bc+3.1))*smoothstep(.3,.6,n4)*(1.-smoothstep(.4,1.6,fwp));
      scrub=mix(scrub,vec3(.055,.085,.035),bush*.85);                                                        // scattered bushes
      scrub=mix(scrub,mix(straw,olive,.5)*.92,smoothstep(.6,3.,fwp)*.6);                                     // far away the detail settles to its mean tone
      grass=mix(grass*vec3(.8,.78,.8),scrub,sc); alb=mix(grass,forest*vec3(.82,.9,.8),vCol.r);
      if(vCol.b>.01){ vec2 q=P.xz, wq=q+vec2(fbG(q*.011),fbG(q*.011+5.))*30.; float sz=28.; vec2 cell=floor(wq/sz), fc=fract(wq/sz);       // low-rise city seen from far: roofs, yards and lanes
        float road=clamp(step(fc.x,.12)+step(fc.y,.12),0.,1.), inb=step(.2,fc.x)*step(fc.x,.88)*step(.2,fc.y)*step(fc.y,.88), pk=h12(cell+1.7);
        vec3 roofc=pk<.3?vec3(.4,.39,.37):pk<.55?vec3(.55,.53,.5):pk<.75?vec3(.47,.42,.35):pk<.88?vec3(.37,.25,.19):vec3(.34,.37,.4);
        roofc*=.85+.3*vn(q*.9); vec3 yard=mix(vec3(.07,.11,.045),vec3(.27,.26,.24),step(.6,h12(cell+4.1)));
        vec3 cty=mix(mix(yard,roofc,inb),vec3(.1,.1,.11),road*.9); float aa=1.-smoothstep(sz*.08,sz*.4,fwp);
        cty=mix(vec3(.27,.265,.24),cty,aa); alb=mix(alb,cty,vCol.b);
        emi+=(vec3(1.,.72,.42)*step(.86,h12(floor(wq/3.4)))*inb*aa*1.1+vec3(1.,.74,.46)*.07*(1.-aa))*vCol.b*night; } }
    else alb=mix(grass,forest,smoothstep(2.,9.,P.y)*.9+smoothstep(.55,.7,fbG(P.xz*.004+11.))*.5*(1.-smoothstep(150.,90.,length(P.xz))));
  } else if(id==22){
    if(uTexOn>.5){ vec2 uv=P.xz/4.8; vec4 t=tA(4.,uv); alb=vCol*t.rgb*uGA[4]*(.9+.2*fbm(P.xz*.08)); N=bump(N,P,dhA(4.,uv,t.a,.012)); spec=.05; gloss=30.; }
    else {
    vec2 q=P.xz/vec2(.6,.3); q.x+=step(1.,mod(floor(q.y),2.))*.5; vec2 f=fract(q);
    alb=vCol*(.88+.16*h12(floor(q)))*(.92+.1*vn(P.xz*3.));
    if(f.x<.03||f.y<.05) alb*=.72; spec=.06; gloss=30.; }
  } else if(id==23){ alb=vCol; emi=vCol*prm*(uInt>.5?1.:night); }
  else if(id==24){
    // vertical timber louvres (brochure crown and podium views): 75 mm battens at 160 mm centres standing 130 mm off a dark backing.
    // The reveal is traced per pixel, so batten sides and the shadowed gaps open and close as the view turns; finer than a pixel, the
    // field settles to its mean tone instead of shimmering.
    vec3 T=an.x>an.z?vec3(0.,0.,1.):vec3(1.,0.,0.); float u=dot(P,T), pt=.16, bw=.075, dp=.13;
    float nv=max(dot(N,V),.06), s=dot(V,T)/nv, f=fract(u/pt)*pt, tone=1.;
    if(f>bw){ float gap=s>0.?(f-bw):(pt-f), t=gap/max(abs(s),1e-3); tone=t<dp?.5*(1.-.55*t/dp):.13; }
    float mean=(bw+(pt-bw)*mix(.13,.4,clamp(abs(s)*dp/(pt-bw),0.,1.)))/pt;
    tone=mix(tone,mean,smoothstep(.35,.9,fwidth(u)/pt));
    alb=vCol*tone*(.94+.12*vn(vec2(floor(u/pt)*7.3,P.y*.35)));   // batten-to-batten variation in the timber
    emi=vec3(1.,.62,.32)*smoothstep(.3,.6,night)*tone*(.05+.2*exp(-max(P.y-9.,0.)/10.));   // a low wash from the podium only: the brochure's louvres stay dark at night
    spec=.2; gloss=40.; vec3 R=reflect(-V,N); env=envExt(P,R,3.)*vCol*tone; refl=.05+.1*pow(1.-max(dot(N,V),0.),3.);
  } else if(id==27){
    float u=(an.x>an.z?P.z:P.x);
    if(uV6>.5 && uInt>.5 && uTexOn>.5){ // fluted veneer (prm 0) / channel-tufted upholstery (prm 1): true profile normals
      float pw=prm>.5?.11:.045; float f=fract(u/pw), id2=floor(u/pw); vec3 T=an.x>an.z?vec3(0,0,1):vec3(1,0,0);
      float tilt=(f-.5)*2.*(prm>.5?.95:1.1); N=normalize(N*cos(tilt)+T*sin(tilt));
      float gro=smoothstep(0.,.1,f)*smoothstep(1.,.9,f);
      if(prm>.5){ vec2 uv=vec2(u,P.y)/.35; vec4 t=tB(2.,uv); alb=vCol*t.rgb*uGB[2]*(.72+.28*gro); }
      else { vec2 uv=vec2(P.y/2.2,u/2.2)+vec2(h12(vec2(id2,3.))*3.,h12(vec2(id2,5.))*7.); vec4 t=tA(2.,uv);
        alb=vCol*t.rgb*uGA[2]*(.8+.2*gro)*(.92+.16*h12(vec2(id2,1.))); }
      spec=.1; gloss=40.;
    } else {
    float f=fract(u/.045);
    alb=vCol*(.7+.45*sin(f*3.1416)); spec=.1; gloss=40.;
    float g=fbm(vec2(u*30.,P.y*.8)); alb*=.85+.3*g; }
  } else if(id==30){ alb=vec3(.01); vec3 R=reflect(-V,N); env=envInt(R); refl=.18; spec=.8; gloss=200.; emi=vCol*prm; }
  else if(id==31){ // leaf-cluster cards
    vec4 t=texture(uAtlas,vUV);
    float lod=log2(max(length(dFdx(vUV)),length(dFdy(vUV)))*4096.+1e-6);
    float a=t.a*(1.+max(lod,0.)*.35); if(a<.5) discard;
    vec2 luv=fract(vUV*4.); vec3 ph=uTexOn>.5 ? tB(0.,luv*.3+vCol.rg*7.).rgb*.78 : tileTex(RC_CANOPY,luv*.8+vCol.rg*7.);
    vec3 tint=clamp(vCol/vec3(.055,.11,.03),vec3(.55),vec3(1.9));
    alb=ph*tint*(.55+.9*t.r)*1.25*vec3(.74,1.15,.7); transl=.65; spec=.05; gloss=25.;
    if(prm>.5){ vec3 leafC=ph*(.5+.9*t.r)*1.15*vec3(.74,1.15,.7); alb=mix(leafC,vCol*(.6+.5*t.r),step(.5,t.g)); transl=.45; }
  } else if(id==35){ alb=vCol*(.8+.3*fbm(vec2(atan(P.z,P.x)*60.,P.y*.05)));
    if(uTexOn>.5) alb*=mix(vec3(1.),tA(7.,P.xz/90.).rgb*uGA[7],.75); }
  // ---------- lighting ----------
#if INT_PASS && V6_PASS
  if(uV6>.5){ // ===== interiors: physically based materials and light transport =====
    float lumC=dot(vCol,vec3(.3,.6,.1));
    float rough=clamp(1.2-log2(max(gloss,2.))/8.,.08,1.); vec3 F0=vec3(.04); float metal=0.; vec3 shC=vec3(0.); float shR=0.; float coat=0.;
    vec3 Lw=winRad();
    if(id==2||id==19) emi*=uLampE; else if(id==23) emi*=uLampE*uLampE*.8; else if(id==32) emi*=.55+.45*uLampE;
    if(id==33){ emi=alb*Lw*.9*mix(.45,1.,smoothstep(.8,.15,P.z-uWinZ)); transl=.35; rough=1.; F0=vec3(0.); }
    if(id==0){ if(prm<.01){ rough=.9; F0=vec3(.03);   // matt acrylic emulsion: fine roller stipple, faint tonal drift
        float st=vn(fc*61.)*.55+vn(fc*157.)*.45; N=bump(N,P,vec2(dFdx(st),dFdy(st))*.0005); alb*=.985+.03*fbm3(fc*.8);
        if(prm>.003 && uTexOn>.5){ vec4 pt=tB(5.,fc/1.7); float lw=dot(pt.rgb*uGB[5],vec3(.3,.6,.1));   // limewash: trowelled mottling, soft clouding
          alb*=(.9+.1*lw)*(.93+.14*fbm3(fc*.45+3.))*(.97+.06*vn(fc*7.)); rough=.95; N=bump(N,P,dhB(5.,fc/1.7,pt.a,.0009)); } }
      else { rough=mix(.6,.32,clamp(prm,0.,1.)); F0=vec3(.035); } }                          // lacquered joinery: satin, not mirror
    else if(id==3){ float vr=floor(prm), hon=step(.5,fract(prm))*step(2.,vr)*step(vr,2.);   // polished imported marble / quartz / honed crema tile
      rough=lumC<.06?.1:(vr==3.?.07:mix(.065,.36,hon)); F0=vec3(.045); coat=mix(1.,.15,hon); }
    else if(id==32){ rough=.14; F0=vec3(.045); }
    else if(id==4||id==25){ float g=dot(alb,vec3(.3,.6,.1))/max(lumC,1e-3); rough=clamp(.5-.14*g,.3,.62); }   // oiled/satin veneer: grain-varying sheen
    else if(id==7){ rough=.36; coat=.3; }
    else if(id==8){ rough= prm>.75 ? .16 : prm>.5 ? .46 : .62; coat= prm>.75 ? .55 : 0.; }  // polished vitrified vs matt toilet tiles
    else if(id==9){ rough=1.; F0=vec3(0.); shC=mix(alb,vec3(lumC),.35)*.6+.015; shR=.6;
      if(P.y<.03 && N.y>.5){ vec4 t=tB(2.,P.xz/.09); alb*=.82+.36*t.r; N=bump(N,P,dhB(2.,P.xz/.09,t.a,.0006)); shR=.8; shC*=1.5; } }   // rug pile
    else if(id==34){ alb*=.8; rough=1.; F0=vec3(0.); shC=mix(alb,vec3(1.),.16)*1.7+.025; shR=.33; }            // velvet: dark body, bright grazing sheen
    else if(id==27){ if(prm>.5){ rough=1.; F0=vec3(0.); shC=mix(alb,vec3(1.),.15)*1.5+.02; shR=.35; } else rough=.46; }
    else if(id==10){ if(lumC<.035){ rough=.44; } else { metal=1.; F0=vCol; rough=clamp(.16+prm*.72,.14,.6); } }   // brushed brass / steel; powder-coated black frames
    else if(id==28){ metal=1.; F0=vec3(.9); rough=.02; alb=vec3(0.); }
    else if(id==29){ rough=prm>.5?.24:.07; F0=vec3(.05); coat=prm>.5?.12:.35; }            // vitreous china sanitaryware / satin solid-surface bath
    else if(id==30){ alb=vec3(.005); rough=.05; F0=vec3(.045); }
    else if(id==5){ rough=.04; F0=vec3(.02); }
    else if(id==13){ rough=.75; }
    else if(id==6||id==31||id==37){ rough=.55; }
    if(metal>.5) alb=vec3(0.); else alb=min(alb,vec3(.8));
    float NdV=max(dot(N,V),1e-3);
    vec3 Ld=vec3(0.), Ls=vec3(0.), Lsh=vec3(0.);
    bool outside = P.z<uWinZ-.06 || P.y<-.14;
    float ao = uSSAOOn>.5 ? texture(uSSAO,gl_FragCoord.xy/uRes).r : 1.;
    vec4 fa=vec4(1.,0.,1.,1.); float fw=0.;
    if(uFAOOn>.5){ vec2 fu=occUV(P); if(fu.x>0.&&fu.x<1.&&fu.y>0.&&fu.y<1.){ fa=texture(uFAO,fu); fw=(1.-smoothstep(.035,.07,P.y))*smoothstep(.5,.85,N.y); } }   // baked floor contact: floor-level up-facing surfaces only (not the sides of tubs, WCs, sofas)
    float contact=mix(1.,fa.r,fw), cover=fa.g*(1.-smoothstep(.01,.08,P.y))*fw;
    // sun through the glazing (shadow-mapped)
    vec3 Lsun=uSunCol*uSunK*(1.-uNight*.92); vec3 L=uSunDir; float ndl=max(dot(N,L),0.);
    float sh=(ndl>0.||transl>0.)?shadowAt(vLP):0.;
    Ld+=Lsun*ndl*sh; Ls+=Lsun*sh*ggx(N,V,L,max(rough,.07),F0); if(shR>0.) Lsh+=Lsun*sh*sheenL(N,V,L,shR);
    if(id==14||id==15){ // glazing and shower glass: Fresnel reflection of the room over the transmitted view
      vec3 Rg=reflect(-V,N); float fr=.04+.96*pow(1.-NdV,5.); vec3 Eg=outside? skyRefl(Rg)*uPull : envRoom(P,Rg,.02);
      { float mg=max(Eg.r,max(Eg.g,Eg.b))*uExposure; if(mg>1.6) Eg*=1.6/mg; }   // a pane never mirrors the sun's disc into the room (it bloomed into a bright spot on the balustrade)
      alpha=clamp(fr*.9+(id==14?.07:.025),0.,.95); vec3 cg=Eg*fr/alpha;   // the room's reflection only: the sun's mirror glint on a pane bloomed into a bright disc
      if(uHDR>.5) frag=vec4(max(cg,0.),alpha); else { vec3 o=aces(cg*uExposure); frag=vec4(pow(o,vec3(1./2.2)),alpha); } return; }
    if(outside){ // balcony and deck beyond the glass: lit as exterior, pulled with the view
      vec3 hemi=mix(uGndAmb,uSkyAmb,N.y*.5+.5)*1.25; float ok=uPull*uSceneK; Ld=(Ld+hemi*ao)*ok; Ls=min(Ls*ok,vec3(2.2/uExposure)); Lsh=(Lsh+hemi*.5)*ok;   // sun glints on the rail and deck furniture stay highlights, not blooming discs
    } else {
      // daylight through each window: analytic area light (form factor) with soft occlusion
      float sv=1.;
      if(uSkyVT>0.){ vec3 p=vSP.xyz/vSP.w*.5+.5; if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.&&p.z<1.){ float s=0.; int nt=uLite>.5?1:5;
        for(int i=0;i<5;i++){ if(i>=nt) break; vec2 o=vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)*uSkyVT*7.; s+=texture(uSkyV,vec3(p.xy+o,p.z-.0025)); } sv=s/float(nt); } }
      sv=mix(sv,fa.b,fw*step(P.y,.05));
      float ffw=0.; for(int i=0;i<4;i++){ if(i>=uNW) break; ffw+=quadFF(P,N,uWQ[i*4],uWQ[i*4+1],uWQ[i*4+2],uWQ[i*4+3]); }
      Ld+=Lw*ffw*mix(.25,1.,sv)*mix(.7,1.,ao);
      // first bounce: window-lit floor zone and the sun patch act as soft secondary emitters
      float fb0=quadFF(P,N,uBQ[0],uBQ[1],uBQ[2],uBQ[3]), fb1=quadFF(P,N,uBQ[4],uBQ[5],uBQ[6],uBQ[7]);
      if(uGIOn<.5) Ld+=(Lw*uInd.z*fb0+uBL*fb1)*mix(.55,1.,ao);   // baked probes carry the bounce light instead
      // remaining interreflection: integrating-sphere estimate of the room's diffuse field
      vec3 a=P-uRMin, b=uRMax-P; float dx=min(a.x,b.x), dy=min(a.y,b.y), dz=min(a.z,b.z);
      float crn=1.-.16*clamp((1.-smoothstep(0.,.5,dx))*(1.-smoothstep(0.,.5,dy))+(1.-smoothstep(0.,.5,dz))*(1.-smoothstep(0.,.5,dy))+(1.-smoothstep(0.,.5,dx))*(1.-smoothstep(0.,.5,dz)),0.,1.);
      vec3 ind=uInd.x*Lw+uInd.y*Lsun+uIndArt;
      vec3 hemiI=ind*mix(.82,1.12,N.y*.5+.5);
      if(uGIOn>.5){ vec3 gi=min(giIrr(P,N)*uGIK,vec3(2.4)); Ld+=ind*gi*ao*contact*(1.-.6*cover); }   // the room's own interreflection, path-traced: corners, colour bleed, falloff from the glazing
      else Ld+=hemiI*ao*contact*(1.-.6*cover)*crn;
      Lsh+=hemiI*.6*ao;
      // recessed LED downlights: 38-degree cut-off gives the wall scallops of real fittings
      vec3 Qa=P+vec3(N.x,0.,N.z)*.07;
      float above=uLite>.5 ? 1.-lowCover(Qa,P.y) : 1.-.25*(lowCover(Qa+vec3(.06,0.,.06),P.y)+lowCover(Qa+vec3(-.06,0.,.06),P.y)+lowCover(Qa+vec3(.06,0.,-.06),P.y)+lowCover(Qa+vec3(-.06,0.,-.06),P.y));
      float specOn=uLite>.5?0.:1.;
      for(int i=0;i<24;i++){ if(i>=uNS) break; vec3 d=uSP[i]-P; float r2=dot(d,d); vec3 l=d*inversesqrt(r2);
        float ct=l.y; float prof=smoothstep(.745,.80,ct)*(.62+.38*smoothstep(.8,.985,ct))+.035*smoothstep(.35,.75,ct);
        if(prof<=0.) continue;
        vec3 E=uSpotC*prof/(r2+.04)*above*uSB[i];
        Ld+=E*max(dot(N,l),0.); if(rough<.7 && specOn>.5) Ls+=E*ggx(N,V,l,max(rough,.08),F0); if(shR>0. && specOn>.5) Lsh+=E*sheenL(N,V,l,shR); }
      // lamps: shaded table/floor lamps throw light up and down, glow softly through the shade; pendants are omni
      for(int i=0;i<8;i++){ if(i>=uNL) break; vec3 d=uLP[i]-P; float r2=dot(d,d); vec3 l=d*inversesqrt(r2);
        float ty=uLT[i]; float prof=1.;
        if(ty>.5&&ty<1.5) prof=.28+.72*smoothstep(.35,.7,l.y)+.5*smoothstep(.45,.75,-l.y);
        if(ty>2.5) continue;
        vec3 E=uLC[i]*prof/(r2+.06);
        Ld+=E*max(dot(N,l),0.)*mix(.5,1.,ao); if(rough<.7) Ls+=E*ggx(N,V,l,max(rough,.1),F0); if(shR>0.) Lsh+=E*sheenL(N,V,l,shR); }
      // LED strips and back-lit panels (under-cabinet, mirror, floating console) as one-sided area lights
      for(int k=0;k<6;k++){ if(k>=uNA) break; vec4 an=uAN[k]; vec3 q0=uAQ[k*4],q1=uAQ[k*4+1],q2=uAQ[k*4+2],q3=uAQ[k*4+3];
        if(dot(P-(q0+q2)*.5,an.xyz)<=.002) continue;
        Ld+=uLedT*an.w*uLampE*quadFF(P,N,q0,q1,q2,q3)*mix(.6,1.,ao); }
      // cove LED wash across the raised ceiling
      for(int k=0;k<2;k++){ if(k>=uNC) break; vec4 Rc=uCove[k]; vec2 cc=(Rc.xy+Rc.zw)*.5, hh=(Rc.zw-Rc.xy)*.5; vec2 dq=abs(P.xz-cc)-hh;
        float ins=max(dq.x,dq.y); float e=max(-ins,0.);
        if(P.y>uCoveY[k]-.02 && ins<.03) Ld+=uCoveC*(exp(-e*2.4)*.75+exp(-e*11.)*.6)*max(-N.y,0.);
        if(P.y>uCoveY[k]-.14 && P.y<uCoveY[k]+.2 && ins>-.02 && ins<.6 && N.y>-.5) Ld+=uCoveC*.5*exp(-max(ins,0.)*6.)*smoothstep(uCoveY[k]-.14,uCoveY[k]+.05,P.y); }
    }
    // translucency (plants, shades) and cloth sheen
    vec3 c=vec3(0.);
    // reflections: box-projected capture of the lit room (cube), Fresnel and roughness aware
    vec3 R=reflect(-V,N);
    float so=clamp(pow(NdV+ao*contact,exp2(-16.*rough-1.))-1.+ao*contact,0.,1.);
    vec3 Fe=envBRDF(F0,rough,NdV);
    vec3 Er=outside ? skyRefl(R)*uPull : envRoom(P,R,rough);
    if(id==28 && uMirOn>.5) Er=texture(uRefl2,gl_FragCoord.xy/uRes).rgb;
    vec3 kd=(1.-metal)*(1.-Fe);
    c=alb*kd*Ld + Ls + Er*Fe*so + shC*Lsh + emi;
    if(transl>0.) c+=alb*Lsun*transl*sh*pow(max(dot(V,-L),0.),3.)*1.2+alb*Lw*transl*.25;
    // polished floors: planar reflection of the room (sharper than the capture)
    if(uReflOn>.5 && vPos.y<.012 && N.y>.9 && (id==3||id==7||id==8||id==4)){
      vec2 suv=gl_FragCoord.xy/uRes+(vec2(vn(P.xz*13.),vn(P.xz*13.+7.))-.5)*.006*rough*4.;
      vec3 rc=texture(uRefl,suv).rgb; float rr=clamp(1.-rough*2.2,0.,1.);
      float pol=1.+coat*(.6+1.4*pow(1.-NdV,3.));   // polished finish: the clear surface reflects more toward grazing angles
      // the planar image replaces the blurred capture; the polish boost only strengthens what the planar image adds (boosting the whole
      // difference went negative wherever the capture was brighter than the planar image: blue-black streaks beside cove and lamp reflections)
      float tk=rr*pol; vec3 dr=rc-Er;
      c+=(dr*min(tk,1.)+max(dr,vec3(0.))*max(tk-1.,0.))*Fe*so + rc*coat*rr*.025*so;
    }
    if(uHDR>.5) frag=vec4(max(c,0.),alpha);
    else { vec3 o=aces(c*uExposure); frag=vec4(pow(o,vec3(1./2.2)),alpha); }
    return;
  }
#endif
#if !INT_PASS || !V6_PASS
  vec3 L=uSunDir; float ndl=max(dot(N,L),0.);
  float sh=(ndl>0.||transl>0.) ? (uIns>.5 ? .42 : shadowAt(vLP)) : 0.;   // the opened floor: the storeys that shaded it in the shadow map are cut away
  vec3 H=normalize(L+V);
  float occ=1.;
#if INT_PASS
  if(uInt>.5){
    vec3 a=P-uRMin, b=uRMax-P; float dx=min(a.x,b.x), dy=min(a.y,b.y), dz=min(a.z,b.z);
    float c1=(1.-smoothstep(0.,.45,dx))*(1.-smoothstep(0.,.45,dy));
    float c2=(1.-smoothstep(0.,.45,dz))*(1.-smoothstep(0.,.45,dy));
    float c3=(1.-smoothstep(0.,.45,dx))*(1.-smoothstep(0.,.45,dz));
    occ=1.-.3*clamp(c1+c2+c3,0.,1.);
    occ*=mix(.5,1.,occAt(vOP));
  }
#endif
  vec3 hemi=mix(uGndAmb,uSkyAmb,N.y*.5+.5);
#if !INT_PASS
  bool ibl = uPanoOn>.5;
  if(ibl){
    vec3 skyAvg=panoLod(vec3(0.,1.,0.),11.); float kI=dot(uSkyAmb,vec3(.3,.6,.1))/max(dot(skyAvg,vec3(.3,.6,.1)),1e-3);
    vec3 irr=panoLod(normalize(vec3(N.x,max(N.y,0.)*.8+.12,N.z)),8.)*kI;
    irr=mix(irr,vec3(dot(irr,vec3(.3,.6,.1)))*vec3(1.02,1.,.97),.5);   // shade is cool, not saturated blue
    hemi=mix(uGndAmb,irr,clamp(N.y*.5+.5,0.,1.));
  }
#else
  const bool ibl = false;
#endif
  vec3 fill=vec3(0.);
  vec3 pl=vec3(0.);
  vec3 sp=vec3(0.);
#if INT_PASS
  if(uInt>.5){ float dw=max(P.z-uWinZ,0.); float facing=clamp(dot(N,vec3(0,0,-1))*.5+.6,0.,1.2);
    fill=(uSkyAmb*1.5+uSunCol*.10)*exp(-dw*.32)*facing*uFill;
    fill+=uSunCol*.07*exp(-dw*.28)*smoothstep(.2,-.9,N.y)*uFill*(1.-night); }
#endif
  for(int i=0;i<8;i++){ if(i>=uNL) break; vec3 d=uLP[i]-P; float r2=dot(d,d); vec3 l=d*inversesqrt(r2);
    float nd=max(dot(N,l),0.)*.8+.2; pl+=uLC[i]*nd/(1.+r2*.9); }
  for(int i=0;i<24;i++){ if(i>=uNS) break; vec3 d=uSP[i]-P; float r2=dot(d,d); vec3 l=d*inversesqrt(r2);
    float cone=smoothstep(.42,.84,l.y); sp+=cone*max(dot(N,l),0.)/(.25+r2); }
  float aoE = uSSAOOn>.5 ? texture(uSSAO,gl_FragCoord.xy/uRes).r : 1.;
  vec3 light=uSunCol*ndl*sh + (hemi+fill)*occ*aoE + pl*mix(.55,1.,occ) + uSpotC*sp;
  vec3 c=alb*light;
  c+=alb*uSunCol*transl*sh*pow(max(dot(V,-L),0.),3.)*1.4;
  { float rg=clamp(sqrt(2./(gloss+2.))*1.6,.045,1.); if(uInt<.5 && gloss<300.) rg=max(rg,.62);   // weathered exterior finishes: no mirror glare
    float a2=rg*rg, NdV2=max(dot(N,V),1e-3), k=a2*.5;
    float F0s=clamp(spec,.02,1.), Fs=F0s+(max(1.-rg,F0s)-F0s)*pow(1.-max(dot(V,H),0.),5.);   // rough surfaces do not flare at grazing sun
    float G=NdV2/(NdV2*(1.-k)+k)*ndl/(ndl*(1.-k)+k);
    c+=uSunCol*sh*min(D_GGX(max(dot(N,H),0.),a2)*G*Fs/(4.*NdV2),gloss>300.?40.:2.5); }
#if !INT_PASS
  if(uInt<.5){ // light bounced off the sunlit ground and podium into facades, soffits and shade (keeps shadows from going black)
    float wb=clamp(.5-.5*N.y,0.,1.); c+=alb*uSunCol*max(uSunDir.y,0.)*.24*wb*vec3(1.,.95,.86)*occ*mix(1.,aoE,.8)*(1.-night*.9); }
#endif
  if(sheen>0.){ float rim=pow(1.-max(dot(N,V),0.),2.5); c+=vCol*rim*sheen*(hemi+fill+pl*.6+uSpotC*sp*.5)*1.4; }
#if !INT_PASS
  if(ibl && refl<.001 && alpha>.99 && id!=6 && id!=37 && id!=31 && id!=38 && id!=41){   // foliage scatters, it does not mirror the sky
    float rough=clamp(1.2-log2(max(gloss,2.))/8.,.08,1.);
    vec3 R=reflect(-V,N); float NdV=max(dot(N,V),0.);
    vec3 er=panoLod(normalize(vec3(R.x,max(R.y,.01),R.z)),mix(2.,9.,rough));
    er=mix(er,uGndAmb*.7,smoothstep(.0,-.25,R.y));
    float F=.04+(max(1.-rough,.04)-.04)*pow(1.-NdV,5.);
    c+=er*F*(1.-rough*.55)*mix(.35,1.,sh)*occ*mix(1.,aoE,.7);
  }
#endif
  c+=env*refl + emi;
  if(uReflOn>.5 && vPos.y<.012 && N.y>.9){
    float g = id==3?.5 : id==7?.24 : id==8?.18 : id==4?.16 : 0.;
    if(g>0.){ vec2 suv=gl_FragCoord.xy/uRes + (vec2(vn(P.xz*13.),vn(P.xz*13.+7.))-.5)*.008*(1.-g);
      vec3 rc=texture(uRefl,suv).rgb; float fr=.05+.95*pow(1.-max(dot(N,V),0.),5.);
      c=mix(c,rc,clamp(g*(.3+fr*1.4),0.,.72)); }
  }
#if !INT_PASS
  if(uInt<.5){ float dist=length(uCam-P); float f=1.-exp(-dist*uFogDen);
    vec3 fogc=mix(uSkyHor,uSkyMid,.35)*(1.-.25*night);
    if(uPanoOn>.5){ vec3 fd=normalize(P-uCam); fogc=panoLod(normalize(vec3(fd.x,max(fd.y,.035),fd.z)),5.)*(1.-.15*night); }
    c=mix(c,fogc,min(f,mix(.88,.985,smoothstep(1400.,4200.,dist)))); }   // the far country goes fully into the haze: no dark rim on the horizon
  if(uCut.w>0. && uInt<.5 && vPos.x>uCut.x && vPos.x<uCut.y && abs(vPos.z)<uCutB.y){ float dy=uCut.z-vPos.y;
    c+=vec3(1.,.74,.38)/max(uExposure,1e-4)*(1.-smoothstep(.0,.35,dy))*step(0.,dy)*.9*uCut.w; }
  bool oth=uCut.w>0. && uInt<.5 && uIns<.5 && (P.x<uCut.x||P.x>uCut.y) && abs(P.x-1.3)<44.5 && abs(P.z)<17.4 && P.y>3.1;
  if(oth){ // a floor is open: the other tower steps back as an abstract massing (matte, storey lines only), never a hollow shell
    float fl=fract((P.y-7.8)/3.3), ln=step(.9,fl)*step(7.8,P.y);
    float nl=.62+.38*max(dot(N,uSunDir),0.)*(1.-uNight*.8);
    vec3 Lc=uSunCol*max(uSunDir.y,.15)*.2*(1.-uNight*.85)+uSkyAmb*1.05+vec3(.03)+vec3(.9,.8,.7)*uNight*.05;
    c=vec3(.6,.615,.65)*(1.-.14*ln)*nl*Lc; c=mix(c,uSkyHor*.6+uSkyAmb*.45,.22); alpha=max(alpha,.92); }
  if(uHi>0. && !oth){ // residence explorer: the selected tower lifts, its selected floor (or unit) glows like lit glazing with a bright rim
    vec3 dt=max(uHiMin-P,P-uHiMax); float inT=1.-step(0.,max(dt.x,max(dt.y,dt.z)));
    vec3 df=max(uHfMin-P,P-uHfMax); float inF=uHfOn*(1.-step(0.,max(df.x,max(df.y,df.z))));
    vec3 gold=vec3(1.,.72,.36)/max(uExposure,1e-4);
    c*=mix(1.,.5,uHi*(1.-inT)); c+=gold*.045*uHi*inT;
    float ey=min(abs(P.y-uHfMin.y),abs(P.y-uHfMax.y)), inXZ=step(uHfMin.x-.05,P.x)*step(P.x,uHfMax.x+.05)*step(uHfMin.z-.05,P.z)*step(P.z,uHfMax.z+.05);
    float rim=uHfOn*inXZ*(1.-smoothstep(.04,.22,ey));
    c=mix(c,c*.5+gold*.42,inF*.8*uHi); c+=gold*rim*.8*uHi; }
  if(uInt<.5){ float warm=clamp((uSunCol.r/max(uSunCol.b,1e-3)-1.5)/1.2,0.,1.);
    if(warm>0. && (id==38||id==42||id==37||id==6||id==31||id==41||id==36||id==21)){ float l=dot(c,vec3(.3,.6,.1)); c=mix(c,mix(vec3(l),c,.75)*vec3(.62,.98,.8),warm*(id==21?(prm>.5?.3:.55):id==36?.55:.85)); }   // foliage and lawns stay green at dusk (dry scrub only a little)
    if(id==0 && abs(prm-1.)<.02){ float g=exp(-max(P.y-31.,0.)/24.)+.4*exp(-max(105.4-P.y,0.)/12.); c+=vCol*vec3(1.,.7,.4)*g*smoothstep(.3,.6,uNight)*.85; } }   // uplit louvre field (Tower A end)
  if(uIns>0.){ c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.05,1.,.92),.3*(1.-uNight));   // open to the sky: calm the sky's blue on polished floors
    c*=mix(vec3(.6),vec3(2.9,2.45,1.9),clamp(uNight,0.,1.));   // exposed like the studio plan model by day (pale stone would burn out), lit from within at dusk and night   // the opened floor is lit from within at dusk and night
    if(uDim>0.) c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),uDim*.6)*(1.-uDim*.62);   // the residences beside the selected one step back
    else if(uDim<0.) c=c*1.22+vec3(1.,.74,.4)/max(uExposure,1e-4)*.012; }   // the selected residence: brighter, a touch warmer
#endif
  if(uHDR>.5) frag=vec4(max(c,0.),alpha);
  else { vec3 o=aces(c*uExposure); frag=vec4(pow(o,vec3(1./2.2)),alpha); }
#endif
}`;

const VS_SHADOW = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=3) in vec2 aMat; layout(location=4) in vec2 aUV;
layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1; layout(location=7) in vec4 aI2;
uniform mat4 uLVP, uModel; uniform float uInstOn; out vec3 vPos; out vec3 vN; out vec2 vUV; out vec2 vMat; out vec4 vImp;
invariant gl_Position;` + GLSL_IMP + `
void main(){
  mat4 M = uInstOn > .5 ? uModel * mat4(aI0.x,aI1.x,aI2.x,0., aI0.y,aI1.y,aI2.y,0., aI0.z,aI1.z,aI2.z,0., aI0.w,aI1.w,aI2.w,1.) : uModel;
  vec3 wp=(M*vec4(aPos,1.)).xyz; vImp=vec4(0.);
  if(aMat.x>41.5&&aMat.x<42.5){ vec2 a,b; vec4 im; float S; wp=impPos(wp,aNrm,aMat,aUV,a,b,im,S); vPos=wp; vN=vec3(b,0.); vMat=aMat; vUV=a; vImp=im; gl_Position=uLVP*vec4(wp,1.); return; }
  vPos=wp; vN=mat3(M)*aNrm; vMat=aMat; vUV=aUV; gl_Position=uLVP*vec4(wp,1.); }`;
const FS_SHADOW = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DArray; in vec3 vPos; in vec3 vN; in vec2 vUV; in vec2 vMat; in vec4 vImp; uniform float uMaxY,uMinY,uMinZ,uDown,uPre,uTexOn; uniform vec3 uCamP; uniform vec4 uCut,uCutB; uniform sampler2D uAtlas; uniform sampler2DArray uTB; out vec4 o;
void main(){ int id=int(vMat.x+.5);
  if(uPre>.5 && uCut.w>0.){
    if((id==42||id==38||id==37||id==31) && (vPos.y>112. && abs(vPos.x-1.3)<45. && abs(vPos.z)<22.)) discard;
    if((id==42||id==38||id==37||id==31) && (vPos.x>uCut.x-6. && vPos.x<uCut.y+6. && abs(vPos.z)<uCutB.y+6. && vPos.y>uCut.z-2.)) discard;
    if((vPos.x<uCut.x || vPos.x>uCut.y) && abs(vPos.x-1.3)<44.5 && abs(vPos.z)<17.5 && vPos.y>114.8) discard;
  }
  if(id==42){ if(abs(vImp.x)>1.||abs(vImp.y)>1.) discard; float a;   // tree impostor: the same cut-out as the colour pass
    if(uTexOn>.5) a=mix(texture(uTB,vec3(vUV,8.)).a,texture(uTB,vec3(vN.xy,8.)).a,smoothstep(.15,.85,vImp.z)); else a=1.-smoothstep(.62,.8,length(vec2(vImp.x,(vImp.y-.12)*1.2)));
    if(a<(uPre>.5?mix(.5,.3,smoothstep(120.,700.,length(vPos-uCamP))):.45)) discard; o=vec4(1.); return; } if(id==14||id==15||id==5||id==33||id==40) discard; if(vPos.y>uMaxY||vPos.y<uMinY||vPos.z<uMinZ) discard;
  if(uDown>.5 && vN.y>-.3) discard;
  if(uPre>.5 && uCut.w>0. && vPos.x>uCut.x && vPos.x<uCut.y && abs(vPos.z)<uCutB.y && vPos.y>uCut.z+.02) discard;
  if(id==13 && uPre>.5){ if(dot(vN,uCamP-vPos)<0.) discard; if(texture(uAtlas,vUV).a<.45) discard; }
  if(id==31||id==41){ if(texture(uAtlas,vUV).a<.5) discard; }
  if(id==38){ float thr=.5; if(uPre>.5){ thr=mix(.5,.2,smoothstep(120.,700.,length(vPos-uCamP)));   // same cut-out as the colour pass
      if(vMat.y>.5){ float upv=abs(normalize(uCamP-vPos).y); if(upv<.34) discard; thr=mix(.92,thr,smoothstep(.34,.58,upv)); } }
    if(texture(uAtlas,vUV).a<thr) discard; }
  if(id==11){ vec3 an=abs(vN); vec2 fc= an.y>.5? vPos.xz : (an.x>an.z? vPos.zy : vPos.xy); vec2 q=fc/max(vMat.y,.2); vec2 f=fract(q)-.5; float jk=1.-smoothstep(.2,.5,max(fwidth(q.x),fwidth(q.y)));
    float hole=step(abs(f.x)+abs(f.y),.42*jk)*step(.16,length(f)); if(hole>.5) discard; }
  o=vec4(1.); }`;

const VS_FS = `#version 300 es
out vec2 vUV; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUV=p; gl_Position=vec4(p*2.-1.,.9999,1.); }`;
/* rendered stops: an offline path-traced 360° panorama (equirectangular, already tone-mapped) shown in place of the live room.
   uM turns the view direction from the live room's frame into the frame the panorama was rendered in. */
const FS_PANO = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; uniform mat4 uInvVP; uniform vec3 uCam; uniform mat3 uM; uniform sampler2D uPano; uniform float uSharp; out vec4 o;
void main(){ vec4 w=uInvVP*vec4(vUV*2.-1.,1.,1.); vec3 d=normalize(uM*(w.xyz/w.w-uCam));
  vec2 uv=vec2(.5+atan(d.x,-d.z)*.15915494,acos(clamp(d.y,-1.,1.))*.31830989);
  vec2 gx=dFdx(uv), gy=dFdy(uv); gx.x-=floor(gx.x+.5); gy.x-=floor(gy.x+.5);   // no seam where the longitude wraps
  vec3 c=textureGrad(uPano,uv,gx,gy).rgb;
  // the panorama is magnified on large screens: a light unsharp mask restores edge contrast (none when it is being minified)
  vec2 ts=1./vec2(textureSize(uPano,0)); float mag=clamp(1.-max(length(gx)/ts.x,length(gy)/ts.y),0.,1.);
  if(mag>.02){ vec2 e=ts*1.2; vec3 b=(textureLod(uPano,uv+vec2(e.x,0.),0.).rgb+textureLod(uPano,uv-vec2(e.x,0.),0.).rgb+textureLod(uPano,uv+vec2(0.,e.y),0.).rgb+textureLod(uPano,uv-vec2(0.,e.y),0.).rgb)*.25;
    c=clamp(c+(c-b)*uSharp*mag,0.,1.); }
  o=vec4(c,1.); }`;
/* rendered stills (exterior views): an offline render made from a known camera, projected onto the current view and laid over the live
   frame. At the view's home pose the two cameras coincide; away from it the still fades out (uAmt), so nothing ghosts. */
const FS_STILL = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; uniform mat4 uInvVP,uSVP; uniform vec3 uCam; uniform sampler2D uImg; uniform float uAmt,uFeather; out vec4 o;
void main(){ vec4 w=uInvVP*vec4(vUV*2.-1.,1.,1.); vec3 d=normalize(w.xyz/w.w-uCam); vec4 c=uSVP*vec4(uCam+d*500.,1.);
  if(c.w<=0.){ o=vec4(0.); return; } vec2 uv=c.xy/c.w*.5+.5; float e=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  o=vec4(texture(uImg,vec2(uv.x,1.-uv.y)).rgb,smoothstep(0.,uFeather,e)*uAmt); }`;
const FS_SKY = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; uniform mat4 uInvVP; uniform vec3 uCam; uniform float uHDR,uPull; out vec4 o;
uniform samplerCube uOut; uniform float uOutOn,uOutK; uniform mat3 uOutM;   // the outlook of the residence on show: the real surroundings from its own place and height
${GLSL_NOISE}
${GLSL_SKY}
void main(){ vec4 w=uInvVP*vec4(vUV*2.-1.,1.,1.); vec3 d=normalize(w.xyz/w.w-uCam);
  vec3 c; if(uOutOn>.5) c=textureLod(uOut,uOutM*d,0.).rgb*uOutK; else c=skyCol(uCam,d)*uPull;
  if(uHDR>.5) o=vec4(c,1.); else o=vec4(pow(aces(c*uExposure),vec3(1./2.2)),1.); }`;

const VS_CLOUD = `#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform float uY; out vec3 vPos;
void main(){ vPos=vec3(aPos.x,uY,aPos.z); gl_Position=uVP*vec4(vPos,1.); }`;
const FS_CLOUD = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vPos; uniform vec3 uCam; uniform float uAmt,uLayer,uHDR; out vec4 o;
${GLSL_NOISE}
${GLSL_SKY}
void main(){
  vec2 q=vPos.xz*.0055+vec2(uTime*.004,uLayer*1.7);
  vec2 w=vec2(fbm3(q*.8),fbm3(q*.8+3.));
  float d=fbm(q+w*.6)+.45*fbm(q*3.1+uLayer+w)-.2;
  float a=smoothstep(.36,.78,d)*uAmt; a*=1.-smoothstep(1100.,1900.,length(vPos.xz));
  float d2=fbm(q+w*.6+normalize(uSunDir.xz+1e-4)*.05);
  float shade=clamp(.6-(d2-d)*5.,0.,1.);
  float top=uLayer/3.;
  vec3 lit=uSunCol*(.35+.5*top)+uSkyAmb*1.2+vec3(.04); vec3 dark=uSkyAmb*.8+uSkyHor*.3;
  vec3 c=mix(dark,lit,clamp(shade*.6+top*.4,0.,1.));
  float sd=max(dot(normalize(vPos-uCam),uSunDir),0.); c+=uSunCol*pow(sd,6.)*.4*a;
  if(uHDR>.5) o=vec4(c,a*.92); else o=vec4(pow(aces(c*uExposure),vec3(1./2.2)),a*.92);
}`;

/* ---- cloud sea (depth-aware height-field ray-march; replaces the plane layers on the HDR path) ---- */
const FS_CLOUDV = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; out vec4 o;
uniform sampler2D uDepth; uniform mat4 uInvVP; uniform vec3 uCam; uniform float uAmt,uQ;
${GLSL_NOISE}
${GLSL_SKY}
const float YB=44., YM=77., AMP=10.5, K=.3, SOFT=6.5;
float cloudTop(vec2 xz, float s){
  vec2 p=xz/230.+vec2(uTime*.0011,uTime*.0004);
  p+=(vec2(vn(p*.6+5.2),vn(p*.6+1.7))-.5)*.9;
  float a=.5, h=0., lam=230.; int n=uQ>.5?5:4;
  for(int i=0;i<5;i++){ if(i>=n) break;
    float b=abs(vn(p)*2.-1.);
    b=mix(.36,b,1.-smoothstep(lam*180.,lam*520.,s));
    h+=a*b; p=p*2.03+vec2(17.1,9.2); a*=.5; lam*=.49; }
  return YM+AMP*(h-.34)*2.7;
}
void main(){
  vec2 ndc=vUV*2.-1.;
  vec4 w=uInvVP*vec4(ndc,1.,1.); vec3 d=normalize(w.xyz/w.w-uCam);
  float z=texture(uDepth,vUV).r; float sg=1e9;
  if(z<.9999999){ vec4 q=uInvVP*vec4(ndc,z*2.-1.,1.); sg=length(q.xyz/q.w-uCam); }
  float y1=YM+AMP*1.75+1.;
  float s0,s1;
  if(abs(d.y)<1e-5){ if(uCam.y>y1||uCam.y<YB){ o=vec4(0.); return; } s0=0.; s1=sg; }
  else { float ta=(YB-uCam.y)/d.y, tb=(y1-uCam.y)/d.y; s0=max(min(ta,tb),0.); s1=min(max(ta,tb),sg); }
  vec3 hz=uPanoOn>.5 ? panoLod(normalize(vec3(d.x,.035,d.z)),5.) : skyLite(normalize(vec3(d.x,.012,d.z)));
  float hzA=sg<1e8?(1.-exp(-max(sg-420.,0.)*.00036))*.92*uAmt:0.;
  if(s1<=s0){ o=vec4(hz*hzA,hzA); return; }
  // find where the ray first dips below the billowing cloud tops
  float s=s0, h0=0.; bool hit=false; int it=uQ>.5?80:40;
  for(int i=0;i<80;i++){ if(i>=it) break;
    vec3 p=uCam+d*s; h0=cloudTop(p.xz,s); float gap=p.y-h0;
    if(gap<.05){ hit=true; break; }
    s+=max(gap/(max(-d.y,0.)+.75),.2+s*.0015);
    if(s>s1) break; }
  float a; vec3 c;
  if(!hit && s<s1){ // not converged far out: distant deck, fully hazed
    a=uAmt; c=hz;
  } else if(!hit){ o=vec4(hz*hzA,hzA); return; }
  else {
    // optical depth from the surface to the scene (soft tops let the crown and ridge fade into the mist)
    float tau=0., ss=max(s-1.,s0), ds=.5+ss*.0015;
    for(int j=0;j<18;j++){ if(ss>=s1||tau>6.) break;
      float st=min(ds,s1-ss); vec3 p=uCam+d*(ss+st*.5);
      tau+=K*smoothstep(0.,SOFT+ss*.014,cloudTop(p.xz,ss)-p.y)*smoothstep(YB,YB+10.,p.y)*st;
      ss+=st; ds*=1.38; }
    a=(1.-exp(-tau))*uAmt;
    // shade the surface where the ray enters
    vec3 pe=uCam+d*s; float e=max(1.6,s*.0025);
    float hx=cloudTop(pe.xz+vec2(e,0.),s), hz2=cloudTop(pe.xz+vec2(0.,e),s);
    vec3 n=normalize(vec3(h0-hx,e,h0-hz2));
    float hf=clamp((h0-(YM-AMP))/(AMP*2.4),0.,1.);
    vec2 sx=normalize(uSunDir.xz+1e-5); float tl=uSunDir.y/max(length(uSunDir.xz),1e-3);
    float oc=0.;
    for(int k=1;k<=4;k++){ float r=6.*pow(2.4,float(k-1)); oc=max(oc,(cloudTop(pe.xz+sx*r,s+r)-(h0+r*tl))/(2.+r*.12)); }
    float sh=1.-smoothstep(0.,1.,oc);
    float lam=clamp(dot(n,uSunDir)*.7+.3,0.,1.);
    vec3 amb=uSkyAmb*1.1+uSkyHor*.3*(1.-uNight*.6);
    float nf=smoothstep(.8,1.,uNight);
    c=amb*(.42+.58*hf)*(.82+.18*n.y)*mix(1.,.3,nf)+uSunCol*lam*sh*(.38+.62*hf)*mix(.62,.5,nf);
    c+=uSunCol*pow(max(dot(d,uSunDir),0.),10.)*.22*sh;
    c+=vec3(1.,.66,.36)*mix(uNight*.05,.012,nf)*(1.-hf);
    c=mix(c,hz,1.-exp(-max(s-180.,0.)*.00042));
  }
  o=vec4(c*a,a);
}`;

const FS_COPY = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; uniform sampler2D uSrc; uniform float uAmt; uniform vec2 uTx; out vec4 o;
void main(){ vec3 c=texture(uSrc,vUV).rgb;
  if(uAmt>0.){ vec3 a=texture(uSrc,vUV+vec2(uTx.x,0.)).rgb, b=texture(uSrc,vUV-vec2(uTx.x,0.)).rgb, d=texture(uSrc,vUV+vec2(0.,uTx.y)).rgb, f=texture(uSrc,vUV-vec2(0.,uTx.y)).rgb;
    c=clamp(c+(c-(a+b+d+f)*.25)*uAmt, min(c,min(min(a,b),min(d,f))), max(c,max(max(a,b),max(d,f)))); }
  o=vec4(c,1.); }`;
/* ---- temporal anti-aliasing of motion frames ----
   While the camera moves every frame is drawn a fraction of a pixel off the last one. Each pixel of the new frame is traced back through the
   depth buffer to where it was on the previous frame, and blended with what was shown there: thin lines, foliage and balcony edges are then
   averaged over the last frames instead of being re-sampled from scratch (the crawling and sparkling seen while zooming). The history is
   clipped to the colours present around the pixel in the new frame, so nothing trails behind a moving edge or a newly uncovered surface. */
const FS_TAA = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV;
uniform sampler2D uCur,uHist,uDepth; uniform mat4 uReproj; uniform vec2 uTx; uniform float uBlend,uBox; out vec4 o;
// history read with a Catmull-Rom filter (five bilinear taps): repeated re-sampling of a moving picture does not soften it as plain bilinear does
vec3 histCR(vec2 uv){ vec2 sp=uv/uTx, tc=floor(sp-.5)+.5, f=sp-tc;
  vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2;
  vec2 t0=(tc-1.)*uTx, t3=(tc+2.)*uTx, t12=(tc+w2/w12)*uTx;
  float a=w12.x*w0.y, b=w0.x*w12.y, c=w12.x*w12.y, d=w3.x*w12.y, e=w12.x*w3.y;
  vec3 r=texture(uHist,vec2(t12.x,t0.y)).rgb*a+texture(uHist,vec2(t0.x,t12.y)).rgb*b+texture(uHist,t12).rgb*c+texture(uHist,vec2(t3.x,t12.y)).rgb*d+texture(uHist,vec2(t12.x,t3.y)).rgb*e;
  return max(r/(a+b+c+d+e),0.); }
void main(){ vec3 c=texture(uCur,vUV).rgb;
  if(uBlend>=1.){ o=vec4(c,1.); return; }
  // nearest depth of the pixel and its four neighbours: an edge keeps the motion of the surface in front
  float d=texture(uDepth,vUV).r; d=min(d,min(min(texture(uDepth,vUV+vec2(uTx.x,0.)).r,texture(uDepth,vUV-vec2(uTx.x,0.)).r),min(texture(uDepth,vUV+vec2(0.,uTx.y)).r,texture(uDepth,vUV-vec2(0.,uTx.y)).r)));
  vec4 q=uReproj*vec4(vUV*2.-1.,d*2.-1.,1.); vec2 h=q.xy/q.w*.5+.5;
  if(q.w<=0.||h.x<0.||h.x>1.||h.y<0.||h.y>1.){ o=vec4(c,1.); return; }
  vec3 a=texture(uCur,vUV+vec2(uTx.x,0.)).rgb, b=texture(uCur,vUV-vec2(uTx.x,0.)).rgb, e=texture(uCur,vUV+vec2(0.,uTx.y)).rgb, f=texture(uCur,vUV-vec2(0.,uTx.y)).rgb;
  vec3 g=texture(uCur,vUV+uTx).rgb, i=texture(uCur,vUV-uTx).rgb, j=texture(uCur,vUV+vec2(uTx.x,-uTx.y)).rgb, k=texture(uCur,vUV+vec2(-uTx.x,uTx.y)).rgb;
  vec3 mnP=min(c,min(min(a,b),min(e,f))), mxP=max(c,max(max(a,b),max(e,f)));                   // plus-shaped and full 3x3 boxes, averaged (rounded box)
  vec3 mn=.5*(mnP+min(mnP,min(min(g,i),min(j,k)))), mx=.5*(mxP+max(mxP,max(max(g,i),max(j,k))));
  { vec3 ex=(mx-mn)*uBox; mn-=ex; mx+=ex; }                                                      // a little slack: the box itself moves with the sub-pixel offset of each frame
  vec3 hc=histCR(h), hk=clamp(hc,mn,mx);
  float moved=length((h-vUV)/uTx);                                                              // pixels travelled since the last frame
  float w=mix(uBlend,min(1.,uBlend*3.),smoothstep(.5,6.,moved));                                 // fast motion leans on the new frame (no smear)
  o=vec4(mix(hk,c,w),1.); }`;
const FS_MERGE = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; uniform sampler2D uSrc; out vec4 o; void main(){ o=vec4(0.,0.,0.,texture(uSrc,vUV).r); }`;
/* ---- floor contact-shadow bake (once per room): horizon AO from the top/bottom occluder maps, low cover, soft window visibility ---- */
const FS_FAO = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DShadow; in vec2 vUV; out vec4 o;
uniform sampler2DShadow uTop,uBot,uSky; uniform vec3 uOccB; uniform mat4 uSVP; uniform float uSkyVT;
float top(vec2 q,float h){ vec2 uv=vec2(q.x-uOccB.x,-(q.y-uOccB.y))/(2.*uOccB.z)+.5; return texture(uTop,vec3(uv,(9.-h)/10.)); }
float bot(vec2 q,float h){ vec2 uv=vec2(q.x-uOccB.x,(q.y-uOccB.y))/(2.*uOccB.z)+.5; return texture(uBot,vec3(uv,(h+.5)/4.)); }
void main(){
  vec2 xz=vec2(uOccB.x+(vUV.x-.5)*2.*uOccB.z, uOccB.y-(vUV.y-.5)*2.*uOccB.z);
  float occ=0.;
  for(int i=0;i<16;i++){ float a=float(i)*.39269908+.21; vec2 dir=vec2(cos(a),sin(a)); float m=0.;
    for(int j=0;j<7;j++){ float d=.028*pow(1.55,float(j)); float h=.01+d*.6; vec2 q=xz+dir*d;
      float oc=(1.-top(q,h))*(1.-bot(q,h)); m=max(m,oc*(1.-.55*smoothstep(.12,.5,d))); }
    occ+=m; }
  float ao=1.-occ/16.*.9;
  float cv=0.; for(int i=0;i<16;i++){ vec2 q=xz+vec2(float(i%4)-1.5,float(i/4)-1.5)*.06; cv+=(1.-bot(q,.9))*(1.-top(q,.02))*.7+(1.-bot(q,.35))*(1.-top(q,.02))*.3; } cv/=16.;
  float sv=1.;
  if(uSkyVT>0.){ vec4 sp=uSVP*vec4(xz.x,.006,xz.y,1.); vec3 p=sp.xyz/sp.w*.5+.5; sv=0.;
    for(int i=0;i<36;i++){ vec2 g=vec2(float(i%6)-2.5,float(i/6)-2.5); sv+=texture(uSky,vec3(p.xy+g*uSkyVT*5.,p.z-.002)); } sv/=36.; }
  o=vec4(ao,cv,sv,1.);
}`;
/* ---- post ---- */
const FS_AO = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; out vec4 o;
uniform sampler2D uDepth; uniform mat4 uProj,uInvProj; uniform vec2 uTexel; uniform float uRadius,uStrength;
vec3 vpos(vec2 uv){ float d=texture(uDepth,uv).r; vec4 p=uInvProj*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
void main(){
  float d=texture(uDepth,vUV).r; if(d>=.99999){ o=vec4(1.); return; }
  vec3 P=vpos(vUV);
  vec3 px=vpos(vUV+vec2(uTexel.x,0.))-P, nx=P-vpos(vUV-vec2(uTexel.x,0.));
  vec3 py=vpos(vUV+vec2(0.,uTexel.y))-P, ny=P-vpos(vUV-vec2(0.,uTexel.y));
  vec3 N=normalize(cross(abs(px.z)<abs(nx.z)?px:nx, abs(py.z)<abs(ny.z)?py:ny));
  if(dot(N,-P)<0.) N=-N;
  float rnd=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2831;
  vec2 pr=vec2(uProj[0][0],uProj[1][1])*.5*uRadius/max(-P.z,.1);
  pr=min(pr,vec2(.12));
  float occ=0.; const int S=14;
  for(int i=0;i<S;i++){
    float fi=float(i); float a=fi*2.39996+rnd; float r=(fi+.5)/float(S);
    vec2 uv=vUV+vec2(cos(a),sin(a))*pr*r;
    vec3 Q=vpos(uv); vec3 v=Q-P; float dist=length(v);
    float w=1.-smoothstep(uRadius*.6,uRadius*1.2,dist);
    occ+=max(0.,dot(v/max(dist,1e-4),N)-.12)*w;
  }
  float ao=clamp(1.-uStrength*occ/float(S)*2.,0.,1.);
  o=vec4(ao,-P.z,0.,1.);
}`;
const FS_AOBLUR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; out vec4 o; uniform sampler2D uAO; uniform vec2 uTexel;
void main(){ vec2 c=texture(uAO,vUV).rg; float s=0., w=0.;
  for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){ vec2 t=texture(uAO,vUV+vec2(x,y)*uTexel).rg; float k=exp(-abs(t.g-c.g)/(c.g*.04+.02)); s+=t.r*k; w+=k; }
  o=vec4(s/max(w,1e-4),c.g,0.,1.); }`;
const FS_PRE = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uExposure,uThresh;
void main(){ vec3 c=(texture(uSrc,vUV+uTexel*vec2(-1,-1)).rgb+texture(uSrc,vUV+uTexel*vec2(1,-1)).rgb+texture(uSrc,vUV+uTexel*vec2(-1,1)).rgb+texture(uSrc,vUV+uTexel*vec2(1,1)).rgb)*.25*uExposure;
  float br=max(c.r,max(c.g,c.b)); float k=max(br-uThresh,0.); k=k*k/(k+.5+1e-4); o=vec4(min(c*k/max(br,1e-4),vec3(40.)),1.); }`;
const FS_DOWN = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uTexel;
void main(){ vec3 c=texture(uSrc,vUV).rgb*4.; c+=texture(uSrc,vUV+uTexel*vec2(-1,-1)).rgb+texture(uSrc,vUV+uTexel*vec2(1,-1)).rgb+texture(uSrc,vUV+uTexel*vec2(-1,1)).rgb+texture(uSrc,vUV+uTexel*vec2(1,1)).rgb; o=vec4(c/8.,1.); }`;
const FS_UP = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uTexel;
void main(){ vec3 c=vec3(0.);
  c+=texture(uSrc,vUV+uTexel*vec2(-1,0)).rgb*2.+texture(uSrc,vUV+uTexel*vec2(1,0)).rgb*2.+texture(uSrc,vUV+uTexel*vec2(0,-1)).rgb*2.+texture(uSrc,vUV+uTexel*vec2(0,1)).rgb*2.;
  c+=texture(uSrc,vUV+uTexel*vec2(-1,-1)).rgb+texture(uSrc,vUV+uTexel*vec2(1,-1)).rgb+texture(uSrc,vUV+uTexel*vec2(-1,1)).rgb+texture(uSrc,vUV+uTexel*vec2(1,1)).rgb;
  c+=texture(uSrc,vUV).rgb*4.; o=vec4(c/16.,1.); }`;
const FS_COMP = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUV; out vec4 o;
uniform sampler2D uColor,uAO,uBloom; uniform float uExposure,uBloomStr,uAOOn,uSat,uContrast,uVig,uTime,uWarm,uCloudM,uTone,uSharp,uFXAA; uniform vec2 uSrcTexel;
float lumA(vec3 c){ float l=dot(c*uExposure,vec3(.299,.587,.114)); return l/(1.+l); }   // perceptual luma of the exposed HDR colour
vec3 fxaa(vec2 uv,vec3 cM){ // edge anti-aliasing for motion frames rendered without MSAA
  vec2 t=uSrcTexel;
  float lNW=lumA(texture(uColor,uv+vec2(-t.x,-t.y)).rgb), lNE=lumA(texture(uColor,uv+vec2(t.x,-t.y)).rgb),
        lSW=lumA(texture(uColor,uv+vec2(-t.x,t.y)).rgb), lSE=lumA(texture(uColor,uv+vec2(t.x,t.y)).rgb), lM=lumA(cM);
  float mn=min(lM,min(min(lNW,lNE),min(lSW,lSE))), mx=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
  if(mx-mn<max(.03,mx*.125)) return cM;
  vec2 d=vec2(-((lNW+lNE)-(lSW+lSE)),(lNW+lSW)-(lNE+lSE));
  float rd=max((lNW+lNE+lSW+lSE)*.03125,1./128.), rc=1./(min(abs(d.x),abs(d.y))+rd);
  d=clamp(d*rc,vec2(-8.),vec2(8.))*t;
  vec3 A=.5*(texture(uColor,uv+d*(1./3.-.5)).rgb+texture(uColor,uv+d*(2./3.-.5)).rgb);
  vec3 B=A*.5+.25*(texture(uColor,uv-d*.5).rgb+texture(uColor,uv+d*.5).rgb);
  float lB=lumA(B); return (lB<mn||lB>mx)?A:B; }
uniform vec3 uLift,uGain;
${GLSL_NOISE}
vec3 neutralTM(vec3 c){ // Khronos PBR Neutral: colour-accurate up to the shoulder, soft highlight roll-off
  float x=min(c.r,min(c.g,c.b)); float off=x<.08?x-6.25*x*x:.04; c-=off;
  float pk=max(c.r,max(c.g,c.b)); const float sc=.76; if(pk<sc) return c;
  const float d=1.-sc; float np=1.-d*d/(pk+d-sc); c*=np/pk; float g=1.-1./(.15*(pk-np)+1.); return mix(c,vec3(np),g); }
void main(){
  vec4 cs=texture(uColor,vUV); vec3 c=cs.rgb; if(uFXAA>0.) c=fxaa(vUV,c);
  if(uSharp>0.){ vec3 nb=(texture(uColor,vUV+vec2(uSrcTexel.x,0.)).rgb+texture(uColor,vUV-vec2(uSrcTexel.x,0.)).rgb+texture(uColor,vUV+vec2(0.,uSrcTexel.y)).rgb+texture(uColor,vUV-vec2(0.,uSrcTexel.y)).rgb)*.25;
    c=max(c+clamp(c-nb,-.3*c,.3*c)*uSharp,0.); }   // restores crispness lost to the motion-time upscale
  c*=uExposure;
  float ao=mix(1.,texture(uAO,vUV).r,uAOOn*mix(1.,clamp(cs.a,0.,1.),uCloudM)); c*=ao;
  c+=texture(uBloom,vUV).rgb*uBloomStr;
  c=uTone>0. ? mix(aces(c),clamp(neutralTM(c),0.,1.),uTone) : aces(c);
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,uSat);
  c=c*uGain+uLift*(1.-c);
  c=pow(c,vec3(1./2.2));
  c=mix(c,c*c*(3.-2.*c),uContrast);
  vec2 q=vUV-.5; c*=1.-uVig*dot(q,q)*1.6;
  c+=(h12(vUV*vec2(1733.,977.)+fract(uTime)*91.)-.5)*.006;
  o=vec4(clamp(c,0.,1.),1.);
}`;

/* ---------------- renderer ---------------- */
/* ---------------- shader variants ----------------
   The material shader (FS_MAIN) is one program for every material, inside and out, with and without the texture sets. On Windows,
   Chrome and Edge run WebGL through Direct3D, whose shader compiler took 170 s to build it on an Intel Iris Xe laptop (measured), and
   the engine asked for the result straight away: Chrome's GPU process, which also draws every other tab and the browser's own window,
   waited all that time, so the whole browser froze. The compiler's cost grows much faster than the shader's length (each material
   alone adds 0-4 s to an empty shader; all of them together cost 73 s), so the programs are now built in pieces that each compile fast,
   with exactly the same code (the picture does not change):
   1. Interior/exterior (uInt) and textured/procedural (uTexOn) are fixed for a scene: each program has them as constants.
   2. Exterior-lit geometry is drawn in eight material groups, each with a program that keeps only its own materials' code; the groups
      build in parallel (all of them with the sky: ~30 s on that laptop, against 73 s for the material shader alone), in the order base surfaces → overlays, as the scene's own
      order mostly was. Interiors keep one program (their lighting is the heavy part) with only the materials residences use (40 s
      instead of 65 s), and their geometry keeps its order.
   3. Nothing waits on a compile: with KHR_parallel_shader_compile the programs build on the GPU process's worker threads while the
      page polls COMPLETION_STATUS, two at a time, so the browser stays responsive. A view is shown only once its real programs are ready: the loader
      (and for a residence the fader) covers the wait, never a simplified picture. */
const MAT_GROUPS = [[21], [20], [0], [2, 3, 32, 4, 25, 5], [7, 8, 9, 34, 10, 28, 29, 43, 11, 12, 13],
  [16, 17, 18, 19, 22, 23, 27, 35], [14, 15, 33, 24, 30, 31], [6, 37, 36, 39, 40, 41, 42, 38], [1, 26]];   // terrain · city · walls · stone/wood/water · finishes · details/roads · rail/louvres/foliage · planting/pool · glass
const MAT_GROUP_OF = (() => { const a = new Uint8Array(256).fill(5); MAT_GROUPS.forEach((g, i) => g.forEach(id => { a[id] = i; })); return a; })();
const MAT_INTERIOR = [0, 2, 3, 4, 5, 7, 8, 9, 10, 14, 15, 18, 19, 22, 23, 25, 27, 28, 29, 30, 32, 33, 34];   // every material flats.js and the room builders use
function keepMaterials(s, ids) { // main()'s material chain with only the branches for these ids (the others emptied; a program never draws them)
  if (!ids) return s;
  const m = s.indexOf('void main(){'), a = m < 0 ? -1 : s.indexOf('if(id==1||id==26){', m);
  if (a < 0) { console.warn('shader variants: material chain not found, kept whole'); return s; }
  const keep = new Set(ids); let i = a, p = 0, out = '';
  for (;;) {
    const open = s.indexOf('{', i); if (open < 0) return s;
    let d = 1, j = open + 1; for (; j < s.length && d; j++) { if (s[j] === '{') d++; else if (s[j] === '}') d--; }
    if (d) return s;
    const head = s.slice(i, open), bid = [...head.matchAll(/id==(\d+)/g)].map(x => +x[1]);
    if (!bid.some(x => keep.has(x))) { out += s.slice(p, open + 1); p = j - 1; }
    i = j; const r = /^\s*else\s*/.exec(s.slice(i, i + 40)); if (!r) break; i += r[0].length;
  }
  return out + s.slice(p);
}
function specMainFS(src, interior, tex, ids, v6 = true) {
  const d1 = 'uniform float uFogDen,uInt,', d2 = 'uniform float uTexOn,uMarch;', v = '#version 300 es\n';
  if (!src.startsWith(v) || !src.includes(d1) || !src.includes(d2)) { console.warn('shader variants: FS_MAIN changed shape, built unspecialised'); return src; }
  const s = src.replace(d1, 'uniform float uFogDen,').replace(d2, 'uniform float uMarch;')
    .replace(v, v + '#define uInt ' + (interior ? '1.0' : '0.0') + '\n#define uTexOn ' + (tex ? '1.0' : '0.0')
      + '\n#define INT_PASS ' + (interior ? 1 : 0) + '\n#define V6_PASS ' + (v6 ? 1 : 0) + '\n');
  return keepMaterials(s, ids);
}
function specSkyFS(src, tex, march = false) {
  const d = 'uniform float uTexOn,uMarch;', v = '#version 300 es\n';
  if (!src.startsWith(v) || !src.includes(d)) { console.warn('shader variants: FS_SKY changed shape, built unspecialised'); return src; }
  return src.replace(d, march ? 'uniform float uMarch;' : '')
    .replace(v, v + '#define SKY_BG 1\n#define uTexOn ' + (tex ? '1.0' : '0.0') + '\n' + (march ? '#define SKY_MARCH 1\n' : '#define uMarch 0.0\n'));
}
/* Safer main shader: 10 texture samplers instead of 16 (the most a fragment shader may use on many phones). The maps only
   interiors need (sky visibility, floor contact, mirror, exterior probes / baked GI) share a unit of the same type, so
   exteriors look the same; interiors lose those refinements but still render. */
function safeFS(fs) {
  return fs.replace('uniform sampler2DShadow uSkyV,uOcc2;', '').replace('uniform sampler2D uFAO,uSSAO,uRefl2;', 'uniform sampler2D uSSAO;')
    .replace('uniform samplerCube uEC0,uEC1;', '')
    .replace('#version 300 es\n', '#version 300 es\n#define uSkyV uOcc\n#define uOcc2 uOcc\n#define uFAO uSSAO\n#define uRefl2 uRefl\n#define uEC0 uCube\n#define uEC1 uCube\n');
}
const nextTask = ms => new Promise(r => setTimeout(r, ms));

class Engine {
  constructor(canvas, ctx) {   // ctx: a WebGL2 context created elsewhere with these same attributes (the React Three Fiber canvas)
    this.cv = canvas;
    const gl = ctx || canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false, desynchronized: false });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this._initGLTracker(gl);
    this.hdr = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    this.mobile = matchMedia('(pointer: coarse)').matches || window.innerWidth < 800;
    this.samples = Math.min(this.mobile ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES) || 1);
    this.Q = { post: this.hdr, ssao: true, bloom: true, refl: true, cloudHQ: true, prepass: true, spots: 24, lite: this.mobile, mirror: !this.mobile };
    this.emptyVAO = gl.createVertexArray();
    this.shadowSize = Math.min(this.mobile ? 2048 : 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.occSize = 1024;
    this.sh = this.depthTarget(this.shadowSize, 'shadow'); this.oc = this.depthTarget(this.occSize, 'occluder');
    // v6 interior light transport: bottom-surface occluder map, window-direction visibility map, floor contact bake, room reflection capture
    this.oc2 = this.depthTarget(this.occSize, 'occluderBot'); this.skyD = this.depthTarget(this.occSize, 'skyVisDepth');
    this.v6 = true; this.cubeSize = 0;
    this.aniso = this.mobile ? 4 : 16;
    this.white = this._tagTex(this.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST), 'white1x1');
    gl.bindTexture(gl.TEXTURE_2D, this.white); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    const R = 2200; this.cloudMesh = this.upload(new Float32Array([-R,0,-R, 0,1,0, 1,1,1, 0,0, 0,0,  R,0,-R, 0,1,0, 1,1,1, 0,0, 0,0,  R,0,R, 0,1,0, 1,1,1, 0,0, 0,0,
      -R,0,-R, 0,1,0, 1,1,1, 0,0, 0,0,  R,0,R, 0,1,0, 1,1,1, 0,0, 0,0,  -R,0,R, 0,1,0, 1,1,1, 0,0, 0,0]));
    this.atlas = gl.createTexture(); this._tagTex(this.atlas, 'atlas'); this.skyTex = {}; this.pano = {}; this.texOn = false; this.gA = new Float32Array(24).fill(1); this.gB = new Float32Array(24).fill(1);
    this.tw = 0; this.th = 0;
  }
  _initGLTracker(gl) {
    if (gl.__glTrack) { this._glTrack = gl.__glTrack; return; }
    const T = {
      drawCalls: 0, triangles: 0, lastDraws: 0, lastTris: 0,
      texMap: new Map(), bufMap: new Map(), rbMap: new Map(), fbs: new Set(), vaos: new Set(),
      texBytes: 0, bufBytes: 0, rbBytes: 0,
      curTex: new Map(), curBuf: new Map(), curRB: null,
    };
    const bpp = ifmt => {
      switch (ifmt) {
        case gl.R8: case gl.R8I: case gl.R8UI: return 1;
        case gl.RG8: case gl.RG8I: case gl.RG8UI: case gl.R16F: case gl.DEPTH_COMPONENT16: case gl.RGB565: case gl.RGBA4: case gl.RGB5_A1: return 2;
        case gl.RGB8: case gl.SRGB8: return 4;
        case gl.RGBA8: case gl.SRGB8_ALPHA8: case gl.RGBA8_SNORM: case gl.RGB10_A2: case gl.R11F_G11F_B10F:
        case gl.RG16F: case gl.R32F: case gl.DEPTH_COMPONENT24: case gl.DEPTH_COMPONENT32F: case gl.DEPTH24_STENCIL8: return 4;
        case gl.RGBA16F: case gl.RG32F: case gl.DEPTH32F_STENCIL8: return 8;
        case gl.RGBA32F: return 16;
        case 0x8E8C: case 0x8E8D: // BC7 RGBA / SRGB_ALPHA
        case 0x93B0: case 0x93D0: // ASTC 4x4 RGBA / SRGB8_ALPHA8
        case 0x9278: case 0x9279: // ETC2 RGBA8 / SRGB8_ALPHA8
        case 0x83F2: case 0x83F3: case 0x8C4E: case 0x8C4F: // BC2 / BC3 RGBA / SRGB_ALPHA
        case 0x8DBB: case 0x8DBC: // RGTC2 BC5
          return 1;
        case 0x83F0: case 0x83F1: case 0x8C4C: case 0x8C4D: // BC1 RGB/RGBA/SRGB
        case 0x9274: case 0x9275: // ETC2 RGB8 / SRGB8
        case 0x8D64: // ETC1 RGB8
        case 0x8DB9: case 0x8DBA: // RGTC1 BC4
          return 0.5;
        default: return 4;
      }
    };
    const is4x4Compressed = ifmt => bpp(ifmt) <= 1 && ifmt !== gl.R8 && ifmt !== gl.R8I && ifmt !== gl.R8UI;
    const fmtName = ifmt => {
      const m = {
        [gl.RGBA8]: 'RGBA8', [gl.SRGB8_ALPHA8]: 'SRGB8_ALPHA8', [gl.RGBA16F]: 'RGBA16F', [gl.RGBA32F]: 'RGBA32F', [gl.R8]: 'R8', [gl.RG8]: 'RG8', [gl.RGB8]: 'RGB8', [gl.DEPTH_COMPONENT24]: 'DEPTH24', [gl.DEPTH_COMPONENT32F]: 'DEPTH32F', [gl.DEPTH24_STENCIL8]: 'D24S8', [gl.RGBA]: 'RGBA', [gl.RGB]: 'RGB',
        0x8E8C: 'BC7_RGBA', 0x8E8D: 'BC7_SRGB_A',
        0x93B0: 'ASTC4x4_RGBA', 0x93D0: 'ASTC4x4_SRGB',
        0x9278: 'ETC2_RGBA8', 0x9279: 'ETC2_SRGB8_A8',
        0x9274: 'ETC2_RGB8', 0x9275: 'ETC2_SRGB8',
        0x83F0: 'BC1_RGB', 0x83F1: 'BC1_RGBA', 0x8C4C: 'BC1_SRGB', 0x8C4D: 'BC1_SRGB_A',
        0x83F3: 'BC3_RGBA', 0x8C4F: 'BC3_SRGB_A', 0x8D64: 'ETC1_RGB8',
      };
      return m[ifmt] || ('0x' + (ifmt >>> 0).toString(16));
    };
    const texStorageBytes = (w, h, levels, d, faces, ifmt) => {
      const b = bpp(ifmt), cmp = is4x4Compressed(ifmt), blkBytes = b * 16;
      let sum = 0, cw = w, ch = h;
      for (let i = 0; i < levels; i++) {
        sum += cmp ? (Math.ceil(cw / 4) * Math.ceil(ch / 4) * blkBytes) : (cw * ch * b);
        cw = Math.max(1, cw >> 1); ch = Math.max(1, ch >> 1);
      }
      return Math.round(sum * d * faces);
    };
    const mipMul = (w, h, levels) => {
      if (levels <= 1) return 1;
      let sum = 0, cw = w, ch = h;
      for (let i = 0; i < levels; i++) { sum += cw * ch; cw = Math.max(1, cw >> 1); ch = Math.max(1, ch >> 1); }
      return sum / Math.max(1, w * h);
    };
    const faceMul = target => (target === gl.TEXTURE_CUBE_MAP || (target >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && target <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z)) ? 6 : 1;
    const baseTarget = target => (target >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && target <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z) ? gl.TEXTURE_CUBE_MAP : target;
    const triCount = (mode, count) => mode === gl.TRIANGLES ? (count / 3) | 0 : (mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN) ? Math.max(0, count - 2) : 0;
    const setTexBytes = (rec, bytes) => { T.texBytes += bytes - rec.bytes; rec.bytes = bytes; };

    const orig = {
      createTexture: gl.createTexture.bind(gl),
      deleteTexture: gl.deleteTexture.bind(gl),
      bindTexture: gl.bindTexture.bind(gl),
      texImage2D: gl.texImage2D.bind(gl),
      texStorage2D: gl.texStorage2D.bind(gl),
      texStorage3D: gl.texStorage3D.bind(gl),
      compressedTexImage2D: gl.compressedTexImage2D.bind(gl),
      compressedTexImage3D: gl.compressedTexImage3D.bind(gl),
      generateMipmap: gl.generateMipmap.bind(gl),
      createBuffer: gl.createBuffer.bind(gl),
      deleteBuffer: gl.deleteBuffer.bind(gl),
      bindBuffer: gl.bindBuffer.bind(gl),
      bufferData: gl.bufferData.bind(gl),
      createRenderbuffer: gl.createRenderbuffer.bind(gl),
      deleteRenderbuffer: gl.deleteRenderbuffer.bind(gl),
      bindRenderbuffer: gl.bindRenderbuffer.bind(gl),
      renderbufferStorage: gl.renderbufferStorage.bind(gl),
      renderbufferStorageMultisample: gl.renderbufferStorageMultisample.bind(gl),
      createFramebuffer: gl.createFramebuffer.bind(gl),
      deleteFramebuffer: gl.deleteFramebuffer.bind(gl),
      createVertexArray: gl.createVertexArray.bind(gl),
      deleteVertexArray: gl.deleteVertexArray.bind(gl),
      drawArrays: gl.drawArrays.bind(gl),
      drawArraysInstanced: gl.drawArraysInstanced.bind(gl),
      drawElements: gl.drawElements.bind(gl),
      drawElementsInstanced: gl.drawElementsInstanced.bind(gl),
    };
    gl.createTexture = () => { const t = orig.createTexture(); if (t) T.texMap.set(t, { target: 0, w: 0, h: 0, d: 1, levels: 1, ifmt: 0, fmt: '', bytes: 0, tag: '' }); return t; };
    gl.deleteTexture = t => { if (t && T.texMap.has(t)) { T.texBytes -= T.texMap.get(t).bytes; T.texMap.delete(t); } orig.deleteTexture(t); };
    gl.bindTexture = (target, t) => { T.curTex.set(target, t || null); orig.bindTexture(target, t); };
    gl.texStorage2D = (target, levels, ifmt, w, h) => {
      orig.texStorage2D(target, levels, ifmt, w, h);
      const t = T.curTex.get(baseTarget(target)), rec = t && T.texMap.get(t);
      if (rec) {
        rec.target = baseTarget(target); rec.w = w; rec.h = h; rec.d = 1; rec.levels = levels; rec.ifmt = ifmt; rec.fmt = fmtName(ifmt);
        setTexBytes(rec, texStorageBytes(w, h, levels, 1, faceMul(target), ifmt));
      }
    };
    gl.texStorage3D = (target, levels, ifmt, w, h, d) => {
      orig.texStorage3D(target, levels, ifmt, w, h, d);
      const t = T.curTex.get(target), rec = t && T.texMap.get(t);
      if (rec) {
        rec.target = target; rec.w = w; rec.h = h; rec.d = d; rec.levels = levels; rec.ifmt = ifmt; rec.fmt = fmtName(ifmt);
        setTexBytes(rec, texStorageBytes(w, h, levels, d, 1, ifmt));
      }
    };
    gl.texImage2D = (...a) => {
      orig.texImage2D(...a);
      const [target, level, ifmt] = a;
      if (level !== 0) return;
      const bt = baseTarget(target), t = T.curTex.get(bt), rec = t && T.texMap.get(t);
      if (!rec) return;
      let w = 0, h = 0;
      if (a.length >= 9) { w = a[3]; h = a[4]; }
      else if (a[5]) { w = a[5].videoWidth || a[5].naturalWidth || a[5].width || 0; h = a[5].videoHeight || a[5].naturalHeight || a[5].height || 0; }
      rec.target = bt; rec.w = w; rec.h = h; rec.d = 1; rec.ifmt = ifmt; rec.fmt = fmtName(ifmt);
      if (w && h) setTexBytes(rec, Math.round(w * h * faceMul(target) * mipMul(w, h, rec.levels || 1) * bpp(ifmt)));
    };
    gl.compressedTexImage2D = (...a) => {
      orig.compressedTexImage2D(...a);
      const [target, level, ifmt, w, h] = a;
      const bt = baseTarget(target), t = T.curTex.get(bt), rec = t && T.texMap.get(t);
      if (rec) {
        rec.target = bt; if (level === 0) { rec.w = w; rec.h = h; rec.d = 1; rec.ifmt = ifmt; rec.fmt = fmtName(ifmt); rec._cmpBytes = 0; }
        const data = a.length >= 7 ? a[6] : null;
        rec._cmpBytes = (rec._cmpBytes || 0) + (data && data.byteLength ? data.byteLength : 0);
        setTexBytes(rec, rec._cmpBytes);
      }
    };
    gl.compressedTexImage3D = (...a) => {
      orig.compressedTexImage3D(...a);
      const [target, level, ifmt, w, h, d] = a;
      const t = T.curTex.get(target), rec = t && T.texMap.get(t);
      if (rec) {
        rec.target = target; if (level === 0) { rec.w = w; rec.h = h; rec.d = d; rec.ifmt = ifmt; rec.fmt = fmtName(ifmt); rec._cmpBytes = 0; }
        const data = a.length >= 8 ? a[7] : null;
        rec._cmpBytes = (rec._cmpBytes || 0) + (data && data.byteLength ? data.byteLength : 0);
        setTexBytes(rec, rec._cmpBytes);
      }
    };
    gl.generateMipmap = target => {
      orig.generateMipmap(target);
      const t = T.curTex.get(target), rec = t && T.texMap.get(t);
      if (rec && rec.w && rec.h && !rec._cmpBytes) {
        const lv = Math.floor(Math.log2(Math.max(rec.w, rec.h))) + 1;
        rec.levels = lv;
        setTexBytes(rec, Math.round(rec.w * rec.h * rec.d * faceMul(target) * mipMul(rec.w, rec.h, lv) * bpp(rec.ifmt)));
      }
    };
    gl.createBuffer = () => { const b = orig.createBuffer(); if (b) T.bufMap.set(b, 0); return b; };
    gl.deleteBuffer = b => { if (b && T.bufMap.has(b)) { T.bufBytes -= T.bufMap.get(b); T.bufMap.delete(b); } orig.deleteBuffer(b); };
    gl.bindBuffer = (target, b) => { T.curBuf.set(target, b || null); orig.bindBuffer(target, b); };
    gl.bufferData = (target, src, usage, ...rest) => {
      orig.bufferData(target, src, usage, ...rest);
      const b = T.curBuf.get(target);
      if (b && T.bufMap.has(b)) {
        const bytes = typeof src === 'number' ? src : (src && src.byteLength) ? src.byteLength : 0;
        T.bufBytes += bytes - T.bufMap.get(b); T.bufMap.set(b, bytes);
      }
    };
    gl.createRenderbuffer = () => { const r = orig.createRenderbuffer(); if (r) T.rbMap.set(r, 0); return r; };
    gl.deleteRenderbuffer = r => { if (r && T.rbMap.has(r)) { T.rbBytes -= T.rbMap.get(r); T.rbMap.delete(r); } orig.deleteRenderbuffer(r); };
    gl.bindRenderbuffer = (target, r) => { T.curRB = r || null; orig.bindRenderbuffer(target, r); };
    gl.renderbufferStorage = (target, ifmt, w, h) => {
      orig.renderbufferStorage(target, ifmt, w, h);
      const r = T.curRB;
      if (r && T.rbMap.has(r)) { const bytes = w * h * bpp(ifmt); T.rbBytes += bytes - T.rbMap.get(r); T.rbMap.set(r, bytes); }
    };
    gl.renderbufferStorageMultisample = (target, samples, ifmt, w, h) => {
      orig.renderbufferStorageMultisample(target, samples, ifmt, w, h);
      const r = T.curRB;
      if (r && T.rbMap.has(r)) { const bytes = w * h * Math.max(1, samples) * bpp(ifmt); T.rbBytes += bytes - T.rbMap.get(r); T.rbMap.set(r, bytes); }
    };
    gl.createFramebuffer = () => { const f = orig.createFramebuffer(); if (f) T.fbs.add(f); return f; };
    gl.deleteFramebuffer = f => { if (f) T.fbs.delete(f); orig.deleteFramebuffer(f); };
    gl.createVertexArray = () => { const v = orig.createVertexArray(); if (v) T.vaos.add(v); return v; };
    gl.deleteVertexArray = v => { if (v) T.vaos.delete(v); orig.deleteVertexArray(v); };
    gl.drawArrays = (mode, first, count) => { T.drawCalls++; T.triangles += triCount(mode, count); orig.drawArrays(mode, first, count); };
    gl.drawArraysInstanced = (mode, first, count, inst) => { T.drawCalls++; T.triangles += triCount(mode, count) * inst; orig.drawArraysInstanced(mode, first, count, inst); };
    gl.drawElements = (mode, count, type, off) => { T.drawCalls++; T.triangles += triCount(mode, count); orig.drawElements(mode, count, type, off); };
    gl.drawElementsInstanced = (mode, count, type, off, inst) => { T.drawCalls++; T.triangles += triCount(mode, count) * inst; orig.drawElementsInstanced(mode, count, type, off, inst); };
    gl.__glTrack = T;
    this._glTrack = T;
  }
  _tagTex(t, tag) { const rec = t && this._glTrack && this._glTrack.texMap.get(t); if (rec) rec.tag = tag; return t; }
  _beginDrawStats() { if (this._glTrack) { this._glTrack.drawCalls = 0; this._glTrack.triangles = 0; } }
  _endDrawStats() { if (this._glTrack) { this._glTrack.lastDraws = this._glTrack.drawCalls; this._glTrack.lastTris = this._glTrack.triangles; } }
  gpuStats() {
    const T = this._glTrack; if (!T) return null;
    return {
      drawCalls: T.lastDraws, triangles: T.lastTris,
      texMB: T.texBytes / 1048576, bufMB: T.bufBytes / 1048576, rbMB: T.rbBytes / 1048576,
      totalMB: (T.texBytes + T.bufBytes + T.rbBytes) / 1048576,
      texCount: T.texMap.size, bufCount: T.bufMap.size, rbCount: T.rbMap.size, fbCount: T.fbs.size, vaoCount: T.vaos.size,
    };
  }
  gpuInventory() {
    const T = this._glTrack; if (!T) return [];
    const tName = tg => tg === this.gl.TEXTURE_2D_ARRAY ? '2D_ARRAY' : tg === this.gl.TEXTURE_CUBE_MAP ? 'CUBE' : '2D';
    const out = [];
    for (const [tex, r] of T.texMap.entries()) {
      out.push({ tag: r.tag || 'untagged', target: tName(r.target), w: r.w, h: r.h, d: r.d, levels: r.levels, format: r.fmt, gpuMB: +(r.bytes / 1048576).toFixed(3), bytes: r.bytes });
    }
    return out.sort((a, b) => b.bytes - a.bytes);
  }
  async initShaders(yieldTick, onP) {
    const gl = this.gl;
    const yieldUI = (ms = 10) => new Promise(r => setTimeout(r, ms));

    // the material and sky programs are built as variants (see "shader variants"); everything else is small
    this.par = gl.getExtension('KHR_parallel_shader_compile'); this.vars = {}; this.bgQ = []; this.nowQ = []; this.nowActive = 0; this.t0 = performance.now();
    this.mono = /[?&]shaders=mono/.test(location.search);   // comparison aid: one program with every material, geometry in its built order (as before the groups)
    const specs = [
      { key: 'pShadow', vs: VS_SHADOW, fs: FS_SHADOW },
      { key: 'pCloud', vs: VS_CLOUD, fs: FS_CLOUD }
    ];
    if (this.hdr) {
      specs.push(
        { key: 'pAO', vs: VS_FS, fs: FS_AO },
        { key: 'pAOB', vs: VS_FS, fs: FS_AOBLUR },
        { key: 'pPre', vs: VS_FS, fs: FS_PRE },
        { key: 'pDown', vs: VS_FS, fs: FS_DOWN },
        { key: 'pUp', vs: VS_FS, fs: FS_UP },
        { key: 'pComp', vs: VS_FS, fs: FS_COMP },
        { key: 'pCopy', vs: VS_FS, fs: FS_COPY },
        { key: 'pTAA', vs: VS_FS, fs: FS_TAA }
      );
    }

    // start everything at once (the driver builds them in parallel), then collect each as it completes: no call here waits on a compile
    const started = specs.map(s => [s.key, this.progStart(s.vs, s.fs)]);
    for (let i = 0; i < started.length; i++) {
      const [key, r] = started[i];
      while (!this.progReady(r)) { if (gl.isContextLost()) throw new Error('WebGL context lost'); await yieldUI(16); }
      this[key] = this.progFinish(r);
      if (onP) onP(0.03 + 0.04 * ((i + 1) / started.length), 'Preparing 3D engine…');
    }

    if (onP) onP(0.11);
    await yieldUI(10);

    this.mergeFB = gl.createFramebuffer();
    this.fao = this._tagTex(this.tex(512, 512, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), 'floorAO');
    this.faoFB = this.fbo(this.fao);
    if (this.hdr) {
      this.cubeFB = gl.createFramebuffer();
      this.setCubeSize((matchMedia('(pointer: coarse)').matches || window.innerWidth < 800) ? 256 : 384);
    } else {
      this.cube = this._tagTex(gl.createTexture(), 'roomCube');
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.cube);
      gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.RGBA8, 1, 1);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
    }
    if (onP) onP(0.12);
    await yieldUI(20);
  }
  /* ---------- programs: started, polled, then collected (see "shader variants") ---------- */
  progStart(vs, fs) {
    const gl = this.gl, p = gl.createProgram(), sh = [];
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); sh.push(x); }
    gl.linkProgram(p); return { p, sh };
  }
  // without KHR_parallel_shader_compile the first status query waits for the build, as WebGL always did (there, drivers build quickly)
  progReady(r) { return !this.par || !!this.gl.getProgramParameter(r.p, this.par.COMPLETION_STATUS_KHR); }
  async progAsync(vs, fs) {
    const r = this.progStart(vs, fs);
    while (!this.progReady(r)) { if (this.gl.isContextLost()) throw new Error('WebGL context lost'); await nextTask(30); }
    return this.progFinish(r);
  }
  prog(vs, fs) { return this.progFinish(this.progStart(vs, fs)); }   // small programs built on demand (a few milliseconds)
  progFinish({ p, sh }) {
    const gl = this.gl;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = sh.map(x => gl.getShaderInfoLog(x) || '').join('\n') + '\n' + (gl.getProgramInfoLog(p) || '');
      sh.forEach(x => gl.deleteShader(x)); gl.deleteProgram(p); console.error(log); throw new Error('Shader: ' + log);
    }
    sh.forEach(x => { gl.detachShader(p, x); gl.deleteShader(x); });
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const nm = info.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, info.name); }
    if (u.uModel) { gl.useProgram(p); gl.uniformMatrix4fv(u.uModel, false, I4); }   // placed meshes (the residences standing in the tower) set their own
    return { p, u };
  }
  /* Device self-test: some GPU drivers (seen on iPhone Safari, WebGL over Metal) link the main shader without an error but then
     draw nothing with it, leaving only the sky. This renders the exterior from a fixed camera into a small off-screen target and
     returns the share of pixels the geometry covered (0 = the main pass is not drawing on this device). */
  selfTest(scene, env) {
    const gl = this.gl, N = 48; gl.getError();
    if (!this._st) { const t = this.tex(N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST), d = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, N, N); this._st = { t, f: this.fbo(t, null, d) }; }
    const eye = [150, 115, 235], vp = M4.mul(M4.persp(55 * Math.PI / 180, 1, .5, 4000), M4.lookAt(eye, [0, 55, 0], [0, 1, 0]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._st.f); gl.viewport(0, 0, N, N);
    gl.colorMask(true, true, true, true); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    this.drawScene(scene, vp, eye, env, { hdr: false, clipY: 25, refl: false, trans: false, clouds: false }, N, N);   // only what stands above 25 m (the towers): terrain alone must not pass
    gl.bindVertexArray(null);
    const px = new Uint8Array(N * N * 4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let hit = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] || px[i] || px[i + 1] || px[i + 2]) hit++;
    const err = gl.getError(); if (err) console.warn('3D self-test: GL error', err);
    return hit / (N * N);
  }
  /* ---------- material and sky programs (see "shader variants") ----------
     key: 'm' + e|i (exterior / interior lighting) + 1|0 (texture sets / procedural) + ':' + material set (0-7 = MAT_GROUPS[n],
     'int' = MAT_INTERIOR, 'all' = every material); 's1' / 's0' for the sky. */
  variantSrc(k) {
    const tex = k[0] === 's' ? k[1] === '1' : k[2] === '1';
    if (k[0] === 's') return [VS_FS, specSkyFS(FS_SKY, tex, k[2] === 'm')];
    const [head, set] = k.split(':'), ids = set === 'all' ? null : set === 'int' ? MAT_INTERIOR : MAT_GROUPS[+set];
    const v6 = head[3] !== 'L' && this.hdr && this.v6;
    const fs = specMainFS(FS_MAIN, k[1] === 'i', tex, ids, v6); return [VS_MAIN, this.safe ? safeFS(fs) : fs];
  }
  /** the material programs a scene is drawn with, in drawing order */
  mainKeys(scene, tex) {
    const t = tex ? '1' : '0';
    if (this.mono) return ['m' + (scene && scene.interior ? 'i' : 'e') + t + ':all'];
    if (scene && scene.interior) {   // one program; only the materials residences use, unless this scene has others
      const ok = [scene.opaque, scene.trans].every(g => !g || !g.mats || g.mats.every(id => MAT_INTERIOR.includes(id)));
      const leg = !(this.hdr && this.v6) ? 'L' : '';
      return ['mi' + t + leg + ':' + (ok ? 'int' : 'all')];
    }
    return MAT_GROUPS.map((_, i) => 'me' + t + ':' + i);
  }
  skyKey(tex, march = false) { return 's' + (tex ? '1' : '0') + (march ? 'm' : ''); }
  /** the program for key k once it is built; starts building it (now, or in the background queue) and returns null meanwhile */
  variant(k, now = true) {
    let v = this.vars[k];
    if (!v) { v = this.vars[k] = { prog: null, failed: false, started: false, done: false }; if (now) this.startNow(k, v); else { this.bgQ.push(k); this.pumpBg(); } }
    else if (now && !v.started && !v.failed && !v.queued) { this.bgQ = this.bgQ.filter(x => x !== k); this.startNow(k, v); }   // needed now: out of the background queue
    return v.prog;
  }
  /* At most two programs build at a time: part of each build runs on Chrome's GPU process itself, and nine started together held it
     (and with it every tab and the browser window) for 16.7 s; two at a time it never stops for more than about half a second,
     and the whole set is done no later. */
  startNow(k, v) { v.queued = true; this.nowQ.push(k); this.pumpNow(); }
  pumpNow() {
    while (this.nowActive < 4 && this.nowQ.length) {
      const k = this.nowQ.shift(), v = this.vars[k]; if (!v || v.started || v.failed) continue;
      this.nowActive++; this.compileVariant(k, v).finally(() => { this.nowActive--; this.pumpNow(); });
    }
  }
  ready(keys) { let all = true; for (const k of keys) if (!this.variant(k)) all = false; return all; }
  /** resolves when every program in keys is built (onP: fraction done); throws if one cannot be built even in its lighter form */
  async whenReady(keys, onP) {
    for (;;) {
      if (this.ready(keys)) return;
      const bad = keys.find(k => this.vars[k] && this.vars[k].failed); if (bad) throw new Error('shader ' + bad + ' unavailable');
      if (this.gl.isContextLost()) throw new Error('WebGL context lost');
      if (onP) onP(keys.filter(k => this.vars[k] && this.vars[k].prog).length / keys.length);
      await nextTask(50);
    }
  }
  // background builds (a residence's programs while the exterior is shown) go one at a time and never compete with a build needed now
  async pumpBg() {
    if (this.bgBusy) return; this.bgBusy = true;
    const busy = () => this.nowQ.length > 0 || Object.keys(this.vars).some(k => this.vars[k].started && !this.vars[k].done && !this.vars[k].bg);
    try { while (this.bgQ.length) {
      while (busy()) await nextTask(100);
      const k = this.bgQ.shift(), v = this.vars[k]; if (v && !v.started && !v.failed) { v.bg = true; await this.compileVariant(k, v); } } }
    finally { this.bgBusy = false; }
  }
  async compileVariant(k, v) {
    v.started = true; const t = performance.now(), [vs, fs] = this.variantSrc(k); let prog;
    try { prog = await this.progAsync(vs, fs); }
    catch (e) {
      v.done = true;
      if (this.vars[k] !== v) return;
      if (k[0] === 'm' && !this.safe) {   // most often too many texture samplers for this GPU: every material program again in the lighter form
        console.warn('shader ' + k + ' unavailable, switching to the lighter shader', e); this.dropMain(); this.safe = true; return; }
      v.failed = true; console.warn('shader ' + k + ' unavailable', e); return;
    }
    v.done = true;
    if (this.vars[k] !== v) { this.gl.deleteProgram(prog.p); return; }   // dropped meanwhile (the lighter shader was swapped in)
    v.prog = prog; console.log('shader ' + k + ' ready in ' + Math.round(performance.now() - t) + ' ms');
    this.gen = (this.gen || 0) + 1; this._prepStale = true;   // what was waiting for it is drawn (and its reflections captured) now
    if (this.onUpgrade) this.onUpgrade(k);
  }
  dropMain() { for (const k in this.vars) if (k[0] === 'm') { const v = this.vars[k]; if (v.prog) this.gl.deleteProgram(v.prog.p); delete this.vars[k]; }
    this.bgQ = this.bgQ.filter(k => k[0] !== 'm'); this.nowQ = this.nowQ.filter(k => k[0] !== 'm'); this._prepKey = null; }
  async safeMain() { // the lighter shader (safeFS) for every material program; resolves once the exterior's are ready again
    this.dropMain(); this.safe = true;
    await this.whenReady(this.mainKeys(null, this.texOn));
    this._prepKey = null; this.gen = (this.gen || 0) + 1;
  }
  tex(w, h, ifmt, fmt, type, filter) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  fbo(color, depth, depthRB) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    if (depthRB) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRB);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; }
  setMobile(on) { this.mobile = !!on; }
  ensure(W, H, samples = this.samples) { // render-target sets are cached per (size, MSAA) so motion/still switching never reallocates
    const key = W + 'x' + H + 'x' + samples; if (this._curKey === key) return;
    const gl = this.gl; this._sets = this._sets || new Map(); let set = this._sets.get(key);
    if (set) { this._sets.delete(key); this._sets.set(key, set); }
    else { set = this.makeSet(W, H, samples); this._sets.set(key, set);
      const maxSets = this.mobile ? 1 : 4;
      while (this._sets.size > maxSets) { const k0 = this._sets.keys().next().value; const s0 = this._sets.get(k0); this._sets.delete(k0);
        s0.res.forEach(o => o.t === 'tex' ? gl.deleteTexture(o.o) : o.t === 'fb' ? gl.deleteFramebuffer(o.o) : gl.deleteRenderbuffer(o.o)); } }
    Object.assign(this, set.refs); this.tw = W; this.th = H; this._curKey = key;
  }
  makeSet(W, H, samples) {
    const gl = this.gl, res = [], r = { direct: false }; const keep = (t, o) => (res.push({ t, o }), o);
    const cf = this.hdr ? gl.RGBA16F : gl.RGBA8;
    const rb = (fmt) => { const b = keep('rb', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      if (samples > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, W, H); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, W, H); return b; };
    if (!this.hdr || samples > 1) {
      r.msC = rb(cf); r.msD = rb(gl.DEPTH_COMPONENT24);
      r.msFB = keep('fb', gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, r.msFB);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r.msC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r.msD);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    if (!this.hdr) return { refs: r, res };
    const HF = gl.HALF_FLOAT;
    r.colTex = keep('tex', this._tagTex(this.tex(W, H, gl.RGBA16F, gl.RGBA, HF, gl.LINEAR), `rt:col:${W}x${H}`));
    r.depTex = keep('tex', this._tagTex(this.tex(W, H, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST), `rt:dep:${W}x${H}`));
    r.rsFB = keep('fb', this.fbo(r.colTex, r.depTex));
    if (samples <= 1) { r.msFB = r.rsFB; r.direct = true; }   // no MSAA: draw straight into the resolve targets (no copy pass)
    r.clFB = keep('fb', this.fbo(r.colTex));
    const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1);
    const aoFmt = this.mobile ? [gl.RGBA8, gl.UNSIGNED_BYTE] : [gl.RGBA16F, HF];
    r.aoTex = [0, 1].map(i => keep('tex', this._tagTex(this.tex(hw, hh, aoFmt[0], gl.RGBA, aoFmt[1], gl.LINEAR), `rt:ao${i}:${hw}x${hh}`)));
    r.aoFB = r.aoTex.map(t => keep('fb', this.fbo(t)));
    r.bl = []; for (let i = 0; i < 6; i++) { const w = Math.max(1, W >> (i + 1)), h = Math.max(1, H >> (i + 1)); const t = keep('tex', this._tagTex(this.tex(w, h, gl.RGBA16F, gl.RGBA, HF, gl.LINEAR), `rt:bloom${i}:${w}x${h}`)); r.bl.push({ t, f: keep('fb', this.fbo(t)), w, h }); }
    r.rfW = hw; r.rfH = hh;
    if (!this.mobile) {
      r.rfTex = keep('tex', this._tagTex(this.tex(hw, hh, gl.RGBA16F, gl.RGBA, HF, gl.LINEAR), `rt:floorRefl:${hw}x${hh}`));
      const rd = keep('rb', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, hw, hh);
      r.rfFB = keep('fb', this.fbo(r.rfTex, null, rd));
      r.rf2Tex = keep('tex', this._tagTex(this.tex(hw, hh, gl.RGBA16F, gl.RGBA, HF, gl.LINEAR), `rt:mirrorRefl:${hw}x${hh}`));
      const rd2 = keep('rb', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, rd2); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, hw, hh);
      r.rf2FB = keep('fb', this.fbo(r.rf2Tex, null, rd2));
    } else {
      // keep null refs on mobile sets so Object.assign(this, set.refs) clears evicted/deleted handles after resize/dynDpr eviction
      r.rfTex = null; r.rfFB = null; r.rf2Tex = null; r.rf2FB = null;
    }
    return { refs: r, res };
  }
  panoTexture(img) { // a rendered stop's panorama: mipmapped, wrapping around in longitude
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this._tagTex(t, 'panoStop');
    return t; }
  dropTexture(t) { if (t) this.gl.deleteTexture(t); }
  giTexture(img) { // baked light probes: the 512² atlas in the +X face of a cube map (the room shader's free cube slot)
    const gl = this.gl, t = this._tagTex(gl.createTexture(), 'giCube'); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (let f = 0; f < 6; f++) { if (f === 0) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      else gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, v);
    return t; }
  renderPano(cam, tex, M3) { // the rendered panorama for this camera, straight onto the canvas (no post: it is a finished image)
    this._beginDrawStats();
    const gl = this.gl, cv = this.cv, W = cv.width, H = cv.height; this.stillLast = null;
    const proj = M4.persp(cam.fov * Math.PI / 180, W / H, cam.near, cam.far);
    if (cam.shiftTan) proj[9] = proj[5] * cam.shiftTan; if (cam.offX) proj[8] -= cam.offX; if (cam.offY) proj[9] -= cam.offY;
    const view = M4.lookAt(cam.eye, cam.target, [0, 1, 0]); this.vp = M4.mul(proj, view);
    if (!this.pPano) this.pPano = this.prog(VS_FS, FS_PANO);
    const p = this.pPano; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false);
    gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uInvVP, false, M4.inv(this.vp)); gl.uniform3fv(p.u.uCam, cam.eye); gl.uniformMatrix3fv(p.u.uM, false, M3); gl.uniform1f(p.u.uSharp, .9);
    this.bindT(0, tex, p.u.uPano); gl.bindVertexArray(this.emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    this._endDrawStats();
    this.panoLast = { cam: { eye: cam.eye.slice(), target: cam.target.slice(), fov: cam.fov, near: cam.near, far: cam.far, shiftTan: cam.shiftTan, offX: cam.offX, offY: cam.offY }, tex, M3 }; }
  renderStill(cam, tex, svp, amt, feather) { // lay a rendered still over the frame just drawn (same camera maths as render())
    const gl = this.gl, cv = this.cv, W = cv.width, H = cv.height;
    const proj = M4.persp(cam.fov * Math.PI / 180, W / H, cam.near, cam.far);
    if (cam.shiftTan) proj[9] = proj[5] * cam.shiftTan; if (cam.offX) proj[8] -= cam.offX; if (cam.offY) proj[9] -= cam.offY;
    const vp = M4.mul(proj, M4.lookAt(cam.eye, cam.target, [0, 1, 0]));
    if (!this.pStill) this.pStill = this.prog(VS_FS, FS_STILL);
    const p = this.pStill; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uInvVP, false, M4.inv(vp)); gl.uniformMatrix4fv(p.u.uSVP, false, svp); gl.uniform3fv(p.u.uCam, cam.eye); gl.uniform1f(p.u.uAmt, amt); gl.uniform1f(p.u.uFeather, feather || .012);
    this.bindT(0, tex, p.u.uImg); gl.bindVertexArray(this.emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    this.stillLast = { cam: { eye: cam.eye.slice(), target: cam.target.slice(), fov: cam.fov, near: cam.near, far: cam.far, shiftTan: cam.shiftTan, offX: cam.offX, offY: cam.offY }, tex, svp, amt, feather }; }
  stillTexture(img) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  present() { // redraw the finished still onto the canvas within the current task (the drawing buffer is not preserved), e.g. for a snapshot
    if (this.panoLast) { const q = this.panoLast, h = this.stillLast; this.renderPano(q.cam, q.tex, q.M3); if (h) this.renderStill(h.cam, h.tex, h.svp, h.amt, h.feather); return true; }
    const gl = this.gl, cv = this.cv; if (!this.accValid || !this.accTex || this.accW !== cv.width || this.accH !== cv.height) return false;
    const c = this.pCopy; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); this.fs(c, null, this.accW, this.accH); this.bindT(0, this.accTex, c.u.uSrc);
    gl.uniform1f(c.u.uAmt, this.accAmt || 0); gl.uniform2f(c.u.uTx, 1 / this.accW, 1 / this.accH); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    if (this.stillLast) { const q = this.stillLast; this.renderStill(q.cam, q.tex, q.svp, q.amt, q.feather); }
    return true; }
  ensureAcc(W, H) { // canvas-size targets for progressive refinement (still frames are averaged over sub-pixel jitters)
    if (this.accW === W && this.accH === H) return; const gl = this.gl; this.accKept = false;
    (this._accRes || []).forEach(o => o.t === 'tex' ? gl.deleteTexture(o.o) : gl.deleteFramebuffer(o.o));
    const res = this._accRes = [], keep = (t, o) => (res.push({ t, o }), o);
    const fmt = (this.hdr && !this.mobile) ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE];
    this.ldrTex = keep('tex', this._tagTex(this.tex(W, H, fmt[0], gl.RGBA, fmt[1], gl.NEAREST), `acc:ldr:${W}x${H}`)); this.ldrFB = keep('fb', this.fbo(this.ldrTex));
    this.accTex = keep('tex', this._tagTex(this.tex(W, H, fmt[0], gl.RGBA, fmt[1], gl.LINEAR), `acc:buf:${W}x${H}`)); this.accFB = keep('fb', this.fbo(this.accTex));
    this.taaTex = keep('tex', this._tagTex(this.tex(W, H, fmt[0], gl.RGBA, fmt[1], gl.LINEAR), `acc:taa:${W}x${H}`)); this.taaFB = keep('fb', this.fbo(this.taaTex));   // temporal anti-aliasing of motion frames swaps with accTex
    this.accW = W; this.accH = H; this.taaVP = null;
  }
  depthTarget(size, tag = 'depth') {
    const gl = this.gl; const tex = this._tagTex(gl.createTexture(), tag); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, size };
  }
  upload(f32) {
    const gl = this.gl; const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
    /* iPhone Safari (WebGL over Metal) drew only the first ~260k vertices of a large non-indexed buffer: the terrain appeared, the
       towers (built later in the same buffer) never did. The buffer is therefore read through several vertex arrays, each starting
       at its own byte offset and spanning at most SEG vertices, so no single draw ever addresses a vertex index above 65534. */
    const S = 13 * 4, count = f32.length / 13, segs = [];
    for (let first = 0; first < count || !segs.length; first += SEG) {
      const v = first ? gl.createVertexArray() : vao; gl.bindVertexArray(v);
      for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36], [4, 2, 44]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, S, first * S + o); }
      segs.push({ vao: v, first, count: Math.min(SEG, count - first) }); }
    gl.bindVertexArray(null);
    const mats = new Set(); for (let i = 9; i < f32.length; i += 13) mats.add(Math.round(f32[i]));   // which material programs it needs
    return { vao, buf, count, segs, mats: [...mats] };
  }
  /* exterior-lit geometry: triangles regrouped by material group and 45 m floor cells for frustum culling (each group keeps MAT_GROUPS order) */
  uploadGrouped(f32, cell = 45) {
    if (this.mono) return this.uploadChunked(f32, cell);
    const nT = (f32.length / 39) | 0, NG = MAT_GROUPS.length, cnt = new Array(NG).fill(0), gt = new Uint8Array(nT);
    for (let t = 0; t < nT; t++) { const g = MAT_GROUP_OF[Math.round(f32[t * 39 + 9]) & 255]; gt[t] = g; cnt[g]++; }
    const start = []; let acc = 0; for (let g = 0; g < NG; g++) { start.push(acc); acc += cnt[g]; }
    const tmp = new Float32Array(nT * 39), fill = start.slice();
    for (let t = 0; t < nT; t++) { const g = gt[t]; tmp.set(f32.subarray(t * 39, t * 39 + 39), fill[g] * 39); fill[g]++; }
    const out = new Float32Array(nT * 39);
    const groups = start.map((s0, g) => {
      const c = cnt[g]; if (!c) return { first: s0 * 3, count: 0, chunks: null };
      if (c < 48) { out.set(tmp.subarray(s0 * 39, (s0 + c) * 39), s0 * 39);
        const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        for (let t = 0; t < c; t++) { const o = (s0 + t) * 39, imp = Math.round(tmp[o + 9]) === MAT.IMP;
          for (let v = 0; v < 3; v++) { const q = o + v * 13; for (let a = 0; a < 3; a++) { const p = tmp[q + a]; if (p < mn[a]) mn[a] = p; if (p > mx[a]) mx[a] = p; } }
          if (imp) { mn[0] -= 14; mn[2] -= 14; mx[0] += 14; mx[1] += 24; mx[2] += 14; } }
        return { first: s0 * 3, count: c * 3, chunks: [{ first: s0 * 3, count: c * 3, min: mn, max: mx }] }; }
      let x0 = 1e9, z0 = 1e9;
      for (let t = 0; t < c; t++) { const o = (s0 + t) * 39; x0 = Math.min(x0, tmp[o], tmp[o + 13], tmp[o + 26]); z0 = Math.min(z0, tmp[o + 2], tmp[o + 15], tmp[o + 28]); }
      const ckey = new Int32Array(c), ccnt = new Map();
      for (let t = 0; t < c; t++) { const o = (s0 + t) * 39;
        const cx = Math.floor(((tmp[o] + tmp[o + 13] + tmp[o + 26]) / 3 - x0) / cell), cz = Math.floor(((tmp[o + 2] + tmp[o + 15] + tmp[o + 28]) / 3 - z0) / cell);
        const k = cz * 4096 + cx; ckey[t] = k; ccnt.set(k, (ccnt.get(k) || 0) + 1); }
      const keys = [...ccnt.keys()].sort((a, b) => a - b), cstart = new Map(); let ca = s0;
      const chunks = keys.map(k => { const ch = { first: ca * 3, count: ccnt.get(k) * 3, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; cstart.set(k, ca); ca += ccnt.get(k); return ch; });
      const ci = new Map(keys.map((k, i) => [k, i])), cfill = new Map(cstart);
      for (let t = 0; t < c; t++) { const k = ckey[t], d = cfill.get(k); cfill.set(k, d + 1); const o = (s0 + t) * 39;
        out.set(tmp.subarray(o, o + 39), d * 39);
        const ch = chunks[ci.get(k)], imp = Math.round(tmp[o + 9]) === MAT.IMP;
        for (let v = 0; v < 3; v++) { const q = o + v * 13; for (let a = 0; a < 3; a++) { const p = tmp[q + a]; if (p < ch.min[a]) ch.min[a] = p; if (p > ch.max[a]) ch.max[a] = p; } }
        if (imp) { ch.min[0] -= 14; ch.min[2] -= 14; ch.max[0] += 14; ch.max[1] += 24; ch.max[2] += 14; } }
      return { first: s0 * 3, count: c * 3, chunks };
    });
    const geo = this.upload(out); geo.groups = groups; return geo;
  }
  drawRange(g, first, count) { // vertices [first, first + count) of a geometry, split across its vertex-array segments
    const gl = this.gl, end = first + count;
    if (!g.segs) { gl.bindVertexArray(g.vao); gl.drawArrays(gl.TRIANGLES, first, count); return; }
    for (const s of g.segs) { const a = Math.max(first, s.first), b = Math.min(end, s.first + s.count); if (b <= a) continue;
      gl.bindVertexArray(s.vao); gl.drawArrays(gl.TRIANGLES, a - s.first, b - a); } }
  /* frustum culling + per-room culling + material merge per room: triangles sorted by (primaryRoom, cellXZ, matId) */
  uploadRoomMerged(f32, roomBoxes, cell = 3) {
    if (!roomBoxes || !roomBoxes.length) return this.uploadChunked(f32, cell);
    const nT = (f32.length / 39) | 0, nr = roomBoxes.length, pad = .28;
    const tLo = new Int32Array(nT), tHi = new Int32Array(nT), tPr = new Uint8Array(nT);
    const ex = roomBoxes.map(b => [b[0][0] - pad, b[0][1] - .25, b[0][2] - pad, b[1][0] + pad, b[1][1] + .45, b[1][2] + pad, (b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2]);
    let x0 = 1e9, z0 = 1e9;
    for (let t = 0; t < nT; t++) {
      const o = t * 39;
      const mn0 = Math.min(f32[o], f32[o + 13], f32[o + 26]), mx0 = Math.max(f32[o], f32[o + 13], f32[o + 26]);
      const mn1 = Math.min(f32[o + 1], f32[o + 14], f32[o + 27]), mx1 = Math.max(f32[o + 1], f32[o + 14], f32[o + 27]);
      const mn2 = Math.min(f32[o + 2], f32[o + 15], f32[o + 28]), mx2 = Math.max(f32[o + 2], f32[o + 15], f32[o + 28]);
      if (mn0 < x0) x0 = mn0; if (mn2 < z0) z0 = mn2;
      let lo = 0, hi = 0, pr = 255;
      for (let i = 0; i < nr; i++) { const b = ex[i];
        if (mx0 >= b[0] && mn0 <= b[3] && mx1 >= b[1] && mn1 <= b[4] && mx2 >= b[2] && mn2 <= b[5]) {
          if (i < 32) lo |= (1 << i); else hi |= (1 << (i - 32));
          if (pr === 255) pr = i; } }
      if (pr === 255) { const cx = (mn0 + mx0) / 2, cy = (mn1 + mx1) / 2, cz = (mn2 + mx2) / 2; let best = -1, bd = 2.25;
        for (let i = 0; i < nr; i++) { const b = ex[i], dx = Math.max(b[0] - cx, 0, cx - b[3]), dy = Math.max(b[1] - cy, 0, cy - b[4]), dz = Math.max(b[2] - cz, 0, cz - b[5]), d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < bd) { bd = d2; best = i; } }
        if (best >= 0) { pr = best; if (best < 32) lo = (1 << best); else hi = (1 << (best - 32)); }
        else { lo = -1; hi = -1; pr = nr; } }
      tLo[t] = lo; tHi[t] = hi; tPr[t] = pr;
    }
    const items = new Array(nT);
    for (let t = 0; t < nT; t++) {
      const o = t * 39, cx = Math.floor(((f32[o] + f32[o + 13] + f32[o + 26]) / 3 - x0) / cell), cz = Math.floor(((f32[o + 2] + f32[o + 15] + f32[o + 28]) / 3 - z0) / cell);
      const mat = Math.round(f32[o + 9]) & 255, ck = tPr[t] * 16777216 + (cz + 512) * 2048 + (cx + 512);
      items[t] = { t, ck, mat };
    }
    items.sort((a, b) => (a.ck - b.ck) || (a.mat - b.mat));
    const out = new Float32Array(nT * 39), chunks = [];
    for (let i = 0; i < nT;) {
      const ck = items[i].ck, start = i, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let rLo = 0, rHi = 0;
      while (i < nT && items[i].ck === ck) {
        const t = items[i].t, o = t * 39;
        out.set(f32.subarray(o, o + 39), i * 39);
        rLo |= tLo[t]; rHi |= tHi[t];
        for (let v = 0; v < 3; v++) { const q = o + v * 13; for (let a = 0; a < 3; a++) { const p = f32[q + a]; if (p < mn[a]) mn[a] = p; if (p > mx[a]) mx[a] = p; } }
        i++;
      }
      chunks.push({ first: start * 3, count: (i - start) * 3, min: mn, max: mx, rLo, rHi });
    }
    const g = this.upload(out); g.chunks = chunks; return g;
  }
  /* instanced repeated props: local-space prototype VBO + per-instance 3x4 affine matrices (locations 5..7) */
  uploadInstanced(batches, isTrans, roomBoxes) {
    if (!batches || !batches.length) return [];
    const gl = this.gl, ex = roomBoxes && roomBoxes.length ? roomBoxes.map(b => [b[0][0] - .3, b[0][1] - .25, b[0][2] - .3, b[1][0] + .3, b[1][1] + .45, b[1][2] + .3]) : null;
    const out = [];
    for (const bt of batches) {
      const f32 = isTrans ? bt.t : bt.o; if (!f32 || !f32.length || !bt.list || !bt.list.length) continue;
      let pMin = [1e9, 1e9, 1e9], pMax = [-1e9, -1e9, -1e9];
      for (let i = 0; i < f32.length; i += 13) for (let a = 0; a < 3; a++) { const p = f32[i + a]; if (p < pMin[a]) pMin[a] = p; if (p > pMax[a]) pMax[a] = p; }
      const pBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
      const iBuf = gl.createBuffer();
      const insts = bt.list.map(X => {
        let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        for (let c = 0; c < 8; c++) {
          const lx = c & 1 ? pMax[0] : pMin[0], ly = c & 2 ? pMax[1] : pMin[1], lz = c & 4 ? pMax[2] : pMin[2];
          const wx = X[0] * lx + X[1] * ly + X[2] * lz + X[9], wy = X[3] * lx + X[4] * ly + X[5] * lz + X[10], wz = X[6] * lx + X[7] * ly + X[8] * lz + X[11];
          if (wx < mn[0]) mn[0] = wx; if (wy < mn[1]) mn[1] = wy; if (wz < mn[2]) mn[2] = wz;
          if (wx > mx[0]) mx[0] = wx; if (wy > mx[1]) mx[1] = wy; if (wz > mx[2]) mx[2] = wz;
        }
        let rLo = 0, rHi = 0;
        if (ex) {
          for (let i = 0; i < ex.length; i++) { const b = ex[i]; if (mx[0] >= b[0] && mn[0] <= b[3] && mx[1] >= b[1] && mn[1] <= b[4] && mx[2] >= b[2] && mn[2] <= b[5]) { if (i < 32) rLo |= (1 << i); else rHi |= (1 << (i - 32)); } }
          if (!rLo && !rHi) { rLo = -1; rHi = -1; }
        } else { rLo = -1; rHi = -1; }
        const px = new Float32Array([X[0], X[1], X[2], X[9], X[3], X[4], X[5], X[10], X[6], X[7], X[8], X[11]]);
        return { X, px, min: mn, max: mx, rLo, rHi };
      });
      const dyn = new Float32Array(insts.length * 12);
      insts.forEach((it, idx) => dyn.set(it.px, idx * 12));
      gl.bindBuffer(gl.ARRAY_BUFFER, iBuf); gl.bufferData(gl.ARRAY_BUFFER, dyn, gl.DYNAMIC_DRAW);
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
      const S = 13 * 4; for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36], [4, 2, 44]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, S, o); }
      gl.bindBuffer(gl.ARRAY_BUFFER, iBuf);
      for (const [i, o] of [[5, 0], [6, 16], [7, 32]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, o); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      out.push({ vao, pBuf, iBuf, count: f32.length / 13, insts, dyn });
    }
    return out;
  }
  drawInsts(batches, prog, vp, scene) {
    if (!batches || !batches.length || !prog || !prog.u.uInstOn) return 0;
    const gl = this.gl, vm = scene && scene.visMask;
    let P = null;
    if (vp && !this.noCull) { P = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) P.push([vp[3] + s * vp[i], vp[7] + s * vp[4 + i], vp[11] + s * vp[8 + i], vp[15] + s * vp[12 + i]]); }
    gl.uniform1f(prog.u.uInstOn, 1);
    let drawn = 0;
    for (const bt of batches) {
      let n = 0;
      for (const it of bt.insts) {
        if (vm && !(it.rLo & vm[0]) && !(it.rHi & vm[1])) continue;
        if (P) { let vis = true; for (const p of P) { if (p[0] * (p[0] > 0 ? it.max[0] : it.min[0]) + p[1] * (p[1] > 0 ? it.max[1] : it.min[1]) + p[2] * (p[2] > 0 ? it.max[2] : it.min[2]) + p[3] < 0) { vis = false; break; } } if (!vis) continue; }
        bt.dyn.set(it.px, n * 12); n++;
      }
      if (!n) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, bt.iBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, bt.dyn.subarray(0, n * 12));
      gl.bindVertexArray(bt.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, bt.count, n);
      drawn += bt.count * n;
    }
    gl.uniform1f(prog.u.uInstOn, 0);
    return drawn;
  }
  /* frustum culling for whole flats: triangles regrouped into ~3 m floor cells (one buffer, contiguous ranges per cell);
     every pass (camera, floor and mirror reflections, room capture faces, shadow and occluder maps) draws only the cells
     its own view-projection can see, with neighbouring visible cells merged into single draw calls */
  uploadChunked(f32, cell = 3) {
    const nT = (f32.length / 39) | 0, key = new Int32Array(nT); let x0 = 1e9, z0 = 1e9;
    for (let t = 0; t < nT; t++) { const o = t * 39; x0 = Math.min(x0, f32[o], f32[o + 13], f32[o + 26]); z0 = Math.min(z0, f32[o + 2], f32[o + 15], f32[o + 28]); }
    const cnt = new Map();
    for (let t = 0; t < nT; t++) { const o = t * 39, cx = Math.floor(((f32[o] + f32[o + 13] + f32[o + 26]) / 3 - x0) / cell), cz = Math.floor(((f32[o + 2] + f32[o + 15] + f32[o + 28]) / 3 - z0) / cell);
      const k = cz * 4096 + cx; key[t] = k; cnt.set(k, (cnt.get(k) || 0) + 1); }
    const keys = [...cnt.keys()].sort((a, b) => a - b), start = new Map(); let acc = 0;
    const chunks = keys.map(k => { const c = { first: acc * 3, count: cnt.get(k) * 3, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; start.set(k, acc); acc += cnt.get(k); return c; });
    const ci = new Map(keys.map((k, i) => [k, i])), out = new Float32Array(nT * 39), fill = new Map(start);
    for (let t = 0; t < nT; t++) { const k = key[t], d = fill.get(k); fill.set(k, d + 1); out.set(f32.subarray(t * 39, t * 39 + 39), d * 39);
      const c = chunks[ci.get(k)]; for (let v = 0; v < 3; v++) { const o = t * 39 + v * 13; for (let a = 0; a < 3; a++) { const p = f32[o + a]; if (p < c.min[a]) c.min[a] = p; if (p > c.max[a]) c.max[a] = p; } } }
    const g = this.upload(out); g.chunks = chunks; return g; }
  drawGeo(g, vp, scene) { // draw a geometry buffer, culled by room bitmask + frustum when chunked
    if (!g.chunks) { this.drawRange(g, 0, g.count); return g.count; }
    const vm = scene && scene.visMask;
    const useVP = vp && !this.noCull;
    if (!useVP && !vm) { this.drawRange(g, 0, g.count); return g.count; }
    let P = null;
    if (useVP) { P = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) P.push([vp[3] + s * vp[i], vp[7] + s * vp[4 + i], vp[11] + s * vp[8 + i], vp[15] + s * vp[12 + i]]); }
    let r0 = -1, rn = 0, n = 0;
    for (const c of g.chunks) {
      if (vm && c.rLo != null && !(c.rLo & vm[0]) && !(c.rHi & vm[1])) continue;
      if (P) { let vis = true;
        for (const p of P) { if (p[0] * (p[0] > 0 ? c.max[0] : c.min[0]) + p[1] * (p[1] > 0 ? c.max[1] : c.min[1]) + p[2] * (p[2] > 0 ? c.max[2] : c.min[2]) + p[3] < 0) { vis = false; break; } }
        if (!vis) continue;
      }
      n += c.count;
      if (r0 >= 0 && r0 + rn === c.first) rn += c.count; else { if (rn) this.drawRange(g, r0, rn); r0 = c.first; rn = c.count; }
    }
    if (rn) this.drawRange(g, r0, rn); return n; }
  async uploadAsync(f32, yieldFn, abortFn) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, f32.byteLength, gl.STATIC_DRAW);
    const upFloats = 2048 * 13;
    for (let off = 0; off < f32.length; off += upFloats) {
      if (abortFn && abortFn()) { gl.deleteBuffer(buf); gl.deleteVertexArray(vao); return null; }
      const end = Math.min(f32.length, off + upFloats);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, off * 4, f32.subarray(off, end));
      if (end < f32.length && yieldFn) await yieldFn();
    }
    const S = 13 * 4, count = f32.length / 13, segs = [];
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let first = 0; first < count || !segs.length; first += SEG) {
      const v = first ? gl.createVertexArray() : vao; gl.bindVertexArray(v);
      for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36], [4, 2, 44]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, S, first * S + o); }
      segs.push({ vao: v, first, count: Math.min(SEG, count - first) });
    }
    gl.bindVertexArray(null);
    const mats = new Set(); for (let i = 9; i < f32.length; i += 13) mats.add(Math.round(f32[i]));
    return { vao, buf, count, segs, mats: [...mats] };
  }
  async uploadRoomMergedAsync(f32, roomBoxes, yieldFn, abortFn, cell = 3) {
    if (!roomBoxes || !roomBoxes.length) {
      const g = this.uploadChunked(f32, cell); return g;
    }
    const nT = (f32.length / 39) | 0, nr = roomBoxes.length, pad = .28;
    const tLo = new Int32Array(nT), tHi = new Int32Array(nT), tPr = new Uint8Array(nT);
    const ex = roomBoxes.map(b => [b[0][0] - pad, b[0][1] - .25, b[0][2] - pad, b[1][0] + pad, b[1][1] + .45, b[1][2] + pad]);
    let x0 = 1e9, z0 = 1e9, sliceT0 = performance.now();
    for (let t = 0; t < nT; t++) {
      if ((t & 2047) === 2047 && performance.now() - sliceT0 > 1.5) {
        if (yieldFn) await yieldFn();
        if (abortFn && abortFn()) return null;
        sliceT0 = performance.now();
      }
      const o = t * 39;
      const mn0 = Math.min(f32[o], f32[o + 13], f32[o + 26]), mx0 = Math.max(f32[o], f32[o + 13], f32[o + 26]);
      const mn1 = Math.min(f32[o + 1], f32[o + 14], f32[o + 27]), mx1 = Math.max(f32[o + 1], f32[o + 14], f32[o + 27]);
      const mn2 = Math.min(f32[o + 2], f32[o + 15], f32[o + 28]), mx2 = Math.max(f32[o + 2], f32[o + 15], f32[o + 28]);
      if (mn0 < x0) x0 = mn0; if (mn2 < z0) z0 = mn2;
      let lo = 0, hi = 0, pr = 255;
      for (let i = 0; i < nr; i++) { const b = ex[i];
        if (mx0 >= b[0] && mn0 <= b[3] && mx1 >= b[1] && mn1 <= b[4] && mx2 >= b[2] && mn2 <= b[5]) {
          if (i < 32) lo |= (1 << i); else hi |= (1 << (i - 32));
          if (pr === 255) pr = i; } }
      if (pr === 255) { const cx = (mn0 + mx0) / 2, cy = (mn1 + mx1) / 2, cz = (mn2 + mx2) / 2; let best = -1, bd = 2.25;
        for (let i = 0; i < nr; i++) { const b = ex[i], dx = Math.max(b[0] - cx, 0, cx - b[3]), dy = Math.max(b[1] - cy, 0, cy - b[4]), dz = Math.max(b[2] - cz, 0, cz - b[5]), d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < bd) { bd = d2; best = i; } }
        if (best >= 0) { pr = best; if (best < 32) lo = (1 << best); else hi = (1 << (best - 32)); }
        else { lo = -1; hi = -1; pr = nr; } }
      tLo[t] = lo; tHi[t] = hi; tPr[t] = pr;
    }
    if (abortFn && abortFn()) return null;
    const buckets = new Map();
    sliceT0 = performance.now();
    for (let t = 0; t < nT; t++) {
      if ((t & 4095) === 4095 && performance.now() - sliceT0 > 1.5) {
        if (yieldFn) await yieldFn();
        if (abortFn && abortFn()) return null;
        sliceT0 = performance.now();
      }
      const o = t * 39, cx = Math.floor(((f32[o] + f32[o + 13] + f32[o + 26]) / 3 - x0) / cell), cz = Math.floor(((f32[o + 2] + f32[o + 15] + f32[o + 28]) / 3 - z0) / cell);
      const ck = tPr[t] * 16777216 + (cz + 512) * 2048 + (cx + 512);
      let arr = buckets.get(ck); if (!arr) { arr = []; buckets.set(ck, arr); }
      arr.push(t);
    }
    const keys = [...buckets.keys()].sort((a, b) => a - b);
    const out = new Float32Array(nT * 39), chunks = []; let cursor = 0;
    sliceT0 = performance.now();
    for (const ck of keys) {
      const list = buckets.get(ck);
      list.sort((a, b) => (Math.round(f32[a * 39 + 9]) & 255) - (Math.round(f32[b * 39 + 9]) & 255));
      const start = cursor, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let rLo = 0, rHi = 0;
      for (const t of list) {
        if ((cursor & 2047) === 2047 && performance.now() - sliceT0 > 1.5) {
          if (yieldFn) await yieldFn();
          if (abortFn && abortFn()) return null;
          sliceT0 = performance.now();
        }
        const o = t * 39; out.set(f32.subarray(o, o + 39), cursor * 39);
        rLo |= tLo[t]; rHi |= tHi[t];
        for (let v = 0; v < 3; v++) { const q = o + v * 13; for (let a = 0; a < 3; a++) { const p = f32[q + a]; if (p < mn[a]) mn[a] = p; if (p > mx[a]) mx[a] = p; } }
        cursor++;
      }
      chunks.push({ first: start * 3, count: (cursor - start) * 3, min: mn, max: mx, rLo, rHi });
    }
    const g = await this.uploadAsync(out, yieldFn, abortFn);
    if (!g) return null;
    g.chunks = chunks; return g;
  }
  dropGeo(g) { if (!g) return; const gl = this.gl;
    for (const k of ['opaque', 'trans']) { const o = g[k]; if (!o) continue; (o.segs || [o]).forEach(s => gl.deleteVertexArray(s.vao)); gl.deleteBuffer(o.buf); g[k] = null; }
    for (const k of ['instO', 'instT']) { const list = g[k]; if (!list) continue; for (const bt of list) { gl.deleteVertexArray(bt.vao); gl.deleteBuffer(bt.pBuf); gl.deleteBuffer(bt.iBuf); } g[k] = null; }
    if (g.texs) { for (const t of g.texs) if (t) gl.deleteTexture(t); g.texs = null; }
    if (g.fbs) { for (const f of g.fbs) if (f) gl.deleteFramebuffer(f); g.fbs = null; }
    if (g.rbs) { for (const r of g.rbs) if (r) gl.deleteRenderbuffer(r); g.rbs = null; }
    this._prepKey = null; }
  makeScene(b, extra) { const f = a => a.view ? a.view() : new Float32Array(a), up = extra && extra.interior ? a => this.upload(a) : a => this.uploadGrouped(a);
    return Object.assign({ opaque: up(f(b.o)), trans: b.t.length ? up(f(b.t)) : null, verts: (b.o.length + b.t.length) / 13, cats: b.catVerts }, extra); }
  setAtlas(canvas) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 16); }
  setCubeSize(S) { // HDR room-capture cube (mip chain = rough reflections)
    if (!this.hdr || (this.cubeSize === S && this.cube)) return; const gl = this.gl;
    if (this.cube) gl.deleteTexture(this.cube); if (this.cubeDB) gl.deleteRenderbuffer(this.cubeDB);
    const lv = Math.floor(Math.log2(S)) + 1; this.cube = this._tagTex(gl.createTexture(), `roomCube:${S}`); gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.cube);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lv, gl.RGBA16F, S, S);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.cubeDB = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.cubeDB); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, S, S);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); this.cubeSize = S; this._prepKey = null; this.gen = (this.gen || 0) + 1; }
  dropCube() {
    const gl = this.gl;
    if (this.cube) { gl.deleteTexture(this.cube); this.cube = null; }
    if (this.cubeDB) { gl.deleteRenderbuffer(this.cubeDB); this.cubeDB = null; }
    this.cubeSize = 0; this._prepKey = null;
  }
  setShadowSize(n) { // sun shadow map (rendered once per view and time of day)
    const gl = this.gl; n = Math.min(n, gl.getParameter(gl.MAX_TEXTURE_SIZE)); if (this.shadowSize === n) return;
    gl.deleteTexture(this.sh.tex); gl.deleteFramebuffer(this.sh.fb); this.shadowSize = n; this.sh = this.depthTarget(n, 'shadow'); this._prepKey = null; this.gen = (this.gen || 0) + 1; }
  setOccSize(n) { // interior occluder & sky visibility depth maps
    const gl = this.gl; n = Math.min(n, gl.getParameter(gl.MAX_TEXTURE_SIZE)); if (this.occSize === n) return;
    [this.oc, this.oc2, this.skyD].forEach(t => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } });
    this.occSize = n;
    this.oc = this.depthTarget(n, 'occluder'); this.oc2 = this.depthTarget(n, 'occluderBot'); this.skyD = this.depthTarget(n, 'skyVisDepth');
    this._prepKey = null; this.gen = (this.gen || 0) + 1; }
  beginTexSet(n, size, extraB = 0) { // allocate a new albedo+height array pair at this resolution (the current set keeps rendering meanwhile)
    const gl = this.gl; const lv = Math.floor(Math.log2(size)) + 1; gl.getError();
    const mk = (k, tag) => { const t = this._tagTex(gl.createTexture(), tag); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.SRGB8_ALPHA8, size, size, k); return t; };
    const set = { tA: mk(n, `matArrayA:${size}`), tB: mk(n + extraB, `matArrayB:${size}`), size }; gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    const err = gl.getError(); if (err) { gl.deleteTexture(set.tA); gl.deleteTexture(set.tB); throw new Error('texture allocation failed at ' + size + ' (' + err + ')'); }
    if (!this.pMerge) { this.pMerge = this.prog(VS_FS, FS_MERGE); this.mergeFB = gl.createFramebuffer(); }
    return set; }
  beginCompressedTexSet(n, size, extraB = 0, glFmt) {
    const gl = this.gl; const lv = Math.floor(Math.log2(size)) + 1; gl.getError();
    const mk = (k, tag) => { const t = this._tagTex(gl.createTexture(), tag); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, glFmt, size, size, k); return t; };
    const set = { tA: mk(n, `matArrayA:${size}`), tB: mk(n + extraB, `matArrayB:${size}`), size, compressed: true, glFmt, levels: lv }; gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    const err = gl.getError(); if (err) { gl.deleteTexture(set.tA); gl.deleteTexture(set.tB); throw new Error('compressed texture allocation failed at ' + size + ' (' + err + ')'); }
    return set; }
  commitTexSet(set, gA, gB) { this.gen = (this.gen || 0) + 1; // mips + filtering, then swap in and free the previous set
    const gl = this.gl; const an = gl.getExtension('EXT_texture_filter_anisotropic'); const mx = an ? Math.min(this.aniso || 16, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    for (const t of [set.tA, set.tB]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); if (!set.compressed) gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, mx); }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    const old = [this.tA, this.tB]; this.tA = set.tA; this.tB = set.tB; this.texSize = set.size;
    old.forEach(t => t && t !== set.tA && t !== set.tB && gl.deleteTexture(t));
    this.gA = new Float32Array(gA); this.gB = new Float32Array(gB); this.texOn = true; this._prepStale = true; }   // room capture refreshed at the next still frame
  dropTexSet(set) { const gl = this.gl; gl.deleteTexture(set.tA); gl.deleteTexture(set.tB); }
  initTex4K(n, size) { this._set = this.beginTexSet(n, size); }
  uploadLayer(which, layer, albedo, height) { this.uploadLayerTo(this._set, which, layer, albedo, height); }
  uploadCompressedLayerTo(set, which, layer, mips) {
    const gl = this.gl, t = which ? set.tB : set.tA, rawFallback = set.glFmt === gl.SRGB8_ALPHA8;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    const lv = Math.min(set.levels || mips.length, mips.length);
    for (let i = 0; i < lv; i++) {
      const m = mips[i];
      if (rawFallback) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, layer, m.w, m.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, m.data);
      else gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, layer, m.w, m.h, 1, set.glFmt, m.data);
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); }
  uploadLayerTo(set, which, layer, albedo, height) {
    const gl = this.gl, t = which ? set.tB : set.tA, N = set.size;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, albedo);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    const ht = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ht); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.mergeFB); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, layer);
    gl.viewport(0, 0, N, N); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.colorMask(false, false, false, true);
    gl.useProgram(this.pMerge.p); gl.uniform1i(this.pMerge.u.uSrc, 0); gl.bindVertexArray(this.emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.deleteTexture(ht); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
  finishTex(gA, gB) { this.commitTexSet(this._set, gA, gB); this._set = null; }
  setPano(key, img) { if (!this._envKey || key === this._envKey) { this.gen = (this.gen || 0) + 1; this._prepKey = null; }   // only the sky on screen restarts the still // 8K sky panorama (display-referred sRGB)
    const gl = this.gl; let src = img; const mx = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (img.width > mx) { const c = document.createElement('canvas'); c.width = mx; c.height = Math.round(img.height * mx / img.width); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); src = c; }
    if (this.mobile) for (const k in this.pano) if (k !== key && this.pano[k]) { gl.deleteTexture(this.pano[k]); delete this.pano[k]; }
    if (this.pano[key]) gl.deleteTexture(this.pano[key]);
    const t = this._tagTex(gl.createTexture(), `skyPano:${key}`); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.pano[key] = t; }
  async initBasis() {
    if (this._basisP) return this._basisP;
    this._basisP = (async () => {
      const gl = this.gl;
      const bptc = gl.getExtension('EXT_texture_compression_bptc');
      const astc = gl.getExtension('WEBGL_compressed_texture_astc');
      const etc = gl.getExtension('WEBGL_compressed_texture_etc');
      const s3tc = gl.getExtension('WEBGL_compressed_texture_s3tc_srgb');
      const [js, wasm] = await Promise.all([
        fetch('basis/basis_transcoder.js').then(r => { if (!r.ok) throw new Error('basis js ' + r.status); return r.text(); }),
        fetch('basis/basis_transcoder.wasm').then(r => { if (!r.ok) throw new Error('basis wasm ' + r.status); return r.arrayBuffer(); }),
      ]);
      const factory = (new Function(js + '\nreturn typeof BASIS==="function"?BASIS:self.BASIS;'))();
      const mod = await factory({ wasmBinary: new Uint8Array(wasm) });
      mod.initializeBasis();
      // Preferred 1 byte/px GPU formats (BC7 desktop, ASTC 4x4 mobile/Apple, ETC2 fallback, BC3 fallback, RGBA32 last resort)
      const fmtRGBA = bptc ? { glFmt: bptc.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT, tf: 7, name: 'BC7' }
        : astc ? { glFmt: astc.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR, tf: 10, name: 'ASTC4x4' }
        : etc ? { glFmt: etc.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC, tf: 1, name: 'ETC2_RGBA' }
        : s3tc ? { glFmt: s3tc.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT, tf: 3, name: 'BC3' }
        : { glFmt: gl.SRGB8_ALPHA8, tf: 13, name: 'RGBA32' };
      const fmtRGB = bptc ? { glFmt: bptc.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT, tf: 6, name: 'BC7_RGB' }
        : astc ? { glFmt: astc.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR, tf: 10, name: 'ASTC4x4' }
        : etc ? { glFmt: etc.COMPRESSED_SRGB8_ETC2, tf: 0, name: 'ETC2_RGB' }
        : s3tc ? { glFmt: s3tc.COMPRESSED_SRGB_S3TC_DXT1_EXT, tf: 2, name: 'BC1' }
        : { glFmt: gl.SRGB8_ALPHA8, tf: 13, name: 'RGBA32' };
      return { mod, fmtRGBA, fmtRGB };
    })();
    return this._basisP;
  }
  async transcodeKtx2(buf, opaque = false) {
    const { mod, fmtRGBA, fmtRGB } = await this.initBasis();
    const f = new mod.KTX2File(buf instanceof Uint8Array ? buf : new Uint8Array(buf));
    try {
      if (!f.isValid()) throw new Error('Invalid KTX2 file');
      const w = f.getWidth(), h = f.getHeight(), levels = f.getLevels(), hasAlpha = f.getHasAlpha();
      const sel = opaque && !hasAlpha ? fmtRGB : fmtRGBA;
      if (!f.startTranscoding()) throw new Error('KTX2 startTranscoding failed');
      const mips = [];
      for (let mip = 0; mip < levels; mip++) {
        const info = f.getImageLevelInfo(mip, 0, 0);
        const sz = f.getImageTranscodedSizeInBytes(mip, 0, 0, sel.tf);
        const data = new Uint8Array(sz);
        if (!f.transcodeImage(data, mip, 0, 0, sel.tf, 0, -1, -1)) throw new Error('KTX2 transcodeImage failed mip ' + mip);
        mips.push({ w: info.origWidth || Math.max(1, w >> mip), h: info.origHeight || Math.max(1, h >> mip), data });
      }
      return { w, h, glFmt: sel.glFmt, fmtName: sel.name, mips };
    } finally {
      f.close(); f.delete();
    }
  }
  setCompressedPano(key, w, h, mips, glFmt) {
    if (!this._envKey || key === this._envKey) { this.gen = (this.gen || 0) + 1; this._prepKey = null; }
    const gl = this.gl, rawFallback = glFmt === gl.SRGB8_ALPHA8;
    if (this.mobile) for (const k in this.pano) if (k !== key && this.pano[k]) { gl.deleteTexture(this.pano[k]); delete this.pano[k]; }
    if (this.pano[key]) gl.deleteTexture(this.pano[key]);
    const t = this._tagTex(gl.createTexture(), `skyPano:${key}`); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texStorage2D(gl.TEXTURE_2D, mips.length, glFmt, w, h);
    for (let i = 0; i < mips.length; i++) {
      const m = mips[i];
      if (rawFallback) gl.texSubImage2D(gl.TEXTURE_2D, i, 0, 0, m.w, m.h, gl.RGBA, gl.UNSIGNED_BYTE, m.data);
      else gl.compressedTexSubImage2D(gl.TEXTURE_2D, i, 0, 0, m.w, m.h, glFmt, m.data);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.pano[key] = t; }
  setSky(key, img) { const gl = this.gl;
    if (this.mobile) for (const k in this.skyTex) if (k !== key && this.skyTex[k]) { gl.deleteTexture(this.skyTex[k]); delete this.skyTex[k]; }
    if (this.skyTex[key]) gl.deleteTexture(this.skyTex[key]);
    const t = this._tagTex(gl.createTexture(), `skyCard:${key}`); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.skyTex[key] = t;
    const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, img.width, img.height * .06, 0, 0, 64, 8);
    const d = g.getImageData(0, 0, 64, 8).data; let r = 0, gg = 0, bb = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; bb += d[i + 2]; } const n = d.length / 4;
    (this.skyZen = this.skyZen || {})[key] = [r / n / 255, gg / n / 255, bb / n / 255]; }
  fitLight(dir, bmin, bmax) {
    const c = [(bmin[0] + bmax[0]) / 2, (bmin[1] + bmax[1]) / 2, (bmin[2] + bmax[2]) / 2]; const r = V3.len(V3.sub(bmax, bmin)) / 2;
    const eye = V3.add(c, V3.scl(dir, r * 2)); const up = Math.abs(dir[1]) > .95 ? [0, 0, 1] : [0, 1, 0]; const view = M4.lookAt(eye, c, up);
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < 8; i++) { const p = [i & 1 ? bmax[0] : bmin[0], i & 2 ? bmax[1] : bmin[1], i & 4 ? bmax[2] : bmin[2]]; const q = M4.xf(view, p);
      for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); } }
    return M4.mul(M4.ortho(mn[0], mx[0], mn[1], mx[1], -mx[2] - 5, -mn[2] + 5), view);
  }
  impUniforms(u, eye) { const gl = this.gl; if (u.uEye) gl.uniform3fv(u.uEye, eye); if (u.uImpS) gl.uniform4fv(u.uImpS, this.impS || new Float32Array(24)); }
  renderDepth(target, scene, lvp, maxY, minY = -1e9, minZ = -1e9, down = 0, eye) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); gl.viewport(0, 0, target.size, target.size);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.useProgram(this.pShadow.p); gl.uniformMatrix4fv(this.pShadow.u.uLVP, false, lvp); gl.uniform1f(this.pShadow.u.uMaxY, maxY);
    gl.uniform1f(this.pShadow.u.uMinY, minY); gl.uniform1f(this.pShadow.u.uMinZ, minZ); gl.uniform1f(this.pShadow.u.uDown, down); gl.uniform1f(this.pShadow.u.uPre, 0);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.uniform1i(this.pShadow.u.uAtlas, 2);
    this.impUniforms(this.pShadow.u, eye || [0, 1e5, 0]); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texOn ? this.tB : null); gl.uniform1i(this.pShadow.u.uTB, 6); gl.uniform1f(this.pShadow.u.uTexOn, this.texOn ? 1 : 0);
    if (this.pShadow.u.uInstOn) gl.uniform1f(this.pShadow.u.uInstOn, 0);
    if (scene.opaque.groups && !this.noCull) {
      for (const r of scene.opaque.groups) if (r.count) this.drawGeo({ vao: scene.opaque.vao, segs: scene.opaque.segs, chunks: r.chunks, count: r.count }, lvp, scene);
    } else this.drawGeo(scene.opaque, lvp, scene);
    if (scene.instO) this.drawInsts(scene.instO, this.pShadow, lvp, scene);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  prepare(scene, env) {
    const key = scene.id + '|' + env.key; if (this._prepKey === key) return; this._prepKey = key; this.prepFrame = true;
    scene.lvp = this.fitLight(env.sunDir, scene.shadowMin, scene.shadowMax);
    this.renderDepth(this.sh, scene, scene.lvp, 1e6, -1e9, -1e9, 0, V3.scl(env.sunDir, 1e5));   // impostors face the sun in its shadow map
    if (!scene.interior && this.hdr && this.Q.extProbe !== false) this.captureExt(scene, env);
    if (scene.interior) {
      const mn = scene.occMin || scene.roomMin, mx = scene.occMax || scene.roomMax; const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
      const hw = Math.max(mx[0] - mn[0], mx[2] - mn[2]) / 2 + (scene.occMin ? .4 : 1); const view = M4.lookAt([cx, 10, cz], [cx, 0, cz], [0, 0, -1]);
      scene.ovp = M4.mul(M4.ortho(-hw, hw, -hw, hw, 1, 11), view); this.renderDepth(this.oc, scene, scene.ovp, scene.occMaxY || 2.45);
      if (this.v6 && scene.wins) this.prepareV6(scene, env, cx, cz, hw);
    }
  }
  /* v6 interior light transport, built once per room and time of day */
  prepareV6(scene, env, cx, cz, hw) {
    const gl = this.gl, maxY = scene.occMaxY || 2.45;
    scene.occB = [cx, cz, hw];
    // undersides seen from below (only down-facing faces; floor slab clipped) → objects floating above the floor don't darken it
    scene.bvp = M4.mul(M4.ortho(-hw, hw, -hw, hw, .5, 4.5), M4.lookAt([cx, -1, cz], [cx, 0, cz], [0, 0, 1]));
    this.renderDepth(this.oc2, scene, scene.bvp, maxY, -.06, -1e9, 1);
    // occluders between each point and the glazing (glazed wall, deck and ceiling excluded): soft skylight shadows
    const wz = scene.winZ || 0, mn = scene.occMin || scene.roomMin, mx = scene.occMax || scene.roomMax;
    scene.svp = this.fitLight(V3.norm([0, .42, -1]), [mn[0] - .4, 0, Math.min(mn[2], wz) - .2], [mx[0] + .4, Math.min(mx[1], 3.2), mx[2] + .4]);
    this.renderDepth(this.skyD, scene, scene.svp, Math.min(maxY, 2.6), .006, wz + .03);
    // floor contact shadows, low cover and soft window visibility, baked to a 512² map
    if (!this.pFAO) this.pFAO = this.prog(VS_FS, FS_FAO);
    const p = this.pFAO; gl.bindFramebuffer(gl.FRAMEBUFFER, this.faoFB); gl.viewport(0, 0, 512, 512); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(p.p); gl.bindVertexArray(this.emptyVAO);
    this.bindT(0, this.oc.tex, p.u.uTop); this.bindT(1, this.oc2.tex, p.u.uBot); this.bindT(2, this.skyD.tex, p.u.uSky);
    gl.uniform3fv(p.u.uOccB, scene.occB); gl.uniformMatrix4fv(p.u.uSVP, false, scene.svp); gl.uniform1f(p.u.uSkyVT, 1 / this.skyD.size);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    scene.v6d = this.lightData(scene, env);
    if (this.cubeSize) this.captureCube(scene, env);
  }
  lightData(scene, env) { // window quads, first-bounce emitters and the room's interreflection estimate
    const wins = scene.wins.slice(0, 4), WQ = new Float32Array(48), BQ = new Float32Array(24);
    let Aw = 0, main = null;
    wins.forEach((w, i) => { w.q.forEach((c, k) => WQ.set(c, i * 12 + k * 3)); const a = V3.len(V3.sub(w.q[1], w.q[0])) * V3.len(V3.sub(w.q[3], w.q[0])); Aw += a; if (!main || a > main.a) main = { w, a }; });
    const mn = scene.occMin || scene.roomMin, mx = scene.occMax || scene.roomMax;
    const dx = mx[0] - mn[0], dz = mx[2] - mn[2], h = mx[1] - mn[1], A = 2 * dx * dz + 2 * h * (dx + dz);
    const fl = scene.floorAlb || .5, kr = (1.1 + .9 * Math.min(1, fl)) * (env.indK == null ? 1 : env.indK), sd = env.sunDir, night = env.night || 0;
    let sunIn = 0, kStrip = 0;
    if (main) { const q = main.w.q, y0 = Math.min(q[0][1], q[1][1], q[2][1], q[3][1]), xs = q.map(c => c[0]), z0 = q[0][2];
      const xa = Math.min(...xs), xb = Math.max(...xs), zs = z0 + .05 + y0 * .55, ze = Math.min(mx[2], zs + 2.6);
      [[xa, 0, zs], [xb, 0, zs], [xb, 0, ze], [xa, 0, ze]].forEach((c, k) => BQ.set(c, k * 3));
      kStrip = fl * .26 * Math.max(.25, 1 - y0 / 2.4);
      const out = main.w.n || [0, 0, -1], cw = sd[0] * out[0] + sd[1] * out[1] + sd[2] * out[2];
      if (sd[1] > .03 && cw > .05) { sunIn = cw;
        const pr = c => { const t = c[1] / sd[1]; return [clamp(c[0] - sd[0] * t, mn[0], mx[0]), 0, clamp(c[2] - sd[2] * t, z0, mx[2])]; };
        q.map(pr).forEach((c, k) => BQ.set(c, 12 + k * 3)); } }
    const sc = env.sunCol, sv = (1 - night * .92) * (env.sunK == null ? 1 : env.sunK), f = fl * Math.max(sd[1], 0) * sv * .85 * (sunIn > 0 ? 1 : 0);
    const BL = [sc[0] * f, sc[1] * f, sc[2] * f];
    const lampE = env.lampE == null ? 1 : env.lampE;
    const spotK = env.spotK == null ? .5 : env.spotK, coveK = env.coveK == null ? .3 : env.coveK;
    const lc = env.ledC || [1, .9, .8], cc = env.coveCol || [1, .9, .79], spotC = lc.map(v => v * spotK), coveC = cc.map(v => v * coveK);
    const coves = (scene.coves || []).slice(0, 2), CV = new Float32Array(8), CY = new Float32Array(2); let per = 0;
    coves.forEach((c, i) => { CV.set(c.r, i * 4); CY[i] = c.y; per += 2 * (c.r[2] - c.r[0] + c.r[3] - c.r[1]); });
    // interreflection of the artificial light: integrating-sphere estimate over the main room (its own fittings and surface area),
    // so a small toilet or kitchen beside a large bedroom is not diluted by the neighbour's area
    const rmn = scene.roomMin || mn, rmx = scene.roomMax || mx, inMain = p => p[0] > rmn[0] - .3 && p[0] < rmx[0] + .3 && p[2] > rmn[2] - .3 && p[2] < rmx[2] + .3 && p[1] > rmn[1] - .5 && p[1] < rmx[1] + 3.5;
    const mdx = rmx[0] - rmn[0], mdz = rmx[2] - rmn[2], mh = Math.max(2.4, rmx[1] - rmn[1] - .3), Am = 2 * mdx * mdz + 2 * mh * (mdx + mdz);
    // fitting flux in shader units (intensity × effective solid angle: 38° downlight ≈ 1.33 sr, shaded lamp ≈ 2π, open pendant 4π)
    // and the room's mean reflectance (floor finish, light walls less their glazing, white ceiling): E_ind = Φ ρ / (A (1 − ρ))
    const nS = (scene.spots || []).slice(0, 24).reduce((s, p, i) => s + (inMain(p) ? ((scene.spotB && scene.spotB[i]) || 1) : 0), 0);
    let art = [0, 0, 0]; const add = (c, k) => { art[0] += c[0] * k; art[1] += c[1] * k; art[2] += c[2] * k; };
    add(spotC, 1.33 * nS); coves.forEach(c => { if (inMain([(c.r[0] + c.r[2]) / 2, c.y, (c.r[1] + c.r[3]) / 2])) add(coveC, 2 * (c.r[2] - c.r[0] + c.r[3] - c.r[1]) * .45); });
    (scene.lights || []).slice(0, 8).forEach(l => { if (!inMain(l.p)) return; const k = l.k * (l.night ? (0.25 + night * 1.0) : 1) * env.lampGain; add(l.c, k * (l.t === 2 ? 12.6 : 6.3)); });
    const Afl = mdx * mdz, Awl = 2 * mh * (mdx + mdz), glz = Math.min(.6, Aw / Math.max(Awl, 1));
    const rho = Math.min(.82, (Afl * Math.min(fl, .8) + Awl * (1 - glz) * (scene.wallAlb || .72) + Afl * .85) / (2 * Afl + Awl));
    art = art.map(v => v * rho / (1 - rho) * .7 / Am * (env.artInd == null ? 1 : env.artInd) * (scene.artK || 1));   // .7: furniture and openings absorb part of the bounce
    const al = (scene.alights || []).slice(0, 6), AQ = new Float32Array(72), AN = new Float32Array(24);
    al.forEach((a, i) => { a.q.forEach((c, k) => AQ.set(c, i * 12 + k * 3)); AN.set([a.n[0], a.n[1], a.n[2], a.k], i * 4); });
    return { AQ, AN, nA: al.length, WQ, BQ, BL, nW: wins.length, ind: [kr * Aw / A, kr * Aw * sunIn / A * .8, kStrip, 0], art, spotC, coveC, CV, CY, nC: coves.length, lampE };
  }
  dummyCube() { const gl = this.gl;
    if (!this.cubeDummy) { this.cubeDummy = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.cubeDummy); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.RGBA8, 1, 1); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); }
    return this.cubeDummy; }
  captureExt(scene, env) { // two HDR reflection probes of the lit exterior (city/road side, hill side): glass and metal reflect the real context
    const gl = this.gl, S = 256, lv = Math.log2(S) + 1;
    if (!this.ecube) {
      this.ecube = [0, 1].map(i => { const t = this._tagTex(gl.createTexture(), `extProbe${i}`); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lv, gl.RGBA16F, S, S);
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; });
      this.ecubeDB = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.ecubeDB); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, S, S);
      this.ecubeFB = gl.createFramebuffer(); }
    const proj = M4.persp(Math.PI / 2, 1, .5, 6000), F = [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]];
    const probes = scene.probes || [[0, 48, 88], [0, 48, -74]];
    scene.ecOK = false;
    for (let i = 0; i < 2; i++) { const eye = probes[i];
      for (let f = 0; f < 6; f++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.ecubeFB); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.ecubeDB);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, this.ecube[i], 0);
        gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const d = F[f], vp = M4.mul(proj, M4.lookAt(eye, [eye[0] + d[0], eye[1] + d[1], eye[2] + d[2]], [d[3], d[4], d[5]]));
        this.drawSky(vp, eye, env, true);
        this.drawScene(scene, vp, eye, env, { hdr: true, clipY: -1e9, refl: false, trans: true, clouds: false, capture: true }, S, S); }
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.ecube[i]); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); }
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
    scene.ecOK = true;
  }
  /* The outlook of one residence: the lit surroundings (the real context, the other tower, the podium below) seen from the eye point inside it,
     at its own height, with the residence's own box taken out of the tower. Drawn once into a cube (4x multisampled faces), then looked up
     by the sky pass behind the room and behind its rendered picture. */
  captureOut(scene, env, eye, box, S) {
    const gl = this.gl; if (!this.hdr) { this.ocubeOK = false; return false; }
    this.prepare(scene, env);
    const sm = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    if (this.ocubeS !== S) { if (this.ocube) gl.deleteTexture(this.ocube);
      const t = this.ocube = this._tagTex(gl.createTexture(), `outlookCube:${S}`); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.RGBA16F, S, S);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      // one resolve target per face, attached once: switching one framebuffer from face to face between copies lost all but the last copy when the cube was drawn a second time
      (this.ocubeRS || []).forEach(f => gl.deleteFramebuffer(f)); this.ocubeRS = [];
      for (let f = 0; f < 6; f++) { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, t, 0); this.ocubeRS.push(fb); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.ocubeS = S; }
    // the multisampled faces are drawn into buffers kept only for the duration of the capture
    const rbC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, gl.RGBA16F, S, S);
    const rbD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, gl.DEPTH_COMPONENT24, S, S);
    const msFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msFB); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rbC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbD);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { console.error('outlook: the capture target is not supported on this device; the painted distance stays'); this.ocubeOK = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(msFB); gl.deleteRenderbuffer(rbC); gl.deleteRenderbuffer(rbD); return false; }
    const proj = M4.persp(Math.PI / 2, 1, .12, 9000), F = [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]];
    const e0 = Object.assign({}, env, { out: null });
    for (let f = 0; f < 6; f++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, msFB); gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const d = F[f], vp = M4.mul(proj, M4.lookAt(eye, [eye[0] + d[0], eye[1] + d[1], eye[2] + d[2]], [d[3], d[4], d[5]]));
      this.drawSky(vp, eye, e0, true);
      this.drawScene(scene, vp, eye, e0, { hdr: true, clipY: -1e9, refl: false, trans: true, clouds: false, capture: true, box }, S, S);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.ocubeRS[f]);
      gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      // the copy is made to happen now: left pending, it was carried out after the next face had cleared the shared buffers (five faces of six came out black
      // on every capture after the first). Reading one pixel of the finished face back completes it.
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.ocubeRS[f]); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, this._px1 || (this._px1 = new Float32Array(4))); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.deleteFramebuffer(msFB); gl.deleteRenderbuffer(rbC); gl.deleteRenderbuffer(rbD);
    this._prepKey = null;   // the room is prepared afresh (its own shadow map was replaced by the exterior's)
    this.ocubeOK = true; return true;
  }
  dropOut(freeRes) {
    this.ocubeOK = false;
    if (freeRes) {
      const gl = this.gl;
      if (this.ocube) { gl.deleteTexture(this.ocube); this.ocube = null; }
      (this.ocubeRS || []).forEach(f => gl.deleteFramebuffer(f));
      this.ocubeRS = []; this.ocubeS = 0;
    }
  }
  /* the outlook alone, through the camera a rendered picture of the room was taken with (the picture, clear where its windows are, lies over it):
     q = { eye, target, tanY (half height of the visible part of the frame), asp, cx, cy (its centre, in tangent units) } */
  renderOutlook(q, env) {
    this._beginDrawStats();
    const gl = this.gl, cv = this.cv, W = cv.width, H = cv.height; this.stillLast = null; this.panoLast = null;
    const proj = M4.persp(2 * Math.atan(q.tanY), q.asp, .1, 9000); proj[8] = q.cx / (q.tanY * q.asp); proj[9] = q.cy / q.tanY;
    const vp = M4.mul(proj, M4.lookAt(q.eye, q.target, [0, 1, 0]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    this.drawSky(vp, q.eye, env, false); gl.bindVertexArray(null);
    this._endDrawStats();
  }
  captureCube(scene, env) { // HDR cube capture of the lit room from the viewpoint; mip chain serves rough reflections
    const gl = this.gl, S = this.cubeSize, mn = scene.roomMin, mx = scene.roomMax;
    const eye = (scene.cam && scene.cam.eye) ? scene.cam.eye.slice() : [(mn[0] + mx[0]) / 2, 1.4, (mn[2] + mx[2]) / 2];
    scene.cubeP = eye; const proj = M4.persp(Math.PI / 2, 1, .04, 300);
    const F = [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]];
    if (!this.cubeDummy) { this.cubeDummy = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.cubeDummy); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.RGBA8, 1, 1); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cubeFB); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.cubeDB);
    for (let f = 0; f < 6; f++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.cubeFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, this.cube, 0);
      gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const d = F[f]; const vp = M4.mul(proj, M4.lookAt(eye, [eye[0] + d[0], eye[1] + d[1], eye[2] + d[2]], [d[3], d[4], d[5]]));
      this.drawSky(vp, eye, env, true);
      this.drawScene(scene, vp, eye, env, { hdr: true, clipY: -1e9, refl: false, trans: true, clouds: false, capture: true }, S, S);
    }
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.cube); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
    scene.cubeOK = true;
  }
  setEnv(u, env) {
    const gl = this.gl;
    gl.uniform3fv(u.uSunDir, env.sunDir); gl.uniform3fv(u.uSunCol, env.sunCol); gl.uniform3fv(u.uSkyTop, env.skyTop); gl.uniform3fv(u.uSkyMid, env.skyMid);
    gl.uniform3fv(u.uSkyHor, env.skyHor); gl.uniform3fv(u.uSkyAmb, env.skyAmb); gl.uniform3fv(u.uGndAmb, env.gndAmb);
    gl.uniform1f(u.uNight, env.night); gl.uniform1f(u.uTime, env.time); gl.uniform1f(u.uGroundY, env.groundY);
    gl.uniform1f(u.uHill, env.hill); gl.uniform1f(u.uCity, env.city); gl.uniform1f(u.uExposure, env.exposure); gl.uniform1f(u.uSceneK, env.sceneK || 1);
    const st = env.sky && this.skyTex[env.sky.key];
    gl.uniform1f(u.uSkyOn, st ? 1 : 0); if (u.uSkyZen) gl.uniform3fv(u.uSkyZen, (st && this.skyZen[env.sky.key]) || [.5, .5, .6]); gl.uniform1f(u.uSkyEl, st ? env.sky.el : 1); gl.uniform1f(u.uSkyRot, st ? env.sky.rot : 0);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, st || this.atlas); gl.uniform1i(u.uSkyTex, 4);
    const pt = this.pano[env.key]; gl.uniform1f(u.uPanoOn, pt ? 1 : 0); gl.uniform1f(u.uStudio, env.studio ? 1 : 0);
    if (u.uTA) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texOn ? this.tA : null); gl.uniform1i(u.uTA, 5); }
    if (u.uTB) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texOn ? this.tB : null); gl.uniform1i(u.uTB, 6); }
    if (u.uTexOn) gl.uniform1f(u.uTexOn, this.texOn ? 1 : 0);
    if (u.uMarch) gl.uniform1f(u.uMarch, env.groundY < -1 ? 1 : 0);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, pt || this.atlas); gl.uniform1i(u.uPano, 7);
  }
  drawSky(vp, eye, env, hdr) {
    const march = env.groundY < -1 && !(env.out && this.ocubeOK);
    let K = march ? this.variant(this.skyKey(this.texOn, true), true) : null;
    if (!K) K = this.variant(this.skyKey(this.texOn, false));
    if (!K) return;   // still being built (about a second)
    const gl = this.gl; gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
    gl.useProgram(K.p); this.setEnv(K.u, env);
    gl.uniformMatrix4fv(K.u.uInvVP, false, M4.inv(vp)); gl.uniform3fv(K.u.uCam, eye); gl.uniform1f(K.u.uHDR, hdr ? 1 : 0);
    gl.uniform1f(K.u.uPull, env.pull || 1);
    { const u = K.u, on = !!(env.out && this.ocubeOK); if (!this.ocubeNone) { const t = this.ocubeNone = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.RGBA8, 1, 1); }
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_CUBE_MAP, on ? this.ocube : this.ocubeNone); gl.uniform1i(u.uOut, 9); gl.uniform1f(u.uOutOn, on ? 1 : 0);
      if (on) { gl.uniformMatrix3fv(u.uOutM, false, env.out.M); gl.uniform1f(u.uOutK, env.out.k * (env.sceneK || 1)); } }   // the outlook keeps the exterior's own exposure behind a room exposed for its interior
    gl.bindVertexArray(this.emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  }
  drawScene(scene, vp, eye, env, o, W, H) {
    const gl = this.gl, keys = this.mainKeys(scene, this.texOn);
    if (!this.ready(keys)) { this.drawn = 0; return; }   // its programs are still being built: the view waits (loader / fader), never drawn without them
    const progs = keys.map(k => this.vars[k].prog);
    for (const P of progs) this.mainUniforms(P, scene, vp, eye, env, o, W, H);
    const each = fn => { for (const P of progs) { gl.useProgram(P.p); fn(P.u); } };   // a uniform change made on every material program
    const draw = (g, cull, insts) => { // a geometry: whole, with the one interior program; or each material group's range with that group's program
      if (!g && (!insts || !insts.length)) return 0;
      let n = 0;
      if (g) {
        if (progs.length === 1) { gl.useProgram(progs[0].p); n += this.drawGeo(g, cull, scene); }
        else if (!g.groups) { const gi = MAT_GROUP_OF[(g.mats && g.mats[0]) & 255];   // not regrouped (should not happen): all of it with its first material's group
          if (!this._ungrouped) { this._ungrouped = true; console.warn('exterior geometry without material groups; drawn with group', gi); }
          gl.useProgram(progs[gi].p); this.drawRange(g, 0, g.count); n += g.count; }
        else { g.groups.forEach((r, i) => { if (!r.count) return; gl.useProgram(progs[i].p);
          if (r.chunks && cull && !this.noCull) n += this.drawGeo({ vao: g.vao, segs: g.segs, chunks: r.chunks, count: r.count }, cull, scene);
          else { this.drawRange(g, r.first, r.count); n += r.count; } }); }
      }
      if (insts && insts.length && progs.length === 1) { gl.useProgram(progs[0].p); n += this.drawInsts(insts, progs[0], cull, scene); }
      return n;
    };
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    this.drawn = draw(scene.opaque, vp, scene.instO);
    const ins = !scene.interior && !o.capture && env.cut && scene.insert;   // the selected residence, standing in the opened floor (never cut itself)
    const hiK = !scene.interior && env.hi ? (env.hi.k == null ? 1 : env.hi.k) : 0;
    const insDraw = part => {   // true materials: placed meshes are never cut, tinted or lifted
      each(u => { gl.uniform4fv(u.uCut, [0, 0, 0, 0]); gl.uniform1f(u.uHi, 0); gl.uniform1f(u.uIns, 1); });
      for (const it of ins) if (it.geo[part]) { each(u => { gl.uniformMatrix4fv(u.uModel, false, it.M); gl.uniform1f(u.uDim, it.dim || 0); }); this.drawn += draw(it.geo[part], null); }
      each(u => { gl.uniformMatrix4fv(u.uModel, false, I4); gl.uniform1f(u.uDim, 0); gl.uniform1f(u.uIns, 0); gl.uniform1f(u.uHi, hiK); });
    };
    if (ins) insDraw('opaque');
    if (o.clouds && env.cloud > 0.01 && !scene.interior) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const C = this.pCloud; gl.useProgram(C.p); this.setEnv(C.u, env);
      gl.uniformMatrix4fv(C.u.uVP, false, vp); gl.uniform3fv(C.u.uCam, eye); gl.uniform1f(C.u.uAmt, env.cloud); gl.uniform1f(C.u.uHDR, o.hdr ? 1 : 0);
      gl.bindVertexArray(this.cloudMesh.vao);
      const ys = [58, 67, 76, 85]; const order = eye[1] > 70 ? [0, 1, 2, 3] : [3, 2, 1, 0];
      for (const i of order) { gl.uniform1f(C.u.uY, ys[i]); gl.uniform1f(C.u.uLayer, i); gl.drawArrays(gl.TRIANGLES, 0, 6); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    if (o.trans && (scene.trans || (scene.instT && scene.instT.length))) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (ins) each(u => gl.uniform4fv(u.uCut, [env.cut.x0, env.cut.x1, env.cut.y, env.cut.k]));
      draw(scene.trans, (scene.interior || (scene.trans && (scene.trans.chunks || scene.trans.groups))) ? vp : null, scene.instT);
      if (ins) insDraw('trans');
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
  }
  mainUniforms(P, scene, vp, eye, env, o, W, H) { // every uniform and sampler the material programs read (each program keeps its own values)
    const gl = this.gl;
    const u = P.u; gl.useProgram(P.p); this.setEnv(u, env); if (u.uInstOn) gl.uniform1f(u.uInstOn, 0);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uLVP, false, scene.lvp); gl.uniformMatrix4fv(u.uOVP, false, scene.ovp || scene.lvp);
    gl.uniform3fv(u.uCam, eye); this.impUniforms(u, eye); gl.uniform1f(u.uFogDen, scene.interior ? 0 : env.fog); gl.uniform1f(u.uInt, scene.interior ? 1 : 0);
    gl.uniform1f(u.uShadowTexel, 1 / this.sh.size); gl.uniform1f(u.uHasOcc, scene.interior ? 1 : 0);
    gl.uniform3fv(u.uRMin, scene.roomMin || [0, 0, 0]); gl.uniform3fv(u.uRMax, scene.roomMax || [1, 1, 1]); gl.uniform1f(u.uWinZ, scene.winZ || 0);
    gl.uniform1f(u.uFill, scene.fill == null ? 1 : scene.fill); gl.uniform1f(u.uHDR, o.hdr ? 1 : 0); gl.uniform1f(u.uClipY, o.clipY);
    const reflOn = !!(o.refl && this.rfTex);
    const mirOn = !!(o.mir && !this.safe && this.rf2Tex);
    gl.uniform1f(u.uReflOn, reflOn ? 1 : 0); gl.uniform2f(u.uRes, W, H);
    const cut = !scene.interior && !o.capture && env.cut; gl.uniform4fv(u.uCut, cut ? [cut.x0, cut.x1, cut.y, cut.k] : [0, 0, 0, 0]);
    if (cut) { gl.uniform4fv(u.uCutB, [cut.mid, cut.zh, cut.cw, cut.cd]); gl.uniform4fv(u.uCutC, [cut.cx0, cut.cx1, cut.czh, cut.plain ? 1 : 0]); gl.uniform4fv(u.uCutQ, cut.q); }
    const hi = !scene.interior && env.hi; gl.uniform1f(u.uHi, hi ? (hi.k == null ? 1 : hi.k) : 0);
    if (hi) { gl.uniform3fv(u.uHiMin, hi.tMin); gl.uniform3fv(u.uHiMax, hi.tMax); gl.uniform1f(u.uHfOn, hi.fMin ? 1 : 0);
      gl.uniform3fv(u.uHfMin, hi.fMin || [0, 0, 0]); gl.uniform3fv(u.uHfMax, hi.fMax || [0, 0, 0]); }
    const L = scene.lights || []; const lp = new Float32Array(24), lc = new Float32Array(24);
    const lt = (scene.interior && env.lampTint) || [1, 1, 1];
    L.slice(0, 8).forEach((l, i) => { lp.set(l.p, i * 3); const k = l.k * (l.night ? (0.25 + env.night * 1.0) : 1) * env.lampGain; lc.set([l.c[0] * k * lt[0], l.c[1] * k * lt[1], l.c[2] * k * lt[2]], i * 3); });
    gl.uniform1i(u.uNL, Math.min(8, L.length)); gl.uniform3fv(u.uLP, lp); gl.uniform3fv(u.uLC, lc);
    const SP0 = scene.spots || [], cap = Math.min(24, this.Q.spots || 24); // adaptive quality can thin the downlights (flux is conserved)
    const keepI = SP0.map((_, i) => i).filter(i => SP0.length <= cap || i % Math.ceil(SP0.length / cap) === 0).slice(0, cap), SP = keepI.map(i => SP0[i]); const spK = SP0.length / Math.max(1, SP.length);
    const sp = new Float32Array(72), sb = new Float32Array(24); keepI.forEach((i, k) => { sp.set(SP0[i], k * 3); sb[k] = (scene.spotB && scene.spotB[i]) || 1; });
    gl.uniform1i(u.uNS, SP.length); gl.uniform3fv(u.uSP, sp); gl.uniform1fv(u.uSB, sb);
    const sk = .55 * (0.3 + env.night) * env.lampGain; gl.uniform3fv(u.uSpotC, [1 * sk, .86 * sk, .72 * sk]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sh.tex); gl.uniform1i(u.uShadow, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.oc.tex); gl.uniform1i(u.uOcc, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.uniform1i(u.uAtlas, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, reflOn ? this.rfTex : this.white); gl.uniform1i(u.uRefl, 3);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texOn ? this.tA : null); gl.uniform1i(u.uTA, 5);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texOn ? this.tB : null); gl.uniform1i(u.uTB, 6);
    gl.uniform1f(u.uTexOn, this.texOn ? 1 : 0); gl.uniform3fv(u.uGA, this.gA); gl.uniform3fv(u.uGB, this.gB);
    // v6 interior transport (samplers always bound to their own units so types never collide)
    const v6 = !!(this.v6 && scene.interior && scene.v6d);
    gl.uniform1f(u.uV6, v6 ? 1 : 0); gl.uniformMatrix4fv(u.uSVP, false, scene.svp || scene.lvp); gl.uniform1f(u.uSSAOOn, o.ssao ? 1 : 0);
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, this.skyD.tex); gl.uniform1i(u.uSkyV, 8);
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.fao); gl.uniform1i(u.uFAO, 9);
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, o.ssao ? this.aoTex[1] : this.white); gl.uniform1i(u.uSSAO, 10);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_CUBE_MAP, (o.capture || !scene.cubeOK) ? (this.cubeDummy || this.cube) : this.cube); gl.uniform1i(u.uCube, 11);
    gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, this.oc2.tex); gl.uniform1i(u.uOcc2, 12);
    gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, mirOn ? this.rf2Tex : this.white); gl.uniform1i(u.uRefl2, 13);
    { const eco = !o.capture && !scene.interior && scene.ecOK && this.ecube, dc = this.dummyCube();
      gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_CUBE_MAP, eco ? this.ecube[0] : dc); gl.uniform1i(u.uEC0, 14);
      const gi = scene.interior && !o.capture && this.gi && this.gi.tex ? this.gi : null;
      gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, eco ? this.ecube[1] : gi ? gi.tex : dc); gl.uniform1i(u.uEC1, 15); gl.uniform1f(u.uECOn, eco ? 1 : 0);
      gl.uniform1f(u.uGIOn, gi ? 1 : 0);
      if (gi) { gl.uniform3fv(u.uGIMin, gi.mn); gl.uniform1f(u.uGIStep, gi.step); gl.uniform3fv(u.uGIN, gi.n); gl.uniform1f(u.uGIA, gi.cols); gl.uniform4fv(u.uGIRot, gi.rot); gl.uniform1f(u.uGIK, gi.k || 1); } }
    gl.uniform1f(u.uMirOn, mirOn ? 1 : 0); gl.uniform4fv(u.uClipP, o.clipP || [0, 0, 0, 1]);
    gl.uniform1f(u.uBoxOn, o.box ? 1 : 0); if (o.box) { gl.uniform3fv(u.uBoxA, o.box[0]); gl.uniform3fv(u.uBoxB, o.box[1]); }
    if (v6) { const d = scene.v6d;
      gl.uniform1f(u.uCubeOn, (!o.capture && scene.cubeOK) ? 1 : 0); gl.uniform1f(u.uFAOOn, 1);
      gl.uniform1f(u.uWinK, env.winK == null ? 1 : env.winK); gl.uniform1f(u.uPull, env.pull || 1); gl.uniform1f(u.uLampE, d.lampE); gl.uniform1f(u.uExpRef, env.expRef || env.exposure); gl.uniform1f(u.uSunK, env.sunK == null ? 1 : env.sunK);
      gl.uniform1f(u.uSkyVT, 1 / this.skyD.size); gl.uniform3fv(u.uOccB, scene.occB); gl.uniform3fv(u.uCubeP, scene.cubeP || [0, 1.4, 0]); gl.uniform1f(u.uLite, (o.lite != null ? o.lite : this.Q.lite) ? 1 : 0);
      gl.uniform3fv(u.uIndArt, d.art); gl.uniform3fv(u.uBL, d.BL); gl.uniform3fv(u.uCoveC, d.coveC); gl.uniform4fv(u.uInd, d.ind);
      gl.uniform1i(u.uNW, d.nW); gl.uniform3fv(u.uWQ, d.WQ); gl.uniform3fv(u.uBQ, d.BQ);
      gl.uniform1i(u.uNC, d.nC); gl.uniform4fv(u.uCove, d.CV); gl.uniform1fv(u.uCoveY, d.CY);
      gl.uniform1i(u.uNA, d.nA); gl.uniform3fv(u.uAQ, d.AQ); gl.uniform4fv(u.uAN, d.AN); gl.uniform3fv(u.uLedT, env.stripC || [1, .92, .83]);
      gl.uniform3fv(u.uSpotC, d.spotC.map(v => v * spK));
      const LT = new Float32Array(8); (scene.lights || []).slice(0, 8).forEach((l, i) => LT[i] = l.t || 0); gl.uniform1fv(u.uLT, LT); }
  }
  fs(p, target, w, h) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h); gl.useProgram(p.p); gl.bindVertexArray(this.emptyVAO); }
  bindT(unit, t, loc) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); }
  /* o.scale: internal resolution (motion frames), o.samples: MSAA, o.jitter: sub-pixel offset [px],
     o.accum: index in the progressive still sequence (frames averaged on the canvas), o.noRefl/noAO/noPre/lite: motion economies */
  render(scene, cam, env, o = {}) {
    this._beginDrawStats();
    const gl = this.gl, cv = this.cv; const CW = cv.width, CH = cv.height; this.panoLast = null; this.stillLast = null;
    const post = this.hdr && this.Q.post, sc = post ? (o.scale || 1) : 1;   // the plain LDR fallback presents directly (no scaled MSAA blit)
    const W = Math.max(1, Math.round(CW * sc)), H = Math.max(1, Math.round(CH * sc));
    if (this._prepStale && o.accum != null) { this._prepKey = null; this._prepStale = false; }   // re-capture after a texture upgrade only once the view is still (no hitch mid-drag)
    this._envKey = env.key; this.prepare(scene, env); this.ensure(W, H, o.samples || this.samples);
    const proj = M4.persp(cam.fov * Math.PI / 180, W / H, cam.near, cam.far);
    if (cam.shiftTan) proj[9] = proj[5] * cam.shiftTan;   // rising-front lens shift: verticals stay vertical (architectural two-point perspective)
    if (cam.offX) proj[8] -= cam.offX; if (cam.offY) proj[9] -= cam.offY;   // off-axis framing: the subject sits beside a side panel / above a bottom sheet
    const view = M4.lookAt(cam.eye, cam.target, [0, 1, 0]); this.vp = M4.mul(proj, view);   // un-jittered: hotspots stay put while a still refines
    if (o.jitter && post) { proj[8] += o.jitter[0] * 2 / W; proj[9] += o.jitter[1] * 2 / H; }
    const vp = o.jitter && post ? M4.mul(proj, view) : this.vp;
    gl.disable(gl.BLEND);
    const v6i = !!(post && (scene.interior ? (this.v6 && scene.v6d) : (this.Q.prepass && !o.noPre)));
    const aoOn = this.Q.ssao && !o.noAO;
    // planar reflection of the room for glossy floors
    const refl = post && scene.interior && this.Q.refl && !o.noRefl;
    if (refl) {
      if (!this.rfFB) {
        const cur = this._sets && this._sets.get(this._curKey), hw = this.rfW, hh = this.rfH, gl2 = this.gl;
        this.rfTex = this._tagTex(this.tex(hw, hh, gl2.RGBA16F, gl2.RGBA, gl2.HALF_FLOAT, gl2.LINEAR), `rt:floorRefl:${hw}x${hh}`);
        const rd = gl2.createRenderbuffer(); gl2.bindRenderbuffer(gl2.RENDERBUFFER, rd); gl2.renderbufferStorage(gl2.RENDERBUFFER, gl2.DEPTH_COMPONENT24, hw, hh);
        this.rfFB = this.fbo(this.rfTex, null, rd);
        if (cur) { cur.refs.rfTex = this.rfTex; cur.refs.rfFB = this.rfFB; cur.res.push({ t: 'tex', o: this.rfTex }, { t: 'rb', o: rd }, { t: 'fb', o: this.rfFB }); }
      }
      const Rm = new Float32Array([1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,0,0,1]); const vpR = M4.mul(proj, M4.mul(view, Rm)); const eR = [cam.eye[0], -cam.eye[1], cam.eye[2]];
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rfFB); gl.viewport(0, 0, this.rfW, this.rfH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.drawSky(vpR, eR, env, true); this.drawScene(scene, vpR, eR, env, { hdr: true, clipY: .012, refl: false, trans: false, clouds: false }, this.rfW, this.rfH);
    }
    // vanity / foyer mirror: second planar reflection about the mirror plane
    const mir = post && scene.interior && scene.mirror && this.Q.mirror;   // kept on every motion step: a mirror without its pass would show the wrong room
    if (mir) {
      if (!this.rf2FB) {
        const cur = this._sets && this._sets.get(this._curKey), hw = this.rfW, hh = this.rfH, gl2 = this.gl;
        this.rf2Tex = this._tagTex(this.tex(hw, hh, gl2.RGBA16F, gl2.RGBA, gl2.HALF_FLOAT, gl2.LINEAR), `rt:mirrorRefl:${hw}x${hh}`);
        const rd2 = gl2.createRenderbuffer(); gl2.bindRenderbuffer(gl2.RENDERBUFFER, rd2); gl2.renderbufferStorage(gl2.RENDERBUFFER, gl2.DEPTH_COMPONENT24, hw, hh);
        this.rf2FB = this.fbo(this.rf2Tex, null, rd2);
        if (cur) { cur.refs.rf2Tex = this.rf2Tex; cur.refs.rf2FB = this.rf2FB; cur.res.push({ t: 'tex', o: this.rf2Tex }, { t: 'rb', o: rd2 }, { t: 'fb', o: this.rf2FB }); }
      }
      const m = scene.mirror, c = m.pos; let Rm, eR, cp;
      const cc = c + m.dir * .006; // clip just in front of the glass so the mirror never reflects itself
      if (m.axis === 'x') { Rm = new Float32Array([-1,0,0,0, 0,1,0,0, 0,0,1,0, 2 * c,0,0,1]); eR = [2 * c - cam.eye[0], cam.eye[1], cam.eye[2]]; cp = [m.dir, 0, 0, -m.dir * cc]; }
      else { Rm = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,-1,0, 0,0,2 * c,1]); eR = [cam.eye[0], cam.eye[1], 2 * c - cam.eye[2]]; cp = [0, 0, m.dir, -m.dir * cc]; }
      const vpM = M4.mul(proj, M4.mul(view, Rm));
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rf2FB); gl.viewport(0, 0, this.rfW, this.rfH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.drawSky(vpM, eR, env, true); this.drawScene(scene, vpM, eR, env, { hdr: true, clipY: -1e9, clipP: cp, refl: false, trans: true, clouds: false }, this.rfW, this.rfH);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFB); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let ssaoPre = false;
    if (v6i) { // depth pre-pass: no shading overdraw, and SSAO is ready before shading so it darkens only indirect light
      gl.colorMask(false, false, false, false); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      const ps = this.pShadow; gl.useProgram(ps.p); gl.uniformMatrix4fv(ps.u.uLVP, false, vp); gl.uniform1f(ps.u.uMaxY, 1e6); gl.uniform1f(ps.u.uMinY, -1e9); gl.uniform1f(ps.u.uMinZ, -1e9); gl.uniform1f(ps.u.uDown, 0);
      gl.uniform1f(ps.u.uPre, 1); gl.uniform3fv(ps.u.uCamP, cam.eye); this.impUniforms(ps.u, cam.eye); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texOn ? this.tB : null); gl.uniform1i(ps.u.uTB, 6); gl.uniform1f(ps.u.uTexOn, this.texOn ? 1 : 0);
      { const cut = !scene.interior && env.cut; gl.uniform4fv(ps.u.uCut, cut ? [cut.x0, cut.x1, cut.y, cut.k] : [0, 0, 0, 0]); if (cut) gl.uniform4fv(ps.u.uCutB, [cut.mid, cut.zh, cut.cw, cut.cd]); }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.uniform1i(ps.u.uAtlas, 2);
      if (ps.u.uInstOn) gl.uniform1f(ps.u.uInstOn, 0);
      if (scene.opaque.groups && !this.noCull) {
        for (const r of scene.opaque.groups) if (r.count) this.drawGeo({ vao: scene.opaque.vao, segs: scene.opaque.segs, chunks: r.chunks, count: r.count }, vp, scene);
      } else this.drawGeo(scene.opaque, vp, scene);
      if (scene.instO) this.drawInsts(scene.instO, ps, vp, scene);
      { const ins = !scene.interior && !o.capture && env.cut && scene.insert;   // placed meshes take part in the depth pre-pass (ambient occlusion)
        if (ins) { gl.uniform4fv(ps.u.uCut, [0, 0, 0, 0]); for (const it of ins) { gl.uniformMatrix4fv(ps.u.uModel, false, it.M); this.drawGeo(it.geo.opaque, null); } gl.uniformMatrix4fv(ps.u.uModel, false, I4); } }
      gl.colorMask(true, true, true, true);
      if (aoOn) {
        if (!this.direct) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.rsFB);
          gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.disable(gl.DEPTH_TEST); const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1);
        let p = this.pAO; this.fs(p, this.aoFB[0], hw, hh); this.bindT(0, this.depTex, p.u.uDepth);
        gl.uniformMatrix4fv(p.u.uProj, false, proj); gl.uniformMatrix4fv(p.u.uInvProj, false, M4.inv(proj)); gl.uniform2f(p.u.uTexel, 1 / hw, 1 / hh);
        gl.uniform1f(p.u.uRadius, scene.aoR || (scene.interior ? .36 : 2.4)); gl.uniform1f(p.u.uStrength, scene.aoS || (scene.interior ? 1.15 : .9)); gl.drawArrays(gl.TRIANGLES, 0, 3);
        p = this.pAOB; this.fs(p, this.aoFB[1], hw, hh); this.bindT(0, this.aoTex[0], p.u.uAO); gl.uniform2f(p.u.uTexel, 1 / hw, 1 / hh); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFB); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); ssaoPre = true; }
    }
    this.drawSky(vp, cam.eye, env, post);
    this.drawScene(scene, vp, cam.eye, env, { hdr: post, clipY: -1e9, refl, trans: true, clouds: !post, ssao: ssaoPre, mir: !!mir, lite: o.lite }, W, H); this.lastDrawn = this.drawn;
    gl.bindVertexArray(null);
    if (!post) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, CW, CH, gl.COLOR_BUFFER_BIT, W === CW ? gl.NEAREST : gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this._endDrawStats(); return; }
    // resolve MSAA
    if (!this.direct) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.rsFB);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1);
    // cloud sea: ray-marched against the resolved depth so the tower and ridge fade into the mist
    const clouds = env.cloud > 0.01 && !scene.interior;
    if (clouds) {
      if (!this.pCloudV) this.pCloudV = this.prog(VS_FS, FS_CLOUDV);
      const C = this.pCloudV; this.fs(C, this.clFB, W, H); this.setEnv(C.u, env);
      this.bindT(0, this.depTex, C.u.uDepth); gl.uniformMatrix4fv(C.u.uInvVP, false, M4.inv(vp)); gl.uniform3fv(C.u.uCam, cam.eye);
      gl.uniform1f(C.u.uAmt, Math.min(1, env.cloud)); gl.uniform1f(C.u.uQ, this.Q.cloudHQ ? 1 : 0);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    // SSAO (exteriors; interiors computed it before shading)
    if (aoOn && !ssaoPre) {
      let p = this.pAO; this.fs(p, this.aoFB[0], hw, hh); this.bindT(0, this.depTex, p.u.uDepth);
      gl.uniformMatrix4fv(p.u.uProj, false, proj); gl.uniformMatrix4fv(p.u.uInvProj, false, M4.inv(proj)); gl.uniform2f(p.u.uTexel, 1 / hw, 1 / hh);
      gl.uniform1f(p.u.uRadius, scene.aoR ? scene.aoR * 1.15 : (scene.interior ? .42 : 2.4)); gl.uniform1f(p.u.uStrength, scene.aoS || (scene.interior ? 1.05 : .85));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      p = this.pAOB; this.fs(p, this.aoFB[1], hw, hh); this.bindT(0, this.aoTex[0], p.u.uAO); gl.uniform2f(p.u.uTexel, 1 / hw, 1 / hh); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // bloom
    if (this.Q.bloom && !o.noBloom) {
      let p = this.pPre; const b0 = this.bl[0]; this.fs(p, b0.f, b0.w, b0.h); this.bindT(0, this.colTex, p.u.uSrc); gl.uniform2f(p.u.uTexel, .5 / W, .5 / H);
      gl.uniform1f(p.u.uExposure, env.exposure); gl.uniform1f(p.u.uThresh, env.bloomThresh || 1.0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (let i = 1; i < this.bl.length; i++) { const s = this.bl[i - 1], d = this.bl[i]; p = this.pDown; this.fs(p, d.f, d.w, d.h); this.bindT(0, s.t, p.u.uSrc); gl.uniform2f(p.u.uTexel, 1 / s.w, 1 / s.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = this.bl.length - 1; i > 0; i--) { const s = this.bl[i], d = this.bl[i - 1]; p = this.pUp; this.fs(p, d.f, d.w, d.h); this.bindT(0, s.t, p.u.uSrc); gl.uniform2f(p.u.uTexel, 1 / s.w, 1 / s.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.disable(gl.BLEND);
    }
    // composite + grade (to the canvas, or into the progressive-still accumulator)
    // keep: a motion frame is also left in the accumulator, so that the still which follows fades in over it instead of replacing it at once
    const acc = o.accum != null && o.accum >= 0, keep = !acc && !!o.keep && !!post; if (acc || keep) this.ensureAcc(CW, CH);
    const taa = keep && o.taa > 0 && !!this.pTAA, hist = taa && this.accValid && !!this.taaVP && !o.taaReset; this.accValid = false;
    const p = this.pComp; this.fs(p, acc || taa ? this.ldrFB : keep ? this.accFB : null, CW, CH);
    this.bindT(0, this.colTex, p.u.uColor); this.bindT(1, this.aoTex[1], p.u.uAO); this.bindT(2, this.bl[0].t, p.u.uBloom);
    const g = env.grade || {};
    gl.uniform1f(p.u.uExposure, env.exposure); gl.uniform1f(p.u.uBloomStr, this.Q.bloom ? (env.bloom || .3) : 0); gl.uniform1f(p.u.uAOOn, (aoOn && !ssaoPre) ? 1 : 0);
    const fx = !acc && (o.samples || this.samples) <= 1;   // motion frames without MSAA get FXAA; stills are anti-aliased by accumulation
    gl.uniform1f(p.u.uFXAA, fx ? 1 : 0); gl.uniform1f(p.u.uSharp, sc < .99 ? Math.min(.9, (1 - sc) * (fx ? 1.1 : 1.6)) : 0); gl.uniform2f(p.u.uSrcTexel, 1 / W, 1 / H); gl.uniform1f(p.u.uCloudM, clouds ? 1 : 0);
    gl.uniform1f(p.u.uTone, scene.interior && this.v6 ? (env.tone == null ? 0 : env.tone) : 0);
    gl.uniform1f(p.u.uSat, g.sat || 1.05); gl.uniform1f(p.u.uContrast, g.contrast || .12); gl.uniform1f(p.u.uVig, g.vig == null ? .22 : g.vig);
    gl.uniform3fv(p.u.uLift, g.lift || [0, 0, 0]); gl.uniform3fv(p.u.uGain, g.gain || [1, 1, 1]); gl.uniform1f(p.u.uTime, env.time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (taa) { // new frame (ldrTex) + what was shown before (accTex, traced back through the depth buffer) -> taaTex, which then becomes accTex
      const t = this.pTAA; this.fs(t, this.taaFB, CW, CH); this.bindT(0, this.ldrTex, t.u.uCur); this.bindT(1, this.accTex, t.u.uHist); this.bindT(2, this.depTex, t.u.uDepth);
      this.taaStat = this.taaStat || [0, 0]; this.taaStat[hist ? 0 : 1]++;   // frames resolved against history / frames that started a new history
      gl.uniformMatrix4fv(t.u.uReproj, false, hist ? M4.mul(this.taaVP, M4.inv(this.vp)) : I4); gl.uniform2f(t.u.uTx, 1 / CW, 1 / CH); gl.uniform1f(t.u.uBlend, hist ? o.taa : 1); gl.uniform1f(t.u.uBox, o.taaBox == null ? .2 : o.taaBox);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      let x = this.accTex; this.accTex = this.taaTex; this.taaTex = x; x = this.accFB; this.accFB = this.taaFB; this.taaFB = x; }
    if (keep) { const c = this.pCopy; this.fs(c, null, CW, CH); this.bindT(0, this.accTex, c.u.uSrc); this.accAmt = taa && hist ? .3 : 0; gl.uniform1f(c.u.uAmt, this.accAmt); gl.uniform2f(c.u.uTx, 1 / CW, 1 / CH);
      gl.drawArrays(gl.TRIANGLES, 0, 3); this.accValid = true; this.accKept = true; }
    else if (!acc) this.accKept = false;
    this.taaVP = acc || keep ? this.vp : null;   // where this frame's pixels were, for the next motion frame
    if (acc) { // running average of jittered stills: anti-aliasing beyond MSAA, smoother AO and grain, at zero cost once converged
      // after motion the first stills are blended in gradually (FADE_W), then averaging starts with that blend counted as one frame
      if (o.accum === 0) { this._fadeIn = o.fadeIn && this.accKept ? o.fadeIn : 0; this.accKept = false; }
      const F = this._fadeIn || 0, k = o.accum, wgt = F ? (k < F ? FADE_W[Math.min(k, FADE_W.length - 1)] : 1 / (k - F + 4)) : 1 / (k + 1);
      const c = this.pCopy; this.fs(c, this.accFB, CW, CH); this.bindT(0, this.ldrTex, c.u.uSrc); gl.uniform1f(c.u.uAmt, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, wgt);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
      this.fs(c, null, CW, CH); this.bindT(0, this.accTex, c.u.uSrc);
      { const ks = F ? Math.max(0, k - F + 1) : k; this.accAmt = .36 * ks / (ks + 1); } gl.uniform1f(c.u.uAmt, this.accAmt); gl.uniform2f(c.u.uTx, 1 / CW, 1 / CH); gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.accValid = true; }
    gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    this._endDrawStats();
  }
}

/* ---------------- time-of-day presets (sky colours sampled from the brochure renditions) ---------------- */
const TOD = {
  day:  { sunDir: V3.norm([0.45, 0.78, 0.42]), sunCol: [2.7, 2.5, 2.25], skyTop: col('#4F7FBF'), skyMid: col('#8FB2D9'), skyHor: col('#D7E1E6'),
          skyAmb: [0.36, 0.42, 0.52], gndAmb: [0.20, 0.19, 0.16], night: 0, exposure: 0.95, fog: 0.00032, lampGain: .35,
          sky: null, bloom: .12, bloomThresh: 2.2, grade: { sat: 1.06, contrast: .2, lift: [0, .001, .003], gain: [1.01, 1.0, .985], vig: .14 } },
  dusk: { sunDir: V3.norm([-0.82, 0.11, 0.30]), sunCol: [0.95, 0.56, 0.42], skyTop: col('#7A7BAE'), skyMid: col('#968CB6'), skyHor: col('#BEA5C0'),
          skyAmb: [0.32, 0.29, 0.44], gndAmb: [0.14, 0.11, 0.11], night: 0.6, exposure: 1.0, fog: 0.00024, lampGain: 1.1,
          sky: { key: 'dusk', el: 0.5, rot: .15 }, bloom: .24, bloomThresh: 1.9, grade: { sat: 1.05, contrast: .2, lift: [.003, .001, .006], gain: [1.02, .995, 1.0], vig: .16 } },
  night:{ sunDir: V3.norm([0.25, 0.55, -0.5]), sunCol: [0.22, 0.28, 0.45], skyTop: col('#1A366C'), skyMid: col('#244680'), skyHor: col('#385F99'),
          skyAmb: [0.09, 0.12, 0.22], gndAmb: [0.04, 0.04, 0.05], night: 1, exposure: 1.35, fog: 0.00045, lampGain: .8,
          sky: { key: 'night', el: 0.55, rot: .3 }, bloom: .36, bloomThresh: 1.4, grade: { sat: 1.03, contrast: .16, lift: [0, .003, .01], gain: [1.01, 1.0, 1.0], vig: .2 } }
};
const TOD_INT = { day: V3.norm([0.42, 0.46, -0.78]), dusk: V3.norm([-0.5, -0.08, -0.84]), night: V3.norm([0.2, 0.5, -0.84]) };   // dusk = blue hour: sun just below the horizon
