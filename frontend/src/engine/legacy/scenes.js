'use strict';
/* =====================================================================
   SCENES · exterior site model + parametric interiors
   Coordinates: metres. +x east, +z south (city view / Lullanagar Road), -z north (hill view)
   ===================================================================== */
/* approved finish schedule (Nyati Elenor colour codes, 18-04-2025): A Absolute White L161 · B Silver Grey 0615 · C Grey Matter 8304 (Asian Paints texture paint)
   D Alstone louvers Dark Teak AL-VF-1102 · E MS jali wooden finish · F/H MS sheet & jali bronze hairline · G MS sheet black hairline · I statuario · J Tiara 0978 · K GRC wooden finish */
const SITE_MP = true;   // the site follows the brochure master plan (site.js); the earlier layout stays below behind this switch
const FIN_A = '#F3F2ED', FIN_B = '#B8B9B4', FIN_C = '#838584', FIN_D = '#80583B', FIN_E = '#75553B', FIN_F = '#866546', FIN_G = '#3A3A39', FIN_J = '#CFCFCD';
const XC = { white: FIN_A, white2: '#E4E1D8', slate: '#3E4C6C', slateDk: '#323D57', bronze: FIN_D, wood: '#9C6B45', soffit: '#A8764D',
  pave: '#B0AA9F', pave2: '#A39D91', lawn: '#5A8A34', hedge: '#2F5A26', water: '#2FAFC8', asphalt: '#3A3B3E', court: '#2E5AA6',
  rubber: '#B4553C', glass: '#1A2433', dark: '#25262A', metal: '#8E9296' };
/* Tower A end: parametric louvre relief traced from Elevation 02 (33 × 97 samples over 23.3 × 74.3 m, base-36 depth; 0 = field, z = crest) */
const WAVE_HF = 'c5557ph45555epvyzr75555gys755555c60107q801002cmuyye010003qye0100067010iq401113dnuzs4011110ayu5011077004pk111113dqwzn21111111nzh01107700are011113dovyf11111110axq50107701fp8011103cmuxa011111102oub0107703im4011113cmuxb011111110fug1107705kj2111113cnuzg0111111108rj3107706kg1111111cnuzn1111111104nl5007707lg11111108nuzw8011111112jm7007707kj21111113jvyzk111111111gm8107707ko70111110atyzw901111110em9107707ksj11111112kzzyn30111110em9107705jrud01111106tzxtc1111110dl9107703irxva0111110eyysj5011110em9107701eswzu80111112ozsk8111111gma2077008qxzzs6011110avtk9211111im91077012lxzzzm3111112ntka211102lm92077010bwzzyud011110ftka211105om920770112ozzyul401110brka211109rl910770110cyzyun9011109rka21110etl9107701112pzyuod211109rk911111lul9107701110dyyunf31110brk811104suk91077011103rzunf50010etk50110bxtk81077011110hzunf62332iti30110kztl810770111108vunf75656nuf11104tztl810770111102ovnf61112nuc0110cyytl700770111110hvnf61103pt90111mzytl600770111110btof61103qs70106uzytk5007701111106qof61102pt7010exzytj4007701111104nof61111kq5012myzytj3007701111102lof61110571107qyzyth2107701111112kof6111100110csxzyug1107701111112kof6111111112gsyzyte1107701111112kof6111111104isyzytc0107701111103mof5111111106jsyzyta0107701111105oof4011101117jsyzys80107701111108roe2111251118jsyzzr5010770111110ctoc1111hp4018jsyzzp4010770111110jvn80104rs4018jsyzzn2110770111103qvk40109un2118jrxzzl1110770111109vvg1111fug0118jrxzzi011077011110izt90103js80118jrxzzg011077011104rzp30105mm30118jsxzye01107701110cyzi01108mg11118jsxzyc01107701101nzxb0111amb01118jrxzxb01107701109wzs50115hpd11118jsxzxa0110770111lzzm11115gl811118jsxzw90110770108uzzf01113ch301117jsxzw9011077011hxzw801113dg301106jsxzw9011077005owzs401113cg301105isxzxa01107701crwzm111113dh401113hsxzxc01107703hrwzh011113dj501111esxzye01107706jrxyc011114dk801110asxzzh01107709jrxx9011103cmc011105pyzzk1110771ajrxv6011113cnh111111jyzzo3010772bjrxu5011113cnn401110cxzzq5010772bkrxt5011113cmsb011104szyt9010772bkrxu5011112cmuk111110jzyuc010772bkrxv6011111amut6011109xyug110772bkrxxa0111108mtyg011112pzti210773ckrwzf0111105ltzq301110eytj400773ckrwzn1111112juyyb011106tuk600772ckrwzv7011111euyzm111111kul810772bkrwzzi0111109tyzv701110bsl910772bkrwyzt6011105qyzzg011104nm910771akrwzzyh011101lzzzp301111gm9207706jrwzzyr601221hzzzu901110ala207702frwzzyuf11464fyzywg111105ia2077007qwzzxul501105tzywm301102fa2077011hxzzyuna11111nzyvo801111ba20770106szzytnd21110hzyvpc111108a20770110izzyunf40110byzvpe211106a207701108wzxunf511106vzvpf3011049207701103rzxung611102qzvpg5111038207701111mzxunf611111lzvpg5111027207701110jzxunf611110gzvog6111026207701110izxunf611110byvog6111126207701110jzyunf6111108wwog6111116207701111lzxunf5111105twog6111116207701112pzxunf4011103qwog6111116207701105uzyuod2111112owog611112620770110byzyun80111111mwog611112720770110izzyuh21111110kwog611102720770103pzzzq601111110jwog611103820770108vzzwb011111110jwpg61110592077010fxzyg0111111110jwog611107a2077012kxzl11111111111lwog511119a2077005oyr401111111111nwog40111cb2077107rwc011111111103qwof31103fa2077009so3011111111105twoc11105ia207700bsf0111111111109wvo801109ka207700bq9011111110010gzvk21110fma207310an5011111123322nzub01102kma2030109l4011111145549vzm211106pla2100107k401111111110gzu701110ctla2102226ob12222101102pyd012222jvmb322';
const ATLAS = { nyati: [0, 0, .5, .125], logo: [0, .125, .5, .25], artA: [0, .25, .25, .5], artB: [.25, .25, .5, .5], leafA: [.5, 0, .75, .25], leafB: [.75, 0, 1, .25], frond: [.5, .25, 1, .375], palm: [.5, .5, .75, .6221], grass: [.5, .375, 1, .5], flower: [.75, .5, 1, .75], emblem: [0, .75, .25, 1] };
const AT_H = 2560 / 2048; for (const k in ATLAS) { ATLAS[k][1] /= AT_H; ATLAS[k][3] /= AT_H; }   // the atlas grew a photo-tree band below (2048 × 2560 units)
/* photoreal trees: baked from Poly Haven CC0 models (Island Tree 01/02, Jacaranda, Tree Small 02) and a procedural royal palm; two side views + a canopy top each */
const TREES_META = [{"id": "island_tree_01", "kind": "round", "size": [4.755, 5.027, 4.818], "ymin": -0.02, "S": 5.229, "Stop": 5.01, "tiles": [[0.0, 0, 0.125, 1], [0.125, 0, 0.25, 1], [0.25, 0, 0.375, 1]]}, {"id": "island_tree_02", "kind": "spread", "size": [4.208, 3.407, 4.071], "ymin": -0.017, "S": 4.376, "Stop": 4.376, "tiles": [[0.375, 0, 0.5, 1], [0.5, 0, 0.625, 1], [0.625, 0, 0.75, 1]]}, {"id": "jacaranda_tree", "kind": "shade", "size": [24.417, 19.469, 19.155], "ymin": -0.147, "S": 25.394, "Stop": 25.394, "tiles": [[0.75, 0, 0.875, 1], [0.875, 0, 1.0, 1], [0.0, 1, 0.125, 2]]}, {"id": "tree_small_02", "kind": "slender", "size": [2.917, 4.557, 4.292], "ymin": -0.024, "S": 4.739, "Stop": 4.464, "tiles": [[0.125, 1, 0.25, 2], [0.25, 1, 0.375, 2], [0.375, 1, 0.5, 2]]}, {"id": "palm_7", "kind": "palm", "size": [11.61, 16.23, 11.093], "ymin": 0, "S": 16.879, "Stop": 12.084, "tiles": [[0.5, 1, 0.625, 2], [0.625, 1, 0.75, 2], [0.75, 1, 0.875, 2]]}];
const TREE_SP = TREES_META.map(m => Object.assign({}, m, { uv: m.tiles.map(t => [t[0], (2048 + t[1] * 256) / 2560, t[2], (2048 + t[3] * 256) / 2560]) }));

function terrH(x, z) {
  if (REAL_CTX) return ctxTerr(x, z);   // real ground levels (context.js)
  let h = 0;
  const hx = (x + 80) / 430, hz = (z + 440) / 250; h += Math.exp(-(hx * hx + hz * hz) * 1.4) * 110;
  const gx = (x - 430) / 300, gz = (z + 270) / 220; h += Math.exp(-(gx * gx + gz * gz) * 1.6) * 58;
  const kx = (x + 520) / 260, kz = (z + 120) / 200; h += Math.exp(-(kx * kx + kz * kz) * 1.8) * 34;
  h += (fbm(x * .004 + 3, z * .004 + 7) - .45) * 26;
  const site = Math.max(Math.abs(x + 25) / 170, z < 0 ? -z / 125 : z / 140);
  h *= smooth(1, 1.75, site);
  if (z > 60) h *= 1 - smooth(60, 240, z) * .85;
  return Math.max(h, -.4);
}
/* The country beyond the mapped square (1 km around the towers), out to the horizon: the surveyed levels carry on as rolling ground and rise
   to the hill ranges that ring Pune: highest to the south and south-west (model +x, +z: Katraj, Sinhagad), a lower range to the south-east, low
   ground to the north. An impression of the far landscape, not surveyed terrain. */
const FAR_EDGE = 1056;
function farDir(x, z) { const a = Math.atan2(z, x); return .2 + .8 * Math.pow(Math.max(0, Math.cos(a - .55)), 1.3) + .42 * Math.pow(Math.max(0, Math.cos(a + .9)), 3); }
function farH(x, z) { const m = Math.max(Math.abs(x), Math.abs(z)), k = smooth(FAR_EDGE, 1750, m), h0 = terrH(x, z); if (k <= 0) return h0;
  const d = Math.hypot(x, z), roll = (fbm(x * .0009 + 5, z * .0009 + 2) - .5) * 70 * smooth(1100, 2600, d);
  const crest = 3900 + 900 * (fbm(x * .0003 + 3, z * .0003 + 6) - .5), rise = smooth(2300, crest, d) * (1 - .8 * smooth(crest + 500, 6100, d)), rid = 1 - Math.abs(2 * fbm(x * .00038 + 9, z * .00038 + 4) - 1);   // a crest line inside the modelled ground, falling away behind it
  return h0 + k * (roll + farDir(x, z) * rise * (110 + 330 * rid * rid) * (.7 + .6 * fbm(x * .0013 + 1, z * .0013 + 8))); }
function farUrban(x, z) { const d = Math.hypot(x, z) || 1; return smooth(-.25, .35, (x * .75 + z * .66) / d); }   // the city lies to the south and west; open land to the north and east

/* rounded frame lying in a vertical plane. axis 'x' => plane x=const ; 'z' => plane z=const */
/* facade-plane helpers: plane coordinates (u along the face, v = height, d = distance out of the face) → world */
function fplane(axis, p, s) { return axis === 'z' ? { W: (u, v, d) => [u, v, p + s * d], N: (nu, nv, nd) => [nu, nv, s * nd] } : { W: (u, v, d) => [p + s * d, v, u], N: (nu, nv, nd) => [s * nd, nv, nu] }; }
function rpath(P, r, n = 6) { // fillet the interior corners of a polyline
  const o = [P[0]];
  for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], p = P[i], c = P[i + 1];
    const u = [a[0] - p[0], a[1] - p[1]], v = [c[0] - p[0], c[1] - p[1]], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]), rr = Math.min(r, lu / 2, lv / 2);
    const A = [p[0] + u[0] / lu * rr, p[1] + u[1] / lu * rr], C = [p[0] + v[0] / lv * rr, p[1] + v[1] / lv * rr];
    for (let k = 0; k <= n; k++) { const t = k / n, q = 1 - t; o.push([q * q * A[0] + 2 * q * t * p[0] + t * t * C[0], q * q * A[1] + 2 * q * t * p[1] + t * t * C[1]]); } }
  o.push(P[P.length - 1]); return o; }
function ribbon(b, F, P, w, d0, d1, c, m = MAT.PLAIN, prm = 0) { // a band of width w following a polyline in a facade plane, standing d0…d1 off it (frame members, LED lines)
  const n = P.length, L = [], R = [], T = [];
  for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], e = P[Math.min(n - 1, i + 1)]; let tu = e[0] - a[0], tv = e[1] - a[1]; const l = Math.hypot(tu, tv) || 1; tu /= l; tv /= l;
    L.push([P[i][0] - tv * w / 2, P[i][1] + tu * w / 2]); R.push([P[i][0] + tv * w / 2, P[i][1] - tu * w / 2]); T.push([tu, tv]); }
  const solid = d1 - d0 > .02;
  for (let i = 0; i < n - 1; i++) { const l0 = L[i], l1 = L[i + 1], r0 = R[i], r1 = R[i + 1];
    b.quad([F.W(l0[0], l0[1], d1), F.W(l1[0], l1[1], d1), F.W(r1[0], r1[1], d1), F.W(r0[0], r0[1], d1)], F.N(0, 0, 1), c, m, prm);
    if (solid) { const tu = (T[i][0] + T[i + 1][0]) / 2, tv = (T[i][1] + T[i + 1][1]) / 2;
      b.quad([F.W(l0[0], l0[1], d0), F.W(l1[0], l1[1], d0), F.W(l1[0], l1[1], d1), F.W(l0[0], l0[1], d1)], F.N(-tv, tu, 0), c, m, prm);
      b.quad([F.W(r0[0], r0[1], d0), F.W(r1[0], r1[1], d0), F.W(r1[0], r1[1], d1), F.W(r0[0], r0[1], d1)], F.N(tv, -tu, 0), c, m, prm); } }
  if (solid) for (const i of [0, n - 1]) { const sg = i ? 1 : -1;
    b.quad([F.W(L[i][0], L[i][1], d0), F.W(R[i][0], R[i][1], d0), F.W(R[i][0], R[i][1], d1), F.W(L[i][0], L[i][1], d1)], F.N(T[i][0] * sg, T[i][1] * sg, 0), c, m, prm); }
}
function vframe(b, axis, px, cy, pc, w, h, band, d0, d1, r, c = XC.white, m = MAT.PLAIN, prm = 0) {
  const outer = rrect(0, 0, w, h, r, 6), inner = rrect(0, 0, w - 2 * band, h - 2 * band, Math.max(.2, r - band), 6);
  if (axis === 'x') b.push([0, 1, 0, 0, 0, 1, 1, 0, 0, px, cy, pc]); else b.push([1, 0, 0, 0, 0, 1, 0, 1, 0, pc, cy, px]);
  b.ring(outer, inner, d0, d1, c, m, prm); b.pop();
}
function palm(b, x, y, z, h, R) { b.cat('trees', () => { if (SITE_MP && SITE.onRoad(x, z, 1)) return; photoTree(b, x, y, z, h * 1.55 + R() * 1.5, 4, R); return; // photographic palm crown (from the entrance rendition) on crossed cards
  b.cyl(x, y, z, .26, y + h, '#7B6449', MAT.PLAIN, 0, 8, .17);
  const rc = ATLAS.palm, W = 6.2 + R() * 1.2, Hh = W * 250 / 512, a0 = R() * Math.PI;
  for (let k = 0; k < 3; k++) { const a = a0 + k * Math.PI / 3, ux = [Math.cos(a) * W / 2, 0, Math.sin(a) * W / 2];
    const yb = y + h - Hh * .62, yt = yb + Hh;
    const P = [[x - ux[0], yb, z - ux[2]], [x + ux[0], yb, z + ux[2]], [x + ux[0], yt, z + ux[2]], [x - ux[0], yt, z - ux[2]]];
    const N = [V3.norm([-ux[0], .6, -ux[2]]), V3.norm([ux[0], .6, ux[2]]), V3.norm([ux[0], 1.2, ux[2]]), V3.norm([-ux[0], 1.2, -ux[2]])];
    b.card(P, N, [1, 1, 1], MAT.PALM, 0, [[rc[0], rc[3]], [rc[2], rc[3]], [rc[2], rc[1]], [rc[0], rc[1]]]); } });
}
function treeTint(R) { const g = .74 + R() * .3; return [g * (.9 + R() * .14), g, g * (.82 + R() * .16)]; }   // natural variation between neighbours
const DBG_FLAGS = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('dbg')) || '';   // test hooks: ?dbg=notrees
/* Trees are impostors of the real 3D models (engine.js, GLSL_IMP): one viewer-facing quad per tree, showing the path-traced view of the model from the
   direction it is seen from. TREES_IMP: model height h, widest spread, and the frame sizes of the three view rings (work/imp2/pack.py). */
const TREES_IMP = [{"id":"island_tree_01","kind":"round","h":5.027,"hor":5.653,"S":[5.996,7.819,5.879]},{"id":"island_tree_02","kind":"spread","h":3.407,"hor":6.656,"S":[6.922,7.265,6.922]},{"id":"jacaranda_tree","kind":"shade","h":19.469,"hor":26.189,"S":[27.237,33.272,27.237]},{"id":"tree_small_02","kind":"slender","h":4.557,"hor":5.854,"S":[6.088,7.596,6.088]},{"id":"palm","kind":"palm","h":17.195,"hor":12.049,"S":[19.453,21.675,12.531]}];
function impTable() { const a = new Float32Array(24); TREES_IMP.forEach((t, i) => a.set([t.S[0], t.S[1], t.S[2], t.h / 2], i * 4)); return a; }
const IMP_ON = !DBG_FLAGS.includes('cards');   // ?dbg=cards: the earlier crossed cards, for comparison
function photoTree(b, x, y, z, h, s, R, tint) { if (DBG_FLAGS.includes('notrees')) return; const TC = tint || [1, 1, 1];
  b.cat('trees', () => {
  if (IMP_ON) { const T = TREES_IMP[s], t = R() * 6.2832, q = R(); R(); b.imp(x, y, z, h / T.h, s, t, q, s === 4 && !tint ? [.56, .62, .5] : TC); return; } // crossed photographic views + a canopy top card (alpha-tested, cast alpha shadows)
  const T = TREE_SP[s], k = h / T.size[1], W = T.S * k, a0 = R() * Math.PI, yb = y + T.ymin * k, F = rc => [[rc[0], rc[3]], [rc[2], rc[3]], [rc[2], rc[1]], [rc[0], rc[1]]];
  for (let v = 0; v < 2; v++) { const a = a0 + v * Math.PI / 2, ux = [Math.cos(a) * W / 2, 0, Math.sin(a) * W / 2];
    const P = [[x - ux[0], yb, z - ux[2]], [x + ux[0], yb, z + ux[2]], [x + ux[0], yb + W, z + ux[2]], [x - ux[0], yb + W, z - ux[2]]];
    const N = [V3.norm([-ux[0], .5, -ux[2]]), V3.norm([ux[0], .5, ux[2]]), V3.norm([ux[0], 1.3, ux[2]]), V3.norm([-ux[0], 1.3, -ux[2]])];
    b.card(P, N, TC, MAT.PALM, 0, F(T.uv[v])); }
  const Wt = T.Stop * k / 2, yt = yb + T.size[1] * k * (T.kind === 'palm' ? .9 : .7), c = Math.cos(a0), sn = Math.sin(a0), up = [0, 1, 0];
  const Q = [[-Wt, Wt], [Wt, Wt], [Wt, -Wt], [-Wt, -Wt]].map(([u, w]) => [x + u * c - w * sn, yt, z + u * sn + w * c]);
  b.card(Q, [up, up, up, up], TC, MAT.PALM, 1, F(T.uv[2]));   // canopy-top card (shown only to views from above)
  });
}
function tree(b, x, y, z, r, R, gold, lod, sp) { if (SITE_MP && SITE.onRoad(x, z, r * .8)) return;
  { const q = R(); const s = sp === 1 ? 3 : sp === 2 ? 2 : q < .55 ? 0 : q < .85 ? 1 : 3;   // scanned species at every distance
    photoTree(b, x, y, z, r * (s === 2 ? 2.1 : s === 3 ? 3 : 2.4) * (.9 + R() * .2), s, R, gold ? [1.12, .98, .55] : treeTint(R)); return; } // lod 0 far (blob), 1 mid, 2 near; species 0 round, 1 columnar (Ashoka), 2 spreading (rain tree)
  if (sp === undefined) { const q = R(); sp = q < .55 ? 0 : q < .8 ? 1 : 2; }
  const c = gold ? mixc('#8E7A34', '#7A6A2C', R()) : mixc('#2C4C1E', '#557530', R());
  const core = mixc(c, '#0E1A08', .5), bark = mixc('#4A3828', '#6B5A48', R());
  if (sp === 1) { const hh = r * (2.6 + R() * .8), rr = r * .5;
    if (!lod) { b.blob(x, y + hh * .55, z, rr, hh * .5, rr, c, MAT.TREE, 0, Math.hypot(x, z) < 300 ? 1 : 0); return; }
    b.cyl(x, y - .2, z, .16, y + hh * .3, bark, MAT.PLAIN, 0, 6, .1, false);
    b.canopy(x, y + hh * .56, z, rr, hh * .5, lod === 2 ? 13 : 7, c, R, ATLAS.leafB, core); return; }
  if (sp === 2) { const hh = r * (1.0 + R() * .3), rr = r * 1.25;
    if (!lod) { b.blob(x, y + hh * .95, z, rr, hh * .35, rr, c, MAT.TREE, 0, Math.hypot(x, z) < 300 ? 1 : 0); return; }
    b.cyl(x, y - .2, z, .3, y + hh * .5, bark, MAT.PLAIN, 0, 7, .2, false);
    if (lod === 2) for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + R(); b.push(Builder.compose(Builder.RY(a, x, y + hh * .48, z), Builder.RZ(-.95 - R() * .25)));
      b.cyl(0, 0, 0, .14, rr * .78, bark, MAT.PLAIN, 0, 5, .05, false); b.pop(); }
    b.canopy(x, y + hh * .98, z, rr, hh * .34, lod === 2 ? 15 : 8, c, R, ATLAS.leafA, core); return; }
  const hh = r * (1.25 + R() * .5);
  if (!lod) { b.blob(x, y + hh * .72, z, r, hh * .55, r, c, MAT.TREE, 0, Math.hypot(x, z) < 300 ? 1 : 0); return; }
  b.cyl(x, y - .2, z, .2 + r * .03, y + hh * .55, bark, MAT.PLAIN, 0, 6, .12, false);
  if (lod === 2) for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + R(); b.push(Builder.compose(Builder.RY(a, x, y + hh * .42, z), Builder.RZ(-.7 - R() * .3)));
    b.cyl(0, 0, 0, .1, r * .7, bark, MAT.PLAIN, 0, 5, .04, false); b.pop(); }
  b.canopy(x, y + hh * .72, z, r, hh * .55, lod === 2 ? 11 : 6, c, R, R() < .5 ? ATLAS.leafA : ATLAS.leafB, core);
  if (lod === 2 && r > 3) b.canopy(x + r * .35, y + hh * .55, z - r * .25, r * .6, hh * .35, 5, mixc(c, '#1E3314', .2), R, ATLAS.leafA, null);
}
function grass(b, x0, z0, x1, z1, yf, n, R) { // crossed blade cards on existing lawns
  b.cat('plants', () => {
  const rc = ATLAS.grass, U = [[rc[0], rc[3]], [rc[2], rc[3]], [rc[2], rc[1]], [rc[0], rc[1]]], up = [0, 1, 0];
  const cnt = b.lowGeo ? Math.max(1, Math.round(n * .35)) : n;
  for (let i = 0; i < cnt; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0), y = typeof yf === 'function' ? yf(x, z) : yf;
    const s = .2 + R() * .18, h = .07 + R() * .1, a = R() * Math.PI, c = mixc('#5E8A2E', '#7E9E38', R());
    for (const k of [0, 1]) { const ang = a + k * Math.PI / 2, ux = Math.cos(ang) * s / 2, uz = Math.sin(ang) * s / 2;
      b.card([[x - ux, y, z - uz], [x + ux, y, z + uz], [x + ux, y + h, z + uz], [x - ux, y + h, z - uz]], [up, up, up, up], c, MAT.GRASS, 0, U); } } });
}
function shrub(b, x, y, z, r, R, flower) { // clipped shrub mound (a dense body with leaf cards over it), optionally flowering (bougainvillea / ixora style)
  b.cat('plants', () => {
  const g = mixc('#34602A', '#4E7A30', R());
  b.ell(x, y + r * .42, z, r * .92, r * .5, r * .92, mixc(g, '#1A2E10', .3), MAT.LEAF);
  b.canopy(x, y + r * .52, z, r * .98, r * .5, b.lowGeo ? 6 : 12, g, R, ATLAS.leafA, mixc(g, '#1A2E10', .45));
  if (flower) b.canopy(x, y + r * .8, z, r * 1.0, r * .42, b.lowGeo ? 4 : 9, flower, R, ATLAS.flower, null, 1); });
}
function boxHoles(b, x0, z0, x1, z1, holes, y0, y1, c, m, prm) { // slab with rectangular openings (keeps pools recessed)
  const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[2]])])].filter(v => v >= x0 && v <= x1).sort((a, b) => a - b);
  const zs = [...new Set([z0, z1, ...holes.flatMap(h => [h[1], h[3]])])].filter(v => v >= z0 && v <= z1).sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
    if (holes.some(h => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3])) continue; b.box(xs[i], y0, zs[j], xs[i + 1], y1, zs[j + 1], c, m, prm); }
}

