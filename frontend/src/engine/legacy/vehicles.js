/* =====================================================================
   VEHICLES — modelled bodies, not boxes. Every body is a skin lofted through cross-sections along its length (rounded in plan at the
   nose and tail, sides that tuck in at the sill and lean in above the belt line, wheel arches cut into the flanks, crowned bonnet and
   roof), with smooth shading, a lacquered paint material, dark glazing, tyres with rounded shoulders on dished rims, lamps, mirrors
   and plain number plates. Saloon, hatchback, SUV, van, auto-rickshaw, mini goods carrier, city bus and lorry.
   Generic shapes only: no makes, badges, operator names or registration numbers.
   Local +x is forward, y up, +z the off side (traffic keeps left, so kerb-side doors are on -z); the vehicle stands on y = 0.
   lod 0 = full detail (near the plot), 1 = lighter skin and wheels (far traffic).
   ===================================================================== */
const vxL = (a, q, t) => a + (q - a) * t, vxC = (v, a, q) => Math.max(a, Math.min(q, v));
function vxPoly(P, x) { // piecewise-linear profile [[x, y]…] (x rising) read at x
  if (x <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const a = P[i - 1], q = P[i]; return a[1] + (q[1] - a[1]) * (x - a[0]) / Math.max(1e-6, q[0] - a[0]); }
  return P[P.length - 1][1]; }
function vxStations(keys, tol = .034) { const o = []; for (const x of [...keys].sort((a, q) => a - q)) if (!o.length || x - o[o.length - 1] > tol) o.push(x); return o; }
const vxArch = (xa, Ra, lod) => (lod ? [-1, -.55, .55, 1] : [-1, -.86, -.5, 0, .5, .86, 1]).map(k => xa + k * Ra);
/* skin through the sections: sec(x) gives the half section [[y, z]…] from the bottom edge up to the centre line of the top; it is mirrored.
   face(band, xMid, side) and the cap functions return [colour, material, prm] or null for an opening. */
function vxLoft(b, xs, sec, bands, face, capF, capR) {
  const n = xs.length, S = xs.map(sec), K = S[0].length, UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const s of [1, -1]) { const G = S.map((q, i) => q.map(p => [xs[i], p[0], s * p[1]]));
    const N = G.map((row, i) => row.map((p, j) => { const a = G[Math.max(0, i - 1)][j], c = G[Math.min(n - 1, i + 1)][j], lo = row[Math.max(0, j - 1)], hi = j < K - 1 ? row[j + 1] : [p[0], row[j - 1][1], -row[j - 1][2]];
      const nn = V3.cross(V3.sub(c, a), V3.sub(hi, lo)), l = Math.hypot(nn[0], nn[1], nn[2]); return l > 1e-9 ? [s * nn[0] / l, s * nn[1] / l, s * nn[2] / l] : [0, 0, s]; }));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < K - 1; j++) { const f = face(bands[j], (xs[i] + xs[i + 1]) / 2, s); if (!f) continue;
      b.card([G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]], [N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1]], f[0], f[1], f[2], UV); } }
  for (const [i, cap, nx] of [[n - 1, capF, 1], [0, capR, -1]]) if (cap) { const q = S[i], x = xs[i];
    for (let j = 0; j < K - 1; j++) { const f = cap(bands[j]); if (f) b.quad([[x, q[j][0], -q[j][1]], [x, q[j][0], q[j][1]], [x, q[j + 1][0], q[j + 1][1]], [x, q[j + 1][0], -q[j + 1][1]]], [nx, 0, 0], f[0], f[1], f[2]); } } }