/* ======================= EXTERIOR ======================= */
function buildExterior() {
  const isLow = typeof DEV !== 'undefined' && (DEV.phone || DEV.tier === 'low');
  const b = new Builder(isLow), R = RNG(20260211);
  /* levels and depth from the architect's DWG (sections A-A…E-E, typical floor plan) and the SketchUp model: ground floor RL 99.30 = y 0,
     stilt RL 102.50, residential 1st floor RL 107.10, 3.30 m floor to floor up to the 32nd floor (RL 209.40), terrace RL 212.70;
     main body 23.55 m facade to facade (balcony edges 28.7 m), length ≈ 79.3–80.1 m */
  const HW = 38.5, HD = 11.8, STILT = 3.2, FL0 = 7.8, FH = 3.3, NF = 32, ROOF = FL0 + NF * FH, RY = ROOF + .4;   // floors 1–30 (brochure pp. 27–28, 39–42) + the two-level duplex storey above

  /* ---- terrain ---- */
  if (REAL_CTX) { // 8 m cells around the site, 24 m cells beyond; land cover rides on the vertex colour (r: woodland in the far backdrop, g: dry scrub)
    // land cover on the vertex colour: r woodland, g dry scrub, b built-up ground beyond the mapped buildings (roofs, yards and lanes drawn by the shader)
    const cover = (x, z) => { const d = Math.hypot(x, z), hill = smooth(2300, 4200, d) * farDir(x, z), ub = smooth(600, 780, d) * farUrban(x, z) * smooth(.3, .5, fbm(x * .0022 + 3, z * .0022 + 7)) * (1 - smooth(.25, .6, hill));
      return [Math.max(smooth(700, 900, d) * smooth(.5, .66, fbm(x * .004 + 11, z * .004 + 5)) * (1 - ub), smooth(.2, .7, hill) * .85), .45 + .5 * smooth(.38, .68, fbm(x * .008 + 3, z * .008 + 9)), ub]; };
    const cell = (x0, z0, S, hf) => { const P = [[x0, z0], [x0 + S, z0], [x0 + S, z0 + S], [x0, z0 + S]].map(([x, z]) => { const h = hf(x, z), e = 4;
        return [x, h, z, V3.norm([hf(x - e, z) - hf(x + e, z), 2 * e, hf(x, z - e) - hf(x, z + e)]), cover(x, z)]; });
      for (const k of [0, 1, 2, 0, 2, 3]) { const p = P[k]; b._v(b.o, p[0], p[1], p[2], p[3][0], p[3][1], p[3][2], p[4], MAT.TERRAIN, 1, 0, 0); } };
    const IN = 336, SO = 24, SI = 8;
    // on the seam the fine vertices take the height of the coarse edge they lie on (no cracks)
    const hIn = (x, z) => { const ex = Math.abs(Math.abs(x) - IN) < 1e-6, ez = Math.abs(Math.abs(z) - IN) < 1e-6; if (!ex && !ez) return terrH(x, z);
      if (ex && !ez) { const z0 = Math.floor((z + 1056) / SO) * SO - 1056, t = (z - z0) / SO; return terrH(x, z0) * (1 - t) + terrH(x, z0 + SO) * t; }
      if (ez && !ex) { const x0 = Math.floor((x + 1056) / SO) * SO - 1056, t = (x - x0) / SO; return terrH(x0, z) * (1 - t) + terrH(x0 + SO, z) * t; } return terrH(x, z); };
    for (let x = -1056; x < 1056; x += SO) for (let z = -1056; z < 1056; z += SO) { if (x >= -IN && x < IN && z >= -IN && z < IN) continue; cell(x, z, SO, terrH); }
    for (let x = -IN; x < IN; x += SI) for (let z = -IN; z < IN; z += SI) cell(x, z, SI, hIn);
    { // the far country: a skirt from the edge of the mapped square to about 6 km, cells widening with distance (they meet the square's own vertices: no cracks)
      const E = FAR_EDGE, B = []; for (let x = -E; x < E; x += SO) B.push([x, -E]); for (let z = -E; z < E; z += SO) B.push([E, z]); for (let x = E; x > -E; x -= SO) B.push([x, E]); for (let z = E; z > -E; z -= SO) B.push([-E, z]);
      const lite = typeof TOUR_LITE !== 'undefined' && TOUR_LITE, SK = lite ? [1, 1.22, 1.5, 1.85, 2.3, 2.85, 3.5, 4.3, 5.2, 6] : [1, 1.1, 1.22, 1.36, 1.52, 1.7, 1.9, 2.13, 2.4, 2.7, 3.02, 3.38, 3.78, 4.22, 4.7, 5.3, 6];
      const V = (q, k) => { const x = q[0] * k, z = q[1] * k, h = farH(x, z), e = 12 * k; return [x, h, z, V3.norm([farH(x - e, z) - farH(x + e, z), 2 * e, farH(x, z - e) - farH(x, z + e)]), cover(x, z)]; };
      let ring = B.map(q => V(q, 1));
      for (let r = 1; r < SK.length; r++) { const next = B.map(q => V(q, SK[r]));
        for (let i = 0; i < B.length; i++) { const j = (i + 1) % B.length, P = [ring[i], next[i], next[j], ring[j]];
          for (const k of [0, 1, 2, 0, 2, 3]) { const p = P[k]; b._v(b.o, p[0], p[1], p[2], p[3][0], p[3][1], p[3][2], p[4], MAT.TERRAIN, 1, 0, 0); } }
        ring = next; } }
  } else { const N = 90, S = 2100 / N, O = -1050; const H = [];
    for (let i = 0; i <= N; i++) { H[i] = []; for (let j = 0; j <= N; j++) H[i][j] = terrH(O + i * S, O + j * S); }
    const nrm = (i, j) => { const a = H[Math.max(0, i - 1)][j], c = H[Math.min(N, i + 1)][j], d = H[i][Math.max(0, j - 1)], e = H[i][Math.min(N, j + 1)]; return V3.norm([a - c, 2 * S, d - e]); };
    const tc = col('#4A6B2C');
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, c]) => [O + a * S, H[a][c], O + c * S, nrm(a, c)]);
      for (const k of [0, 1, 2, 0, 2, 3]) { const p = P[k]; b._v(b.o, p[0], p[1], p[2], p[3][0], p[3][1], p[3][2], tc, MAT.TERRAIN, 0, 0, 0); }
    } }

  if (!SITE_MP) {
  /* ---- roads ---- */
  b.quad([[-1050, .04, 63], [1050, .04, 63], [1050, .04, 81], [-1050, .04, 81]], [0, 1, 0], XC.asphalt, MAT.ROADX, 72, [[9, 0], [9, 0], [9, 0], [9, 0]]);
  b.quad([[69, .04, -600], [81, .04, -600], [81, .04, 63], [69, .04, 63]], [0, 1, 0], XC.asphalt, MAT.ROADZ, 75, [[6, 0], [6, 0], [6, 0], [6, 0]]);
  b.box(-1050, -.2, 60.6, 1050, .2, 63, XC.pave2, MAT.PAVER); b.box(-1050, -.2, 81, 1050, .2, 83.6, XC.pave2, MAT.PAVER);
  b.box(81, -.2, -600, 83.4, .2, 60.6, XC.pave2, MAT.PAVER);
  b.box(-1050, 0, 62.82, 1050, .2, 63.02, '#A6A29A'); b.box(-1050, 0, 80.98, 1050, .2, 81.18, '#A6A29A'); b.box(80.98, 0, -600, 81.18, .2, 62.8, '#A6A29A'); b.box(68.82, 0, -600, 69.02, .2, 60.6, '#A6A29A');
  // street lights
  for (let x = -330; x <= 330; x += 32) for (const z of [62.2, 81.8]) {
    b.cyl(x, .2, z, .09, 8.5, '#3B3D40', MAT.METAL, .6, 6);
    const dz = z < 70 ? 1 : -1; b.box(x - .08, 8.4, z, x + .08, 8.5, z + dz * 1.6, '#3B3D40', MAT.METAL, .6);
    b.box(x - .25, 8.28, z + dz * 1.3, x + .25, 8.4, z + dz * 1.9, '#FFE2B0', MAT.LED, 4); }

  }
  /* ---- city & neighbourhood ---- */
  const cityC = ['#CFC7B8', '#BDB5A6', '#D9D3C8', '#A9A396', '#C4B9A3', '#E2DDD2', '#B8B2A8', '#D1C2AA', '#9FA6AE', '#C9B79E'];
  const bldg = (x, z, w, d, h, y) => { const c = cityC[Math.floor(R() * cityC.length)];
    b.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, c, MAT.CITY, R() * 10);
    b.box(x - w / 2 - .3, y + h, z - d / 2 - .3, x + w / 2 + .3, y + h + .9, z + d / 2 + .3, mixc(c, '#FFFFFF', .2));
    if (R() < .7) b.box(x - w * .2, y + h + .9, z - d * .2, x + w * .1, y + h + 3.4, z + d * .1, mixc(c, '#777777', .3));
    if (R() < .5) b.cyl(x + w * .25, y + h + .9, z + d * .2, 1.1, y + h + 2.7, '#8C8F93', MAT.PLAIN, 0, 10);
    if (h > 14 && R() < .5) for (let k = 1; k < 3; k++) b.box(x - w / 2 - .4, y + h * k / 3, z - d / 2 - .4, x + w / 2 + .4, y + h * k / 3 + .35, z + d / 2 + .4, mixc(c, '#FFFFFF', .35)); };
  if (REAL_CTX) { // far skyline only (generic blocks beyond the mapped radius): the city lies to the south and west of the site (model +x / +z); cantonment land to the north and east stays open
    for (let gx = -1000; gx < 1000; gx += 44) for (let gz = -1000; gz < 1000; gz += 44) { const x = gx + (R() - .5) * 16, z = gz + (R() - .5) * 16, d = Math.hypot(x, z);
      if (d < 640 || d > 1020 || R() < .3) continue; const urban = smooth(-.25, .35, (x * .75 + z * .66) / d); if (R() > urban) continue;
      const w = 12 + R() * 20, dp = 12 + R() * 18; let h = 9 + Math.pow(R(), 2) * 26; if (R() < .05) h = 34 + R() * 14; bldg(x, z, w, dp, h, terrH(x, z) - .5); }
    if (!(typeof TOUR_LITE !== 'undefined' && TOUR_LITE)) for (let gx = -2300; gx < 2300; gx += 58) for (let gz = -2300; gz < 2300; gz += 58) { const x = gx + (R() - .5) * 30, z = gz + (R() - .5) * 30, d = Math.hypot(x, z);   // the city carries on towards the hills as plain massing
      if (d < 1030 || d > 2300 || R() > farUrban(x, z) * .62 * (1 - smooth(1700, 2300, d) * .6)) continue; const w = 14 + R() * 22, dp = 14 + R() * 20; let h = 8 + Math.pow(R(), 2) * 24; if (R() < .06) h = 30 + R() * 22;
      const y = farH(x, z) - 1.5, c = cityC[Math.floor(R() * cityC.length)]; b.box(x - w / 2, y, z - dp / 2, x + w / 2, y + h + 1.5, z + dp / 2, c, MAT.CITY, R() * 10); } }
  else for (let gx = -980; gx < 980; gx += 40) for (let gz = -220; gz < 980; gz += 40) {
    const x = gx + (R() - .5) * 14, z = gz + (R() - .5) * 14;
    if (z < 95 && !(x < -175 || x > 240)) continue;
    if (z < -150 && x > -400) continue;
    if (z > 52 && z < 94) continue;
    if (x > 60 && x < 92 && z < 95) continue;
    if (Math.abs(x) < 300 && z < 330) continue;
    if (R() < .25) continue;
    if (SITE_MP && (SITE.onRoad(x, z, 26) || (x > -140 && x < 100 && z > -40 && z < 140))) continue;   // keep the master-plan road and its frontage clear
    const w = 12 + R() * 20, d = 12 + R() * 18; let h = 9 + Math.pow(R(), 2) * 30; if (R() < .04) h = 36 + R() * 10;
    bldg(x, z, w, d, h, terrH(x, z) - .5);
  }
  if (!REAL_CTX) for (let i = 0; i < 9; i++) { const x = -215 - (i % 3) * 46 - R() * 8, z = -60 + Math.floor(i / 3) * 52 + R() * 8; bldg(x, z, 30 + R() * 8, 14 + R() * 4, 15 + R() * 6, terrH(x, z) - .5); }
  /* ---- forest & trees ---- */
  let nt = 0;
  if (!REAL_CTX) for (let i = 0; i < 30000 && nt < (typeof TOUR_LITE !== 'undefined' && TOUR_LITE ? 2600 : 6500); i++) {
    const x = (R() * 2 - 1) * 1000, z = (R() * 2 - 1) * 1000;
    if (x > -132 && x < 70 && z > -98 && z < 62) continue;
    if (z > 58 && z < 86) continue;
    if (Math.abs(x - 10) < 150 && z > 86 && z < 300 && (z < 250 || R() < .92)) continue; if (x > 66 && x < 86 && z < 62) continue;
    const h = terrH(x, z);
    let p = .18 + (Math.hypot(x, z) < 420 ? .35 : 0) + (h > 6 ? .75 : 0) + (z < -110 ? .3 : 0) + (x > 86 && x < 330 && z < 60 ? .55 : 0) + (z > 96 && Math.abs(x) < 320 ? .45 : 0);
    if (R() > p) continue;
    const dd = Math.hypot(x - 10, z - 60); tree(b, x, h, z, 3.2 + R() * 3.8, R, R() < .06, dd < 240 ? 2 : dd < 520 ? 1 : 0); nt++;
  }

  /* ---- dense forest on the hill behind (hill view): overlapping photo-textured canopies ---- */
  const forestAt = (x, z, r) => { if (SITE_MP && SITE.onRoad(x, z, r)) return; const h = terrH(x, z), q = R(), sp = q < .42 ? 2 : q < .74 ? 0 : q < .9 ? 1 : 3;   // rain-tree-like shade trees dominate, round and slender trees between
    photoTree(b, x, h - .3, z, r * (sp === 2 ? 2.0 : 2.35) * (.85 + R() * .3), sp, R, R() < .03 ? [1.1, .97, .55] : treeTint(R)); };
  if (!REAL_CTX) for (let gx = -430; gx < 350; gx += 8.5) for (let gz = -540; gz < -112; gz += 8.5) {
    const x = gx + (R() - .5) * 7, z = gz + (R() - .5) * 7; if (terrH(x, z) < 3 && R() < .55) continue; forestAt(x, z, 4.6 + R() * 2.6); }
  const LITE = typeof TOUR_LITE !== 'undefined' && TOUR_LITE;
  if (!REAL_CTX) for (let gx = -760; gx < 560; gx += LITE ? 22 : 14) for (let gz = -980; gz < -112; gz += LITE ? 22 : 14) {
    if (gx > -430 && gx < 350 && gz > -540) continue;
    const x = gx + (R() - .5) * 11, z = gz + (R() - .5) * 11; if (terrH(x, z) < 4 && R() < .6) continue; forestAt(x, z, 5.5 + R() * 3.5); }
  /* ---- layered distant ridges (aerial perspective comes from the fog) ---- */
  if (!REAL_CTX) for (const [Rr, hMax, cc, seed] of [[1500, 70, '#2D4524', 1], [2200, 130, '#34492F', 2], [3200, 210, '#3E4E3A', 3], [4300, 260, '#4A5548', 4]]) {   // with the real context the far country is modelled ground (the skirt above), not curtains
    const n = 220; let prev = null;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; const north = REAL_CTX ? Math.max(0, Math.cos(a - .5)) * .8 : Math.max(0, -Math.sin(a));
      const hgt = hMax * (.25 + .75 * fbm(a * 3.2 + seed * 7, seed)) * (.45 + .9 * north) + hMax * .3 * Math.pow(fbm(a * 9 + seed, 2 + seed), 3);
      const p = [Math.cos(a) * Rr, hgt, Math.sin(a) * Rr];
      if (prev) b.quad([[prev[0], -20, prev[2]], [p[0], -20, p[2]], [p[0], p[1], p[2]], [prev[0], prev[1], prev[2]]], V3.norm([-(prev[0] + p[0]), 0, -(prev[2] + p[2])]), cc, MAT.RIDGE);
      prev = p; } }

  /* ---- context completed from the master plan & aerial rendition ---- */
  if (REAL_CTX) buildContext(b, R); else {
  for (let x = -1000; x <= 1000; x += 14) { if (x > -130 && x < 90) continue; tree(b, x + R() * 3, terrH(x, 85.5), 85.5 + R(), 2.6 + R() * 1.4, R, false, Math.abs(x) < 420 ? 2 : 1); }
  for (let x = -1000; x <= 1000; x += 16) { if (x > -140 && x < 95) continue; tree(b, x + R() * 3, terrH(x, 58), 58 - R(), 2.4 + R() * 1.2, R, false, Math.abs(x) < 420 ? 2 : 1); }
  for (let z = -590; z < 55; z += 13) { tree(b, 85.6 + R(), terrH(85.6, z), z + R() * 3, 2.6 + R() * 1.3, R, false, z > -250 ? 2 : 1); }
  for (let gx = 92; gx < 330; gx += 8) for (let gz = -110; gz < 52; gz += 8) { const x = gx + (R() - .5) * 6, z = gz + (R() - .5) * 6; const h = terrH(x, z);
    if (SITE_MP && SITE.onRoad(x, z, 6)) continue; { const q = R(), sp = q < .45 ? 2 : q < .8 ? 0 : 1; photoTree(b, x, h - .2, z, (sp === 2 ? 10 : 11.5) * (.85 + R() * .35), sp, R, treeTint(R)); } }
  { const fc = ['#7E8C3C', '#8B9446', '#6F7F36', '#9A9450', '#748A3E'];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const x0 = -460 + i * 52, z0 = -100 + j * 40; if (x0 + 48 > -136) continue;
      b.box(x0, .02, z0, x0 + 48, terrH(x0 + 24, z0 + 18) + .08, z0 + 36, fc[(i * 3 + j) % fc.length], MAT.LAWN);
      for (let x = x0 + 4; x < x0 + 48; x += 9) tree(b, x + R() * 2, terrH(x, z0 + 38), z0 + 38 + R(), 2.2 + R(), R, false, 1); } }
  for (const [x0, x1, z0, z1, dir] of [[69, 81, 54, 61.5, 'z'], [58, 66, 63, 81, 'x'], [84, 92, 63, 81, 'x']]) {
    if (dir === 'z') for (let x = x0 + .4; x < x1; x += 1.1) b.box(x, .05, z0, x + .55, .06, z1, '#EDEDE8');
    else for (let z = z0 + .4; z < z1; z += 1.1) b.box(x0, .05, z, x1, .06, z + .55, '#EDEDE8'); }
  }
  if (!SITE_MP) {
  /* ---- site ground ---- */
  b.box(-128, -.5, -97, 68, .06, 60.6, XC.pave, MAT.PAVER);
  b.box(-128, 0, -98, 68, 2.4, -97, XC.white); b.box(-129, 0, -98, -128, 2.4, 60.6, XC.white);
  b.box(-128, 0, 60.2, -62, 2.4, 60.8, XC.white); b.box(67.4, 0, -97, 68, 2.4, 20, XC.white);
  for (const [a, c2, d, e] of [[-128.1, -98.1, 68.1, -96.9], [-129.1, -98.1, -127.9, 60.7], [-128.1, 60.1, -61.9, 60.9], [67.3, -97.1, 68.1, 20.1]]) b.box(a, 2.4, c2, d, 2.52, e, '#D9D4C9');
  b.box(-126.5, 0, -95.5, 66, 1.2, -94.6, '#2F5A26', MAT.LEAF); b.box(-126.8, 0, -95, -125.9, 1.2, 59, '#2F5A26', MAT.LEAF);
  // landscape strips around tower
  b.box(-60, .06, -40, 60, .14, -28, XC.lawn, MAT.LAWN); b.box(-60, .06, -95, 60, .14, -82, XC.lawn, MAT.LAWN);
  for (let x = -55; x <= 55; x += 11) { tree(b, x + R() * 3, .1, -34 + R() * 3, 2.4 + R(), R, false, 2); tree(b, x + R() * 4, .1, -89 + R() * 4, 3 + R() * 1.5, R, R() < .15, 2); }
  // driveway markings (inlay)
  b.box(-58, .06, 18, 58, .08, 21.5, XC.pave2, MAT.PAVER);

  }
  /* ---- tower: rebuilt 1:1 from the model-making set — Elevations 01–04 (colour-code deck sheets, read at 71 px/m), the DWG typical plan
     (wall, window and handrail lines about the core axis) and the SketchUp model (face depths, louvre relief). Levels follow the PDF / DWG
     (32 storeys, terrace 113.40); the SketchUp file is one storey short, so only its plan depths are used. ---- */
  const XL = -37.98, XRF = 37.98, XRR = 40.63, ZS = -1.10;   // end-wall planes: Tower A · Tower B front half · Tower B rear wing · the wing's side face (DWG)
  const FP = 2.55, EP = .62, FB = .66;                        // frame stand-off on the long faces / on the end faces, frame member size
  const TB = [33.67, 34.33], MB = [30.37, 31.03], LFT = [27.13, 27.79], CP = [115.53, 116.19];   // frame members: upper-frame bottom · 8th-floor band · lower-frame top · coping
  const TB_B = '#939598', TB_C = '#636466';   // B Silver Grey / C Grey Matter in the tones printed on the model-making elevations (the schedule swatches bleach to white in full sun)
  const mid = a => (a[0] + a[1]) / 2, LEDC = '#FFF3D6', TEAK = '#94683F', TEAKD = '#5E412C', MUL = '#2E3034';
  const led = (F, P, d, g = 1.0) => ribbon(b, F, P, .15, d + .012, d + .012, LEDC, MAT.LED, g);
  /* base + stilt */
  b.box(XL + 1.2, 0, -HD + 1.2, XRF - 1.2, STILT, HD - 1.2, '#C9B79B', MAT.SHOP, 1);
  b.box(XRF - 1.2, 0, -HD + 1.2, XRR - 1.2, STILT, ZS - 1.2, '#C9B79B', MAT.SHOP, 1);
  for (let x = XL + .5; x <= XRR - .4; x += 7.7) for (const z of [-HD + .5, HD - .5]) { if (z > 0 && x > XRF - .4) continue; b.box(x - .45, 0, z - .45, x + .45, STILT, z + .45, XC.white); }
  b.box(XL + .3, STILT, -HD + .3, XRF - .3, FL0, HD - .3, '#1C1C1E'); b.box(XRF - .3, STILT, -HD + .3, XRR - .3, FL0, ZS - .3, '#1C1C1E');
  for (const s of [1, -1]) { const xe = s > 0 ? XRF : XRR;   // stilt band on the long faces: glazing 3.3–5.7, E jali 5.86–7.44 (Elevation 01)
    b.box(XL, STILT + .2, s * (HD - .2), xe, 5.76, s * (HD - .12), XC.glass, MAT.GLASS, 11);
    b.box(XL, 5.86, s * (HD - .25), xe, 7.44, s * HD, FIN_E, MAT.JAALI, .5); b.box(XL, 7.44, s * (HD - .25), xe, FL0, s * (HD + .05), TB_C); b.box(XL, 5.76, s * (HD - .25), xe, 5.86, s * (HD + .03), TB_C); }
  b.box(XL, STILT - .2, -HD, XRF, STILT + .2, HD, XC.white); b.box(XRF, STILT - .2, -HD, XRR, STILT + .2, ZS, XC.white);
  b.box(XL, FL0, -HD, XRF, ROOF, HD, XC.glass, MAT.GLASS, 0); b.box(XRF, FL0, -HD, XRR, ROOF, ZS, XC.glass, MAT.GLASS, 0);
  // party-line section faces inside the block: seen only when one tower is opened at a floor (the other tower's storeys in section)
  for (const e of [-1, 1]) { const x0 = e * .03, x1 = e * .06; b.box(x0, STILT, -HD + .08, x1, ROOF, HD - .08, '#B4B1AA');
    for (let k = 0; k <= NF; k++) { const y = FL0 + k * FH; b.box(e * .028, y - .42, -HD + .08, e * .075, y + .18, HD - .08, '#E6E3DC'); } }

  /* ---- long facades (front +z = Elevation 01, rear −z = Elevation 03); x from the DWG handrail / window / wall lines and the elevations ---- */
  // [type, x0, x1, projection, divider]: bal balcony (slab to 2.27, rail at 2.20) · win window bay with Grey Matter spandrels · B Silver Grey wall · C Grey Matter pier · fin louvre fin
  const LAY = [['bal', -37.9, -33.82, 2.27], ['fin', -33.82, -31.84, 2.32], ['win', -31.84, -28.49, .7], ['C', -28.49, -28.3, 2.27], ['bal', -28.3, -22.22, 2.27, -23.93], ['B', -22.22, -19.27, 2.27],
    ['win', -19.27, -16.82, .7], ['C', -16.82, -16.6, 2.27], ['bal', -16.6, -8.8, 2.27, -12.9], ['fin', -8.5, -6.75, 2.32], ['win', -6.7, -3.62, .06], ['C', -3.62, -3.42, 2.27], ['bal', -3.42, 3.42, 2.27, 0]];
  const LAYF = LAY.concat(LAY.slice(0, -1).map(e => [e[0], -e[2], -e[1], e[3], e[4] != null ? -e[4] : undefined]).reverse());
  const LAYR = LAYF.filter(e => e[1] < 28.4).concat([['win', 28.49, 31.6, .06], ['fin', 31.6, 36.2, 2.32], ['bal', 36.4, 40.56, 2.27]]);   // rear, Tower B end (DWG + Elevation 03)
  const DUPF = [[-28.7, -18.8], [-16.9, -8.5], [8.5, 17.1], [18.9, 28.7]], DUPR = DUPF.slice(0, 2);   // duplex sky boxes: four on the front, the Tower A pair on the rear
  const yD = FL0 + (NF - 2) * FH;
  for (const s of [1, -1]) {
    const Z = o => s * (HD + o), xe = s > 0 ? XRF : XRR, lay = s > 0 ? LAYF : LAYR, dup = s > 0 ? DUPF : DUPR, F = fplane('z', s * HD, s);
    for (const [t, a, c, p, mu] of lay) {
      const mx = (a + c) / 2, top = dup.some(d => mx > d[0] && mx < d[1]) ? yD - .5 : ROOF;   // bays under a duplex box stop below it
      if (t === 'fin') { b.box(a, FL0, Z(0), c, CP[0], Z(p), XC.bronze, MAT.FIN); continue; }   // D: louvre fins, 1st floor to the coping, unbroken
      if (t === 'C') { b.box(a, FL0, Z(0), c, top, Z(p), TB_C); continue; }
      if (t === 'B') { b.box(a, FL0, Z(0), c, top, Z(p - .06), TB_B);
        for (let k = 0; FL0 + k * FH <= top + .01; k++) { const y = FL0 + k * FH; b.box(a, y - .42, Z(p - .4), c, y + .18, Z(p), XC.white); } continue; }
      if (t === 'win') { if (p > .1) { b.box(a, FL0, Z(0), c, top, Z(p), XC.glass, MAT.GLASS, 3 + a); b.box(a, FL0, Z(0), a + .1, top, Z(p + .02), TB_C); b.box(c - .1, FL0, Z(0), c, top, Z(p + .02), TB_C); }
        for (let k = 0; FL0 + k * FH <= top + .01; k++) { const y = FL0 + k * FH; b.box(a, y - .68, Z(p), c, y + .18, Z(p + .05), TB_C); }   // C: spandrel at each floor
        const n = Math.round((c - a) / .8); for (let i = 1; i < n; i++) { const x = a + (c - a) * i / n; b.box(x - .03, FL0, Z(p), x + .03, top, Z(p + .04), MUL, MAT.METAL, .5); }
        continue; }
      for (let k = 1; k <= NF + 1; k++) { const y = FL0 + (k - 1) * FH; if (y > top + .01) break;   // balcony bay: 0.6 m white slab edge, glass railing
        b.box(a, y - .42, Z(0), c, y - .08, Z(p), XC.white); b.box(a, y - .08, Z(p - .16), c, y + .18, Z(p), XC.white);   // slab to floor level + edge kerb (together the 0.6 m band of the elevations)
        b.box(a + .06, y - .44, Z(.02), c - .06, y - .42, Z(p - .05), XC.soffit, MAT.SOFFIT);
        if (y > top - 1) break;
        b.box(a + .05, y + .18, Z(p - .12), c - .05, y + 1.13, Z(p - .07), '#A9C1C9', MAT.RAIL);
        b.box(a + .04, y + 1.09, Z(p - .15), c - .04, y + 1.15, Z(p - .05), '#3A3C40', MAT.METAL, .5);
        b.box(a, y + .18, Z(0), a + .04, y + 1.13, Z(p - .07), '#A9C1C9', MAT.RAIL); b.box(c - .04, y + .18, Z(0), c, y + 1.13, Z(p - .07), '#A9C1C9', MAT.RAIL);
        if (k % 3 === 0) b.box(a, y - .2, Z(p), c, y - .14, Z(p + .03), '#FFF1DE', MAT.LED, .22);
      }
      if (mu != null) b.box(mu - .06, FL0, Z(0), mu + .06, top, Z(p - .12), TB_B);
    }
    for (const [x0, x1] of dup) {   // duplex sky boxes (31st + 32nd floors) on a lit white slab
      b.box(x0 - .45, yD - .5, Z(0), x1 + .45, yD + .08, Z(2.5), XC.white);
      b.box(x0 - .45, yD - .3, Z(2.5), x1 + .45, yD - .16, Z(2.52), LEDC, MAT.LED, 1.2);
      b.box(x0, yD + .08, Z(0), x1, ROOF - .1, Z(2.3), XC.glass, MAT.GLASS, 7 + x0);
      const n = Math.round((x1 - x0) / 1.25); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; b.box(x - .03, yD + .08, Z(2.3), x + .03, ROOF - .1, Z(2.34), MUL, MAT.METAL, .5); }
      b.box(x0, yD + FH - .06, Z(2.3), x1, yD + FH + .06, Z(2.35), MUL, MAT.METAL, .5);
      b.box(x0 - .25, ROOF - .1, Z(0), x1 + .25, ROOF + .2, Z(2.5), XC.white); }
    /* white frames with a lit centre line. Upper frame: Tower A vertical + coping + bottom member at the 9th floor, open at the Tower B corner
       where it turns onto the end face. Free band at the 8th floor. Lower frame from the 7th floor down, a vertical at both corners. */
    const xa = XL - EP + FB / 2, xb = xe + EP - FB / 2, xo = xe + EP;
    const up = rpath([[xo, mid(TB)], [xa, mid(TB)], [xa, mid(CP)], [xo, mid(CP)]], 1.25);
    ribbon(b, F, up, FB, 0, FP, XC.white); led(F, up, FP, 1.1);
    const mb = [[XL - EP, mid(MB)], [xo, mid(MB)]]; ribbon(b, F, mb, FB, 0, FP, XC.white); led(F, mb, FP, 1.0);
    const lo = rpath([[xa, STILT], [xa, mid(LFT)], [xb, mid(LFT)], [xb, STILT]], 1.25);
    ribbon(b, F, lo, FB, 0, FP - .1, XC.white); led(F, lo, FP - .1, .9);
    for (let x = XL + .3; x < xe; x += .62) b.box(x - .07, CP[0] - .42, Z(.1), x + .07, CP[0] - .04, Z(FP - .5), XC.wood, MAT.WOOD, 1);   // timber blades under the coping (brochure)
  }

  /* ---- Tower A end (−x, Elevation 02): parametric louvre field (horizontal blades at 0.45 m whose depth follows the relief traced from the
     drawing; stand-off and relief depth from SketchUp), louvred crown panel with the NYATI letters, three louvre panels in lit L-frames below the band ---- */
  { const F = fplane('x', XL, -1), zh = 11.66, y0 = 31.11, y1 = 105.42, NC = 33, NR = 97, A36 = '0123456789abcdefghijklmnopqrstuvwxyz', D = .64, PIT = .45, TH = .15;
    const hf = (i, j) => A36.indexOf(WAVE_HF[Math.max(0, Math.min(NR - 1, j)) * NC + Math.max(0, Math.min(NC - 1, i))]) / 35;
    const H = (z, y) => { const fi = (z + zh) / (2 * zh) * (NC - 1), fj = (y1 - y) / (y1 - y0) * (NR - 1), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;   // bilinear relief, 0…1
      return (hf(i, j) * (1 - u) + hf(i + 1, j) * u) * (1 - v) + (hf(i, j + 1) * (1 - u) + hf(i + 1, j + 1) * u) * v; };
    b.box(XL - .06, 7.44, -zh, XL, CP[0], zh, '#7A5638');                                         // backing behind the blades
    b.box(XL - EP, y1, -zh, XL, 106.9, zh, XC.white); b.box(XL - EP, 113.55, -zh, XL, CP[1], zh, XC.white);   // white above the field and above the crown panel (coping)
    const SEG = (typeof TOUR_LITE !== 'undefined' && TOUR_LITE) ? 12 : 24, cA = col('#B58B5C'), cB = col('#69432E'), dzs = 2 * zh / SEG;
    const blade = (ya, z0, z1, dep, cc) => b.box(XL - dep, ya, z0, XL - .06, ya + TH, z1, cc);
    for (let ya = y0 + .15; ya + TH <= y1; ya += PIT) {   // the field: each blade's nose follows the relief
      const P = []; for (let i = 0; i <= SEG; i++) { const z = -zh + i * dzs, h = H(z, ya + TH / 2); P.push([z, EP + D * h, h]); }
      const C = P.map(p => [cA[0] + (cB[0] - cA[0]) * p[2], cA[1] + (cB[1] - cA[1]) * p[2], cA[2] + (cB[2] - cA[2]) * p[2]]);
      const V = (pt, n, cc) => b._v(b.o, pt[0], pt[1], pt[2], n[0], n[1], n[2], cc, MAT.PLAIN, 1, 0, 0);   // prm 1 = uplit at night (engine)
      const Q = (a, bq, c2, d2, n, ca, cb) => { V(a, n, ca); V(bq, n, cb); V(c2, n, cb); V(a, n, ca); V(c2, n, cb); V(d2, n, ca); };   // a,d at segment start · b,c at its end
      for (let i = 0; i < SEG; i++) { const p = P[i], q = P[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nd = (q[0] - p[0]) / l, nu = -(q[1] - p[1]) / l;
        Q(F.W(p[0], ya, p[1]), F.W(q[0], ya, q[1]), F.W(q[0], ya + TH, q[1]), F.W(p[0], ya + TH, p[1]), F.N(nu, 0, nd), C[i], C[i + 1]);            // nose
        Q(F.W(p[0], ya + TH, .06), F.W(q[0], ya + TH, .06), F.W(q[0], ya + TH, q[1]), F.W(p[0], ya + TH, p[1]), [0, 1, 0], C[i], C[i + 1]);          // top
        Q(F.W(p[0], ya, .06), F.W(q[0], ya, .06), F.W(q[0], ya, q[1]), F.W(p[0], ya, p[1]), [0, -1, 0], C[i], C[i + 1]); } }                         // underside
    for (let ya = 106.9 + .15; ya + TH <= 113.55; ya += PIT) blade(ya, -zh, zh, EP, TEAK);          // crown panel
    { const w = 14.4, h = 3.6, ys = 110.69 - h / 2, xs = XL - EP - .45;                             // NYATI: 13.75 m wide, 0.45 m proud of the blades (SketchUp)
      b.sign([[xs, ys, -w / 2], [xs, ys, w / 2], [xs, ys + h, w / 2], [xs, ys + h, -w / 2]], [-1, 0, 0], '#EEF3FF', ATLAS.nyati, 1.7);
      b.sign([[xs + .12, ys, -w / 2], [xs + .12, ys, w / 2], [xs + .12, ys + h, w / 2], [xs + .12, ys + h, -w / 2]], [-1, 0, 0], '#B9C4DA', ATLAS.nyati, .25); }
    for (const [z0, z1, yt] of [[-zh + .08, -3.9, MB[0]], [-3.24, 3.24, y0], [3.9, zh - .08, MB[0]]]) {   // three "wooden finish" louvre panels over an E jali band
      for (let ya = 7.6; ya + TH <= yt; ya += PIT) blade(ya, z0, z1, EP - .04, TEAK);
      b.box(XL - .3, 5.86, z0, XL - .06, 7.44, z1, FIN_E, MAT.JAALI, .5); b.box(XL - .34, 7.44, z0, XL, 7.53, z1, '#9F9F9E'); b.box(XL - .34, 5.76, z0, XL, 5.86, z1, '#9F9F9E'); }
    for (const sg of [-1, 1]) { const P = rpath([[sg * (HD + FP), mid(MB)], [sg * 3.57, mid(MB)], [sg * 3.57, STILT + .18]], 1.1);   // L-frames: the 8th-floor band turns down at z ±3.57
      ribbon(b, F, P, FB, 0, EP, XC.white); led(F, P, EP, 1.0); }
  }
  /* ---- Tower B end (+x, Elevation 04): Silver Grey walls, one French window per floor in each half (DWG positions), white slab bands,
     a louvred slot between two lit frames; each half is outlined by coping → slot member → 9th-floor band, and the 8th-floor band turns down the slot ---- */
  { const half = [[XRF, 3.19, HD, 6.16, 7.68, 3.575, 1], [XRR, -HD, ZS, -5.95, -4.43, -1.02, -1]];   // [end plane x, wall z0, z1, window z0, z1, slot-frame centre z, side]
    for (const [X0, z0, z1, w0, w1, zf, sd] of half) { const F = fplane('x', X0, 1), zc = sd * (HD + FP);
      b.box(X0, FL0, z0, X0 + .1, ROOF, w0, TB_B); b.box(X0, FL0, w1, X0 + .1, ROOF, z1, TB_B);
      for (let k = 0; k <= NF; k++) { const y = FL0 + k * FH;
        b.box(X0, y - .8, w0, X0 + .1, y + .3, w1, TB_B);                                               // lintel + sill between the windows
        b.box(X0, y - .42, Math.min(z0, zf), X0 + .4, y + .18, Math.max(z1, zf), XC.white);             // A: slab band
        if (k < NF) b.box(X0 + .02, y + 1.13, w0, X0 + .08, y + 1.19, w1, MUL, MAT.METAL, .5); }
      b.box(X0 + .02, FL0, (w0 + w1) / 2 - .03, X0 + .08, ROOF, (w0 + w1) / 2 + .03, MUL, MAT.METAL, .5);
      const up = rpath([[zc, mid(TB)], [zf, mid(TB)], [zf, mid(CP)], [zc, mid(CP)]], 1.1); ribbon(b, F, up, FB, 0, EP, XC.white); led(F, up, EP, 1.1);
      const lo = rpath([[zc, mid(MB)], [zf, mid(MB)], [zf, .1]], 1.1); ribbon(b, F, lo, FB, 0, EP, XC.white); led(F, lo, EP, 1.0);
      b.box(X0 - .02, 0, Math.min(z0, zf - sd * .3), X0 + .06, 5.0, sd > 0 ? HD + FP : z1, TB_B);        // ground-storey service wall with shutters (Elevation 04)
    }
    for (const [z0, z1] of [[9.41, 11.79], [6.36, 8.74], [3.31, 5.67]]) b.box(XRF + .06, .3, z0 + .25, XRF + .1, 2.9, z1 - .25, '#9CA0A3', MAT.METAL, .4);
    b.box(XRR + .06, .3, -6.7, XRR + .1, 2.9, -3.9, '#9CA0A3', MAT.METAL, .4);
    b.box(XRR, 5.86, -HD + .2, XRR + .25, 7.44, -1.42, FIN_E, MAT.JAALI, .5);
    // side face of the rear wing (the "extra bay" of Elevation 01): glazing with a spandrel at each floor
    for (let k = 0; k <= NF; k++) { const y = FL0 + k * FH; b.box(XRF, y - .68, ZS, XRR, y + .18, ZS + .05, TB_C); }
    b.box(XRR - .2, FL0, ZS, XRR, ROOF, ZS + .06, TB_B); b.box(39.2, FL0, ZS, 39.26, ROOF, ZS + .04, MUL, MAT.METAL, .5);
    // louvred slot (D, wooden-finish louvres at 0.9 m) between the frames
    b.box(XRF, FL0, -.69, XRF + .06, ROOF, 3.24, TEAKD);
    for (let ya = FL0 + .3; ya + .3 <= ROOF; ya += .9) b.box(XRF + .06, ya, -.69, XRF + .5, ya + .3, 3.24, TEAK);
    b.box(XRF, 5.86, -.69, XRF + .2, 7.44, 3.24, FIN_E, MAT.JAALI, .5);
  }
  /* ---- roof: terrace slab, 1.4 m glass parapet on every edge (blue band 113.8–114.8 in the elevations), NYATI on the coping at the Tower B end ---- */
  b.box(XL, ROOF, -HD, XRF, RY, HD, '#CFC9BE', MAT.PAVER); b.box(XRF, ROOF, -HD, XRR, RY, ZS, '#CFC9BE', MAT.PAVER);
  { const py = ROOF + 1.4, g = '#A9C1C9';
    b.box(XL, RY, HD - .25, XRF, py, HD - .2, g, MAT.RAIL); b.box(XL, RY, -HD + .2, XRR, py, -HD + .25, g, MAT.RAIL);
    b.box(XL + .2, RY, -HD, XL + .25, py, HD, g, MAT.RAIL); b.box(XRF - .25, RY, ZS, XRF - .2, py, HD, g, MAT.RAIL);
    b.box(XRR - .25, RY, -HD, XRR - .2, py, ZS, g, MAT.RAIL); b.box(XRF, RY, ZS - .25, XRR, py, ZS - .2, g, MAT.RAIL); }
  { const y0 = CP[1], x0 = 23.7, x1 = 32.6, hgt = (x1 - x0) / 4;   // Elevations 01 and 03: 8.5 m letters standing on the coping
    for (const s of [1, -1]) { const z = s * (HD + FP - .3), a = s > 0 ? x0 : x1, c = s > 0 ? x1 : x0;
      b.sign([[a, y0, z], [c, y0, z], [c, y0 + hgt, z], [a, y0 + hgt, z]], [0, 0, s], '#E8F0FF', ATLAS.nyati, 1.6);
      b.sign([[a, y0, z - s * .2], [c, y0, z - s * .2], [c, y0 + hgt, z - s * .2], [a, y0 + hgt, z - s * .2]], [0, 0, s], '#C9D4EA', ATLAS.nyati, .3); } }

  /* ---- rooftop amenities (interim: the brochure-based layout scaled into the DWG depth; rebuild from the DWG terrace and roof-level plans pending) ---- */
  /* DWG roof-level plan: two service clusters around the lift cores (overhead water tanks, lift machine rooms, stair headrooms; top +7.2 m,
     section C-C) and the end-stair headrooms; tour x / z read off the plan at 1:100 (±0.3 m) */
  for (const [a0, a1, c0, c1, h] of [[-13.7, -2.0, -6.7, -1.8, 7.2], [-20.7, -13.5, -3.5, -.4, 7.2], [-19.2, -13.5, -6.3, -3.5, 7.2], [-13.5, -8.5, -2.3, 2.2, 7.2],
    [1.9, 13.5, -6.7, -1.8, 7.2], [13.5, 20.4, -3.5, -.4, 7.2], [13.5, 19.1, -6.3, -3.5, 7.2], [8.4, 13.5, -2.3, 2.2, 7.2], [-32.3, -23.8, -2.2, 2.1, 3.6], [23.8, 32.1, -2.1, 2.1, 3.6]]) {
    b.box(a0, RY, c0, a1, ROOF + h, c1, TB_B); b.box(a0 - .03, RY, c0 - .03, a1 + .03, RY + .35, c1 + .03, TB_C);   // B walls on a C plinth
    b.box(a0 - .08, ROOF + h - .18, c0 - .08, a1 + .08, ROOF + h + .06, c1 + .08, XC.white); b.box(a0 + .15, ROOF + h + .06, c0 + .15, a1 - .15, ROOF + h + .1, c1 - .15, '#8F959A', MAT.PAVER);
    for (let y = RY + 1.75; y < ROOF + h - .4; y += 1.4) b.box(a0 - .012, y, c0 - .012, a1 + .012, y + .03, c1 + .012, '#7E8083');   // render grooves
    if (c1 - c0 > 3 && a1 - a0 > 4) { const xm = (a0 + a1) / 2; b.box(xm - .55, RY + .35, c1, xm + .55, RY + 2.45, c1 + .03, '#5B5F63', MAT.LOUVER, 0); b.box(xm - .62, RY + .35, c1, xm + .62, RY + 2.52, c1 + .015, '#3C3F42', MAT.METAL, .5); }
    if (h > 5 && a1 - a0 > 6 && c1 - c0 > 4) for (let x = a0 + 1.4; x <= a1 - 1.3; x += 2.1) { b.push(Builder.RX(-.2, x, ROOF + h + .5, (c0 + c1) / 2)); b.box(-.95, -.03, -(c1 - c0) / 2 + .7, .95, .03, (c1 - c0) / 2 - .7, '#11163A', MAT.SOLAR); b.pop(); } }
  // solar array on the rear band of the roof (master plan)
  for (const z of [-10.5, -8.2]) for (let x = -36.5; x <= 36.5; x += 2.1) {
    b.push(Builder.RX(-.26, x, RY + .55, z)); b.box(-.98, -.03, -1.0, .98, .03, 1.0, '#11163A', MAT.SOLAR); b.pop();
    b.box(x - .05, RY, z + .5, x + .05, RY + .45, z + .6, XC.metal, MAT.METAL, .6); }
  /* terrace amenities (brochure / master plan items 32–43) on the front half, between the service cores and the front parapet */
  b.push([1, 0, 0, 0, 1, 0, 0, 0, .643, 0, 0, 2.0]);
  // open-air theatre
  b.box(-38, RY, 1.5, -37.4, RY + 3.4, 13.5, XC.white); b.box(-37.42, RY + 1.0, 3.2, -37.36, RY + 3.0, 11.8, '#8EA6E8', MAT.SCREEN, .45);
  for (let t = 0; t < 3; t++) b.box(-35.6 + t * 1.5, RY, 2, -34.1 + t * 1.5, RY + .35 + t * .35, 13, XC.lawn, MAT.LAWN);
  // maze garden
  b.box(-29.5, RY, 1, -20.5, RY + .05, 13.8, '#B9B1A1', MAT.PAVER);
  for (let k = 0; k < 4; k++) { const ix = -29.2 + k * 1.15, ax = -20.8 - k * 1.15, iz = 1.3 + k * 1.15, az = 13.5 - k * 1.15; if (ax - ix < 1) break;
    const g = k % 2 ? 'N' : 'S'; const hh = RY + .9, c = '#2F5A26';
    b.box(ix, RY, iz, ix + .35, hh, az, c, MAT.LEAF); b.box(ax - .35, RY, iz, ax, hh, az, c, MAT.LEAF);
    const mid = (ix + ax) / 2;
    if (g === 'S') { b.box(ix, RY, iz, mid - .6, hh, iz + .35, c, MAT.LEAF); b.box(mid + .6, RY, iz, ax, hh, iz + .35, c, MAT.LEAF); b.box(ix, RY, az - .35, ax, hh, az, c, MAT.LEAF); }
    else { b.box(ix, RY, iz, ax, hh, iz + .35, c, MAT.LEAF); b.box(ix, RY, az - .35, mid - .6, hh, az, c, MAT.LEAF); b.box(mid + .6, RY, az - .35, ax, hh, az, c, MAT.LEAF); } }
  // zen garden
  b.box(-20, RY, 1, -14.8, RY + .08, 13.8, '#DCD6C8', MAT.TILE, .3);
  b.ell(-18.2, RY + .3, 5, .9, .6, .7, '#6C6862', MAT.PLAIN, .2); b.ell(-16.4, RY + .25, 9.5, .7, .45, .6, '#5E5A55', MAT.PLAIN, .2); b.ell(-17.5, RY + .2, 12, .5, .35, .5, '#77736C');
  // yoga deck
  b.box(-14.5, RY, 1, -8.5, RY + .18, 13.8, '#A4774F', MAT.WOOD, 0);
  for (let i = 0; i < 4; i++) b.box(-13.9 + (i % 2) * 2.8, RY + .18, 2.5 + Math.floor(i / 2) * 5, -12.2 + (i % 2) * 2.8, RY + .2, 4.4 + Math.floor(i / 2) * 5, ['#5C6E4B', '#C08A5A', '#465A7A', '#A86454'][i], MAT.FABRIC);
  // seating pavilion
  b.box(-8, RY, 1, -1, RY + .15, 13.8, '#B9B1A1', MAT.PAVER);
  for (const [x, z] of [[-7.6, 1.6], [-1.4, 1.6], [-7.6, 13.2], [-1.4, 13.2]]) b.box(x - .14, RY, z - .14, x + .14, RY + 2.9, z + .14, XC.wood, MAT.WOOD, 2);
  for (let z = 1.4; z < 13.6; z += .5) b.box(-7.8, RY + 2.9, z, -1.2, RY + 3.05, z + .12, XC.wood, MAT.WOOD, 0);
  b.rbox(-6.5, RY, 4, -2.5, RY + .45, 4.6, .05, '#E8E2D6', MAT.FABRIC); b.rbox(-6.5, RY, 10.4, -2.5, RY + .45, 11, .05, '#E8E2D6', MAT.FABRIC);
  // outdoor lounge
  b.box(-.5, RY, 1, 9.2, RY + .18, 13.8, '#A4774F', MAT.WOOD, 0);
  for (const [x, z, r] of [[1.6, 4.2, 0], [6.2, 10.4, Math.PI]]) b.at(x, RY + .18, z, r, () => {
    b.rbox(-1.6, 0, 0, 1.6, .42, .9, .06, '#ECE7DD', MAT.FABRIC); b.rbox(-1.6, .42, 0, 1.6, .8, .22, .06, '#ECE7DD', MAT.FABRIC);
    b.rbox(-1.6, 0, .9, -.8, .42, 2.0, .06, '#ECE7DD', MAT.FABRIC); b.cyl(.5, 0, 1.9, .5, .4, '#6E5440', MAT.WOOD, 0, 14); });
  b.cyl(4.5, RY + .18, 7.2, .05, RY + 2.6, XC.metal, MAT.METAL, .5, 6); b.cyl(4.5, RY + 2.3, 7.2, 1.7, RY + 2.75, '#EFE9DC', MAT.FABRIC, 0, 12, .05);
  // bbq counter
  b.box(9.6, RY, 2, 13, RY + .95, 3, '#5F5D59', MAT.MARBLE, .6); b.box(10.4, RY + .95, 2.2, 11.6, RY + 1.05, 2.8, '#2B2C2E', MAT.METAL, .4);
  for (let i = 0; i < 3; i++) b.cyl(10 + i * 1.1, RY, 4, .22, RY + .75, '#B8925A', MAT.METAL, .4, 10);
  // net cricket
  b.box(14, RY, .6, 31, RY + .05, 5.0, '#3F8F3A', MAT.LAWN);
  for (let x = 14; x <= 31.01; x += 2.125) { for (const z of [.6, 5.0]) b.cyl(x, RY, z, .045, RY + 3.2, '#2E3133', MAT.METAL, .7, 5); b.box(x - .012, RY + 3.18, .6, x + .012, RY + 3.21, 5.0, '#3A3D40'); }
  for (const z of [.6, 5.0]) for (const y of [.6, 1.3, 2.0, 2.6, 3.18]) b.box(14, RY + y, z - .01, 31, RY + y + .025, z + .01, '#3A3D40');
  for (const z of [1.7, 2.8, 3.9]) b.box(14, RY + 3.18, z - .01, 31, RY + 3.2, z + .01, '#3A3D40');
  b.box(15, RY + .05, 2.5, 30, RY + .07, 3.1, '#C9B98F', MAT.PLAIN);
  // open gym + toddler play
  b.box(14, RY, 6.2, 24, RY + .08, 14, '#7E4535', MAT.TILE, .6);
  for (let i = 0; i < 4; i++) { const x = 15.5 + i * 2.4; b.box(x - .05, RY, 8.6, x + .05, RY + 2.2, 8.7, XC.metal, MAT.METAL, .5); b.box(x + 1, RY, 8.6, x + 1.1, RY + 2.2, 8.7, XC.metal, MAT.METAL, .5); b.box(x - .05, RY + 2.1, 8.6, x + 1.1, RY + 2.2, 8.7, XC.metal, MAT.METAL, .5); b.box(x + .2, RY + .08, 10.6, x + .9, RY + .5, 12, '#2B2C2E'); }
  b.box(24.5, RY, 6.2, 31, RY + .1, 14, '#C9A25A', MAT.TILE, .5);
  for (let i = 0; i < 6; i++) { const x = 25.6 + (i % 3) * 2, z = 8.2 + Math.floor(i / 3) * 3.4; b.rbox(x - .35, RY + .1, z - .35, x + .35, RY + .5 + (i % 2) * .25, z + .35, .07, ['#B85C50', '#5B7FA8', '#7A9A62', '#D4B060', '#9A7AA8', '#C98A58'][i], MAT.FABRIC); }
  // sky gazing deck
  b.box(31.5, RY, .6, 37.9, RY + .45, 14.6, '#A4774F', MAT.WOOD, 1);
  for (const [x, z] of [[33.2, 2.6], [36.4, 2.6]]) { const y = RY + .45;   // telescopes on tripods
    for (let k = 0; k < 3; k++) { const a = k * 2.094; b.push(Builder.compose(Builder.RY(a, x, y, z), Builder.RZ(.2))); b.cyl(.33, 0, 0, .018, 1.22, '#2E3133', MAT.METAL, .5, 5); b.pop(); }
    b.cyl(x, y + 1.15, z, .045, y + 1.3, '#2E3133', MAT.METAL, .4, 8);
    b.push(Builder.compose(Builder.T(x, y + 1.36, z), Builder.RZ(1.05))); b.cyl(0, -.5, 0, .06, .5, '#E9E9EA', MAT.METAL, .2, 12); b.cyl(0, .5, 0, .075, .62, '#2E3133', MAT.METAL, .4, 12); b.cyl(0, -.6, 0, .03, -.5, '#2E3133', MAT.METAL, .4, 8); b.pop(); }
  for (let i = 0; i < 3; i++) b.at(32.75 + i * 1.75, RY + .45, 12.6, Math.PI, () => {   // sun loungers: timber frame, mattress, raised back
    for (const lx of [-.3, .3]) for (const lz of [.12, 1.8]) b.box(lx - .025, 0, lz - .04, lx + .025, .2, lz + .04, '#6E5440', MAT.WOOD, 0);
    b.box(-.34, .2, 0, .34, .25, 1.95, '#7A5C42', MAT.WOOD, 0); b.rbox(-.31, .25, .04, .31, .34, 1.3, .035, '#F1ECE2', MAT.FABRIC);
    b.push(Builder.RX(-.6, 0, .27, 1.3)); b.box(-.34, -.03, 0, .34, .02, .66, '#7A5C42', MAT.WOOD, 0); b.rbox(-.31, .02, .02, .31, .11, .64, .035, '#F1ECE2', MAT.FABRIC); b.pop();
    if (i < 2) { b.cyl(-.875, 0, .9, .2, .03, '#B8925A', MAT.METAL, .3, 14); b.cyl(-.875, 0, .9, .03, .4, '#B8925A', MAT.METAL, .3, 6); b.cyl(-.875, .4, .9, .24, .43, '#EDE7DB', MAT.MARBLE, .6, 16); } });
  // warm LED lines along the front edge of every zone and under the pergola (dusk and night)
  for (const [x0, x1] of [[-36, -30], [-29.5, -20.5], [-20, -14.8], [-14.5, -8.5], [-8, -1], [-.5, 9.2], [14, 24], [24.5, 31], [31.5, 37.9]]) b.box(x0 + .1, RY + .02, 13.86, x1 - .1, RY + .07, 13.93, '#FFE9C4', MAT.LED, 1.5);
  for (const z of [1.5, 13.4]) b.box(-7.7, RY + 2.86, z, -1.3, RY + 2.9, z + .05, '#FFE9C4', MAT.LED, 1.2);
  b.box(31.5, RY + .04, .6, 37.9, RY + .1, .66, '#FFE9C4', MAT.LED, 1.3); b.box(-14.5, RY + .01, .95, -8.5, RY + .05, 1.0, '#FFE9C4', MAT.LED, 1.3); b.box(-.5, RY + .01, .95, 9.2, RY + .05, 1.0, '#FFE9C4', MAT.LED, 1.3);
  // planters with trees + bollards
  for (const [x0, x1] of [[-36, -21.4], [-12.9, 8], [14, 23.2], [24.4, 31]]) { b.box(x0, RY, -1.5, x1, RY + .6, -.2, '#D8D3C8'); b.box(x0 + .08, RY + .6, -1.42, x1 - .08, RY + 1.05, -.28, '#2F5A26', MAT.LEAF);
    b.box(x0, RY + .02, -.2, x1, RY + .07, -.14, '#FFE9C4', MAT.LED, 1.1); }
  for (let x = -36; x <= 36; x += 3) b.cyl(x, RY, 14.4, .07, RY + .55, '#FFE6B8', MAT.LED, 3, 6);

  b.pop();
  { const zt = z => z * .643 + 2.0;   // trees of the terrace planters (drawn outside the scaled block so their crowns stay round)
    for (const x of [-34.5, -29, -23.5, -11, -5.5, 0, 5.5, 15.5, 21, 26, 30]) photoTree(b, x, RY + .95, zt(-.85), 3.1 + R() * .9, R() < .6 ? 3 : 1, R, treeTint(R));
    for (const [x, z] of [[-20.3, 7.4], [-.75, 7.4], [9.4, 9.5], [31.25, 7.4]]) { b.cyl(x, RY, zt(z), .42, RY + .55, '#D8D3C8', MAT.PLAIN, 0, 14); photoTree(b, x, RY + .5, zt(z), 3.4 + R() * .6, 3, R, treeTint(R)); } }
  if (!SITE_MP) { // legacy site (pre-master-plan layout, kept for reference)
  /* ---- podium: retail promenade + amenity deck ---- */
  const PY = 9.9;
  b.box(-46, 0, 22, 34, 5.75, 55.4, '#2A2622');
  for (let x = -46; x < 34; x += 7.27) { const x1 = x + 7.27;
    b.box(x + .35, 0, 55.4, x1 - .35, 4.6, 55.9, '#D8C2A0', MAT.SHOP, 2 + x);
    b.box(x - .35, 0, 55.3, x + .35, 5.5, 56.4, FIN_F, MAT.METAL, .45);   // F: MS sheet, bronze hairline
    b.box((x + x1) / 2 - 1.7, 4.75, 56.25, (x + x1) / 2 + 1.7, 5.3, 56.38, '#FFFFFF', MAT.LED, .55);
    b.box(x + .5, 5.85, 54.9, x1 - .5, 9.3, 55.15, FIN_F, MAT.JAALI, .34); }   // H: MS jali, bronze hairline
  b.box(33.6, 0, 55.3, 34.4, 5.5, 56.4, FIN_F, MAT.METAL, .45);
  b.box(-45.6, 5.75, 23, 33.6, PY - .3, 54.85, '#D8C2A0', MAT.SHOP, 3);
  b.box(-46.4, 5.4, 55.2, 34.4, 5.78, 58.6, XC.white); b.box(-46.2, 5.38, 55.4, 34.2, 5.4, 58.4, '#E8E2D6', MAT.SOFFIT);
  b.box(-46.4, 5.4, 58.6, 34.4, 5.5, 58.65, '#FFFFFF', MAT.LED, .9);
  for (const xx of [-46.6, 34.2]) b.box(xx, 0, 22, xx + .4, PY, 55.4, XC.white, MAT.JAALI, .34);
  b.box(-46.6, PY - .4, 21.7, 34.6, PY, 56.3, XC.white); b.box(-46.6, PY - .52, 56.3, 34.6, PY - .44, 56.35, '#FFFFFF', MAT.LED, 1);
  // ===== podium amenity deck, laid out to the brochure master plan (items 20-31) =====
  b.box(-46, PY, 22, 34, PY + .05, 56, '#CFC8BA', MAT.PAVER);
  // 22/24 swimming pool running under the floating gym to a glass infinity edge, 21 shallow pool, 23 kids' pool
  const holes = [[-24.4, 33.1, 9.4, 56], [-31.4, 44.1, -24.6, 56], [12.1, 33.6, 20.9, 42.4]];
  boxHoles(b, -31.4, 22.2, 22, 56, holes, PY + .05, PY + .14, '#9E7350', MAT.WOOD, 0);       // 26 pool deck (timber)
  b.box(-46, PY + .05, 22.2, -31.4, PY + .12, 56, XC.lawn, MAT.LAWN);                        // 28 party lawn
  const pool = (x0, z0, x1, z1, dep, edges = 'NSEW') => { const c = '#F2EFE8', cw = .4;
    if (edges.includes('N')) b.box(x0 - cw, PY + .05, z0 - cw, x1 + cw, PY + .2, z0, c, MAT.MARBLE, .5);
    if (edges.includes('S')) b.box(x0 - cw, PY + .05, z1, x1 + cw, PY + .2, z1 + cw, c, MAT.MARBLE, .5);
    if (edges.includes('W')) b.box(x0 - cw, PY + .05, z0, x0, PY + .2, z1, c, MAT.MARBLE, .5);
    if (edges.includes('E')) b.box(x1, PY + .05, z0, x1 + cw, PY + .2, z1, c, MAT.MARBLE, .5);
    b.box(x0, PY + .05, z0, x1, PY + .07, z1, '#7FC8D6', MAT.POOLFLOOR, dep);
    b.quad([[x0, PY + .165, z0], [x1, PY + .165, z0], [x1, PY + .165, z1], [x0, PY + .165, z1]], [0, 1, 0], '#2A8FA8', MAT.POOLWATER, 0); };
  pool(-24, 33.5, 9, 55.8, 1.6, 'NWE'); pool(-31, 44.5, -25, 55.8, .45, 'NWE'); pool(12.5, 34, 20.5, 42, .5);
  for (const [x0, x1] of [[-31, -25], [-24, 9]]) { b.box(x0, PY - .6, 55.8, x1, PY + .17, 55.9, '#9AD4E2', MAT.RAIL); b.box(x0, PY - .9, 55.9, x1, PY - .62, 55.95, '#7FE3F0', MAT.LED, 1.2); }
  // planter island in the pool (as in the rendition) and 25 jacuzzi at the infinity edge
  b.rbox(-6.5, PY + .05, 50.4, .5, PY + .6, 52.6, .08, '#E9E4DA', MAT.MARBLE, .5);
  for (let x = -5.8; x < 0; x += 1.2) shrub(b, x, PY + .6, 51.5, .55 + R() * .2, R, R() < .3 ? '#C8336E' : null);
  b.cyl(-19.5, PY + .05, 51.2, 2.15, PY + .5, '#F2EFE8', MAT.MARBLE, .5, 28, null, false);
  b.cyl(-19.5, PY + .5, 51.2, 1.9, PY + .51, '#7FC8D6', MAT.POOLFLOOR, .7, 28); b.cyl(-19.5, PY + .47, 51.2, 1.9, PY + .471, '#2A8FA8', MAT.POOLWATER, 0, 28);
  // loungers + umbrellas on the pool deck
  for (let i = 0; i < 9; i++) b.at(-21 + i * 3.3, PY + .14, 27.4, 0, () => { b.rbox(-.36, .2, 0, .36, .3, 1.9, .03, '#8E6C4D', MAT.WOOD, 1); b.rbox(-.33, .3, .3, .33, .38, 1.88, .04, '#F1ECE2', MAT.FABRIC);
    for (const [p, q] of [[-.3, .1], [.27, .1], [-.3, 1.75], [.27, 1.75]]) b.box(p, 0, q, p + .04, .2, q + .04, '#8E6C4D', MAT.WOOD, 1);
    b.push(Builder.RX(.6, 0, .3, .32)); b.rbox(-.33, 0, -.04, .33, .75, .05, .04, '#F1ECE2', MAT.FABRIC); b.pop(); });
  for (const x of [-17.5, -7.6, 2.3]) { b.cyl(x, PY + .14, 26.6, .05, PY + 2.5, XC.metal, MAT.METAL, .5, 6); b.cyl(x, PY + 2.15, 26.6, 1.6, PY + 2.65, '#EDE6D6', MAT.FABRIC, 0, 12, .05); }
  // 29 multipurpose deck (round timber deck on the party lawn) + 27 seating pods
  b.cyl(-38.6, PY + .12, 27.6, 4.2, PY + .32, '#9E7350', MAT.WOOD, 0, 32);
  for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2; b.at(-38.6 + Math.cos(an) * 3.6, PY + .32, 27.6 + Math.sin(an) * 3.6, -an, () => b.rbox(-.25, 0, -.8, .25, .45, .8, .06, '#EFE9DC', MAT.FABRIC)); }
  for (const [x, zz] of [[-37, 37.5], [-42, 44], [-36.5, 50.5]]) { b.cyl(x, PY + .1, zz, 1.3, PY + .5, '#E6DFD2', MAT.FABRIC, 0, 16); b.cyl(x, PY + .5, zz, .5, PY + .55, '#6E5440', MAT.WOOD, 0, 12);
    for (let k = 0; k < 3; k++) { const an = k * 2.094 + .5; b.cyl(x + Math.cos(an) * 1.35, PY + .1, zz + Math.sin(an) * 1.35, .045, PY + 2.45, '#6E5440', MAT.WOOD, 0, 6); }
    b.ell(x, PY + 2.45, zz, 1.75, .55, 1.75, '#C9B48E', MAT.FABRIC, 0, 18, 6); }
  // 20 senior citizen deck + pergola
  b.box(23, PY + .05, 44, 33.8, PY + .16, 55.8, '#9E7350', MAT.WOOD, 1);
  for (const [x, zz] of [[23.4, 44.4], [33.4, 44.4], [23.4, 55.4], [33.4, 55.4]]) b.box(x - .15, PY, zz - .15, x + .15, PY + 3, zz + .15, XC.wood, MAT.WOOD, 2);
  for (let x = 23.2; x < 33.8; x += .55) b.box(x, PY + 3, 44.2, x + .12, PY + 3.15, 55.6, XC.wood, MAT.WOOD, 1);
  for (const zz of [46.5, 50, 53.5]) b.at(28.4, PY + .16, zz, 0, () => { b.rbox(-1.2, .42, -.3, 1.2, .5, .3, .04, '#8E6C4D', MAT.WOOD, 1); b.rbox(-1.2, .5, .22, 1.2, .95, .3, .04, '#8E6C4D', MAT.WOOD, 1); });
  // 30 changing rooms, lockers & steam
  b.box(23, PY, 23, 33.5, PY + 3.6, 32, XC.white); b.box(23.4, PY + .2, 32, 33.1, PY + 3.2, 32.3, XC.wood, MAT.LOUVER, .3);
  // 31 scented sanctuary
  b.box(22.5, PY + .05, 33, 33.8, PY + .12, 43.5, XC.lawn, MAT.LAWN);
  for (let i = 0; i < 14; i++) shrub(b, 23.3 + R() * 9.6, PY + .12, 33.8 + R() * 8.9, .5 + R() * .35, R, ['#C8336E', '#B276D6', '#F2EEE8', null][i % 4]);
  b.cyl(28.2, PY + .12, 38.3, 1.6, PY + .55, '#E9E4DA', MAT.MARBLE, .4, 20, null, false);
  // planters along the podium edge (kept clear of the infinity edge)
  const flw = ['#C8336E', '#F2EEE8', '#E07A2E', '#C8336E'];
  for (let x = -45; x < 33; x += 2.6) { if (x > -32.6 && x < 9.8) continue; b.rbox(x, PY, 55.0, x + 2.2, PY + .55, 55.9, .03, '#D8D3C8'); shrub(b, x + .6, PY + .5, 55.45, .68, R, flw[Math.floor((x + 45) / 2.6) % 4]); shrub(b, x + 1.6, PY + .5, 55.45, .62, R, null); }
  for (const [x, zz] of [[-44, 24], [-33, 24], [11.4, 47], [21.6, 26], [-29, 31.5], [21.6, 46]]) palm(b, x, PY, zz, 5 + R() * 2, R);
  grass(b, -46, 22.4, -31.6, 55.6, PY + .12, 2600, R);
  /* ---- clubhouse: the floating gym over the swimming pool (round columns stand in the water) ---- */
  { const x0 = -26, x1 = 12, z0 = 34, z1 = 46, y0 = 14.4, y1 = 21.6;
    b.box(x0 - .4, y0, z0 - .3, x1 + .4, y0 + .6, z1 + .3, XC.white);
    b.box(x0 - .2, y0 - .02, z0 - .1, x1 + .2, y0, z1 + .1, '#ECE8E0', MAT.SOFFIT);
    for (const zz of [36.5, 39.5, 42.5]) b.box(x0 + 1, y0 - .05, zz, x1 - 1, y0 - .02, zz + .08, '#FFF1DE', MAT.LED, 1.3);    // linear cove lights in the soffit
    for (const ez of [z0 - .34, z1 + .3]) b.box(x0 - .4, y0 - .05, ez, x1 + .4, y0 + .05, ez + .04, '#FFFFFF', MAT.LED, 1.4);
    b.box(x0 + .5, y0 + .6, z0 + .5, x1 - .5, y1, z1 - .6, '#D7C7A9', MAT.SHOP, 5);
    for (let x = x0; x < x1 - .1; x += 6) b.box(x, y0 + .6, z1 - .3, Math.min(x + 4.6, x1), y1, z1, FIN_J, MAT.JAALI, .38);   // J: WPC jali, Tiara 0978
    for (const xx of [x0, x1 - .3]) b.box(xx, y0 + .6, z0, xx + .3, y1, z1, FIN_J, MAT.JAALI, .38);
    b.box(x0 + .3, y0 + .6, z0, x1 - .3, y1, z0 + .3, XC.glass, MAT.GLASS, 11);
    b.box(x0 - .4, y1, z0 - .3, x1 + .4, y1 + .55, z1 + .3, XC.white);
    b.box(x0, y1 + .55, z0, x1, y1 + .62, z1, '#4F8F35', MAT.LAWN);                                   // turf roof
    for (let x = x0 + 3; x < x1 - 1; x += 6.2) b.box(x, y1 + .62, z0 + .6, x + .12, y1 + .63, z1 - .6, '#F4F4F2');
    b.sign([[-11.5, y1 + .64, z1 - 1.2], [-2.5, y1 + .64, z1 - 1.2], [-2.5, y1 + .64, z0 + 1.2], [-11.5, y1 + .64, z0 + 1.2]], [0, 1, 0], '#F4F4F2', ATLAS.emblem, 0);
    b.box(x0 - .4, y1 + .5, z1 + .3, x1 + .4, y1 + .56, z1 + .34, '#FFFFFF', MAT.LED, 1.2);
    for (const x of [-15.5, -5, 5]) { b.cyl(x, PY + .05, 40, .95, y0, '#F2EFEA', MAT.MARBLE, .9, 28);   /* I: statuario marble cladding */ b.cyl(x, PY + .05, 40, 1.08, PY + .2, '#BFE8F2', MAT.LED, 1.1, 28); b.cyl(x, y0 - .3, 40, 1.12, y0, '#FFF1DE', MAT.LED, 1, 28); }
    b.box(-7, y0, HD + .2, 3, y1, z0, XC.glass, MAT.GLASS, 3); b.box(-7.3, y1, HD + .2, 3.3, y1 + .4, z0, XC.white); }
  // drop-off canopies
  for (const x of [-24, 10]) { b.box(x, 5.6, HD + .5, x + 14, 6.0, 21.5, XC.white); b.box(x, 5.55, 21.5, x + 14, 5.62, 21.55, '#FFFFFF', MAT.LED, 1); }

  /* ---- main gate (west of retail) ---- */
  { b.box(-58.5, 0, 57, -56.3, 8.8, 60.2, FIN_C, MAT.PLAIN, 0); b.box(-49.2, 0, 57, -47, 8.8, 60.2, FIN_C, MAT.PLAIN, 0);   // C: gate portal in Grey Matter (colour schedule render)
    b.box(-59, 7.4, 56.8, -46.5, 9.1, 60.4, '#2C2B29'); for (const yy of [7.35, 9.08]) b.box(-59, yy, 60.4, -46.5, yy + .07, 60.46, '#E9C77C', MAT.LED, 1.2);
    b.sign([[-55.65, 7.55, 60.5], [-49.85, 7.55, 60.5], [-49.85, 9.0, 60.5], [-55.65, 9.0, 60.5]], [0, 0, 1], '#D8B66A', ATLAS.logo, 1.8);
    b.box(-55.8, 0, 58.3, -49.6, .22, 59.2, '#B8B2A6', MAT.PAVER); b.box(-61.5, 0, 52, -59, 2.8, 55, XC.white); b.box(-55.6, .9, 58.6, -50.5, 1.0, 58.75, '#C8402E'); }
  palm(b, -62, .06, 58, 7, R); palm(b, -44.5, .06, 59, 6.5, R); palm(b, 37, .06, 58.5, 7, R); palm(b, 44, .06, 58.5, 6, R);
  for (let i = 0; i < 8; i++) shrub(b, -61.5 + (i % 4) * .9, .06, 53.5 + Math.floor(i / 4) * 1.1, .55 + R() * .2, R, i % 2 ? '#C8336E' : null);
  for (let x = -24; x < 24; x += 2.2) if (Math.abs(x) > 3.5) shrub(b, x, .06, 22.6, .5 + R() * .2, R, R() < .4 ? flw[Math.floor(R() * 3)] : null);
  grass(b, -92, 32.2, -64, 55.8, .18, 1100, R); grass(b, -60, -39.8, 60, -28.2, .14, 1300, R);
  grass(b, -90, 120, 100, 205, (x, z) => Math.max(0, terrH(x, z)) + .02, 4200, R);
  for (const [x, z, rr] of [[-95, 178, 3.6], [-108, 168, 4.2], [112, 182, 3.8], [128, 165, 4.4], [-82, 196, 2.6], [96, 198, 2.8]]) tree(b, x, terrH(x, z), z, rr, R, false, 2, 2);
  for (let i = 0; i < 26; i++) { const x = -140 + R() * 280, z = 150 + R() * 50; if (Math.abs(x - 8) < 70) continue; shrub(b, x, Math.max(0, terrH(x, z)), z, .7 + R() * .6, R, R() < .25 ? '#C8336E' : null); }

  /* ---- ground-level leisure realms (west) ---- */
  { const g = .07;
    b.box(-118, g, -60, -60, .1, 58, '#C9C2B4', MAT.PAVER);
    // multipurpose play court
    b.box(-114, .1, -52, -94, .16, -24, XC.court, MAT.PLAIN, .2);
    for (const [a, c, d, e] of [[-114, -52, -113.85, -24], [-94.15, -52, -94, -24], [-114, -52, -94, -51.85], [-114, -24.15, -94, -24], [-114, -38.08, -94, -37.92]]) b.box(a, .16, c, d, .17, e, '#F2F2F0');
    b.cyl(-104, .16, -38, 3, .17, '#F2F2F0', MAT.PLAIN, 0, 24); b.cyl(-104, .17, -38, 2.85, .175, XC.court, MAT.PLAIN, 0, 24);
    for (let z = -52; z <= -24; z += 4) for (const x of [-114.4, -93.6]) b.cyl(x, .1, z, .05, 4, '#2E3133', MAT.METAL, .6, 5);
    // kids play area
    b.box(-113, .1, -18, -96, .15, 6, XC.rubber, MAT.TILE, 1.2);
    b.box(-110, .15, -14, -107, 3.2, -11, '#E7B23F'); b.box(-110.2, 3.2, -14.2, -106.8, 3.6, -10.8, '#D9564A');
    b.push(Builder.RX(.55, -108.5, 1.6, -9.4)); b.box(-.5, -.05, -1.8, .5, .05, 1.8, '#4A8FD9'); b.pop();
    b.box(-102, .15, -16, -101.8, 2.6, -15.8, XC.metal, MAT.METAL, .5); b.box(-98, .15, -16, -97.8, 2.6, -15.8, XC.metal, MAT.METAL, .5); b.box(-102, 2.5, -16, -97.8, 2.6, -15.8, XC.metal, MAT.METAL, .5);
    for (let i = 0; i < 5; i++) b.ell(-111 + i * 3.2, .6, 1.5, .8, .5, .8, ['#6BBF59', '#F2C14E', '#4A8FD9', '#D9564A', '#B276D6'][i]);
    // creche + multipurpose hall
    b.box(-115, 0, 12, -97, 7.6, 28, XC.white); b.box(-114.6, 1, 28, -97.4, 6.6, 28.25, '#D8C2A0', MAT.SHOP, 9); b.box(-115.3, 0, 13, -115, 7.2, 27, XC.wood, MAT.LOUVER, .3);
    b.box(-115.3, 7.6, 11.7, -96.7, 7.9, 28.3, XC.white); b.box(-115.3, 7.55, 28.3, -96.7, 7.62, 28.36, '#FFFFFF', MAT.LED, .9);
    // celebration lawn + regal stage + amphitheatre
    b.box(-92, .1, 32, -64, .18, 56, XC.lawn, MAT.LAWN);
    b.box(-92, .18, 50, -82, .9, 56, '#E8E2D6', MAT.MARBLE, .5); for (const x of [-91.5, -82.5]) b.box(x - .2, .9, 55.4, x + .2, 4.4, 55.8, XC.white); b.box(-92, 4.4, 50, -82, 4.7, 56, XC.white);
    for (let t = 0; t < 4; t++) b.box(-90 + t * 1.2, .1, 4 + t * 0, -66, .45 + t * .4, 6.2 + t * 1.2, '#D8D2C5', MAT.PAVER);
    // feature waterbody & lawn mound
    b.box(-88, .02, 14, -70, .06, 22, '#5E8F8E', MAT.POOLFLOOR, .7); b.quad([[-88, .18, 14], [-70, .18, 14], [-70, .18, 22], [-88, .18, 22]], [0, 1, 0], '#2A8FA8', MAT.POOLWATER, 0);
    for (const [a, c2, d, e] of [[-88.3, 13.7, -69.7, 14], [-88.3, 22, -69.7, 22.3], [-88.3, 14, -88, 22], [-70, 14, -69.7, 22]]) b.box(a, .02, c2, d, .26, e, '#ECE8E0', MAT.MARBLE, .5);
    b.ell(-80, -.6, -36, 10, 2.2, 7, XC.lawn, MAT.LAWN, 0, 14, 6);
    // temple pavilion
    { const tx = -106, tz = -76; const m = '#F1EBDD';
      b.box(tx - 6, 0, tz - 6, tx + 6, 1.1, tz + 6, m, MAT.MARBLE, .7); b.box(tx - 4.2, 1.1, tz - 4.2, tx + 4.2, 1.5, tz + 4.2, m, MAT.MARBLE, .7);
      for (const [a, c] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6], [0, 3.6], [-3.6, 0], [3.6, 0]]) b.cyl(tx + a, 1.5, tz + c, .32, 5.4, m, MAT.MARBLE, .7, 10);
      b.box(tx - 4.4, 5.4, tz - 4.4, tx + 4.4, 6.1, tz + 4.4, m, MAT.MARBLE, .7);
      for (let i = 0; i < 6; i++) { const s = 3.6 - i * .55; b.box(tx - s, 6.1 + i * .75, tz - s, tx + s, 6.85 + i * .75, tz + s, m, MAT.MARBLE, .7); }
      b.cyl(tx, 10.6, tz, .55, 11.8, '#C9A55C', MAT.METAL, .3, 10, 0);
      b.cyl(tx, 1.5, tz, 1.5, 3.8, '#FFE6C4', MAT.SHADE, 1.2, 12); }
    // orchard & aromatic garden
    for (let i = 0; i < 18; i++) tree(b, -124 + (i % 3) * 4, .1, -20 + Math.floor(i / 3) * 7, 1.6 + R() * .6, R, false, 2);
    for (let i = 0; i < 40; i++) b.blob(-92 + R() * 26, .4, -12 + R() * 22, .7, .45, .7, ['#B276D6', '#E58FB0', '#F2C14E', '#6E9A40', '#D9564A'][Math.floor(R() * 5)]);
    for (let i = 0; i < 26; i++) tree(b, -120 + R() * 58, .1, -95 + R() * 150, 2.4 + R() * 2.2, R, R() < .12, 2);
  }
  /* ---- ground leisure realms completed to the master plan legend (1-19) ---- */
  { // soft landscape under the realms (the aerial rendition reads as lawn and planting, not paving)
    for (const [a, c, d, e] of [[-126, -92, -116, 56], [-93, -92, -62, -26], [-93, -24, -62, 30], [-126, -97, -114.5, -60]]) b.box(a, .1, c, d, .12, e, XC.lawn, MAT.LAWN);
    grass(b, -126, -92, -116, 56, .12, 700, R); grass(b, -93, -92, -62, -26, .12, 900, R); grass(b, -93, -24, -62, 30, .12, 700, R); // 7 pavilions: timber gazebos with pyramid roofs
    const pavilion = (x, z) => { for (const [p, q] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) b.box(x + p - .14, .1, z + q - .14, x + p + .14, 3, z + q + .14, XC.wood, MAT.WOOD, 2);
      b.box(x - 2.6, .1, z - 2.6, x + 2.6, .35, z + 2.6, '#9E7350', MAT.WOOD, 0);
      b.box(x - 2.7, 3, z - 2.7, x + 2.7, 3.25, z + 2.7, XC.white);
      for (let i = 0; i < 6; i++) { const sz = 2.75 - i * .45; b.box(x - sz, 3.25 + i * .22, z - sz, x + sz, 3.47 + i * .22, z + sz, '#6E5440', MAT.WOOD, 1); }
      b.at(x, .35, z, 0, () => { b.rbox(-1.6, .42, -1.9, 1.6, .5, -1.5, .04, '#8E6C4D', MAT.WOOD, 1); b.rbox(-1.6, .42, 1.5, 1.6, .5, 1.9, .04, '#8E6C4D', MAT.WOOD, 1); }); };
    pavilion(-88, -21); pavilion(-68, 27.5);
    // 8 seating coves: curved stone benches with planters around the celebration lawn
    for (const [cx, cz, rot] of [[-95, 36, 0], [-95, 45, 0], [-95, 54, 0], [-78, 58.4, 1.57]]) b.at(cx, .1, cz, rot, () => {
      for (let i = 0; i < 9; i++) { const an = -1.1 + i * .275; b.box(Math.cos(an) * 2.4 - .35, 0, Math.sin(an) * 2.4 - .35, Math.cos(an) * 2.4 + .35, .45, Math.sin(an) * 2.4 + .35, '#D9D2C4', MAT.PAVER); }
      b.rbox(-3.1, 0, -.6, -2.5, .7, .6, .05, '#D8D3C8'); shrub(b, -2.8, .7, 0, .55, R, '#C8336E'); });
    // 14 security cabins at both entries (with boom barriers), 1 entry posts
    const cabin = (x, z) => { b.box(x - 1.6, 0, z - 1.4, x + 1.6, 2.9, z + 1.4, XC.white); b.box(x - 1.65, 1.1, z + 1.4, x + 1.65, 2.4, z + 1.45, XC.glass, MAT.GLASS, 13);
      b.box(x - 1.9, 2.9, z - 1.7, x + 1.9, 3.15, z + 1.7, '#2C2B29'); b.box(x - 1.9, 2.86, z + 1.7, x + 1.9, 2.9, z + 1.72, '#FFFFFF', MAT.LED, .8); };
    cabin(63.2, 23.5); b.box(57.2, .9, 21.2, 66.8, 1.0, 21.32, '#E8E6E1'); for (let x = 57.6; x < 66.6; x += 1.2) b.box(x, .9, 21.18, x + .6, 1.0, 21.34, '#C8402E');
    for (const x of [56.6, 67]) b.box(x - .25, 0, 19.7, x + .25, 2.2, 20.2, XC.wood, MAT.LOUVER, .3);
    // 15 feature wall: dark stone with a water cascade beside the main gate (as in the entrance rendition)
    b.box(-46.2, 0, 57.4, -41.2, 3.4, 58.0, '#2A2724', MAT.MARBLE, .5);
    b.box(-45.6, .45, 58.0, -41.8, 3.1, 58.04, '#7FBCD0', MAT.WATER, 0);
    b.box(-46.2, 0, 58.0, -41.2, .45, 59.4, '#3A3633', MAT.MARBLE, .5); b.box(-46, .38, 58.04, -41.4, .4, 59.2, '#2A8FA8', MAT.WATER, 0);
    b.box(-46.2, 3.4, 57.3, -41.2, 3.48, 58.1, '#E9C77C', MAT.LED, .5);
    // 2 ramp boardwalk across the celebration lawn, 3 walkways linking the realms
    { const y0 = .2; for (let i = 0; i < 12; i++) { const zA = 56 - i * 2, yy = y0 + Math.min(i, 8) * .1;
        b.box(-71.2, yy, zA - 2, -68.8, yy + .1, zA, '#9E7350', MAT.WOOD, 1);
        for (const x of [-71.15, -68.85]) b.box(x - .04, yy, zA - 1.05, x + .04, yy + 1.05, zA - .95, '#6E5440', MAT.WOOD, 1); }
      b.box(-71.2, .2 + .8, 32, -68.8, 1.1, 34, '#9E7350', MAT.WOOD, 1); }
    const walk = (pts, w) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), an = Math.atan2(dx, dz);
      b.at(ax, .08, az, an, () => b.box(-w / 2, 0, 0, w / 2, .06, L + w * .5, '#D7D0C2', MAT.PAVER)); } };
    walk([[-60, 52], [-62, 30], [-90, 26], [-93, 10], [-93, -20], [-98, -56], [-100, -66]], 2.2);
    walk([[-93, 10], [-80, 2], [-74, -10], [-80, -26]], 1.8);
    // 16 kids' play area: play towers with roofs, slides, climbing net, spring riders and a curving track
    for (let i = 0; i < 22; i++) { const t = i / 22 * Math.PI * 2; b.at(-104.5 + Math.cos(t) * 7.2, .15, -6 + Math.sin(t) * 10.5, -t, () => b.box(-.9, 0, -1.6, .9, .02, 1.6, '#B8503C', MAT.TILE, 1.2)); }
    const tower = (x, z, h, roof) => { for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(x + p, .15, z + q, .1, h + 1.6, '#3E6FB0', MAT.METAL, .4, 8);
      b.box(x - 1.1, h, z - 1.1, x + 1.1, h + .15, z + 1.1, '#E7B23F'); for (const q of [-1.05, 1.05]) b.box(x - 1.05, h + .15, z + q - .03, x + 1.05, h + .95, z + q + .03, '#D9564A');
      b.push(Builder.T(x, h + 1.6, z)); b.cyl(0, 0, 0, 1.6, 1.1, roof, MAT.PLAIN, .2, 4, 0); b.pop(); };
    tower(-109, -12, 1.6, '#D9564A'); tower(-102, -12, 2.2, '#3E6FB0');
    b.box(-108, 1.75, -12.4, -103, 1.9, -11.6, '#E7B23F'); b.box(-108, 1.9, -12.42, -103, 2.5, -12.38, '#6BBF59'); b.box(-108, 1.9, -11.62, -103, 2.5, -11.58, '#6BBF59');
    b.push(Builder.RX(.62, -100.6, 2.3, -9.6)); b.box(-.55, -.06, -3.2, .55, .06, 0, '#D9564A'); b.pop();
    b.push(Builder.RX(.5, -110.5, 1.7, -9.8)); b.box(-.5, -.06, -2.8, .5, .06, 0, '#E7B23F'); b.pop();
    for (let i = 0; i < 7; i++) b.box(-99.2, .4 + i * .3, -14.2 + i * .05, -99.15, .45 + i * .3, -11.8, '#E8E2D6');
    for (const [x, z, c] of [[-108, 2, '#6BBF59'], [-105, 3.5, '#F2C14E'], [-101.5, 2.2, '#4A8FD9']]) { b.cyl(x, .15, z, .08, .6, '#555', MAT.METAL, .4, 6); b.ell(x, .85, z, .55, .3, .25, c); }
    // 18 multipurpose playcourt: basketball posts and boards at both ends
    for (const [z, d] of [[-51, 1], [-25, -1]]) { b.cyl(-104, .16, z - d * .9, .1, 3.4, '#2E3133', MAT.METAL, .5, 8); b.box(-104.05, 3.3, z - d * .9, -103.95, 3.4, z - d * .1, '#2E3133', MAT.METAL, .5);
      b.box(-104.9, 2.9, z - d * .1 - .03, -103.1, 4.0, z - d * .1 + .03, '#F4F4F2'); b.box(-104.3, 2.95, z - d * .1, -103.7, 3.0, z + d * .35, '#E06A2A', MAT.METAL, .4); }
    for (const z of [-48.5, -27.5]) b.box(-108, .171, z - .06, -100, .175, z + .06, '#F2F2F0');
    // 13 feature waterbody jets, 19 temple lanterns
    for (let x = -86; x <= -72; x += 3.5) b.cyl(x, .18, 18, .06, .9, '#DDF3F8', MAT.LED, .5, 6);
    for (const [p, q] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]]) { b.cyl(-106 + p, 0, -76 + q, .12, 1.1, '#3A3633', MAT.METAL, .3, 8); b.box(-106 + p - .22, 1.1, -76 + q - .22, -106 + p + .22, 1.6, -76 + q + .22, '#FFE2B0', MAT.LED, 1.6); }
  }
  /* ---- internal driveway (tremix concrete with pavers), parking bays and lane markings ---- */
  { const dc = '#9C988F';
    b.box(-62, .065, -88, -52, .085, 57, dc, MAT.PAVER); b.box(-62, .065, -92, 60, .085, -82, dc, MAT.PAVER); b.box(50, .065, -92, 60, .085, 21, dc, MAT.PAVER);
    b.box(-58, .065, 15.6, 58, .085, 21.5, dc, MAT.PAVER); b.box(56, .065, 18, 68, .085, 24.5, dc, MAT.PAVER);
    for (let z = -84; z < 55; z += 6) b.box(-57.1, .086, z, -56.9, .09, z + 3, '#F2F0EA');
    for (let x = -58; x < 56; x += 6) b.box(x, .086, -87.1, x + 3, .09, -86.9, '#F2F0EA');
    for (let z = -84; z < 18; z += 6) b.box(54.9, .086, z, 55.1, .09, z + 3, '#F2F0EA');
    for (let x = -60; x < 58; x += 2.6) b.box(x, .086, -96.5, x + .12, .09, -92.2, '#F2F0EA');
    for (let i = 0; i < 18; i++) { const x = -56 + i * 6.4 + R() * 1.4; b.at(x, .05, -94.2, Math.PI / 2, () => { const c = ['#20304F', '#E8E8EA', '#9FA3A8', '#2B2B2E', '#7A1F22', '#C9CDD2'][Math.floor(R() * 6)];
      b.rbox(-2.25, .3, -.92, 2.25, 1.02, .92, .28, c, MAT.PLAIN, .8); b.rbox(-1.25, .9, -.8, 1.05, 1.5, .8, .3, '#15191F', MAT.PLAIN, .8); }); }   // clear-coated paint, tinted glass
  }
  // east service drive trees
  for (let z = -90; z < 50; z += 9) tree(b, 62 + R() * 3, .1, z, 2.2 + R() * 1.2, R, false, 2);

  /* ---- vehicles ---- */
  const carC = ['#20304F', '#E8E8EA', '#9FA3A8', '#2B2B2E', '#7A1F22', '#C9CDD2', '#30445E'];
  for (let i = 0; i < 16; i++) { const lane = i % 2, x = -260 + R() * 520, z = lane ? 76.5 : 67.5, dir = lane ? 1 : -1;
    b.at(x, .05, z, dir > 0 ? 0 : Math.PI, () => { const c = carC[Math.floor(R() * carC.length)];
      b.rbox(-2.25, .3, -.92, 2.25, 1.02, .92, .28, c, MAT.PLAIN, .8); b.rbox(-1.25, .9, -.8, 1.05, 1.5, .8, .3, '#15191F', MAT.PLAIN, .8);   // clear-coated paint, tinted glass
      b.box(2.18, .62, -.8, 2.24, .78, -.45, '#FFFFFF', MAT.LED, 4); b.box(2.18, .62, .45, 2.24, .78, .8, '#FFFFFF', MAT.LED, 4);
      b.box(-2.24, .62, -.85, -2.18, .76, -.4, '#FF3020', MAT.LED, 3); b.box(-2.24, .62, .4, -2.18, .76, .85, '#FF3020', MAT.LED, 3);
      for (const [a, c2] of [[-1.4, -.92], [1.4, -.92], [-1.4, .92], [1.4, .92]]) { b.push(Builder.compose(Builder.T(a, .33, c2), Builder.RX(Math.PI / 2))); b.cyl(0, -.12, 0, .33, .12, '#141414', MAT.PLAIN, 0, 14); b.pop(); } }); }
  for (let i = 0; i < 10; i++) { const x = -40 + i * 6.5 + R(); b.at(x, .07, 46 + (i % 2) * 0, 0, () => {}); }

  } // end legacy site
  buildSiteMP(b, R, HD);   // site laid out to the master plan (site.js)
  { const t0 = typeof performance !== 'undefined' ? performance.now() : 0, r = DBG_FLAGS.includes('treesraw') ? { off: 1 } : b.clearTrees(TREES_IMP); b.treeFix = r;   // ?dbg=treesraw: every tree as first placed, for comparison
    if (typeof console !== 'undefined') console.log('trees', JSON.stringify(r), 'checked in', Math.round((typeof performance !== 'undefined' ? performance.now() : 0) - t0), 'ms'); }
  return b;
}

/* ======================= INTERIORS ======================= */
const IC = { wall: '#ECE4D8', ceil: '#F7F5F0', frame: '#2A2826', skirt: '#D9D1C3', glass: '#A9C0C8', brass: '#C9A55C', statuario: '#F2EFEA' };
const CH = 2.85, WT = .14;
let SPOTS = [], WINS = [], COVES = [], ALIGHTS = [], FLOORALB = .5, MIRROR = null;
const circXZ = (x, z, r, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, z + Math.sin(i / n * Math.PI * 2) * r]);
/* modular switch plate on the inner face of wall side s (u = position along the wall) */
function switchPlate(b, o, s, u, y) { const w = .15, h = .086, t = .01, pc = '#F4F3F0', rk = '#DCD9D2';
  if (s === 'S' || s === 'N') { const z = s === 'S' ? o.z0 : o.z1, sg = s === 'S' ? 1 : -1;
    b.rbox(u - w / 2, y - h / 2, z, u + w / 2, y + h / 2, z + sg * t, .004, pc, MAT.PLAIN, .6);
    for (const k of [-1, 0, 1]) b.rbox(u + k * .042 - .017, y - .03, z + sg * t, u + k * .042 + .017, y + .03, z + sg * (t + .004), .003, rk, MAT.PLAIN, .6); }
  else { const x = s === 'W' ? o.x0 : o.x1, sg = s === 'W' ? 1 : -1;
    b.rbox(x, y - h / 2, u - w / 2, x + sg * t, y + h / 2, u + w / 2, .004, pc, MAT.PLAIN, .6);
    for (const k of [-1, 0, 1]) b.rbox(x + sg * t, y - .03, u + k * .042 - .017, x + sg * (t + .004), y + .03, u + k * .042 + .017, .003, rk, MAT.PLAIN, .6); } }