function vxWheel(b, x, z, r, w, seg, s, hub, lod) { // s = the side its face is on; tyre with a rounded shoulder, dished rim (far traffic: plain tyre, flat rim)
  b.push(Builder.RX(Math.PI / 2, x, r, z)); const o = s * w / 2, k = s * Math.min(.04, w * .2);
  if (lod) { b.lathe(0, 0, 0, s > 0 ? [[r, -w / 2], [r, o], [r * .63, o]] : [[r * .63, o], [r, o], [r, w / 2]], '#141414', MAT.PLAIN, 0, seg);
    b.lathe(0, 0, 0, s > 0 ? [[r * .63, o - .012], [0, o - .03]] : [[0, o + .03], [r * .63, o + .012]], hub || '#B9BDC2', MAT.METAL, .45, seg); b.pop(); return; }
  b.lathe(0, 0, 0, s > 0 ? [[r, -w / 2], [r, o - k], [r * .93, o], [r * .63, o]] : [[r * .63, o], [r * .93, o], [r, o - k], [r, w / 2]], '#141414', MAT.PLAIN, 0, seg);
  b.lathe(0, 0, 0, s > 0 ? [[r * .63, o - .012], [r * .2, o - .05], [0, o - .035]] : [[0, o + .035], [r * .2, o + .05], [r * .63, o + .012]], hub || '#B9BDC2', MAT.METAL, .45, seg); b.pop(); }
function vxSheet(b, x0, x1, y0, y1, w, c) { vxLoft(b, [x0, x1], () => [[y0, w], [y1 - .2, w], [y1 - .05, w * .78], [y1, 0]], ['a', 'a', 'a'], () => [c, MAT.FABRIC, 0], () => [c, MAT.FABRIC, 0], () => [c, MAT.FABRIC, 0]); }
const VX_PAINT = ['#F2F2F0', '#F2F2F0', '#EDEDEA', '#F4F3EF', '#C9CDD2', '#C9CDD2', '#A4A8AD', '#7B8086', '#2B2D31', '#17181B', '#7A1F22', '#8C1D18', '#20304F', '#30445E', '#6B5A45', '#1F3B2C'];   // white leads, as on the road
const VX_GLASS = '#0B1016', VX_TRIM = '#15171A', VX_LAMP = '#FFF6DC', VX_TAIL = '#B3160F';
const VX_CAR = { // side profile of the top (tail to nose), belt line, cabin (rear-screen base to cowl), roof (its two ends), pillars, axles
  saloon: { L: 4.45, W: 1.74, H: 1.46, r: .32, ax: [-1.33, 1.37], hs: .2, tum: .78, nf: .17, nr: .13, belt: [.945, .955], cab: [-1.36, .98], roof: [-.8, .34], bp: -.2, cp: .3,
    top: [[-2.225, .58], [-2.2, .86], [-1.95, .955], [-1.36, .975], [-.8, 1.4], [-.15, 1.46], [.34, 1.43], [.98, .985], [1.55, .9], [2.0, .8], [2.2, .66], [2.225, .56]] },
  hatch: { L: 3.8, W: 1.68, H: 1.5, r: .3, ax: [-1.2, 1.22], hs: .2, tum: .8, nf: .17, nr: .1, belt: [.95, .96], cab: [-1.83, .86], roof: [-1.55, .2], bp: -.42, cp: .2,
    top: [[-1.9, .6], [-1.88, .92], [-1.83, .98], [-1.55, 1.44], [-.6, 1.5], [.2, 1.46], [.86, .99], [1.4, .92], [1.75, .82], [1.88, .68], [1.9, .58]] },
  suv: { L: 4.6, W: 1.86, H: 1.72, r: .37, ax: [-1.38, 1.4], hs: .27, tum: .82, nf: .14, nr: .08, belt: [1.11, 1.12], cab: [-2.22, 1.0], roof: [-1.95, .25], bp: -.36, cp: .22, clad: 1,
    top: [[-2.3, .72], [-2.28, 1.08], [-2.22, 1.14], [-1.95, 1.66], [-.8, 1.72], [.25, 1.68], [1.0, 1.15], [1.6, 1.08], [2.1, .98], [2.28, .82], [2.3, .7]] },
  van: { L: 4.9, W: 1.9, H: 1.98, r: .34, ax: [-1.5, 1.6], hs: .25, tum: .86, nf: .13, nr: .05, belt: [1.22, 1.21], cab: [-2.4, 1.95], roof: [-2.25, 1.15], bp: .55, cp: .25,
    top: [[-2.45, .7], [-2.44, 1.2], [-2.4, 1.25], [-2.25, 1.92], [-.8, 1.98], [1.15, 1.94], [1.95, 1.24], [2.3, 1.05], [2.43, .85], [2.45, .7]] } };