function shell(b, o) {
  const { x0, z0, x1, z1 } = o, H = o.H || CH;
  const f = o.floor || { c: IC.statuario, m: MAT.MARBLE, p: .55 };
  b.box(x0 - WT, -.12, z0 - WT, x1 + WT, 0, z1 + WT, f.c, f.m, f.p);
  if (!o.noAlb) { const fc = col(f.c); FLOORALB = Math.min(.8, Math.max(.15, (fc[0] * .3 + fc[1] * .6 + fc[2] * .1) * (f.m === MAT.HERRING || f.m === MAT.WOOD ? 1.4 : 1))); }
  ceiling(b, o, H);
  for (const s of ['S', 'N', 'W', 'E']) wallSide(b, o, s, H);
}
function ceiling(b, o, H) {
  const { x0, z0, x1, z1 } = o, c = IC.ceil;
  const dl = (x, z) => { b.cyl(x, H - .0035, z, .046, H + .001, '#FFF3DC', MAT.EMIT, 4, 18);
    b.ring(circXZ(x, z, .068), circXZ(x, z, .047), H - .006, H - .001, '#ECEAE5', MAT.PLAIN, .6);
    b.ring(circXZ(x, z, .047), circXZ(x, z, .043), H - .0045, H + .02, '#3A3836', MAT.METAL, .5);
    if (o.spots !== false) SPOTS.push([x, H - .08, z]); };
  if (o.cove === false) { b.box(x0 - WT, H, z0 - WT, x1 + WT, H + .1, z1 + WT, c);
    const nx = Math.max(1, Math.round((x1 - x0) / 1.2)), nz = Math.max(1, Math.round((z1 - z0) / 1.2));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i + j) % 2 === 0 || nx * nz < 4) dl(x0 + (i + .5) * (x1 - x0) / nx, z0 + (j + .5) * (z1 - z0) / nz);
    return; }
  const bd = Math.min(.55, (x1 - x0) * .16, (z1 - z0) * .16);
  b.box(x0 - WT, H, z0 - WT, x1 + WT, H + .22, z0 + bd, c); b.box(x0 - WT, H, z1 - bd, x1 + WT, H + .22, z1 + WT, c);
  b.box(x0 - WT, H, z0 + bd, x0 + bd, H + .22, z1 - bd, c); b.box(x1 - bd, H, z0 + bd, x1 + WT, H + .22, z1 - bd, c);
  b.box(x0 + bd - .2, H + .32, z0 + bd - .2, x1 - bd + .2, H + .4, z1 - bd + .2, c);
  const L = '#FFDDB0', e = .015, y0 = H + .2, y1 = H + .32;
  COVES.push({ r: [x0 + bd, z0 + bd, x1 - bd, z1 - bd], y: y0 });
  b.box(x0 + bd, y0, z0 + bd, x1 - bd, y1, z0 + bd + e, L, MAT.LED, 1.8); b.box(x0 + bd, y0, z1 - bd - e, x1 - bd, y1, z1 - bd, L, MAT.LED, 1.8);
  b.box(x0 + bd, y0, z0 + bd, x0 + bd + e, y1, z1 - bd, L, MAT.LED, 1.8); b.box(x1 - bd - e, y0, z0 + bd, x1 - bd, y1, z1 - bd, L, MAT.LED, 1.8);
  // shadow-gap trim at the wall line
  b.box(x0 - .001, H - .03, z0, x0 + .012, H, z1, '#1E1C1A'); b.box(x1 - .012, H - .03, z0, x1 + .001, H, z1, '#1E1C1A');
  const nx = Math.max(2, Math.round((x1 - x0) / 1.25)), nz = Math.max(2, Math.round((z1 - z0) / 1.25));
  for (let i = 0; i < nx; i++) { const x = x0 + bd + (i + .5) * (x1 - x0 - 2 * bd) / nx; dl(x, z0 + bd / 2); dl(x, z1 - bd / 2); }
  for (let i = 0; i < nz; i++) { const z = z0 + bd + (i + .5) * (z1 - z0 - 2 * bd) / nz; dl(x0 + bd / 2, z); dl(x1 - bd / 2, z); }
}
function wallSide(b, o, s, H) {
  const ops = (o.open || []).filter(p => p.s === s).sort((p, q) => p.a - q.a);
  const top = H + .42, wc = o.wall || IC.wall, wm = o.wallM || MAT.PLAIN, wp = o.wallP || 0;
  const A = (s === 'S' || s === 'N') ? o.x0 - WT : o.z0, B = (s === 'S' || s === 'N') ? o.x1 + WT : o.z1;
  const piece = (a, c, y0, y1) => { if (c - a < 1e-3 || y1 - y0 < 1e-3) return;
    if (s === 'S') b.box(a, y0, o.z0 - WT, c, y1, o.z0, wc, wm, wp); if (s === 'N') b.box(a, y0, o.z1, c, y1, o.z1 + WT, wc, wm, wp);
    if (s === 'W') b.box(o.x0 - WT, y0, a, o.x0, y1, c, wc, wm, wp); if (s === 'E') b.box(o.x1, y0, a, o.x1 + WT, y1, c, wc, wm, wp); };
  const skirt = (a, c) => { if (o.noSkirt || c - a < .01) return; const k = IC.skirt, m = MAT.MARBLE, pr = .9;
    if (s === 'S') b.box(a, 0, o.z0, c, .1, o.z0 + .014, k, m, pr); if (s === 'N') b.box(a, 0, o.z1 - .014, c, .1, o.z1, k, m, pr);
    if (s === 'W') b.box(o.x0, 0, a, o.x0 + .014, .1, c, k, m, pr); if (s === 'E') b.box(o.x1 - .014, 0, a, o.x1, .1, c, k, m, pr); };
  let cur = A;
  for (const p of ops) { piece(cur, p.a, 0, top); skirt(Math.max(cur, (s === 'S' || s === 'N') ? o.x0 : o.z0), p.a);
    if ((p.kind === 'open' || p.kind === 'door') && p.y1 < H && !o.noSwitch) { const lo = (s === 'S' || s === 'N') ? o.x0 : o.z0, hi = (s === 'S' || s === 'N') ? o.x1 : o.z1;
      const u = p.b + .2 < hi - .1 ? p.b + .2 : p.a - .2; if (u > lo + .1) switchPlate(b, o, s, u, 1.16); }
    piece(p.a, p.b, 0, p.y0); piece(p.a, p.b, p.y1, top); glaze(b, o, s, p); cur = p.b; }
  piece(cur, B, 0, top); skirt(cur, (s === 'S' || s === 'N') ? o.x1 : o.z1);
}
function glaze(b, o, s, p) {
  if (p.kind === 'open' || p.kind === 'door') return;
  const fr = IC.frame;
  { const a = p.a, c = p.b, y0 = p.y0, y1 = p.y1; // register the opening as a daylight area source (inner face of the wall)
    if (s === 'S') WINS.push({ q: [[a, y0, o.z0], [c, y0, o.z0], [c, y1, o.z0], [a, y1, o.z0]], n: [0, 0, -1] });
    if (s === 'N') WINS.push({ q: [[a, y0, o.z1], [c, y0, o.z1], [c, y1, o.z1], [a, y1, o.z1]], n: [0, 0, 1] });
    if (s === 'W') WINS.push({ q: [[o.x0, y0, a], [o.x0, y0, c], [o.x0, y1, c], [o.x0, y1, a]], n: [-1, 0, 0] });
    if (s === 'E') WINS.push({ q: [[o.x1, y0, a], [o.x1, y0, c], [o.x1, y1, c], [o.x1, y1, a]], n: [1, 0, 0] }); }
  const mk = (u0, u1, y0, y1, c, m, prm, d) => { const w = (s === 'S') ? o.z0 - WT * .5 : (s === 'N') ? o.z1 + WT * .5 : (s === 'W') ? o.x0 - WT * .5 : o.x1 + WT * .5;
    if (s === 'S' || s === 'N') b.box(u0, y0, w - d, u1, y1, w + d, c, m, prm); else b.box(w - d, y0, u0, w + d, y1, u1, c, m, prm); };
  const L = p.b - p.a, n = Math.max(1, Math.round(L / (p.kind === 'slide' ? 1.5 : 1.1)));
  mk(p.a, p.b, p.y0, p.y0 + .045, fr, MAT.METAL, .7, .05); mk(p.a, p.b, p.y1 - .045, p.y1, fr, MAT.METAL, .7, .05);
  for (let i = 0; i <= n; i++) { const u = p.a + i * L / n; mk(u - .022, u + .022, p.y0, p.y1, fr, MAT.METAL, .7, .05); }
  if (p.transom) mk(p.a, p.b, p.transom - .025, p.transom + .025, fr, MAT.METAL, .7, .05);
  mk(p.a, p.b, p.y0, p.y1, IC.glass, MAT.WIN, 0, .006);
  if (p.y0 > .1 && s === 'S') b.box(p.a - .05, p.y0 - .04, o.z0 - WT, p.b + .05, p.y0, o.z0 + .06, '#ECE7DF', MAT.MARBLE, .9);
}
function deckOut(b, a, c, z0, H, pal, R) {
  const zo = z0 - WT, ze = zo - 2.13;
  b.box(a - .2, -.32, ze - .1, c + .2, -.08, zo, '#8E6C4D', MAT.WOOD, 0);
  b.box(a - .3, -.8, ze - .22, c + .3, -.08, ze - .08, XC.white);
  b.box(a, -.08, ze - .05, c, 1.02, ze + .005, IC.glass, MAT.RAIL);
  b.box(a - .4, -.32, ze - .22, a - .2, H + .45, zo, IC.wall); b.box(c + .2, -.32, ze - .22, c + .4, H + .45, zo, IC.wall);
  b.box(a - .4, H + .3, ze - .22, c + .4, H + .5, zo, '#A8764D', MAT.SOFFIT);
  b.box(a, -.1, ze - .25, c, -.03, ze - .22, '#FFFFFF', MAT.LED, .6);
  b.rbox(c - .75, -.08, ze + .1, c - .1, .55, ze + .75, .04, '#D6D0C4'); b.canopy(c - .42, 1.05, ze + .42, .5, .55, 8, '#3E6A2A', R, ATLAS.leafA, '#1C3311');
  if (c - a > 3) { for (const dx of [-.55, .55]) F.armchair(b, (a + c) / 2 + dx * 1.2, -.08, ze + 1.0, Math.PI + dx * .4, '#E9E3D7', pal.acc, true); b.cyl((a + c) / 2, -.08, ze + 1.15, .28, .42, pal.wood, MAT.WOOD, 0, 18); }
}

/* ---- furniture & decor ---- */
const F = {
  sofa(b, x, y, z, ry, w, c, acc, d = .98) { b.at(x, y, z, ry, () => { // tailored sofa (reference living room): slim track arms, crisp cushions, recessed plinth
    const sd = Math.round(Math.abs(x * 31 + z * 17)) + 1, cl = mixc(c, '#FFFFFF', .06), aw = .17;
    b.rbox(-w / 2 + .05, 0, .05, w / 2 - .05, .1, d - .05, .008, '#2B2623', MAT.WOOD, 2);
    b.pillow(-w / 2, .1, 0, w / 2, .4, d, .03, c, MAT.FABRIC, 0, { puff: .004, side: .004, wr: .001, seed: sd, n: 3 });
    b.pillow(-w / 2, .38, 0, w / 2, .76, .19, .04, c, MAT.FABRIC, 0, { puff: .006, side: .006, wr: .0015, seed: sd + 1, n: 3 });
    for (const s of [-1, 1]) b.pillow(s < 0 ? -w / 2 : w / 2 - aw, .38, 0, s < 0 ? -w / 2 + aw : w / 2, .64, d, .04, c, MAT.FABRIC, 0, { puff: .006, side: .005, wr: .0015, seed: sd + 2 + (s > 0 ? 1 : 0), n: 3 });
    const n = Math.max(2, Math.round((w - 2 * aw) / .78)), cw = (w - 2 * aw) / n;
    for (let i = 0; i < n; i++) { const a = -w / 2 + aw + i * cw;
      b.pillow(a + .004, .4, .19, a + cw - .004, .53, d - .01, .035, cl, MAT.FABRIC, 0, { puff: .012, side: .008, sag: .008, wr: .002, seed: sd + 10 + i });
      b.push(Builder.RX(-.14, a + cw / 2, .52, .2)); b.pillow(-cw / 2 + .008, 0, -.09, cw / 2 - .008, .36, .09, .05, cl, MAT.FABRIC, 0, { ax: 2, puff: .025, side: .012, wr: .003, seed: sd + 20 + i }); b.pop(); }
    const P = (px, rz, rx, wd, cc, s) => { b.push(Builder.compose(Builder.T(px, .72, .35), Builder.compose(Builder.RZ(rz), Builder.RX(rx))));
      b.inst('sc:' + wd + ':' + cc, () => b.pillow(-wd / 2, -wd / 2, -.06, wd / 2, wd / 2, .06, .05, cc, MAT.VELVET, 0, { ax: 2, puff: .045, side: .01, wr: .004, seed: b.useInst ? 1 : s })); b.pop(); };
    P(-w / 2 + aw + .26, .1, -.2, .44, acc, sd + 30); P(w / 2 - aw - .26, -.1, -.2, .44, acc, sd + 31);
    if (w > 1.9) P(-w / 2 + aw + .66, -.06, -.24, .4, mixc(c, '#8C8174', .3), sd + 32); if (w > 2.4) P(w / 2 - aw - .66, .06, -.24, .4, mixc(c, '#8C8174', .3), sd + 33); }); },
  armchair(b, x, y, z, ry, c, acc, low) { b.at(x, y, z, ry, () => { // lounge chair: slim arms, loose seat cushion, tapered walnut legs
    const h = low ? .36 : .4, sd = Math.round(Math.abs(x * 23 + z * 41)) + 5;
    for (const [a, e] of [[-.34, -.34], [.34, -.34], [-.34, .34], [.34, .34]]) b.cyl(a, 0, e, .014, .15, '#3A2A1F', MAT.WOOD, 2, 10, .021);
    b.pillow(-.42, .14, -.42, .42, h, .42, .035, c, MAT.FABRIC, 0, { puff: .004, side: .006, wr: .0015, seed: sd, n: 3 });
    b.push(Builder.RX(.12, 0, h - .04, -.33)); b.pillow(-.42, 0, -.1, .42, .44, .09, .05, c, MAT.FABRIC, 0, { ax: 2, puff: .02, side: .01, wr: .002, seed: sd + 1, n: 3 }); b.pop();
    for (const s of [-1, 1]) b.pillow(s < 0 ? -.42 : .3, h - .04, -.38, s < 0 ? -.3 : .42, h + .2, .42, .045, c, MAT.FABRIC, 0, { puff: .008, side: .006, wr: .0015, seed: sd + 2 + (s > 0 ? 1 : 0), n: 3 });
    b.pillow(-.3, h - .02, -.26, .3, h + .1, .4, .035, mixc(c, '#FFFFFF', .08), MAT.FABRIC, 0, { puff: .016, side: .01, sag: .01, wr: .002, seed: sd + 4 });
    b.push(Builder.compose(Builder.T(0, h + .25, -.17), Builder.RX(-.22))); b.pillow(-.18, -.15, -.055, .18, .15, .055, .045, acc, MAT.VELVET, 0, { ax: 2, puff: .04, side: .01, wr: .004, seed: sd + 5 }); b.pop(); }); },
  coffee(b, x, z, r, metal, top = '#ECE7DF') { b.cyl(x, 0, z, r * .5, .34, metal, MAT.METAL, .25, 24, r * .3); b.cyl(x, .34, z, r, .42, top, MAT.MARBLE, 1.4, 36);
    b.rbox(x - .18, .42, z - .12, x + .14, .47, z + .1, .01, '#3A332E', MAT.FABRIC); b.rbox(x - .16, .47, z - .1, x + .12, .5, z + .08, .01, '#D9CDB8', MAT.FABRIC);
    b.ell(x + .25, .5, z + .05, .07, .08, .07, metal, MAT.METAL, .15); },
  side(b, x, z, metal) { b.cyl(x, 0, z, .05, .5, metal, MAT.METAL, .25, 10); b.cyl(x, 0, z, .18, .02, metal, MAT.METAL, .25, 18); b.cyl(x, .5, z, .26, .54, '#EDE8E0', MAT.MARBLE, 1.4, 24); },
  rug(b, x, z, w, d, c) { b.rbox(x - w / 2, 0, z - d / 2, x + w / 2, .016, z + d / 2, .008, c, MAT.FABRIC);
    b.box(x - w / 2 + .14, .016, z - d / 2 + .14, x + w / 2 - .14, .0175, z + d / 2 - .14, mixc(c, '#FFFFFF', .2), MAT.FABRIC);
    b.box(x - w / 2 + .22, .0175, z - d / 2 + .22, x + w / 2 - .22, .018, z + d / 2 - .22, c, MAT.FABRIC); },
  plant(b, x, z, h, pot = '#D9D3C8', R = RNG(Math.round(x * 97 + z * 13))) { // potted fiddle-leaf fig: stems with broad leathery leaves
    const mk = (cx, cz, rp) => { const st = b.lowGeo ? 2 : 3;
      b.cyl(cx, 0, cz, .24, .55, pot, MAT.CERAMIC, 0, 18, .19); b.cyl(cx, .5, cz, .2, .53, '#3A2E22', MAT.PLAIN, 0, 14);
      for (let s = 0; s < st; s++) { const ang = rp() * 6.283, lean = .06 + rp() * .12, top = .55 + h * (.72 + rp() * .28);
        const sx = cx + Math.cos(ang) * .05, sz = cz + Math.sin(ang) * .05, tx = sx + Math.cos(ang) * lean, tz = sz + Math.sin(ang) * lean;
        b.tube([[sx, .52, sz], [(sx + tx) / 2 + (rp() - .5) * .04, (.52 + top) / 2, (sz + tz) / 2 + (rp() - .5) * .04], [tx, top, tz]], .008, '#5A4632', MAT.PLAIN, 0, 6);
        const nl0 = 8 + Math.floor(rp() * 5), nl = b.lowGeo ? Math.max(4, Math.round(nl0 * .5)) : nl0;
        for (let i = 0; i < nl; i++) { const t = .3 + .7 * i / (nl - 1), py = .52 + (top - .52) * t;
          leaf(b, sx + (tx - sx) * t, py, sz + (tz - sz) * t, rp() * 6.283, .25 + rp() * .55 + (t > .9 ? .5 : 0), (.17 + rp() * .09) * (h > 1 ? 1 : .8), mixc('#2E4A26', '#46652F', rp()), rp); } } };
    if (b.lowGeo && b.useInst) b.at(x, 0, z, 0, () => b.inst('pl:' + Math.round(h * 10) + ':' + pot, () => mk(0, 0, RNG(Math.round(h * 100) + 17)), 'plants'));
    else mk(x, z, R); },
  lamp(b, x, z, h, L, metal = '#B8925A') { b.cyl(x, 0, z, .17, .03, '#2A2826', MAT.METAL, .3, 18); b.cyl(x, .03, z, .014, h - .3, metal, MAT.METAL, .2, 8);
    b.cyl(x, h - .38, z, .22, h, '#F4E6CC', MAT.SHADE, 1.0, 20, .18); L.push({ p: [x, h - .25, z], c: [1, .86, .72], k: .55, night: true, t: 1 }); },
  tlamp(b, x, y, z, L) { // white ceramic table lamp with a linen drum shade (reference bedroom)
    b.lathe(x, y, z, [[0, 0], [.055, 0], [.08, .025], [.095, .09], [.092, .16], [.07, .225], [.035, .262], [.022, .28], [0, .28]], REF.lamp, MAT.CERAMIC, 0, 24);
    b.cyl(x, y + .275, z, .011, y + .3, '#B8925A', MAT.METAL, .2, 8);
    b.cyl(x, y + .28, z, .17, y + .52, REF.shade, MAT.SHADE, 1.0, 24, .14); L.push({ p: [x, y + .4, z], c: [1, .86, .72], k: .35, night: true, t: 1 }); },
  books(b, x, y, z, ry) { b.at(x, y, z, ry, () => { const cs = ['#3A332E', '#D9CDB8', '#6B4A33', '#8C8478']; let yy = 0;
    for (let i = 0; i < 3; i++) { const h = .03 + i * .006; b.rbox(-.16 + i * .01, yy, -.11, .16 - i * .01, yy + h, .11, .006, cs[i % 4], MAT.FABRIC); yy += h; }
    b.ell(.02, yy + .07, 0, .06, .07, .06, '#C9A55C', MAT.METAL, .15); }); },
  vase(b, x, y, z, c = '#E8E2D6', h = .4) { // turned ceramic vase (smooth lathe profile)
    b.lathe(x, y, z, [[0, 0], [.06, 0], [.075, .004], [.1, h * .18], [.115, h * .45], [.105, h * .68], [.07, h * .84], [.05, h * .93], [.056, h * .99], [.05, h], [.042, h * .97], [0, h * .9]], c, MAT.CERAMIC, 0, 40); },
  art(b, x, y, z, w, h, axis, rect, frame = '#B8925A') { const t = .03;
    if (axis === 'x+') { b.box(x, y - h / 2 - .03, z - w / 2 - .03, x + t, y + h / 2 + .03, z + w / 2 + .03, frame, MAT.METAL, .3); b.sign([[x + t + .002, y - h / 2, z + w / 2], [x + t + .002, y - h / 2, z - w / 2], [x + t + .002, y + h / 2, z - w / 2], [x + t + .002, y + h / 2, z + w / 2]], [1, 0, 0], '#FFFFFF', rect, 0); }
    if (axis === 'x-') { b.box(x - t, y - h / 2 - .03, z - w / 2 - .03, x, y + h / 2 + .03, z + w / 2 + .03, frame, MAT.METAL, .3); b.sign([[x - t - .002, y - h / 2, z - w / 2], [x - t - .002, y - h / 2, z + w / 2], [x - t - .002, y + h / 2, z + w / 2], [x - t - .002, y + h / 2, z - w / 2]], [-1, 0, 0], '#FFFFFF', rect, 0); } },
  curtain(b, xa, xb, z, H, c = '#F3EEE5') { // ceiling track + continuous pleated voile
    b.box(xa, H - .03, z - .02, xb, H, z + .1, '#2A2826', MAT.METAL, .5);
    b.pleat(xa, xb, z + .045, .015, H - .05, .022, .1, c, MAT.SHEER, 0, Math.round(Math.abs(xa) * 7 + 3)); },
  drape(b, xa, xb, z, H, c) { b.pleat(xa, xb, z + .058, .008, H - .05, .036, .15, c, MAT.VELVET, 0, Math.round(Math.abs(xa) * 5 + 11)); },
  chair(b, x, z, ry, c, wood) { b.at(x, 0, z, ry, () => b.inst('ch:' + c, () => { // upholstered dining chair: curved tub back, slim splayed bronze legs (sitter faces local −z)
    const sd = b.useInst ? 2 : Math.round(Math.abs(x * 37 + z * 11)) + 2, leg = '#3B302A';
    for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.tube([[a * .17, .44, e * .16], [a * .2, 0, e * .195]], .011, leg, MAT.METAL, .5, 8);
    b.pillow(-.24, .43, -.23, .24, .53, .2, .035, c, MAT.FABRIC, 0, { puff: .012, side: .008, sag: .006, wr: .002, seed: sd, n: 2 });
    arcShell(b, 0, .5, 0, .235, .055, -1.3, 1.3, a => .2 + .14 * Math.pow(Math.cos(a * .95), 2), c, MAT.FABRIC, 0, 14); })); },
  dining(b, cx, cz, len, alongX, pal, L, H) {
    const hw = alongX ? len / 2 : .52, hd = alongX ? .52 : len / 2;
    b.rbox(cx - hw, .73, cz - hd, cx + hw, .79, cz + hd, .015, '#EDE8E0', MAT.MARBLE, 1.5);
    for (const s of [-1, 1]) { if (alongX) b.rbox(cx + s * (len / 2 - .45) - .1, 0, cz - .28, cx + s * (len / 2 - .45) + .1, .73, cz + .28, .02, pal.wood, MAT.WOOD, 2); else b.rbox(cx - .28, 0, cz + s * (len / 2 - .45) - .1, cx + .28, .73, cz + s * (len / 2 - .45) + .1, .02, pal.wood, MAT.WOOD, 2); }
    const n = Math.max(2, Math.floor(len / .62)); const cc = mixc(pal.sofa, pal.acc, .25);
    for (let i = 0; i < n; i++) { const t = -len / 2 + (i + .5) * len / n;
      if (alongX) { F.chair(b, cx + t, cz - .8, 0, cc, pal.wood); F.chair(b, cx + t, cz + .8, Math.PI, cc, pal.wood); }
      else { F.chair(b, cx - .8, cz + t, Math.PI / 2, cc, pal.wood); F.chair(b, cx + .8, cz + t, -Math.PI / 2, cc, pal.wood); } }
    F.pendant(b, cx, cz, H, len * .7, alongX, pal, L);
    F.vase(b, cx, .79, cz, '#E8E2D6', .32); b.canopy(cx, 1.22, cz, .16, .14, 6, '#C9A55C', RNG(7), ATLAS.leafB, null);
  },
  pendant(b, x, z, H, len, alongX, pal, L) { // brass branch chandelier with opal globes (reference dining); same position and light as before
    const y = H - .62, m = pal.metal, ax = (t, o) => alongX ? [x + t, z + o] : [x + o, z + t];
    { const [x0, z0] = ax(-len / 2, 0), [x1, z1] = ax(len / 2, 0); b.tube([[x0, y, z0], [x1, y, z1]], .012, m, MAT.METAL, .25, 10); }
    for (const t of [-len / 2.6, len / 2.6]) { const [px, pz] = ax(t, 0); b.box(px - .004, y, pz - .004, px + .004, H + .3, pz + .004, m, MAT.METAL, .3); }
    const n = 9; for (let i = 0; i < n; i++) { const t = -len / 2 + (i + .5) * len / n, o = (i % 3 - 1) * .13, dy = (i % 2 ? -.16 : .02) + (i % 3 === 1 ? -.06 : 0);
      const [bx, bz] = ax(t, 0), [gx, gz] = ax(t + (i % 2 ? .03 : -.03), o);
      b.tube([[bx, y, bz], [(bx + gx) / 2, y + .02, (bz + gz) / 2], [gx, y + dy + .09, gz]], .006, m, MAT.METAL, .25, 6);
      b.cyl(gx, y + dy + .07, gz, .028, y + dy + .095, m, MAT.METAL, .2, 12, .018);
      b.ell(gx, y + dy, gz, .075, .075, .075, '#FFF3E2', MAT.SHADE, 1.25, 16, 10); }
    L.push({ p: [x, H - .82, z], c: [1, .86, .72], k: 1.0, night: true, t: 2 }); },
  chandelier(b, x, z, ytop, ybot, pal, L) {
    b.box(x - .01, ybot, z - .01, x + .01, ytop, z + .01, pal.metal, MAT.METAL, .3);
    const rings = [[1.0, ybot + .9], [.72, ybot + .45], [.42, ybot]];
    for (const [r, y] of rings) { const n = Math.round(r * 30); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.box(x + Math.cos(a) * r - .05, y - .02, z + Math.sin(a) * r - .05, x + Math.cos(a) * r + .05, y + .02, z + Math.sin(a) * r + .05, '#FFE6C4', MAT.LED, 1.6); }
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + r; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; const dl = .25 + ((i * 7) % 5) * .12;
        b.box(px - .003, y - dl, pz - .003, px + .003, y, pz + .003, '#E8D9B8', MAT.METAL, .2); b.ell(px, y - dl, pz, .03, .055, .03, '#FFF4DE', MAT.SHADE, 1.8, 8, 5); } }
    L.push({ p: [x, ybot + .4, z], c: [1, .82, .62], k: 2.2, night: true, t: 2 }); },
  bed(b, x, z, ry, w, l, pal) { b.at(x, 0, z, ry, () => { const sd = Math.round(Math.abs(x * 13 + z * 29)) + 3;
    b.pillow(-w / 2 - .06, .02, 0, w / 2 + .06, .34, l, .045, mixc(pal.head, '#000000', .1), MAT.FABRIC, 0, { puff: .006, side: .007, wr: .0015, seed: sd });
    b.pillow(-w / 2, .3, .03, w / 2, .58, l - .02, .07, '#F6F3EE', MAT.FABRIC, 0, { puff: .012, side: .008, wr: .002, seed: sd + 1 });
    b.cloth(-w / 2 - .005, w / 2 + .005, .62, l - .005, .625, .27, .05, '#F2EDE5', MAT.FABRIC, 0, { seed: sd + 2, wr: .02 });
    b.pillow(-w / 2 - .012, .575, .54, w / 2 + .012, .668, .74, .04, '#F8F5EF', MAT.FABRIC, 0, { ax: 1, puff: .014, side: .02, wr: .003, seed: sd + 3 });
    b.cloth(-w / 2 - .035, w / 2 + .035, l - .66, l - .16, .662, .2, .035, pal.throw, MAT.VELVET, 0, { foot: false, seed: sd + 4, wr: .007 });
    for (const s of [-1, 1]) {
      b.push(Builder.compose(Builder.T(s * w * .235, .71, .24), Builder.compose(Builder.RZ(s * .05), Builder.RX(-.5)))); b.pillow(-w * .2, -.06, -.19, w * .2, .06, .19, .06, '#FBF9F4', MAT.FABRIC, 0, { puff: .045, side: .012, wr: .006, seed: sd + 5 + (s > 0 ? 1 : 0) }); b.pop();
      b.push(Builder.compose(Builder.T(s * w * .2, .73, .44), Builder.compose(Builder.RZ(-s * .06), Builder.RX(-1.15)))); b.pillow(-w * .13, -.055, -.17, w * .13, .055, .17, .055, pal.acc, MAT.VELVET, 0, { puff: .04, side: .01, wr: .004, seed: sd + 8 + (s > 0 ? 1 : 0) }); b.pop(); }
    b.push(Builder.compose(Builder.T(0, .7, .6), Builder.RX(-1.25))); b.pillow(-.16, -.05, -.11, .16, .05, .11, .045, mixc(pal.throw, '#FFFFFF', .4), MAT.FABRIC, 0, { puff: .035, side: .008, wr: .003, seed: sd + 11 }); b.pop();
    b.rbox(-w / 2 - .45, 0, -.14, w / 2 + .45, 1.42, 0, .03, pal.head, MAT.FLUTED, 1);
    b.box(-w / 2 - .5, 1.42, -.15, w / 2 + .5, 1.46, -.01, pal.metal, MAT.METAL, .25);
    for (const s of [-1, 1]) { b.rbox(s * (w / 2 + .12), 0, .02, s * (w / 2 + .62), .5, .48, .02, pal.wood, MAT.WOOD, 0); b.rbox(s * (w / 2 + .12), .5, .02, s * (w / 2 + .62), .53, .48, .01, '#EFEAE2', MAT.MARBLE, 1.2);
      b.box(s * (w / 2 + .12), .24, .479, s * (w / 2 + .62), .25, .482, pal.metal, MAT.METAL, .25); b.box(s * (w / 2 + .3), .33, .481, s * (w / 2 + .44), .345, .5, pal.metal, MAT.METAL, .2); }
    b.pillow(-w / 2 + .1, .02, l + .12, w / 2 - .1, .46, l + .55, .05, mixc(pal.acc, '#E8E1D4', .35), MAT.VELVET, 0, { puff: .016, side: .01, wr: .002, seed: sd + 12 }); }); },
  wardrobe(b, x0, z0, x1, z1, H, pal) { b.box(x0, 0, z0, x1, H - .02, z1, mixc(pal.wood, '#E8E0D2', .5), MAT.WOOD, 2);
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), Ln = alongX ? x1 - x0 : z1 - z0, n = Math.max(2, Math.round(Ln / .55));
    for (let i = 1; i < n; i++) { const t = (alongX ? x0 : z0) + i * Ln / n;
      if (alongX) b.box(t - .003, .05, z0 - .006, t + .003, H - .06, z0, '#2A2725'); else b.box(x0 - .006, .05, t - .003, x0, H - .06, t + .003, '#2A2725');
      if (i % 2) { if (alongX) b.box(t - .015, .9, z0 - .03, t + .015, 1.9, z0, pal.metal, MAT.METAL, .2); else b.box(x0 - .03, .9, t - .015, x0, 1.9, t + .015, pal.metal, MAT.METAL, .2); } }
    if (alongX) b.box(x0, H - .1, z0 - .004, x1, H - .08, z0, '#FFE8CF', MAT.LED, .8); },
  ac(b, x, y, z, axis) { if (axis === 'x-') { b.rbox(x - .22, y, z - .45, x, y + .3, z + .45, .04, '#F4F4F2', MAT.PLAIN, .4); b.box(x - .225, y + .03, z - .4, x - .2, y + .06, z + .4, '#9A9C9E'); }
    else { b.rbox(x - .45, y, z, x + .45, y + .3, z + .22, .04, '#F4F4F2', MAT.PLAIN, .4); b.box(x - .4, y + .03, z + .2, x + .4, y + .06, z + .225, '#9A9C9E'); } },
  tv(b, x, z, axis, w = 1.5) { const h = w * .5625;
    if (axis === 'x+') { b.box(x, 1.05, z - w / 2, x + .035, 1.05 + h, z + w / 2, '#000000', MAT.SCREEN, 0); b.box(x + .035, 1.05, z - w / 2, x + .04, 1.05 + h, z + w / 2, '#0A0A0C', MAT.SCREEN, 0); }
    if (axis === 'x-') { b.box(x - .04, 1.05, z - w / 2, x, 1.05 + h, z + w / 2, '#000000', MAT.SCREEN, 0); } }
};