const VX_DIM = { saloon: [2.25, .9, 1.5], hatch: [1.95, .87, 1.5], suv: [2.32, .96, 1.75], van: [2.5, .98, 2.0], auto: [1.4, .7, 1.8], tempo: [2.0, .8, 1.9], bus: [6.05, 1.3, 3.4], lorry: [4.7, 1.3, 3.2] };   // half length, half width, height
function vxCar(b, V, c, lod, panel) {
  const hw = V.W / 2, L2 = V.L / 2, Ra = V.r + .075, paint = [c, MAT.PAINT, 0], glass = [VX_GLASS, MAT.PAINT, 1], trim = [VX_TRIM, MAT.PLAIN, 0];
  const plan = x => { const tf = vxC((x - (L2 - 1)) / 1, 0, 1), tr = vxC((-x - (L2 - .9)) / .9, 0, 1); return hw * (1 - V.nf * tf * tf * tf - V.nr * tr * tr * tr); };
  const bottom = x => { let y = V.hs + .1 * Math.pow(vxC((Math.abs(x) - (L2 - .45)) / .45, 0, 1), 2); for (const xa of V.ax) { const d = Math.abs(x - xa); if (d < Ra) y = Math.max(y, V.r + Math.sqrt(Ra * Ra - d * d)); } return y; };
  const sec = x => { const w = plan(x), yb = bottom(x), yt = vxPoly(V.top, x), cab = x > V.cab[0] + 1e-4 && x < V.cab[1] - 1e-4; let P;
    if (cab) { const yE = vxL(V.belt[0], V.belt[1], (x - V.cab[0]) / (V.cab[1] - V.cab[0])), yR = Math.max(yt, yE + .012), g = vxC((yR - yE) / (V.H - V.belt[1]), 0, 1), tw = w * (.965 - (.965 - V.tum) * g);
      P = [[yb, w * .95], [yb + (yE - yb) * .3, w * .99], [yb + (yE - yb) * .68, w], [yE, w * .965], [yR - .04 * g, tw], [yR - .008 * g, tw * .9], [yR, 0]]; }
    else { const yE = yt - .035; P = [[yb, w * .95], [yb + (yE - yb) * .3, w * .99], [yb + (yE - yb) * .68, w], [yE, w * .965], [yt - .012, w * .9], [yt - .004, w * .6], [yt, 0]]; }
    return lod ? [P[0], P[2], P[3], P[4], P[6]] : P; };
  const bands = lod ? ['side', 'side', 'glass', 'roof'] : ['sill', 'side', 'side', 'glass', 'rail', 'roof'];
  const face = (band, xm) => { if (band === 'sill') return V.clad ? trim : paint; if (xm < V.cab[0] || xm > V.cab[1]) return paint;
    if (band === 'glass') return Math.abs(xm - V.bp) < .05 ? trim : xm < V.cab[0] + V.cp || (panel && xm < V.bp) ? paint : glass;
    if (band === 'roof') return xm < V.roof[0] || xm > V.roof[1] ? glass : paint; return paint; };
  const xs = vxStations([...V.top.map(p => p[0]), ...V.ax.flatMap(xa => vxArch(xa, Ra, lod)), ...(lod ? [] : [V.bp - .05, V.bp + .05, L2 - .5, -L2 + .45]), V.cab[0] + V.cp]);
  vxLoft(b, xs, sec, bands, face, q => q === 'sill' ? trim : paint, q => q === 'sill' ? trim : paint);
  b.box(-L2 + .45, V.hs + .02, -(hw - .1), L2 - .55, V.belt[0] - .1, hw - .1, '#0B0C0D');                                                              // floor pan and arch liners
  const seg = lod ? 8 : 12; for (const xa of V.ax) for (const s of [1, -1]) vxWheel(b, xa, s * (hw - .115), V.r, .21, seg, s, null, lod);
  const wf = plan(L2), wr = plan(-L2), yn = vxPoly(V.top, L2 - .03), yr = vxPoly(V.top, -L2 + .03), yf0 = bottom(L2);
  for (const s of [-1, 1]) { if (lod) { b.quad([[L2 + .012, yn - .2, s * wf * .5], [L2 + .012, yn - .2, s * wf * .96], [L2 + .012, yn - .07, s * wf * .96], [L2 + .012, yn - .07, s * wf * .5]], [1, 0, 0], VX_LAMP, MAT.LED, .5);
      b.quad([[-L2 - .012, yr - .2, s * wr * .52], [-L2 - .012, yr - .2, s * wr * .97], [-L2 - .012, yr - .05, s * wr * .97], [-L2 - .012, yr - .05, s * wr * .52]], [-1, 0, 0], VX_TAIL, MAT.LED, .35); continue; }
    b.box(L2 - .05, yn - .2, s * wf * .5, L2 + .012, yn - .07, s * wf * .96, VX_LAMP, MAT.LED, .5);                                                     // head lamps
    b.box(-L2 - .012, yr - .2, s * wr * .52, -L2 + .05, yr - .05, s * wr * .97, VX_TAIL, MAT.LED, .35);                                                 // tail lamps
    if (!lod) b.box(V.cab[1] - .33, V.belt[1] + .03, s * (hw - .02), V.cab[1] - .18, V.belt[1] + .15, s * (hw + .17), c, MAT.PAINT, 0); }        // door mirrors
  b.box(L2 - .02, yf0 + .06, -wf * .46, L2 + .008, yn - .2, wf * .46, '#0E0F11'); if (lod) return;                                                    // grille
  b.box(L2 + .006, yf0 + .08, -.25, L2 + .016, yf0 + .19, .25, '#F4F4F0'); b.box(-L2 - .016, yr - .36, -.25, -L2 - .006, yr - .25, .25, '#F4F4F0'); }   // plain plates
function vehicle(b, kind, x, y, z, ry, R, lod) { lod = lod ? 1 : 0;
  b.at(x, y, z, ry, () => { const X = b.X, D = VX_DIM[kind]; if (X && D) (b.vehicles = b.vehicles || []).push([X[9], X[10], X[11], X[0], X[6], D[0], D[1], D[2]].map(v => Math.round(v * 1000) / 1000));   // where it stands (for the renders' clear view of the facade)
    const seg = lod ? 8 : 12, pick = a => a[Math.floor(R() * a.length)];
    if (VX_CAR[kind]) { const panel = kind === 'van' && R() < .55; vxCar(b, VX_CAR[kind], panel ? '#EFEFEC' : pick(VX_PAINT), lod, panel); return; }
    if (kind === 'auto') { // auto-rickshaw: black body, yellow hood (the Pune livery), one wheel under the nose, open sides
      const blk = ['#16171A', MAT.PAINT, 0], yel = ['#E2B11C', MAT.FABRIC, 0], gl = [VX_GLASS, MAT.PAINT, 1], top = [[-1.32, 1.56], [-1.2, 1.7], [-.2, 1.76], [.74, 1.68], [1.08, .99], [1.26, .86], [1.33, .62]];
      const plan = x => .65 * (1 - .7 * Math.pow(vxC((x - .28) / 1.05, 0, 1), 1.7)), bottom = x => { let yb = .27 + .3 * vxC((x - .5) / .7, 0, 1); const d = Math.abs(x + .9); if (d < .27) yb = Math.max(yb, .2 + Math.sqrt(.0729 - d * d)); return yb; };
      const sec = x => { const w = plan(x), yb = bottom(x), yt = vxPoly(top, x);
        if (x < 1.08 - 1e-4) { const yR = Math.max(yt, .972), g = vxC((yR - .96) / .8, 0, 1), tw = w * (1 - .06 * g); return [[yb, w * .95], [yb + (.96 - yb) * .5, w], [.96, w], [yR - .1 * g, tw], [yR - .02 * g, tw * .82], [yR, 0]]; }
        return [[yb, w * .95], [yb + (yt - .03 - yb) * .5, w], [yt - .03, w], [yt - .012, w * .9], [yt - .004, w * .6], [yt, 0]]; };
      vxLoft(b, vxStations([...top.map(p => p[0]), ...vxArch(-.9, .27, 1), -.7, .5, .9]), sec, ['sill', 'side', 'open', 'rail', 'roof'],
        (q, xm) => xm > 1.08 ? blk : q === 'open' ? (xm < -.7 ? yel : xm > .74 ? gl : null) : q === 'rail' ? (xm > .74 ? blk : yel) : q === 'roof' ? (xm > .74 ? gl : yel) : blk,
        () => blk, q => q === 'open' || q === 'rail' || q === 'roof' ? yel : blk);
      b.box(-1.25, .3, -.56, .55, .42, .56, '#101112'); b.box(-1.12, .42, -.56, -.52, .8, .56, '#4A3324', MAT.FABRIC, 0); b.box(-1.2, .78, -.56, -1.06, 1.3, .56, '#4A3324', MAT.FABRIC, 0);                  // floor, passenger bench and its back
      b.box(.02, .42, -.22, .36, .74, .22, '#4A3324', MAT.FABRIC, 0); b.box(-.04, .42, -.5, 0, 1.0, .5, '#16171A'); b.box(-1.335, 1.14, -.3, -1.29, 1.42, .3, VX_GLASS, MAT.PAINT, 1);                       // driver's seat, partition, rear window
      vxWheel(b, 1.0, .028, .2, .056, seg, 1, '#2A2B2D', lod); vxWheel(b, 1.0, -.028, .2, .056, seg, -1, '#2A2B2D', lod); b.box(.78, .405, -.09, 1.22, .47, .09, '#16171A', MAT.PAINT, 0);                // front wheel and its mudguard
      for (const s of [1, -1]) vxWheel(b, -.9, s * .56, .2, .12, seg, s, '#2A2B2D', lod);
      b.box(1.3, .74, -.09, 1.345, .86, .09, VX_LAMP, MAT.LED, .5); for (const s of [-1, 1]) b.box(-1.335, .7, s * .4, -1.31, .8, s * .58, VX_TAIL, MAT.LED, .35); b.box(-1.345, .5, -.2, -1.33, .6, .2, '#E8C53A'); return; }
    if (kind === 'tempo') { // mini goods carrier: a forward-control cab and a drop-side load bed
      const c = pick(['#F1F1EE', '#F1F1EE', '#E9E4D2', '#C8D3DC', '#D8B13A']), pt = [c, MAT.PAINT, 0], gl = [VX_GLASS, MAT.PAINT, 1], tr = [VX_TRIM, MAT.PLAIN, 0], top = [[.62, 1.82], [1.3, 1.82], [1.74, 1.16], [1.9, 1.05], [1.93, .6]];
      const bottom = x => { let yb = .36; const d = Math.abs(x - 1.3); if (d < .34) yb = Math.max(yb, .27 + Math.sqrt(.1156 - d * d)); return yb; }, plan = x => .75 * (1 - .12 * Math.pow(vxC((x - 1.3) / .63, 0, 1), 3));
      const sec = x => { const w = plan(x), yb = bottom(x), yt = vxPoly(top, x), yE = 1.08;
        if (x < 1.74 - 1e-4) { const g = vxC((yt - yE) / .74, 0, 1), tw = w * (.97 - .1 * g); return [[yb, w * .96], [yb + (yE - yb) * .55, w], [yE, w * .97], [yt - .04 * g, tw], [yt - .008 * g, tw * .88], [yt, 0]]; }
        return [[yb, w * .96], [yb + (yt - .03 - yb) * .55, w], [yt - .03, w * .97], [yt - .012, w * .9], [yt - .004, w * .6], [yt, 0]]; };
      vxLoft(b, vxStations([...top.map(p => p[0]), ...vxArch(1.3, .34, lod), .72, 1.22]), sec, ['sill', 'side', 'glass', 'rail', 'roof'],
        (q, xm) => q === 'sill' ? tr : q === 'glass' ? (xm > .72 && xm < 1.74 ? gl : pt) : q === 'roof' && xm > 1.3 && xm < 1.74 ? gl : pt, q => q === 'sill' ? tr : pt, q => q === 'glass' ? gl : pt);
      b.box(-1.9, .42, -.4, 1.6, .6, .4, '#141516'); b.box(.72, .36, -.66, 1.75, 1.0, .66, '#0B0C0D');                                                                                                     // chassis, cab floor
      b.box(-1.93, .6, -.76, .56, .68, .76, '#2A2B2D'); for (const s of [-1, 1]) b.box(-1.93, .68, s * .72, .56, 1.04, s * .76, c, MAT.PAINT, 0); b.box(-1.93, .68, -.76, -1.89, 1.04, .76, c, MAT.PAINT, 0); b.box(.52, .68, -.76, .56, 1.3, .76, c, MAT.PAINT, 0);   // load bed and its drop sides, headboard
      if (R() < .7) vxSheet(b, -1.84, .46, .68, 1.08 + R() * .5, .68, pick(['#7B8792', '#8C7A5E', '#5E6B4C', '#9A9488']));                                                           // sheeted load
      for (const s of [1, -1]) { vxWheel(b, 1.3, s * .64, .27, .17, seg, s, '#3A3B3E', lod); vxWheel(b, -1.15, s * .64, .27, .17, seg, s, '#3A3B3E', lod); b.box(1.9, .72, s * .32, 1.94, .86, s * .64, VX_LAMP, MAT.LED, .5); b.box(-1.945, .46, s * .5, -1.92, .58, s * .72, VX_TAIL, MAT.LED, .35);
        if (!lod) b.box(1.5, 1.2, s * .74, 1.6, 1.42, s * .9, VX_TRIM); }
      b.box(1.925, .4, -.72, 1.96, .56, .72, VX_TRIM); return; }
    if (kind === 'bus') { // 12 m low-floor city bus; doors on the kerb side
      const lv = pick([['#B3261E', '#EFE7D2', '#B3261E'], ['#B3261E', '#EFE7D2', '#B3261E'], ['#2C66A8', '#F1F1EE', '#F1F1EE'], ['#2E7D5B', '#F1F1EE', '#F1F1EE']]), pt = [lv[0], MAT.PAINT, 0], wb = [lv[1], MAT.PAINT, 0], up = [lv[2], MAT.PAINT, 0], gl = [VX_GLASS, MAT.PAINT, 1], tr = [VX_TRIM, MAT.PLAIN, 0], rf = ['#E9E9E6', MAT.PAINT, 0];
      const hw = 1.275, axs = [-3.1, 3.7], Ra = .58, plan = x => hw * (1 - .07 * Math.pow(vxC((Math.abs(x) - 5.45) / .55, 0, 1), 2.4));
      const bottom = x => { let yb = .33; for (const xa of axs) { const d = Math.abs(x - xa); if (d < Ra) yb = Math.max(yb, .5 + Math.sqrt(Ra * Ra - d * d)); } return yb; };
      const sec = x => { const w = plan(x), yb = bottom(x); return [[yb, w * .975], [yb + (1.3 - yb) * .45, w], [1.3, w], [1.52, w], [2.62, w * .985], [2.98, w * .955], [3.1, w * .74], [3.15, 0]]; };
      vxLoft(b, vxStations([-6, -5.85, -5.45, 5.45, 5.85, 6, ...axs.flatMap(xa => vxArch(xa, Ra, lod))]), sec, ['skirt', 'lower', 'waist', 'glass', 'frieze', 'cove', 'roof'],
        (q, xm) => q === 'skirt' ? (Math.abs(xm) > 5.45 ? tr : pt) : q === 'lower' ? pt : q === 'waist' ? wb : q === 'glass' ? (Math.abs(xm) > 5.85 ? up : gl) : q === 'frieze' ? up : rf,
        q => q === 'skirt' ? tr : q === 'lower' ? pt : q === 'waist' || q === 'glass' ? gl : q === 'frieze' ? tr : rf, q => q === 'skirt' ? tr : q === 'glass' ? gl : q === 'lower' ? pt : q === 'waist' ? wb : q === 'frieze' ? up : rf);
      for (let px = -5.0; px < 5.5; px += 1.48) for (const s of [-1, 1]) b.box(px - .05, 1.5, s * (hw - .01), px + .05, 2.64, s * (hw + .012), VX_TRIM);                                                  // window pillars
      for (const [d0, d1] of [[4.25, 5.35], [-.75, .55]]) { b.box(d0, .4, -(hw + .014), d1, 2.56, -(hw - .02), VX_GLASS, MAT.PAINT, 1); b.box((d0 + d1) / 2 - .025, .4, -(hw + .02), (d0 + d1) / 2 + .025, 2.56, -(hw + .01), VX_TRIM); for (const e of [d0, d1]) b.box(e - .03, .4, -(hw + .02), e + .03, 2.6, -(hw + .008), VX_TRIM); }   // door leaves
      b.box(-2.9, 3.12, -.92, 1.3, 3.34, .92, '#E4E4E1', MAT.PAINT, 0); b.box(6.0, 2.7, -.86, 6.012, 2.94, .86, '#17140E'); b.box(6.008, 2.74, -.78, 6.018, 2.9, .78, '#F0A93B', MAT.LED, .4); b.box(6.0, 1.42, -.03, 6.014, 2.6, .03, VX_TRIM);                        // roof unit, route board (lit, left blank), screen divider
      for (const s of [-1, 1]) { b.box(5.99, .72, s * .6, 6.015, .92, s * 1.1, VX_LAMP, MAT.LED, .5); b.box(-6.015, .86, s * .72, -5.99, 1.14, s * 1.12, VX_TAIL, MAT.LED, .35);
        b.box(5.72, 2.1, s * (hw - .08), 5.8, 2.16, s * (hw + .3), VX_TRIM); b.box(5.68, 1.72, s * (hw + .22), 5.84, 2.2, s * (hw + .34), VX_TRIM);                                                   // mirrors on their arms
        for (const xa of axs) vxWheel(b, xa, s * (hw - .16), .5, .3, lod ? 10 : 14, s, '#8D9196', lod); }
      b.box(-5.9, .33, -1.1, 5.9, 1.0, 1.1, '#0B0C0D'); b.box(6.008, .5, -.26, 6.018, .62, .26, '#F0C93A'); b.box(-6.018, .56, -.26, -6.008, .68, .26, '#F0C93A'); return; }
    if (kind === 'lorry') { // two-axle goods lorry: forward-control cab, high-sided steel body under a sheet
      const cc = pick(['#C8541B', '#2D5F8A', '#8E2A1E', '#D9B13B', '#3F6B3A', '#E9E6DC']), lc = pick(['#7B8792', '#8C7A5E', '#5F6B76', '#9A9488', '#6E5B48']), pt = [cc, MAT.PAINT, 0], gl = [VX_GLASS, MAT.PAINT, 1], tr = [VX_TRIM, MAT.PLAIN, 0];
      const top = [[2.62, 2.84], [4.02, 2.84], [4.46, 1.6], [4.6, 1.5], [4.62, .9]], hw = 1.22, Ra = .6, rib = mixc(lc, '#000000', .3);
      const bottom = x => { let yb = .86; const d = Math.abs(x - 3.6); if (d < Ra) yb = Math.max(yb, .5 + Math.sqrt(Ra * Ra - d * d)); return yb; }, plan = x => hw * (1 - .1 * Math.pow(vxC((x - 4.0) / .62, 0, 1), 3));
      const sec = x => { const w = plan(x), yb = bottom(x), yt = vxPoly(top, x), yE = 1.52;
        if (x < 4.46 - 1e-4) { const g = vxC((yt - yE) / 1.3, 0, 1), tw = w * (.985 - .07 * g); return [[yb, w * .97], [yb + (yE - yb) * .5, w], [yE, w * .985], [yt - .06 * g, tw], [yt - .012 * g, tw * .86], [yt, 0]]; }
        return [[yb, w * .97], [yb + (yt - .03 - yb) * .5, w], [yt - .03, w * .985], [yt - .012, w * .9], [yt - .004, w * .6], [yt, 0]]; };
      vxLoft(b, vxStations([...top.map(p => p[0]), ...vxArch(3.6, Ra, lod), 2.72, 3.08, 4.2]), sec, ['sill', 'side', 'glass', 'rail', 'roof'],
        (q, xm) => q === 'glass' ? (xm > 3.08 && xm < 4.46 ? gl : pt) : q === 'roof' && xm > 4.02 && xm < 4.46 ? gl : pt, q => q === 'sill' ? tr : pt, () => pt);
      b.box(3.7, 2.84, -1.06, 4.16, 3.02, 1.06, cc, MAT.PAINT, 0); b.box(4.6, 1.08, -.72, 4.632, 1.4, .72, '#0E0F11'); b.box(4.6, .6, -1.2, 4.68, .88, 1.2, VX_TRIM);                                // crown board over the screen, grille, bumper
      b.box(2.7, .9, -1.1, 4.5, 1.5, 1.1, '#0B0C0D'); b.box(-4.5, .62, -.5, 4.3, 1.0, .5, '#151617');                                                                                                      // cab floor, chassis rails
      b.box(-4.6, 1.02, -1.25, 2.5, 1.18, 1.25, '#2A2B2D'); b.box(-4.6, 1.18, -1.25, 2.5, 2.6, 1.25, lc, MAT.PAINT, 0);                                                                                   // deck, load body
      for (let rx = -4.52; rx < 2.5; rx += 1.16) for (const s of [-1, 1]) b.box(rx, 1.18, s * 1.25, rx + .09, 2.6, s * 1.285, rib); for (const s of [-1, 1]) b.box(-4.6, 1.85, s * 1.25, 2.5, 1.93, s * 1.28, rib);
      vxSheet(b, -4.56, 2.46, 2.56, 3.0 + R() * .25, 1.21, pick(['#6F7C63', '#8A8676', '#5D6E7F', '#927C57']));                                                                     // sheeted load
      for (const s of [-1, 1]) { vxWheel(b, 3.6, s * 1.04, .5, .28, lod ? 10 : 14, s, '#8D9196', lod); vxWheel(b, -2.7, s * .93, .5, .52, lod ? 10 : 14, s, '#8D9196', lod);
        b.box(4.61, .92, s * .78, 4.64, 1.1, s * 1.12, VX_LAMP, MAT.LED, .5); b.box(-4.63, 1.04, s * .78, -4.6, 1.16, s * 1.2, VX_TAIL, MAT.LED, .35); b.box(-3.34, .34, s * .68, -3.3, 1.02, s * 1.2, VX_TRIM);   // lamps, mud flaps
        if (!lod) { b.box(4.3, 1.9, s * 1.2, 4.36, 2.3, s * 1.44, VX_TRIM); b.box(.3, .52, s * .62, 1.5, .9, s * 1.1, '#3A3C40', MAT.METAL, .5); } }                                                        // mirrors, tank and tool box
      b.box(-4.62, .5, -1.2, -4.56, .64, 1.2, VX_TRIM); b.box(4.68, .68, -.25, 4.69, .8, .25, '#F0C93A'); return; }
  }); }
function vxPick(R, main) { const q = R(); return main ? (q < .24 ? 'hatch' : q < .44 ? 'saloon' : q < .58 ? 'suv' : q < .76 ? 'auto' : q < .82 ? 'van' : q < .88 ? 'tempo' : q < .94 ? 'bus' : 'lorry') : (q < .4 ? 'hatch' : q < .64 ? 'saloon' : q < .8 ? 'suv' : q < .93 ? 'auto' : 'tempo'); }