/* curved upholstered shell (tub-chair back): arc of radius R around (cx, cz) from angle a0 to a1 (0 = +z), thickness t, height h(a), rounded top */
function arcShell(b, cx, y0, cz, R, t, a0, a1, h, c, m, prm, M) {
  if (b.lowGeo) M = Math.max(6, Math.round(M * .5));
  const kr = b.lowGeo ? 2 : 4;
  const P = (a, r, y) => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r], Nr = a => [Math.sin(a), 0, Math.cos(a)];
  for (let i = 0; i < M; i++) { const u0 = a0 + (a1 - a0) * i / M, u1 = a0 + (a1 - a0) * (i + 1) / M, h0 = h(u0), h1 = h(u1), ro = R + t / 2, ri = R - t / 2;
    b.card([P(u0, ro, y0), P(u1, ro, y0), P(u1, ro, y0 + h1), P(u0, ro, y0 + h0)], [Nr(u0), Nr(u1), Nr(u1), Nr(u0)], c, m, prm, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const ni = a => V3.scl(Nr(a), -1); b.card([P(u1, ri, y0), P(u0, ri, y0), P(u0, ri, y0 + h0), P(u1, ri, y0 + h1)], [ni(u1), ni(u0), ni(u0), ni(u1)], c, m, prm, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    b.quad([P(u0, ri, y0), P(u1, ri, y0), P(u1, ro, y0), P(u0, ro, y0)], [0, -1, 0], c, m, prm);
    for (let k = 0; k < kr; k++) { const f0 = k / kr * Math.PI, f1 = (k + 1) / kr * Math.PI, rp = (u, f) => R + Math.cos(f) * t / 2, yp = (hh, f) => y0 + hh + Math.sin(f) * t / 2;
      const nn = (u, f) => V3.add(V3.scl(Nr(u), Math.cos(f)), [0, Math.sin(f), 0]);
      b.card([P(u0, rp(u0, f0), yp(h0, f0)), P(u1, rp(u1, f0), yp(h1, f0)), P(u1, rp(u1, f1), yp(h1, f1)), P(u0, rp(u0, f1), yp(h0, f1))], [nn(u0, f0), nn(u1, f0), nn(u1, f1), nn(u0, f1)], c, m, prm, [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  for (const [u, s] of [[a0, -1], [a1, 1]]) { const nE = V3.scl([Math.cos(u), 0, -Math.sin(u)], s), hh = h(u);
    b.quad([P(u, R - t / 2, y0), P(u, R + t / 2, y0), P(u, R + t / 2, y0 + hh + t / 2), P(u, R - t / 2, y0 + hh + t / 2)], nE, c, m, prm); } }
/* white flower arrangement (reference dining table): a loose dome of blooms with a few leaves */
function bouquet(b, x, y, z, R) {
  const nb = b.lowGeo ? 6 : 16, nl = b.lowGeo ? 3 : 7;
  for (let i = 0; i < nb; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * .13, h = Math.sqrt(Math.max(0, 1 - (r / .15) ** 2)) * .09;
    b.ell(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, .034, .026, .034, mixc('#F6F1E8', '#EFE3D0', R()), MAT.FABRIC, 0, 8, 5); }
  for (let i = 0; i < nl; i++) leaf(b, x, y - .02, z, R() * 6.283, .1 + R() * .3, .1 + R() * .05, '#3E5A2E', R); }
/* leaf blade from (px, py, pz): azimuth az, elevation el, length L; broad oval with a soft midrib fold and a drooping tip */
function leaf(b, px, py, pz, az, el, L, c, R) {
  const d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], s = V3.norm(V3.cross(d, [0, 1, 0])), up = V3.cross(s, d), ns = b.lowGeo ? 2 : 5, fold = .25 + R() * .2;
  const pt = (t, v) => { const w = L * .32 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .92 + .04)), .75), droop = -L * .35 * t * t;
    return [px + d[0] * L * t + s[0] * w * v + up[0] * (droop - Math.abs(v) * w * fold), py + d[1] * L * t + up[1] * (droop - Math.abs(v) * w * fold), pz + d[2] * L * t + s[2] * w * v + up[2] * (droop - Math.abs(v) * w * fold)]; };
  for (let i = 0; i < ns; i++) { const t0 = i / ns, t1 = (i + 1) / ns;
    for (const v of [-1, 1]) { const q = [pt(t0, 0), pt(t1, 0), pt(t1, v), pt(t0, v)]; const n = V3.norm(V3.cross(V3.sub(q[1], q[0]), V3.sub(q[3], q[0])));
      b.quad(v > 0 ? q : [q[0], q[3], q[2], q[1]], v > 0 ? n : V3.scl(n, -1), c, MAT.PLAIN, .35); } } }

/* feature wall on an x=const wall: fluted veneer, book-matched marble or backlit onyx, with brass inlays */
function featureWall(b, x, za, zb, H, pal) {
  if (pal.feat === 'fluted') { b.box(x, 0, za, x + .06, H, zb, pal.featC, MAT.FLUTED); for (const z of [za + .02, zb - .02]) b.box(x + .055, 0, z - .01, x + .065, H, z + .01, pal.metal, MAT.METAL, .2); }
  else if (pal.feat === 'marble') { b.box(x, 0, za, x + .05, H, zb, pal.featC, MAT.MARBLE, .5); b.box(x + .05, 0, (za + zb) / 2 - .008, x + .055, H, (za + zb) / 2 + .008, pal.metal, MAT.METAL, .2); }
  else { b.box(x, 0, za, x + .05, H, zb, pal.featC, MAT.MARBLE, .45);
    const zm = (za + zb) / 2; b.box(x + .05, 1.0, zm - .9, x + .07, 2.3, zm + .9, '#E8C79A', MAT.ONYX, .5); b.box(x + .05, .98, zm - .92, x + .072, 2.32, zm + .92, pal.metal, MAT.METAL, .2); }
  b.rbox(x + .06, .14, za + .3, x + .52, .5, zb - .3, .015, pal.wood, MAT.WOOD, 0);
  b.box(x + .06, .5, za + .3, x + .53, .53, zb - .3, '#EDE8E0', MAT.MARBLE, 1.2);
  b.box(x + .52, .3, za + .3, x + .525, .32, zb - .3, pal.metal, MAT.METAL, .2);
  b.box(x + .4, .15, za + .32, x + .52, .16, zb - .32, '#FFE8CF', MAT.LED, .6);
  ALIGHTS.push({ q: [[x + .1, .138, za + .32], [x + .52, .138, za + .32], [x + .52, .138, zb - .32], [x + .1, .138, zb - .32]], n: [0, -1, 0], k: .35 });
}

function interiorResult(b, L, o) {
  const spots = SPOTS.length > 24 ? SPOTS.filter((_, i) => i % Math.ceil(SPOTS.length / 24) === 0).slice(0, 24) : SPOTS.slice();
  { // camera-style metering: rooms with far more glazing per surface (double-height duplex living) are exposed down for daylight
    const mn = o.occMin || o.roomMin, mx = o.occMax || o.roomMax, dx = mx[0] - mn[0], dz = mx[2] - mn[2], h = mx[1] - mn[1];
    const A = 2 * dx * dz + 2 * h * (dx + dz), d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const Aw = WINS.reduce((s, w) => s + d3(w.q[1], w.q[0]) * d3(w.q[3], w.q[0]), 0);
    o.dayExp = clamp(Math.pow(Math.max(Aw / A, 1e-3) / .09, -.6), .55, 1); }
  return Object.assign({ b, lights: L, interior: true, fill: 1, occMaxY: 2.45, spots, wins: WINS.slice(), coves: COVES.slice(), alights: ALIGHTS.slice(), floorAlb: FLOORALB, mirror: MIRROR }, o, {
    shadowMin: [o.roomMin[0] - 1.5, -1, o.roomMin[2] - 3.5], shadowMax: [o.roomMax[0] + 1.5, o.roomMax[1] + .6, o.roomMax[2] + 1] });
}

function buildLiving(u, r, pal, R) {
  const b = new Builder(), L = [];
  if (r.layout === 'duplex') return buildDuplexLiving(u, r, pal, R);
  const W = r.W, D = r.D, [Wd, Dd] = r.dining, X1 = Math.max(W, Wd), Z1 = D + Dd;
  const o = { x0: 0, z0: 0, x1: X1, z1: Z1, open: [{ s: 'S', a: .3, b: W - .3, y0: 0, y1: 2.55, kind: 'slide' }] };
  shell(b, o);
  deckOut(b, .3, W - .3, 0, CH, pal, R);
  F.curtain(b, .02, .95, .1, CH); F.curtain(b, W - .95, W - .02, .1, CH); F.drape(b, .02, .34, .2, CH, mixc(pal.sofa, '#8C8274', .35)); F.drape(b, W - .34, W - .02, .2, CH, mixc(pal.sofa, '#8C8274', .35));
  if (r.layout === 'wide') {
    featureWall(b, 0, .5, D - .3, CH, pal); F.tv(b, .07, D * .48, 'x+', 1.7);
    F.rug(b, 2.2, D * .48, 2.7, 3.3, pal.rug);
    F.sofa(b, 3.6, 0, D * .48, -Math.PI / 2, 2.9, pal.sofa, pal.acc); F.coffee(b, 2.15, D * .48, .5, pal.metal);
    F.armchair(b, 1.25, 0, D * .48 - 1.2, .5, mixc(pal.sofa, pal.acc, .35), pal.acc); F.armchair(b, 1.25, 0, D * .48 + 1.2, Math.PI - .5, mixc(pal.sofa, pal.acc, .35), pal.acc);
    F.side(b, 3.6, D * .48 - 1.75, pal.metal); F.tlamp(b, 3.6, .54, D * .48 - 1.75, L);
    F.rug(b, 6.1, 2.3, 2.6, 2.4, mixc(pal.rug, '#FFFFFF', .2));
    F.armchair(b, 5.4, 0, 1.6, .6, pal.sofa, pal.acc, true); F.armchair(b, 6.8, 0, 1.6, -.6, pal.sofa, pal.acc, true);
    F.side(b, 6.1, 2.35, pal.metal); F.vase(b, 6.1, .54, 2.35, '#2F3A2B', .3); F.lamp(b, 7.35, 3.3, 1.65, L);
    F.sofa(b, 6.1, 0, D - .2, Math.PI, 2.4, pal.sofa, pal.acc);
    F.plant(b, .45, .6, 1.6); F.plant(b, W - .45, D - 1.4, 1.3);
    F.art(b, W - .02, 1.6, D * .55, 1.4, .95, 'x-', pal.art ? ATLAS.artB : ATLAS.artA, pal.metal);
  } else {
    const zc = D * .5;
    featureWall(b, 0, .5, D - .2, CH, pal); F.tv(b, .07, zc, 'x+', 1.5);
    F.rug(b, W * .5 + .1, zc, 2.5, 3.3, pal.rug);
    F.sofa(b, W - .14, 0, zc, -Math.PI / 2, 2.7, pal.sofa, pal.acc); F.coffee(b, W * .5 + .05, zc, .48, pal.metal);
    F.armchair(b, W * .5 - .55, 0, zc + 1.75, Math.PI + .3, mixc(pal.sofa, pal.acc, .4), pal.acc); F.armchair(b, W * .5 + .65, 0, zc + 1.75, Math.PI - .3, mixc(pal.sofa, pal.acc, .4), pal.acc);
    F.side(b, W - .45, zc - 1.6, pal.metal); F.tlamp(b, W - .45, .54, zc - 1.6, L);
    F.lamp(b, W - .4, zc + 1.6, 1.65, L); F.plant(b, .5, .55, 1.5); F.plant(b, W - .45, .6, 1.2);
    F.art(b, W - .02, 1.78, zc, 1.3, .8, 'x-', pal.art ? ATLAS.artB : ATLAS.artA, pal.metal);
  }
  const along = Wd >= Dd; const len = Math.min(along ? Wd - 1.6 : Dd - 1.6, 2.4);
  F.dining(b, Wd / 2, D + Dd / 2 + .1, Math.max(1.4, len), along, pal, L, CH);
  b.rbox(0, 0, D + .4, .45, .8, D + Dd - .4, .015, pal.wood, MAT.WOOD, 2); b.box(0, .8, D + .4, .47, .83, D + Dd - .4, '#EDE8E0', MAT.MARBLE, 1.2);
  F.vase(b, .22, .83, D + .8, '#2F3A2B', .45); F.books(b, .22, .83, D + Dd - .9, .2);
  F.art(b, .02, 1.65, D + Dd / 2, 1.1, 1.1, 'x+', pal.art ? ATLAS.artA : ATLAS.artB, pal.metal);
  F.ac(b, X1 - .02, 2.3, D * .75, 'x-');
  L.push({ p: [X1 / 2, 2.55, D * .35], c: [1, .86, .7], k: .7, night: true, t: 3 }, { p: [X1 / 2, 2.55, D * .85], c: [1, .86, .7], k: .6, night: true, t: 3 });
  const eye = r.layout === 'wide' ? [W - .55, 1.6, Z1 - .5] : [X1 * .84, 1.62, Z1 - .35];
  const tgt = r.layout === 'wide' ? [W * .38, 1.15, .4] : [X1 * .28, 1.18, .5];
  return interiorResult(b, L, { roomMin: [0, 0, 0], roomMax: [X1, CH + .3, Z1], winZ: 0, cam: { eye, target: tgt, fov: 72 } });
}

function buildDuplexLiving(u, r, pal, R) {
  const b = new Builder(), L = [], W = r.W, D = r.D, H = 6.15, GY = 3.15;
  const o = { x0: 0, z0: 0, x1: W, z1: D, H, open: [{ s: 'S', a: .25, b: W - 1.7, y0: 0, y1: H - .3, kind: 'slide', transom: GY + .1 }] };
  shell(b, o);
  if (r.deck) deckOut(b, .25, W - 1.7, 0, H, pal, R);
  else { b.box(.1, -.8, -WT - .4, W - 1.6, -.08, -WT, XC.white); b.box(.25, -.08, -WT - .3, W - 1.7, 1.02, -WT - .25, IC.glass, MAT.RAIL); }
  F.curtain(b, .02, 1.2, .1, H); F.drape(b, .02, .3, .2, H, mixc(pal.sofa, '#8C8274', .35));
  b.box(W - 1.55, GY, 0, W, GY + .3, D, IC.ceil); b.box(W - 1.55, GY + .3, 0, W, GY + .32, D, '#9B7350', MAT.HERRING);
  b.box(W - 1.57, GY - .04, 0, W - 1.55, GY + .02, D, '#FFE8CF', MAT.LED, 1.4);
  b.box(W - 1.6, GY + .32, .05, W - 1.57, GY + 1.35, D - .05, IC.glass, MAT.RAIL); b.rbox(W - 1.62, GY + 1.33, 0, W - 1.55, GY + 1.38, D, .02, pal.metal, MAT.METAL, .2);
  b.box(W - .02, GY + .32, .6, W, GY + 2.6, D - .6, pal.featC, MAT.FLUTED);
  for (let i = 0; i < 5; i++) { const z = .6 + i * (D - 1.2) / 4; b.cyl(W - .78, GY - .005, z, .045, GY, '#FFF3DC', MAT.EMIT, 3.5, 10); SPOTS.push([W - .78, GY - .08, z]); }
  const ns = 16; for (let i = 0; i < ns; i++) { const x = W - 1.75 - (ns - 1 - i) * .27, y = (i + 1) * GY / (ns + 1);
    b.rbox(x - .27, y - .06, D - 1.1, x, y, D - .02, .01, '#8E6A49', MAT.WOOD, 0); b.box(x - .27, y - .07, D - 1.1, x, y - .06, D - .02, '#FFE8CF', MAT.LED, .4); }
  b.box(W - 1.75 - ns * .27, 0, D - 1.12, W - 1.6, GY, D - 1.1, IC.glass, MAT.RAIL);
  featureWall(b, 0, .5, D - .5, H, pal); F.tv(b, .07, D * .5, 'x+', 1.9);
  const cx = (W - 1.6) * .55, cz = D * .5;
  F.rug(b, cx, cz, 3.7, 3.5, pal.rug);
  F.sofa(b, cx, 0, cz + 1.35, Math.PI, 3.1, pal.sofa, pal.acc);
  F.armchair(b, cx - .9, 0, cz - 1.3, .35, mixc(pal.sofa, pal.acc, .4), pal.acc); F.armchair(b, cx + .9, 0, cz - 1.3, -.35, mixc(pal.sofa, pal.acc, .4), pal.acc);
  F.coffee(b, cx, cz, .62, pal.metal); F.side(b, cx + 1.85, cz + 1.4, pal.metal); F.tlamp(b, cx + 1.85, .54, cz + 1.4, L);
  F.dining(b, 1.35, cz + .2, 1.8, false, pal, L, CH);
  F.plant(b, .45, .55, 1.9); F.plant(b, W - 1.95, .6, 1.4);
  F.chandelier(b, cx, cz - .2, H + .3, GY + .55, pal, L);
  F.art(b, W - 1.62 - .002, GY + 1.95, D * .5, 1.6, 1.0, 'x-', ATLAS.artB, pal.metal);
  L.push({ p: [W * .4, H - .5, D * .3], c: [1, .86, .7], k: .9, night: true, t: 3 }, { p: [W - .8, GY - .4, D * .6], c: [1, .85, .68], k: .6, night: true, t: 3 });
  return interiorResult(b, L, { roomMin: [0, 0, 0], roomMax: [W, H + .3, D], winZ: 0, occMaxY: GY - .2,
    cam: { eye: [(W - 1.6) * .82, 1.62, D - 1.35], target: [(W - 1.6) * .3, 2.55, .3], fov: 74 } });
}

function buildBedroom(u, r, pal, R) {
  const b = new Builder(), L = [], W = r.W, D = r.D;
  const floor = r.master ? { c: '#A07650', m: MAT.HERRING, p: 0 } : { c: '#DCD5C9', m: MAT.TILE, p: .8 };
  const op = r.deck ? { s: 'S', a: .35, b: W - .35, y0: 0, y1: 2.55, kind: 'slide' } : { s: 'S', a: .45, b: W - .45, y0: .45, y1: 2.45, kind: 'win' };
  shell(b, { x0: 0, z0: 0, x1: W, z1: D, floor, open: [op, { s: 'N', a: W - 1.05, b: W - .2, y0: 0, y1: 2.3, kind: 'open' }] });
  if (r.deck) deckOut(b, .35, W - .35, 0, CH, pal, R);
  F.curtain(b, .02, W * .3, .1, CH, '#F1ECE2'); F.curtain(b, W * .72, W - .02, .1, CH, '#F1ECE2'); F.drape(b, .02, .36, .2, CH, mixc(pal.head, '#3A342E', .25)); F.drape(b, W - .36, W - .02, .2, CH, mixc(pal.head, '#3A342E', .25));
  const bz = D * .56, bw = W > 3.6 ? 1.95 : 1.8;
  F.rug(b, 1.35, bz, 2.7, 3.1, pal.rug);
  F.bed(b, .02, bz, Math.PI / 2, bw, 2.15, pal);
  for (const s of [-1, 1]) F.tlamp(b, .3, .53, bz + s * (bw / 2 + .37), L);
  // upholstered panel wall with brass frame + pendant drops
  b.box(.01, 1.5, bz - bw / 2 - .55, .03, 2.6, bz + bw / 2 + .55, pal.featC, pal.feat === 'fluted' ? MAT.FLUTED : MAT.MARBLE, .5);
  b.box(.03, 2.6, bz - bw / 2 - .55, .036, 2.62, bz + bw / 2 + .55, pal.metal, MAT.METAL, .2);
  F.art(b, .035, 2.05, bz, 1.2, .6, 'x+', pal.art ? ATLAS.artA : ATLAS.artB, pal.metal);
  for (const s of [-1, 1]) { const z = bz + s * (bw / 2 + .37); b.box(.42 - .003, 1.25, z - .003, .42 + .003, CH + .3, z + .003, pal.metal, MAT.METAL, .2); b.ell(.42, 1.2, z, .07, .1, .07, '#FFF0DC', MAT.SHADE, 1.0, 12, 8); }
  if (r.master) { F.armchair(b, W - .62, 0, 1.15, Math.PI - .55, pal.sofa, pal.acc, true); F.armchair(b, W - 1.85, 0, .95, Math.PI + .45, pal.sofa, pal.acc, true); F.side(b, W - 1.22, .62, pal.metal); F.books(b, W - 1.22, .54, .62, .4); }
  else F.plant(b, W - .5, .6, 1.3);
  F.tv(b, W - .02, bz, 'x-', 1.3); b.rbox(W - .45, .3, bz - .9, W, .62, bz + .9, .015, pal.wood, MAT.WOOD, 2); F.vase(b, W - .22, .62, bz + .6, '#E8E2D6', .3);
  F.wardrobe(b, .25, D - .62, W - 1.15, D - .01, CH, pal);
  F.ac(b, W - .02, 2.35, D * .32, 'x-');
  F.lamp(b, W - .32, bz - 1.25, 1.6, L);
  L.push({ p: [W / 2, 2.55, D * .5], c: [1, .86, .7], k: .65, night: true, t: 3 });
  return interiorResult(b, L, { roomMin: [0, 0, 0], roomMax: [W, CH + .3, D], winZ: 0, cam: { eye: [W - .42, 1.55, D - .95], target: [.75, 1.0, D * .32], fov: 74 } });
}

function buildKitchen(u, r, pal, R) {
  const b = new Builder(), L = [], W = r.W, D = r.D;
  shell(b, { x0: 0, z0: 0, x1: W, z1: D, floor: { c: '#D6CFC3', m: MAT.TILE, p: .8 }, cove: true,
    open: [{ s: 'S', a: Math.max(.7, W * .25), b: Math.min(W - .7, W * .75), y0: 1.12, y1: 2.3, kind: 'win' }, { s: 'E', a: D - 1.1, b: D - .2, y0: 0, y1: 2.3, kind: 'open' }] });
  const cab = pal.cab, top = '#F2EFEA', back = '#ECE7DF', up = mixc(pal.cab, '#F2EEE7', .55);
  const run = (x0, z0, x1, z1, wallSide, uppers = true, skipU) => {
    b.rbox(x0, .1, z0, x1, .86, z1, .012, cab, MAT.PLAIN, .55); b.box(x0 + .02, 0, z0 + .02, x1 - .02, .1, z1 - .02, '#1A1A1A');
    b.rbox(x0 - .01, .86, z0 - .01, x1 + .01, .9, z1 + .01, .008, top, MAT.MARBLE, 1.2);
    const alongX = (x1 - x0) > (z1 - z0), Ln = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(Ln / .6));
    for (let i = 1; i < n; i++) { const t = (alongX ? x0 : z0) + i * Ln / n; if (alongX) b.box(t - .003, .12, wallSide === 'S' ? z1 : z0 - .002, t + .003, .84, wallSide === 'S' ? z1 + .002 : z0, '#1B1A19'); else b.box(wallSide === 'W' ? x1 : x0 - .002, .12, t - .003, wallSide === 'W' ? x1 + .002 : x0, .84, t + .003, '#1B1A19'); }
    if (alongX) b.box(x0, .82, wallSide === 'S' ? z1 : z0 - .004, x1, .84, wallSide === 'S' ? z1 + .004 : z0, pal.metal, MAT.METAL, .2);
    else b.box(wallSide === 'W' ? x1 : x0 - .004, .82, z0, wallSide === 'W' ? x1 + .004 : x0, .84, z1, pal.metal, MAT.METAL, .2);
    const upper = (a0, a1, c0, c1) => { b.rbox(a0, 1.55, c0, a1, 2.3, c1, .01, up, MAT.PLAIN, .55);
      const ax = (a1 - a0) > (c1 - c0), L = ax ? a1 - a0 : c1 - c0, k = Math.max(1, Math.round(L / .55));
      for (let i = 1; i < k; i++) { const t = (ax ? a0 : c0) + i * L / k;
        if (ax) b.box(t - .002, 1.57, wallSide === 'S' ? c1 : c0 - .001, t + .002, 2.28, wallSide === 'S' ? c1 + .001 : c0, '#1B1A19');
        else b.box(wallSide === 'W' ? a1 : a0 - .001, 1.57, t - .002, wallSide === 'W' ? a1 + .001 : a0, 2.28, t + .002, '#1B1A19'); } };
    if (wallSide === 'S') { b.box(x0, .9, z0, x1, 1.55, z0 + .015, back, MAT.MARBLE, .45); if (uppers) for (const [a, c] of skipU ? [[x0, skipU[0]], [skipU[1], x1]] : [[x0, x1]]) if (c - a > .2) { upper(a, c, z0, z0 + .36); b.box(a, 1.53, z0, c, 1.55, z0 + .34, '#FFE8CF', MAT.LED, 1.6);
      ALIGHTS.push({ q: [[a, 1.528, z0], [c, 1.528, z0], [c, 1.528, z0 + .34], [a, 1.528, z0 + .34]], n: [0, -1, 0], k: .9 }); } }
    if (wallSide === 'W') { b.box(x0, .9, z0, x0 + .015, 1.55, z1, back, MAT.MARBLE, .45); if (uppers) { upper(x0, x0 + .36, z0, z1); b.box(x0, 1.53, z0, x0 + .34, 1.55, z1, '#FFE8CF', MAT.LED, 1.6);
      ALIGHTS.push({ q: [[x0, 1.528, z0], [x0 + .34, 1.528, z0], [x0 + .34, 1.528, z1], [x0, 1.528, z1]], n: [0, -1, 0], k: .9 }); } }
    if (wallSide === 'E') { b.box(x1 - .015, .9, z0, x1, 1.55, z1, back, MAT.MARBLE, .45); if (uppers) { upper(x1 - .36, x1, z0, z1); b.box(x1 - .34, 1.53, z0, x1, 1.55, z1, '#FFE8CF', MAT.LED, 1.6);
      ALIGHTS.push({ q: [[x1 - .34, 1.528, z0], [x1, 1.528, z0], [x1, 1.528, z1], [x1 - .34, 1.528, z1]], n: [0, -1, 0], k: .9 }); } }
  };
  const hob = (x, z) => { b.rbox(x - .38, .9, z - .26, x + .38, .906, z + .26, .004, '#0B0B0D', MAT.SCREEN, 0); for (const [a, c] of [[-.18, -.11], [.18, -.11], [-.18, .12], [.18, .12]]) b.cyl(x + a, .906, z + c, .09, .909, '#3A3A3D', MAT.METAL, .5, 18); };
  const hoodW = (z) => { b.rbox(0, 1.62, z - .45, .5, 1.8, z + .45, .02, '#C9CBCD', MAT.METAL, .45); b.box(0, 1.8, z - .16, .3, CH, z + .16, '#C9CBCD', MAT.METAL, .45); };
  const sinkS = (x) => { b.box(x - .4, .86, .12, x + .4, .905, .5, '#7E8184', MAT.METAL, .4); b.cyl(x, .9, .1, .022, 1.25, pal.metal, MAT.METAL, .15, 10); b.rbox(x - .02, 1.22, .1, x + .02, 1.26, .32, .015, pal.metal, MAT.METAL, .15); };
  const fridge = (x0, z0, x1, z1) => { b.rbox(x0, 0, z0, x1, 2.05, z1, .015, '#BFC2C4', MAT.METAL, .4); b.box(x0, 2.05, z0, x1, CH, z1, cab, MAT.PLAIN, .55);
    const fx = x1 + .005; b.box(fx, .9, (z0 + z1) / 2 - .02, fx + .03, 1.7, (z0 + z1) / 2 + .02, pal.metal, MAT.METAL, .2); b.box(x0, 1.2, z0 - .001, x1, 1.205, z1 + .001, '#2A2A2A'); };
  const oven = (z) => { b.box(.62, .22, z - .3, .626, .78, z + .3, '#0B0B0D', MAT.SCREEN, 0); b.box(.626, .7, z - .25, .66, .72, z + .25, pal.metal, MAT.METAL, .2); };
  if (r.layout === 'L') {
    run(0, 0, W, .62, 'S', true, [W * .25, W * .75]); run(0, .62, .62, D - .78, 'W'); sinkS(W * .5); hob(.31, D * .42); hoodW(D * .42); oven(D * .42);
    fridge(.02, D - .76, .7, D - .06);
  } else if (r.layout === 'parallel') {
    run(0, 0, .62, D - .2, 'W'); run(W - .62, 0, W, D - 1.2, 'E'); hob(.31, D * .45); hoodW(D * .45); oven(D * .45);
    b.rbox(.62, .1, 0, W - .62, .86, .6, .012, cab, MAT.PLAIN, .55); b.rbox(.62, .86, 0, W - .62, .9, .62, .008, top, MAT.MARBLE, 1.2); sinkS(W / 2);
    b.box(.62, .9, 0, W - .62, 1.12, .015, back, MAT.MARBLE, .45);
    b.box(W - .62, .9, D * .3, W - .5, 1.25, D * .3 + .5, '#1A1A1C', MAT.SCREEN, 0);
  } else {
    const big = W > 3.9; run(0, 0, W, .62, 'S', true, [W * .25, W * .75]); run(0, .62, .62, big ? D - .85 : D - .25, 'W'); sinkS(W * .5); hob(.31, D * .45); hoodW(D * .45); oven(D * .45);
    const ix = W * .58, iz = D * .6, iw = Math.min(1.9, W - 1.9), idp = .9;
    b.rbox(ix - iw / 2, .1, iz - idp / 2, ix + iw / 2, .86, iz + idp / 2, .015, cab, MAT.PLAIN, .55);
    b.rbox(ix - iw / 2 - .04, .86, iz - idp / 2 - .04, ix + iw / 2 + .04, .92, iz + idp / 2 + .22, .01, top, MAT.MARBLE, 1.2);
    b.box(ix - iw / 2, .82, iz + idp / 2, ix + iw / 2, .84, iz + idp / 2 + .004, pal.metal, MAT.METAL, .2);
    for (let i = 0; i < 3; i++) { const x = ix - iw / 2 + .35 + i * (iw - .7) / 2; b.cyl(x, 0, iz + idp / 2 + .45, .025, .62, pal.metal, MAT.METAL, .25, 8); b.cyl(x, 0, iz + idp / 2 + .45, .18, .02, pal.metal, MAT.METAL, .25, 16);
      b.rbox(x - .2, .62, iz + idp / 2 + .25, x + .2, .7, iz + idp / 2 + .65, .04, mixc(pal.sofa, pal.acc, .3), MAT.VELVET); }
    for (let i = 0; i < 3; i++) { const x = ix - iw / 2 + .3 + i * (iw - .6) / 2; b.box(x - .004, 1.85, iz - .004, x + .004, CH + .3, iz + .004, pal.metal, MAT.METAL, .25); b.ell(x, 1.8, iz, .12, .12, .12, '#FFF0DC', MAT.SHADE, 1.2, 14, 8); b.cyl(x, 1.89, iz, .04, 1.93, pal.metal, MAT.METAL, .2, 10); }
    b.ell(ix - .2, .95, iz, .16, .05, .16, '#E8E2D6', MAT.CERAMIC); for (let k = 0; k < 4; k++) b.ell(ix - .26 + k * .05, 1.0, iz + (k % 2) * .05 - .02, .04, .04, .04, ['#E2A33A', '#9DB54A', '#E2A33A', '#C8442F'][k], MAT.CERAMIC);
    L.push({ p: [ix, 1.6, iz], c: [1, .86, .72], k: .7, night: true, t: 2 });
    if (big) fridge(.02, D - .82, .7, D - .1);
  }
  b.box(W * .25 + .1, 1.12, -.02, W * .75 - .1, 1.16, .2, '#E6E0D6', MAT.MARBLE, .9);
  F.plant(b, W * .5 + .35, .3, .45); F.vase(b, W * .5 - .3, .9, .32, '#C9A55C', .22);
  L.push({ p: [W / 2, 2.5, D * .5], c: [1, .9, .78], k: .8, night: true, t: 3 });
  const eye = r.layout === 'parallel' ? [W * .5, 1.6, D - .1] : [W - .3, 1.6, D - .22];
  const tgt = r.layout === 'parallel' ? [W * .48, 1.05, 0] : [.8, 1.0, .55];
  return interiorResult(b, L, { roomMin: [0, 0, 0], roomMax: [W, CH + .3, D], winZ: 0, fill: .75, cam: { eye, target: tgt, fov: 76 } });
}

/* vitreous-china vessel basin (lathe) and a single-lever mixer swept as a tube */
const BASIN = [[0, 0], [.1, .002], [.16, .014], [.185, .04], [.195, .085], [.194, .118], [.188, .128], [.178, .129], [.17, .122], [.162, .09], [.14, .05], [.1, .032], [.03, .026], [0, .026]];
function basin(b, x, y, z, along) { b.lathe(x, y, z, BASIN, '#FBFBF8', MAT.CERAMIC, 0, 36, along ? 1 : .86, along ? .86 : 1); b.cyl(x, y + .024, z, .02, y + .029, '#C8CACC', MAT.METAL, .2, 16); }
function mixer(b, x, y, z, dx, dz, metal) { const p = (u, h) => [x + dx * u, y + h, z + dz * u];
  b.cyl(x, y, z, .028, y + .012, metal, MAT.METAL, .15, 20);
  b.tube([p(0, .005), p(0, .2), p(.008, .235), p(.035, .258), p(.09, .262), p(.13, .25), p(.145, .225)], .012, metal, MAT.METAL, .15, 14);
  b.tube([p(-.005, .17), p(-.03, .2), p(-.07, .215)], .006, metal, MAT.METAL, .15, 10); }
function buildBath(u, r, pal, R) {
  const b = new Builder(), L = [], W = r.W, D = r.D, H = 2.6;
  const wallC = pal.art ? '#ECE8E1' : '#E9E3D8', brass = pal.metal;
  shell(b, { x0: 0, z0: 0, x1: W, z1: D, H, cove: false, floor: { c: '#7A746C', m: MAT.TILE, p: .6 }, wall: wallC, wallM: MAT.MARBLE, wallP: .8, noSkirt: true,
    open: [{ s: 'S', a: W * .28, b: W * .72, y0: 1.95, y1: 2.42, kind: 'win' }, { s: 'E', a: D - .95, b: D - .15, y0: 0, y1: 2.15, kind: 'open' }] });
  const vanity = (cx, cz, w, axis) => { const dark = '#3E3935';
    if (axis === 'W') { b.box(0, 0, cz - w / 2 - .2, .02, H, cz + w / 2 + .2, dark, MAT.MARBLE, .7);
      b.rbox(.02, .4, cz - w / 2, .52, .82, cz + w / 2, .015, pal.wood, MAT.WOOD, 2); b.rbox(.02, .82, cz - w / 2 - .02, .55, .86, cz + w / 2 + .02, .008, '#F0ECE6', MAT.MARBLE, 1.3);
      b.box(.4, .38, cz - w / 2 + .02, .5, .39, cz + w / 2 - .02, '#FFE8CF', MAT.LED, .9);
      const nb = w > 1.3 ? 2 : 1; for (let i = 0; i < nb; i++) { const z = cz + (nb === 2 ? (i ? .35 : -.35) : 0); basin(b, .31, .86, z, false); mixer(b, .085, .86, z, 1, 0, brass); }
      ALIGHTS.push({ q: [[.066, 1.0, cz - w / 2 + .02], [.066, 1.0, cz + w / 2 - .02], [.066, 1.95, cz + w / 2 - .02], [.066, 1.95, cz - w / 2 + .02]], n: [1, 0, 0], k: .22 },
        { q: [[.02, .378, cz - w / 2 + .02], [.52, .378, cz - w / 2 + .02], [.52, .378, cz + w / 2 - .02], [.02, .378, cz + w / 2 - .02]], n: [0, -1, 0], k: .55 });
      b.box(.02, 1.0, cz - w / 2 + .02, .05, 1.95, cz + w / 2 - .02, '#FFE8CF', MAT.LED, 1.5); b.box(.05, 1.03, cz - w / 2 + .06, .065, 1.92, cz + w / 2 - .06, '#111', MAT.MIRROR); MIRROR = { axis: 'x', pos: .065, dir: 1 };
      F.vase(b, .2, .86, cz + w / 2 - .12, '#2F3A2B', .2);
      L.push({ p: [.5, 1.5, cz], c: [1, .88, .74], k: .45, night: false }); }
    else { b.box(cx - w / 2 - .2, 0, D - .02, cx + w / 2 + .2, H, D, dark, MAT.MARBLE, .7);
      b.rbox(cx - w / 2, .4, D - .52, cx + w / 2, .82, D - .02, .015, pal.wood, MAT.WOOD, 2); b.rbox(cx - w / 2 - .02, .82, D - .55, cx + w / 2 + .02, .86, D - .02, .008, '#F0ECE6', MAT.MARBLE, 1.3);
      for (const dx of [-.4, .4]) { basin(b, cx + dx, .86, D - .29, true); mixer(b, cx + dx, .86, D - .065, 0, -1, brass); }
      ALIGHTS.push({ q: [[cx - w / 2 + .02, 1.0, D - .066], [cx + w / 2 - .02, 1.0, D - .066], [cx + w / 2 - .02, 1.95, D - .066], [cx - w / 2 + .02, 1.95, D - .066]], n: [0, 0, -1], k: .22 });
      b.box(cx - w / 2 + .02, 1.0, D - .05, cx + w / 2 - .02, 1.95, D - .02, '#FFE8CF', MAT.LED, 1.5); b.box(cx - w / 2 + .06, 1.03, D - .065, cx + w / 2 - .06, 1.92, D - .05, '#111', MAT.MIRROR); MIRROR = { axis: 'z', pos: D - .065, dir: -1 };
      L.push({ p: [cx, 1.5, D - .6], c: [1, .88, .74], k: .45, night: false }); } };
  const wc = (x) => { b.rbox(x - .3, 0, D - .14, x + .3, 1.15, D, .01, '#5A544E', MAT.MARBLE, .8);
    b.lathe(x, .2, D - .4, [[0, 0], [.1, .004], [.17, .05], [.21, .14], [.225, .26], [.22, .3], [.2, .315], [.17, .31], [.15, .26], [.1, .18], [0, .16]], '#FBFBF8', MAT.CERAMIC, 0, 32, .78, 1.15);
    b.rbox(x - .155, .2, D - .4, x + .155, .45, D - .14, .05, '#FBFBF8', MAT.CERAMIC);
    b.lathe(x, .515, D - .4, [[.0, 0], [.2, 0], [.218, .006], [.22, .02], [.205, .028], [0, .028]], '#FBFBF8', MAT.CERAMIC, 0, 32, .8, 1.16);
    b.rbox(x - .12, .95, D - .145, x + .12, 1.1, D - .13, .01, brass, MAT.METAL, .2); b.box(x - .1, 1.02, D - .152, x + .1, 1.03, D - .145, '#FFFFFF', MAT.PLAIN, .6); };
  const shower = (x0, z0, x1, z1) => { b.box(x0, 0, z0, x1, .015, z1, '#5F5A54', MAT.TILE, .3); b.box(x0 + .12, .015, z0 + .06, x1 - .12, .017, z0 + .1, '#B9BBBD', MAT.METAL, .35);
    b.box(x0 - .012, 0, z1 - .012, x1 - .55, .03, z1 + .012, brass, MAT.METAL, .2);
    b.box(x0, .015, z1 - .005, x1 - .55, 2.05, z1 + .005, IC.glass, MAT.WIN); b.box(x0 - .005, .015, z0, x0 + .005, 2.05, z1, IC.glass, MAT.WIN);
    b.box(x0, 2.03, z1 - .012, x1, 2.06, z1 + .012, brass, MAT.METAL, .2);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; b.cyl(cx, 2.2, cz, .15, 2.23, brass, MAT.METAL, .15, 18); b.box(cx - .01, 2.22, cz, cx + .01, 2.25, z0 + .02, brass, MAT.METAL, .15);
    b.box(x1 - .02, 1.0, cz - .3, x1, 1.3, cz + .3, '#FFE8CF', MAT.LED, .9); b.box(x1 - .12, 1.0, cz - .3, x1 - .02, 1.3, cz + .3, '#2A2724');
    b.cyl(x1 - .07, 1.0, cz - .1, .03, 1.18, '#EFE6D6', MAT.CERAMIC, 0, 10); b.cyl(x1 - .07, 1.0, cz + .1, .03, 1.15, '#2F3A2B', MAT.CERAMIC, 0, 10); };
  const tub = (cx, cz, l, w) => { b.push([l / 2, 0, 0, 0, 1, 0, 0, 0, w / 2, cx, 0, cz]);
    b.cyl(0, 0, 0, 1, .56, '#FBFBF8', MAT.CERAMIC, 0, 32, 1.06, false); b.cyl(0, 0, 0, 1, .02, '#FBFBF8', MAT.CERAMIC, 0, 32);
    const circ = (rr, n = 32) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI * 2) * rr, Math.sin(i / n * Math.PI * 2) * rr]).slice(0, n).reverse();
    b.ring(circ(1.06), circ(.9), .54, .58, '#FBFBF8', MAT.CERAMIC); b.cyl(0, .3, 0, .9, .46, '#CFE7EC', MAT.WATER, 0, 32); b.pop();
    b.cyl(cx + l / 2 + .18, 0, cz, .025, .95, brass, MAT.METAL, .15, 10); b.rbox(cx + l / 2 - .05, .9, cz - .014, cx + l / 2 + .2, .94, cz + .014, .01, brass, MAT.METAL, .15);
    b.rbox(cx - l / 2 + .15, .58, cz - .14, cx - l / 2 + .45, .6, cz + .14, .01, pal.wood, MAT.WOOD, 0); F.vase(b, cx - l / 2 + .25, .6, cz, '#E8E2D6', .12); };
  if (r.long) { tub(1.15, .55, 1.6, .78); shower(W - 1.1, 0, W, 1.0); vanity(2.35, 0, 1.5, 'N'); wc(.45); }
  else if (r.tub) { tub(.95, .58, Math.min(1.6, W - 1.05), .8); shower(W - .95, 0, W, 1.15); vanity(0, D * .66, Math.min(1.2, D * .42), 'W'); wc(W * .55); }
  else { shower(W - 1.0, 0, W, 1.15); vanity(0, D * .6, Math.min(1.1, D * .4), 'W'); wc(W * .6); b.box(.02, 1.75, .12, .3, 1.78, .9, '#E6E0D6', MAT.MARBLE, 1); }
  b.box(W - .06, .9, D * .62 - .3, W, .95, D * .62 + .3, brass, MAT.METAL, .2);
  b.rbox(W - .1, .45, D * .62 - .28, W - .05, .93, D * .62 + .28, .02, '#EDE7DC', MAT.FABRIC);
  F.plant(b, .22, .2, .45);
  L.push({ p: [W / 2, 2.25, D * .5], c: [1, .9, .78], k: .6, night: false, t: 3 });
  const eye = r.long ? [W - .35, 1.6, D - .3] : [W - .28, 1.62, D - .18];
  const tgt = r.long ? [.6, 1.0, .35] : [.35, .95, D * .3];
  return interiorResult(b, L, { roomMin: [0, 0, 0], roomMax: [W, H, D], winZ: 0, fill: .45, occMaxY: 2.25, expK: 1.35, cam: { eye, target: tgt, fov: 82 } });
}

function buildLobby(u, r, pal, R) {
  const b = new Builder(), L = [], W = r.W, D = r.D;
  shell(b, { x0: 0, z0: 0, x1: W, z1: D, floor: { c: IC.statuario, m: MAT.MARBLE, p: .55 },
    open: [{ s: 'S', a: 0, b: W, y0: 0, y1: CH, kind: 'open' }, { s: 'N', a: W / 2 - .6, b: W / 2 + .6, y0: 0, y1: 2.4, kind: 'door' }] });
  b.box(0, 0, 0, W, .002, .16, '#2F2B28', MAT.MARBLE, .6); b.box(0, 0, D - .16, W, .002, D, '#2F2B28', MAT.MARBLE, .6);
  b.box(0, 0, 0, .16, .002, D, '#2F2B28', MAT.MARBLE, .6); b.box(W - .16, 0, 0, W, .002, D, '#2F2B28', MAT.MARBLE, .6);
  b.box(.2, 0, .2, .214, .003, D - .2, pal.metal, MAT.METAL, .2); b.box(W - .214, 0, .2, W - .2, .003, D - .2, pal.metal, MAT.METAL, .2);
  const dx0 = W / 2 - .6, dx1 = W / 2 + .6;
  b.box(dx0 - .1, 0, D - .02, dx0, 2.5, D + WT, '#3B2A1E', MAT.WOOD, 2); b.box(dx1, 0, D - .02, dx1 + .1, 2.5, D + WT, '#3B2A1E', MAT.WOOD, 2); b.box(dx0 - .1, 2.4, D - .02, dx1 + .1, 2.5, D + WT, '#3B2A1E', MAT.WOOD, 2);
  b.box(dx0, 0, D + .02, dx1, 2.4, D + .08, '#6E4A2E', MAT.WOOD, 2);
  for (const x of [dx0 + .3, dx1 - .3]) b.box(x - .005, .25, D + .014, x + .005, 2.15, D + .02, pal.metal, MAT.METAL, .2);
  b.rbox(dx1 - .21, .55, D - .04, dx1 - .16, 1.75, D + .02, .02, pal.metal, MAT.METAL, .15);
  b.rbox(dx1 - .36, 1.02, D + .0, dx1 - .26, 1.24, D + .02, .01, '#0D0E10', MAT.METAL, .1); b.box(dx1 - .345, 1.13, D - .002, dx1 - .275, 1.21, D + .003, '#5AC8FA', MAT.SCREEN, 1.4);
  b.rbox(W - .02, 1.3, D - .55, W, 1.55, D - .38, .008, '#F3F3F1'); b.box(W - .025, 1.36, D - .53, W - .02, 1.5, D - .4, '#79B6E8', MAT.SCREEN, .8);
  b.box(.02, 1.15, D - .48, .03, 1.27, D - .38, '#F3F3F1'); b.box(.03, 1.18, D - .46, .034, 1.24, D - .4, '#6FE09A', MAT.SCREEN, .9);
  // backlit onyx panel, console and round mirror
  const cz = D * .5, cw = Math.min(1.3, D - 1.4);
  b.box(.01, .9, cz - cw / 2 - .15, .03, 2.5, cz + cw / 2 + .15, '#E8C79A', MAT.ONYX, .5);
  b.box(.012, .88, cz - cw / 2 - .17, .032, .9, cz + cw / 2 + .17, pal.metal, MAT.METAL, .2); b.box(.012, 2.5, cz - cw / 2 - .17, .032, 2.52, cz + cw / 2 + .17, pal.metal, MAT.METAL, .2);
  b.rbox(.02, .78, cz - cw / 2, .34, .82, cz + cw / 2, .01, pal.wood, MAT.WOOD, 0); b.box(.02, .74, cz - cw / 2, .34, .78, cz + cw / 2, pal.metal, MAT.METAL, .25);
  for (const s of [-1, 1]) b.box(.25, 0, cz + s * (cw / 2 - .05) - .012, .28, .74, cz + s * (cw / 2 - .05) + .012, pal.metal, MAT.METAL, .25);
  b.push(Builder.compose(Builder.T(.04, 1.65, cz), Builder.RZ(-Math.PI / 2))); b.cyl(0, 0, 0, .44, .02, pal.metal, MAT.METAL, .2, 40); b.cyl(0, .02, 0, .4, .035, '#111', MAT.MIRROR, 0, 40); b.pop(); MIRROR = { axis: 'x', pos: .075, dir: 1 };
  F.vase(b, .17, .82, cz - cw / 2 + .2, '#2E3A30', .38); b.canopy(.17, 1.32, cz - cw / 2 + .2, .16, .2, 7, '#C9A55C', R, ATLAS.leafB, null);
  b.ell(.17, .92, cz + cw / 2 - .25, .1, .1, .1, pal.metal, MAT.METAL, .15); F.books(b, .17, .82, cz + .1, 1.2);
  L.push({ p: [.3, 1.6, cz], c: [1, .85, .66], k: .45, night: false });
  if (W >= 1.6 && D >= 3) { b.box(W - .4, 0, .5, W, CH - .02, D - .8, mixc(pal.wood, '#E8E0D2', .45), MAT.WOOD, 2);
    b.box(W - .41, .95, .9, W - .4, 1.3, D - 1.2, '#FFE8CF', MAT.LED, .9); b.box(W - .4, .95, .9, W - .1, 1.3, D - 1.2, '#2A2522');
    for (let i = 0; i < 3; i++) F.vase(b, W - .25, .95, 1.1 + i * (D - 2.5) / 3, ['#E8E2D6', '#2F3A2B', '#C9A55C'][i], .25); }
  else F.art(b, W - .02, 1.6, D * .5, Math.min(1.0, D - 1.2), .8, 'x-', ATLAS.artB, pal.metal);
  b.box(W / 2 - .005, CH - .5, D * .5 - .005, W / 2 + .005, CH + .3, D * .5 + .005, pal.metal, MAT.METAL, .25); b.ell(W / 2, CH - .62, D * .5, .18, .18, .18, '#FFF1DE', MAT.SHADE, 1.2, 16, 10);
  L.push({ p: [W / 2, CH - .9, D * .5], c: [1, .83, .64], k: .9, night: true, t: 2 });
  const xA = -1.8, xB = W + 1.6, zA = -4.4;
  shell(b, { x0: xA, z0: zA, x1: xB, z1: 0, open: [{ s: 'S', a: xA + .4, b: xB - .4, y0: 0, y1: 2.55, kind: 'slide' }, { s: 'N', a: 0, b: W, y0: 0, y1: CH, kind: 'open' }] });
  F.dining(b, (xA + xB) / 2, -2.3, 2.0, true, pal, L, CH);
  F.curtain(b, xA + .02, xA + 1.1, zA + .1, CH); F.curtain(b, xB - 1.1, xB - .02, zA + .1, CH); F.drape(b, xA + .02, xA + .4, zA + .2, CH, mixc(pal.sofa, '#8C8274', .35));
  b.rbox(xA, 0, -1.6, xA + .45, .8, -.3, .015, pal.wood, MAT.WOOD, 2);
  if (r.duplex) { for (let i = 0; i < 12; i++) b.rbox(xB - 1.1, (i + 1) * .26 - .06, -.4 - i * .3, xB - .02, (i + 1) * .26, -.1 - i * .3, .01, '#8E6A49', MAT.WOOD, 0); }
  L.push({ p: [W / 2, 2.5, -1.2], c: [1, .86, .7], k: .5, night: true, t: 3 });
  return interiorResult(b, L, { roomMin: [0, 0, 0], roomMax: [W, CH + .3, D], winZ: zA, fill: 1, occMin: [xA, 0, zA], occMax: [xB, CH + .3, D], expK: 1.12,
    shadowMinOverride: [xA - 1, -1, zA - 3], cam: { eye: [W / 2 + .12, 1.6, -1.15], target: [W / 2 - .05, 1.3, D], fov: 64 } });
}

function buildInterior(u, key) {
  SPOTS = []; WINS = []; COVES = []; ALIGHTS = []; FLOORALB = .5; MIRROR = null;
  const r = u.rooms[key], pal = PALETTES[u.pal], R = RNG(u.id.length * 97 + key.length * 13);
  const fn = { living: buildLiving, bedroom: buildBedroom, kitchen: buildKitchen, bath: buildBath, lobby: buildLobby }[key];
  const res = fn(u, r, pal, R);
  if (res.shadowMinOverride) res.shadowMin = res.shadowMinOverride;
  return res;
}
