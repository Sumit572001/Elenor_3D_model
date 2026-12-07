/* =====================================================================
   SITE · laid out to the Nyati Elenor master plan (brochure). Every position is read off the master plan in its own pixels and mapped
   with MPX(): the tower drawn there is 790 px for the 80 m DWG length, so 0.1013 m/px, origin at the tower centre, image-down = +z (road).
   Heights: DWG sections (ground floor RL 99.30 = 0; podium deck RL 108.95; clubhouse RL 113.45 → 118.15). The clubhouse block follows the
   SketchUp model (centre −4.3/36.8, turned 29.7° to Lullanagar Road), which lands on the master-plan pool.
   ===================================================================== */
const MPX = (px, py) => [(px - 740) * .1013, (py - 255) * .1013];
const SITE = (() => {
  const P = MPX(1145, 522), a = .4037, c = Math.cos(a), s = Math.sin(a);   // a point on the plot-side edge of Lullanagar Road; road axis at 23.1°
  const plot = [MPX(180, 0), MPX(1215, 0), MPX(1190, 500), P, MPX(405, 852), MPX(180, 853)];   // [4] = the foot of the main gate's fin: the south boundary wall starts there
  const off = (x, z) => (x - P[0]) * s + (z - P[1]) * c;                    // signed distance from the road edge, + towards the road
  return { P, a, plot, off, roadW: 24, foot: 2.6, onRoad: (x, z, m = 0) => { const o = off(x, z); return o > -m && o < 24 + 2 * 2.6 + m; },
    inPlot: (x, z, m = 0) => x > plot[0][0] - m && x < 49 + m && z > plot[0][1] - m && off(x, z) < m && z < MPX(0, 853)[1] + m };
})();

function buildSiteMP(b, R, HD) {
  const { P, a, plot } = SITE, rd = SITE.roadW, ft = SITE.foot;
  const at = (p, ry, fn) => b.at(p[0], 0, p[1], ry, fn);
  const dir = (p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); return { L, ry: Math.atan2(dz, dx) * -1 }; };   // RY(ry) maps local +x onto p→q
  /* ---- plot ground, compound wall (grey precast panels with pilasters, hedge behind) ---- */
  b.prism(plot, -.5, .06, XC.pave, MAT.PAVER, 0, 1);
  for (let i = 0; i < plot.length; i++) { const p = plot[i], q = plot[(i + 1) % plot.length]; if (i === 3) continue;   // the road frontage is open (promenade + gates)
    const { L, ry } = dir(p, q);
    at(p, ry, () => { b.box(0, 0, -.12, L, 2.4, .12, '#CFCCC4', MAT.PLAIN, 0); b.box(0, 2.4, -.17, L, 2.52, .17, '#DAD6CE');
      for (let x = 0; x <= L; x += 3) b.box(x - .02, .2, -.14, x + .02, 2.3, -.12, '#B9B5AC');
      b.box(0, 0, .14, L, 1.2, .9, XC.hedge, MAT.LEAF); }); }
  /* ---- Lullanagar Road (24 m carriageway, footpaths, dashed centre line, street lights, avenue trees) ---- */
  at(P, a, () => {
    const RC = typeof REAL_CTX !== 'undefined' && REAL_CTX, L0 = RC ? -92 : -620, L1 = RC ? 8.5 : 620;   // with the real context only the plot's kerb and promenade are built here: Kondhwa Marg and the junction come from the map data (context.js)
    if (!RC) b.quad([[L0, .04, ft], [L1, .04, ft], [L1, .04, ft + rd], [L0, .04, ft + rd]], [0, 1, 0], XC.asphalt, MAT.PLAIN, 0);
    for (const [z0, z1] of RC ? [[0, ft]] : [[0, ft], [ft + rd, ft + rd + ft]]) b.box(L0, -.2, z0, L1, .18, z1, XC.pave2, MAT.PAVER);
    for (const z of RC ? [ft] : [ft, ft + rd]) b.box(L0, 0, z - .12, L1, .2, z + .12, '#A6A29A');
    if (!RC) for (let x = L0; x < L1; x += 9) b.box(x, .045, ft + rd / 2 - .08, x + 4.5, .05, ft + rd / 2 + .08, '#EDEDE8');
    for (const z of RC ? [ft + .5] : [ft + .5, ft + rd - .5]) b.box(L0, .045, z - .07, L1, .05, z + .07, '#E9E6DC');
    for (let x = RC ? -76 : -300; x <= (RC ? 6 : 300); x += RC ? 27 : 32) for (const z of RC ? [ft - .6] : [ft - .6, ft + rd + .6]) { const dz = z < 10 ? 1 : -1; if (z < 10 && x > -88 && x < -68) continue;   // not in the mouth of the main gate
      b.cyl(x, .2, z, .09, 8.5, '#3B3D40', MAT.METAL, .6, 6); b.box(x - .08, 8.4, z, x + .08, 8.5, z + dz * 1.6, '#3B3D40', MAT.METAL, .6);
      b.box(x - .25, 8.28, z + dz * 1.3, x + .25, 8.4, z + dz * 1.9, '#FFE2B0', MAT.LED, 4); }
    if (!RC) for (let x = -240; x <= 240; x += 12) { if (x > -95 && x < 40) continue;   // keep the view of the podium from across the road open
      tree(b, x + R() * 2, .18, ft + rd + ft + 1.4 + R(), 2.4 + R() * 1.2, R, false, Math.abs(x) < 120 ? 2 : 1); }
    if (!RC) for (let i = 0; i < 520; i++) { const x = -330 + R() * 660, z = ft + rd + ft + 14 + R() * 90; if (x > -70 && x < 30 && z < 70) continue;   // green belt across the road (master plan)
      if (z < 50 && R() < .5) tree(b, x, .05, z, 2.6 + R() * 1.8, R, false, Math.abs(x) < 160 ? 2 : 1, R() < .3 ? 2 : 0);
      else { const q = R(), sp = q < .45 ? 2 : q < .8 ? 0 : 1; photoTree(b, x, .05, z, (sp === 2 ? 9.5 : 11) * (.85 + R() * .35), sp, R, treeTint(R)); } }
    // zebra crossing at the main gate
    if (!RC) for (let z = ft + .4; z < ft + rd - .2; z += .9) b.box(-44, .046, z, -40, .05, z + .5, '#EDEDE8'); });
  /* ---- 12 m internal road along the east boundary (to the fire entry) ---- */
  { const RC = typeof REAL_CTX !== 'undefined' && REAL_CTX, zN = RC ? -44 : -600, x0 = 49.6, x1 = 61.6, zEnd = P[1] - (x1 - P[0]) * Math.tan(a) + 3;
    b.quad([[x0, .04, zN], [x1, .04, zN], [x1, .04, zEnd], [x0, .04, zEnd]], [0, 1, 0], XC.asphalt, MAT.PLAIN, 0);
    b.box(x0 - 2.2, -.2, zN, x0, .18, 24, XC.pave2, MAT.PAVER); b.box(x1, -.2, zN, x1 + 2.2, .18, zEnd, XC.pave2, MAT.PAVER);
    for (let z = zN + 10; z < zEnd - 4; z += 9) b.box((x0 + x1) / 2 - .08, .045, z, (x0 + x1) / 2 + .08, .05, z + 4.5, '#EDEDE8');
    for (let z = RC ? -36 : -150; z < zEnd - 6; z += 30) { b.cyl(x1 + 1.2, .2, z, .09, 8.5, '#3B3D40', MAT.METAL, .6, 6); b.box(x1 - .4, 8.28, z - .25, x1 + 1.2, 8.4, z + .25, '#FFE2B0', MAT.LED, 4); } }
  /* ---- gates A (Grey Matter portals, as the colour schedule) ---- */
  const PYG = 9.65;   // podium deck level (the gate's fascia lines up with it)
  const mainGate = (p, ry, w) => { at(p, ry, () => {   // brochure entrance rendition (page 23) and front elevation (cover): local +z = the road, +x = towards the retail block
    const HT = PYG + .55, FT = .55, D0 = -3.5, D1 = .5, yb = PYG - 2.0, xi = -w / 2, xo = xi - FT, xr = w / 2 + .9, TK = '#94683F';
    // portal frame in finish C (Grey Matter, as the tagged render): a thin, deep fin on the left and a flat roof member at the podium deck line that dies into the retail block
    b.box(xo, 0, D0, xi, HT, D1, FIN_C); b.box(xo, PYG, D0, xr, HT, D1, FIN_C);
    // light line set in the front face: up the fin and along the roof member, where it meets the podium's band line
    b.box(xo + .2, .25, D1, xo + .26, HT - .26, D1 + .03, '#FFF1D2', MAT.LED, 1.3); b.box(xo + .2, HT - .26, D1, xr, HT - .2, D1 + .03, '#FFF1D2', MAT.LED, 1.3);
    // inner face of the fin: three bays of horizontal timber louvres, washed from their foot
    { const z0 = D0 + .15, z1 = D1 - .2, n = 3, g = .12, bw = (z1 - z0 - g * (n - 1)) / n;
      for (let i = 0; i < n; i++) { const q = z0 + i * (bw + g); b.box(xi, .15, q, xi + .07, PYG - .05, q + bw, TK, MAT.LOUVER, .19); }
      b.box(xi + .07, .04, z0, xi + .16, .1, z1, '#FFD9A0', MAT.LED, 1.2); }
    // soffit of the roof member with its row of small downlights
    b.box(xi, PYG - .03, D0 + .1, xr, PYG, D1 - .1, '#B9A58C', MAT.SOFFIT);
    for (let x = xi + .6; x < xr - .6; x += 1.1) b.box(x - .06, PYG - .05, D1 - .5, x + .06, PYG - .03, D1 - .38, '#FFE9C0', MAT.LED, 2.2);
    // recessed fascia under the roof member carrying the project name: emblem and two lines of gold letters, 6.8 m long
    const zf = -1.25; b.box(xi, yb, zf - .35, xr - .5, PYG, zf, '#4A4B4C');
    { const lg = ATLAS.logo, v = lg[1] + (lg[3] - lg[1]) * .78;   // emblem and the two lines of the name only (the lock-up's location line is not on the gate in either rendition)
      b.sign([[xi + .35, yb + .32, zf + .03], [xi + 7.15, yb + .32, zf + .03], [xi + 7.15, yb + 1.65, zf + .03], [xi + .35, yb + 1.65, zf + .03]], [0, 0, 1], '#E9CF8E', [lg[0], lg[1], lg[2], v], 1.4); }
    // boom barrier: its cabinet on the retail side, the boom reaching across the driveway towards the fin
    const cx = w / 2 - 1.4, cz = 1.2; b.box(cx, 0, cz - .28, cx + .55, 1.15, cz + .28, '#DADAD6'); b.box(cx + .08, 1.15, cz - .2, cx + .47, 1.22, cz + .2, '#3A3D40', MAT.METAL, .5);
    b.box(cx + .2, .3, cz + .28, cx + .35, 1.0, cz + .3, '#C8322B');
    for (let i = 0, n = 9, dx = (w - 2.4) / n; i < n; i++) b.box(cx - (i + 1) * dx, .98, cz - .05, cx - i * dx, 1.08, cz + .05, i % 2 ? '#F4F4F0' : '#C8322B');
  });
    { const c = Math.cos(ry), sn = Math.sin(ry);   // palms inside the gate, seen through the opening (page 23)
      for (const [x, z, h] of [[-6.6, -8.5, 7.5], [-2.2, -19, 8.2]]) palm(b, p[0] + x * c + z * sn, .06, p[1] - x * sn + z * c, h, R); } };
  const gate = (p, ry, w, sign) => sign ? mainGate(p, ry, w) : at(p, ry, () => { b.box(-w / 2 - 1.1, 0, -.6, -w / 2, 6.4, .6, FIN_C); b.box(w / 2, 0, -.6, w / 2 + 1.1, 6.4, .6, FIN_C);
    b.box(-w / 2 - 1.1, 6.4, -.7, w / 2 + 1.1, 7.6, .7, '#2C2B29'); b.box(-w / 2 - 1.1, 6.35, .7, w / 2 + 1.1, 6.42, .76, '#E9C77C', MAT.LED, 1.2);
    if (sign) b.sign([[-3.2, 6.65, .72], [3.2, 6.65, .72], [3.2, 7.45, .72], [-3.2, 7.45, .72]], [0, 0, 1], '#F2E3B8', ATLAS.logo, 1.2);
    b.box(-w / 2, 0, -.05, w / 2, 1.8, .05, '#2E3133', MAT.METAL, .5); });
  { // main entry A: the portal continues the line of the shop front west of the podium's corner, parallel to the road, and its roof member dies into that corner
    // (brochure cover and page 23; on the master plan the mouth of A is likewise parallel to the kerb in front of it). It stood 3.2 m behind the frontage, half inside the podium.
    const c2 = MPX(1110, 540), c3 = MPX(495, 812), ryG = Math.atan2(c3[1] - c2[1], c2[0] - c3[0]), w = 9, k = w / 2 + .4; gate([c3[0] - k * Math.cos(ryG), c3[1] + k * Math.sin(ryG)], ryG, w, true); gate(MPX(1088, 515), a, 7, false); gate([48.4, MPX(0, 115)[1]], -Math.PI / 2, 6, false); }
  /* ---- tower surround: driveway (tremix with paver bands), rear parking, services ---- */
  b.box(MPX(270, 0)[0], .06, -HD - 3.2, MPX(1140, 0)[0], .08, -HD - 2.6, XC.pave2, MAT.PAVER);
  { const z0 = MPX(0, 4)[1], z1 = MPX(0, 42)[1];
    for (let x = MPX(372, 0)[0]; x < MPX(843, 0)[0]; x += 2.6) { b.box(x, .065, z0, x + .08, .07, z1, '#EDEDE8'); if (R() < .55) car(b, x + 1.3, z0 + 2.6, Math.PI / 2, R); }
    for (let i = 0; i < 8; i++) { const x = MPX(855 + i * 45, 0)[0]; b.box(x, 0, MPX(0, 14)[1], x + 3.6, 2.6, MPX(0, 44)[1], '#C9C6BE'); b.box(x - .1, 2.6, MPX(0, 13)[1], x + 3.7, 2.75, MPX(0, 45)[1], '#9C9890'); }
    b.box(MPX(1142, 0)[0], 0, MPX(0, 160)[1], MPX(1182, 0)[0], 2.4, MPX(0, 460)[1], '#C9C6BE'); }
  /* ---- trees and planting inside the boundary (master plan: dense green along the west and north edges, palms at the entries) ---- */
  for (let z = -22; z < 84; z += 5.5) tree(b, -54.6 + R(), .06, z + R() * 2, 2.2 + R() * .9, R, false, 2, R() < .4 ? 1 : 0);
  for (let x = -50; x < 46; x += 6) if (x < -40 || x > 12) tree(b, x + R() * 2, .06, -24.4 + R() * .6, 2 + R() * .8, R, false, 2, 1);
  for (let z = -18; z < 20; z += 6) tree(b, 46.4 + R() * .5, .06, z, 2 + R() * .8, R, false, 2, 1);
  for (const p of [MPX(1120, 160), MPX(1120, 330), MPX(1175, 60), MPX(1100, 470)]) palm(b, p[0], .06, p[1], 6.5 + R() * 2, R);
  /* ---- context outside the plot: farmland to the west (master plan), forest east of the internal road ---- */
  const RCX = typeof REAL_CTX !== 'undefined' && REAL_CTX;   // the real surroundings come from context.js; the made-up ones below are skipped
  if (!RCX) { const fc = ['#7E8C3C', '#828F3F', '#79883A', '#86903F', '#7C8B3C'];   // fields: close tones (a strong patchwork read as a chessboard from the air)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const x0 = -134 + i * 19, z0 = -96 + j * 30; if (x0 + 18 > -58) continue;
      if (SITE.onRoad(x0 + 9, z0 + 14, 8)) continue; b.box(x0, .02, z0, x0 + 18, .09, z0 + 28, fc[(i * 3 + j) % fc.length], MAT.LAWN); } }
  if (!RCX) { const fc = ['#828F3E', '#7D8B3B', '#86913F'];   // open land north of the plot (outside the boundary)
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const x0 = -128 + i * 36, z0 = -96 + j * 34; b.box(x0, .02, z0, x0 + 34, .09, z0 + 32, fc[(i + j) % 3], MAT.LAWN); }
    for (let i = 0; i < 40; i++) tree(b, -130 + R() * 196, .05, -96 + R() * 66, 2.4 + R() * 1.6, R, false, R() < .5 ? 2 : 1, R() < .3 ? 2 : 0); }
  if (!RCX) for (let i = 0; i < 70; i++) { const x = 64 + R() * 26, z = -100 + R() * 150; if (SITE.onRoad(x, z, 3)) continue; { const q = R(), sp = q < .45 ? 2 : q < .8 ? 0 : 1; photoTree(b, x, .05, z, (sp === 2 ? 9.5 : 11) * (.85 + R() * .35), sp, R, treeTint(R)); } }

  /* ================= PODIUM: ground-floor retail along Lullanagar Road, amenity deck (items 20–31) ================= */
  const PY = 9.65, POD = [MPX(415, 478), MPX(1085, 478), MPX(1110, 540), MPX(495, 812), MPX(443, 714)];   // [3]→[4]: the face beside driveway A, 28° off north as the master plan draws it
  b.prism(POD, 0, PY - .4, '#2A2622', MAT.PLAIN, 0, 0);
  b.prism(POD, PY - .4, PY, FIN_A, MAT.PLAIN, 0, 2); b.prism(POD, PY - .05, PY, '#CFC8BB', MAT.PAVER, 0, 1);
  // retail promenade along the road: shop fronts (F bronze columns, glazing), canopy, H bronze jali band
  { const p0 = POD[2], p1 = POD[3], { L, ry } = dir(p0, p1), n = Math.round(L / 7.3), w = L / n;
    at(p0, ry, () => {   // local +x along the frontage, local −z towards the road
      for (let i = 0; i < n; i++) { const x = i * w;
        const last = i === n - 1, xe = last ? x + w - 2.75 : x + w - .35;   // the last bay stops short of the corner: finned glazed bay and white pier there (cover, page 23)
        b.box(x + .35, 0, -.55, xe, 4.6, -.05, '#D8C2A0', MAT.SHOP, 2 + i);
        b.box(x - .35, 0, -1.1, x + .35, 5.5, .2, FIN_F, MAT.METAL, .45);
        b.box(x + w / 2 - 1.7, 4.75, -1.0, x + w / 2 + 1.7, 5.3, -.88, '#FFFFFF', MAT.LED, .55);
        if (i % 3 === 1) { b.box(x + .5, 5.85, -.3, x + w - .5, 9.0, -.12, '#D8C2A0', MAT.SHOP, 9 + i);   // glazed bay between the jali bays (brochure: games room and lounge behind glass)
          for (const xx of [x + .5, x + w / 2 - .04, x + w - .58]) b.box(xx, 5.85, -.14, xx + .08, 9.0, -.05, '#3A3A39', MAT.METAL, .5); b.box(x + .5, 7.9, -.14, x + w - .5, 7.97, -.05, '#3A3A39', MAT.METAL, .5); }
        else if (last) { b.box(x + .5, 5.85, -.3, x + w - 3.4, 9.0, -.05, FIN_F, MAT.JAALI, .34);   // first storey at the corner: jali, then a glazed bay in the white frame
          b.box(x + w - 3.1, 5.95, -.3, x + w - .45, 8.9, -.12, '#D8C2A0', MAT.SHOP, 33); for (const xx of [x + w - 3.1, x + w - .53]) b.box(xx, 5.95, -.14, xx + .08, 8.9, -.05, '#3A3A39', MAT.METAL, .5); }
        else b.box(x + .5, 5.85, -.3, x + w - .5, 9.0, -.05, FIN_F, MAT.JAALI, .34); }
      { // corner beside the main gate: white pier, a narrow glazed bay behind three white fins (security cabin, master plan 14)
        b.box(L - .5, 0, -.6, L, 5.4, 0, FIN_A); b.box(L - 2.75, 0, -.6, L - 2.5, 5.4, 0, FIN_A);
        b.box(L - 2.5, .1, -.4, L - .5, 4.9, -.2, '#D8C2A0', MAT.SHOP, 31);
        for (const y of [1.25, 2.55, 3.85]) b.box(L - 2.6, y, -.95, L - .4, y + .16, -.2, FIN_A);
        b.box(L - 2.5, 0, -.5, L - .5, .45, -.2, '#8C5A36', MAT.WOOD, 0);
        // feature waterbody (master plan 13): a grey stone slab standing before the first shop, its broad face to the road, a dark water panel in it and the basin at its foot
        const t0 = L - 4.75, t1 = L - 2.85, ST = '#6B6D70';
        b.box(t0, 0, -2.35, t1, 3.9, -1.95, ST, MAT.PLAIN, 0);
        b.box(t1 - 1.0, .45, -2.38, t1 - .12, 2.75, -2.35, '#1E2B36', MAT.LED, .06);
        for (const xx of [t1 - .82, t1 - .56, t1 - .3]) b.box(xx, 1.5, -2.62, xx + .05, 1.56, -2.35, '#C9CED2', MAT.METAL, .4);
        b.box(t0 - .1, 0, -3.55, t1 + .35, .42, -2.35, ST, MAT.PLAIN, 0); b.box(t0 + .05, .38, -3.42, t1 + .2, .41, -2.45, '#4E8FA6', MAT.LED, .16); }
      b.box(-.4, 5.4, -3.6, L + .4, 5.78, -.2, FIN_A); b.box(-.2, 5.38, -3.4, L + .2, 5.4, -.4, '#E8E2D6', MAT.SOFFIT); b.box(-.4, 5.4, -3.62, L + .4, 5.5, -3.58, '#FFFFFF', MAT.LED, .9);
      // street trees in planters; none before the corner bay, where the totem and water feature stand
      for (let x = 3; x < L - 9; x += 7.3) { b.box(x - .7, .06, -5.6, x + .7, .45, -4.2, '#BFB8AA'); tree(b, x, .45, -4.9, 1.6 + R() * .5, R, false, 2, 1); }
      for (let x = 1.8; x < L; x += 2.6) b.rbox(x, PY, -.6, x + 2.2, PY + .55, -.05, .06, '#E8E2D6', MAT.PLAIN);   // planters on the deck edge
      for (let x = 1.8; x < L; x += 2.6) shrub(b, x + 1.1, PY + .5, -.32, .45 + R() * .15, R, R() < .5 ? '#C8336E' : null); }); }
  // the other podium faces: vertical garden panels between white bands (brochure aerial), jali at the west end
  for (const [i, j, kind] of [[0, 1, 'green'], [1, 2, 'green'], [3, 4, 'side'], [4, 0, 'green']]) { const p = POD[i], q = POD[j], { L, ry } = dir(p, q);
    if (kind === 'side') { at(p, ry, () => {   // the face beside the main gate (brochure cover and page 23): local +x runs back from the corner, −z faces the driveway
      b.box(0, 0, -.14, L, PY - .4, 0, FIN_A);                                                                  // white wall
      b.box(-.2, 5.4, -.9, L, 5.78, 0, FIN_A); b.box(0, 5.4, -.92, L, 5.5, -.88, '#FFFFFF', MAT.LED, .9);       // the canopy band turns the corner
      b.box(.6, .3, -.34, 3.0, 5.2, -.14, XC.hedge, MAT.LEAF);                                                   // creeper wall at the corner (cover)
      b.box(.5, 5.95, -.3, 5.6, 8.9, -.12, '#D8C2A0', MAT.SHOP, 32);                                             // first storey: glazing behind white mullions at the corner, jali beyond
      for (let x = .5; x < 5.7; x += .85) b.box(x, 5.9, -.42, x + .1, 8.95, -.1, FIN_A);
      for (let x = 6.1; x < L - 1.2; x += 3.6) b.box(x, 5.95, -.25, Math.min(x + 3.1, L - .4), 8.9, -.05, FIN_F, MAT.JAALI, .34);
      b.box(3.6, 0, -1.3, L - .4, .85, -.2, XC.hedge, MAT.LEAF); });                                             // planted strip along its foot
      continue; }
    at(p, ry, () => { for (let x = .4; x < L - 1; x += 4.2) {
      if (kind === 'green') { b.box(x, 1.2, -.25, x + 3.4, PY - 1.2, 0, '#3E6B2A', MAT.LEAF); b.box(x - .4, 0, -.3, x, PY - .4, .05, FIN_A); }
      else b.box(x, .3, -.05, x + 3.8, PY - .6, .2, FIN_J, MAT.JAALI, .38); } }); }
  // deck lawns and planting: 28 party lawn, 31 scented sanctuary, 20 senior citizens' deck, 29 multipurpose deck, 27 seating pods, 30 changing rooms
  b.prism([MPX(420, 482), MPX(560, 482), MPX(560, 560), MPX(505, 640), MPX(420, 640)], PY, PY + .12, XC.lawn, MAT.LAWN, 0, 1);
  b.prism([MPX(882, 482), MPX(1000, 482), MPX(1000, 548), MPX(882, 548)], PY, PY + .12, XC.lawn, MAT.LAWN, 0, 1);
  for (let i = 0; i < 14; i++) { const p = MPX(890 + R() * 105, 490 + R() * 52); shrub(b, p[0], PY + .12, p[1], .5 + R() * .35, R, ['#C8336E', '#F2EEE8', '#E07A2E', null][i % 4]); }
  { const p = MPX(517, 497); b.cyl(p[0], PY + .12, p[1], 3.6, PY + .3, '#A4774F', MAT.WOOD, 1, 32);
    for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2; b.at(p[0] + Math.cos(an) * 2.8, PY + .3, p[1] + Math.sin(an) * 2.8, -an, () => b.rbox(-.3, 0, -.25, .3, .42, .25, .05, '#E8E2D6', MAT.FABRIC)); } }
  for (const pp of [[530, 565], [610, 520]]) { const p = MPX(...pp); b.cyl(p[0], PY + .12, p[1], 1.3, PY + .5, '#E6DFD2', MAT.FABRIC, 0, 20); b.cyl(p[0], PY + .5, p[1], .06, PY + 2.6, XC.metal, MAT.METAL, .5, 6);
    b.cyl(p[0], PY + 2.5, p[1], 1.8, PY + 2.75, '#EFE9DC', MAT.FABRIC, 0, 16, .1); }
  { const p = MPX(487, 742); b.box(p[0] - 4, PY, p[1] - 3, p[0] + 4, PY + .16, p[1] + 3, '#A4774F', MAT.WOOD, 0);
    for (const [dx, dz] of [[-3.8, -2.8], [3.8, -2.8], [-3.8, 2.8], [3.8, 2.8]]) b.box(p[0] + dx - .15, PY, p[1] + dz - .15, p[0] + dx + .15, PY + 3, p[1] + dz + .15, XC.wood, MAT.WOOD, 2);
    for (let x = -4; x < 4; x += .55) b.box(p[0] + x, PY + 3, p[1] - 3.1, p[0] + x + .12, PY + 3.15, p[1] + 3.1, XC.wood, MAT.WOOD, 1);
    for (const dz of [-1.5, 1.5]) b.rbox(p[0] - 1.2, PY + .16, p[1] + dz - .3, p[0] + 1.2, PY + .6, p[1] + dz + .3, .04, '#8A6A4A', MAT.WOOD); }
  { const p = MPX(845, 545); b.box(p[0] - 4, PY, p[1] - 3.5, p[0] + 4, PY + 3.4, p[1] + 3.5, FIN_A); b.box(p[0] - 3.9, PY + .4, p[1] + 3.5, p[0] + 3.9, PY + 3, p[1] + 3.56, FIN_J, MAT.JAALI, .38);
    b.box(p[0] - 4.2, PY + 3.4, p[1] - 3.7, p[0] + 4.2, PY + 3.6, p[1] + 3.7, '#D9D4C9'); }
  for (const pp of [[430, 500], [430, 620], [1070, 490], [560, 470], [700, 470]]) { const p = MPX(...pp); palm(b, p[0], PY, p[1], 5 + R() * 1.5, R); }

  /* ---- pool + floating gym clubhouse, turned 29.7° with Lullanagar Road (SketchUp model; master-plan items 21–26) ---- */
  b.at(-4.3, 0, 36.8, .518, () => {
    b.box(-21, PY, -8.2, 15, PY + .14, 8.2, '#A4774F', MAT.WOOD, 0);   // 26 timber pool deck
    const pool = (x0, z0, x1, z1, dep) => { const cw = .4, cc = '#F2EFE8';
      b.box(x0 - cw, PY + .14, z0 - cw, x1 + cw, PY + .3, z0, cc, MAT.MARBLE, .5); b.box(x0 - cw, PY + .14, z1, x1 + cw, PY + .3, z1 + cw, cc, MAT.MARBLE, .5);
      b.box(x0 - cw, PY + .14, z0, x0, PY + .3, z1, cc, MAT.MARBLE, .5); b.box(x1, PY + .14, z0, x1 + cw, PY + .3, z1, cc, MAT.MARBLE, .5);
      b.box(x0, PY + .14, z0, x1, PY + .16, z1, '#7FC8D6', MAT.POOLFLOOR, dep);
      b.quad([[x0, PY + .27, z0], [x1, PY + .27, z0], [x1, PY + .27, z1], [x0, PY + .27, z1]], [0, 1, 0], '#2A8FA8', MAT.POOLWATER, 0); };
    pool(-17.5, -3.8, 5.5, 2.0, 1.4); pool(-16, 2.8, -10, 6, .6); pool(6.6, -4.2, 10.8, -.2, .9);   // 22/24 pool, 25 kids' pool, 23 jacuzzi
    b.box(-17.9, PY + .3, 2.0, 5.9, PY + 1.25, 2.06, '#9AD4E2', MAT.RAIL);
    for (let i = 0; i < 8; i++) b.at(-15 + i * 2.6, PY + .14, -6.4, 0, () => { b.rbox(-.36, .2, 0, .36, .3, 1.9, .03, '#F4F1EA', MAT.FABRIC); b.box(-.32, 0, .1, .32, .2, 1.8, '#4A3B2E', MAT.WOOD, 1); });
    for (const x of [-12, -2, 8]) { b.cyl(x, PY + .14, -7.4, .05, PY + 2.5, XC.metal, MAT.METAL, .5, 6); b.cyl(x, PY + 2.3, -7.4, 1.6, PY + 2.6, '#F2EEE6', MAT.FABRIC, 0, 14, .06); }
    // the floating gym (DWG third floor RL 113.45 → roof RL 118.15): J jali skin, glass towards the pool, turf roof, round columns standing in the water
    const x0 = -20.2, x1 = 20.2, z0 = -5.8, z1 = 5.8, y0 = 14.15, y1 = 18.85;
    const pj = .8, ft = .55;   // the bold white frame of the brochure: floor and roof slabs and the end fins stand 0.8 m proud of the screens
    b.box(x0 - ft, y0, z0 - .3, x1 + ft, y0 + .6, z1 + pj, FIN_A); b.box(x0 - .2, y0 - .02, z0 - .1, x1 + .2, y0, z1 + pj - .12, '#ECE8E0', MAT.SOFFIT);
    b.box(x0 - ft, y0 + .6, z0 - .3, x0, y1, z1 + pj, FIN_A); b.box(x1, y0 + .6, z0 - .3, x1 + ft, y1, z1 + pj, FIN_A);
    b.box(x0, y1 - .06, z1 + pj - .16, x1, y1 - .01, z1 + pj - .08, '#FFF3D6', MAT.LED, 1.1); b.box(x0 + .4, y0 - .05, z1 + pj - .6, x1 - .4, y0 - .02, z1 + pj - .48, '#FFF1DE', MAT.LED, 1.3);
    for (const zz of [-3, 0, 3]) b.box(x0 + 1, y0 - .05, zz, x1 - 1, y0 - .02, zz + .08, '#FFF1DE', MAT.LED, 1.3);
    b.box(x0 + .5, y0 + .6, z0 + .5, x1 - .5, y1, z1 - .6, '#D7C7A9', MAT.SHOP, 5);
    { const n = 10, mw = (x1 - x0) / n, pat = 'JJGJJGJJGJ';   // road face: pairs of jali screens with glazed bays between them
      for (let i = 0; i < n; i++) { const xa = x0 + i * mw, xb = xa + mw;
        if (pat[i] === 'J') b.box(xa + .08, y0 + .6, z1 - .3, xb - .08, y1, z1, FIN_J, MAT.JAALI, .38);
        else { for (const xx of [xa + .08, xb - .26]) b.box(xx, y0 + .6, z1 - .5, xx + .18, y1, z1 + .02, '#94683F', MAT.WOOD, 1);   // timber-lined reveal
          b.box((xa + xb) / 2 - .04, y0 + .6, z1 - .56, (xa + xb) / 2 + .04, y1, z1 - .48, '#3A3A39', MAT.METAL, .5); b.box(xa + .26, y0 + 2.9, z1 - .56, xb - .26, y0 + 2.97, z1 - .48, '#3A3A39', MAT.METAL, .5); }
        if (i) b.box(xa - .08, y0 + .6, z1 - .34, xa + .08, y1, z1 + .1, FIN_A); } }
    for (const xx of [x0, x1 - .3]) { b.box(xx, y0 + .6, z0, xx + .3, y1, z1, FIN_J, MAT.JAALI, .38); b.box(xx - .06, y0 + .6, -.09, xx + .36, y1, .09, FIN_A); }
    b.box(x0 + .3, y0 + .6, z0, x1 - .3, y1, z0 + .3, XC.glass, MAT.GLASS, 11);
    b.box(x0 - ft, y1, z0 - .3, x1 + ft, y1 + .55, z1 + pj, FIN_A); b.box(x0, y1 + .55, z0, x1, y1 + .62, z1, '#4F8F35', MAT.LAWN);
    for (let x = x0 + 3; x < x1 - 1; x += 6.2) b.box(x, y1 + .62, z0 + .6, x + .12, y1 + .63, z1 - .6, '#F4F4F2');
    b.sign([[-4.5, y1 + .64, z1 - 1.2], [4.5, y1 + .64, z1 - 1.2], [4.5, y1 + .64, z0 + 1.2], [-4.5, y1 + .64, z0 + 1.2]], [0, 1, 0], '#F4F4F2', ATLAS.emblem, 0);
    b.box(x0 - ft, y1 + .5, z1 + pj, x1 + ft, y1 + .56, z1 + pj + .04, '#FFFFFF', MAT.LED, 1.2);
    for (const x of [-12.5, -1.5, 9]) { b.cyl(x, PY + .14, -1, .95, y0, '#F2EFEA', MAT.MARBLE, .9, 28); b.cyl(x, PY + .14, -1, 1.08, PY + .3, '#BFE8F2', MAT.LED, 1.1, 28); b.cyl(x, y0 - .3, -1, 1.12, y0, '#FFF1DE', MAT.LED, 1, 28); }   // I: statuario columns
  });

  /* ================= WEST AMENITY STRIP (master-plan items 1–19) ================= */
  const G = .07, lawnP = pts => b.prism(pts.map(p => MPX(...p)), .02, .11, XC.lawn, MAT.LAWN, 0, 1);
  lawnP([[185, 60], [335, 60], [335, 840], [185, 840]]);
  // paths (2, 3, 6, 8, 10): light pavers threading the strip
  for (const [p, q] of [[[300, 60], [300, 520]], [[300, 520], [330, 640]], [[200, 620], [330, 640]], [[200, 640], [200, 820]], [[230, 812], [330, 812]]]) {
    const A = MPX(...p), B = MPX(...q), { L, ry } = dir(A, B); at(A, ry, () => b.box(0, .06, -1.1, L, .14, 1.1, '#D8D2C6', MAT.PAVER)); }
  // 19 two timber kiosks
  for (const px of [212, 262]) { const p = MPX(px, 33); b.box(p[0] - 1.6, G, p[1] - 1.6, p[0] + 1.6, 2.6, p[1] + 1.6, '#8B6A4A', MAT.WOOD, 1);
    b.prism([[p[0] - 2, p[1] - 2], [p[0] + 2, p[1] - 2], [p[0] + 2, p[1] + 2], [p[0] - 2, p[1] + 2]], 2.6, 2.8, '#5C3B28', MAT.WOOD, 0);
    b.ell(p[0], 2.8, p[1], 2.1, 1.1, 2.1, '#6B4630', MAT.WOOD, 0); }
  // 18 multipurpose court: blue acrylic, white lines, hoops at both ends, chain-link fence
  { const A = MPX(192, 97), B = MPX(264, 253), cx = (A[0] + B[0]) / 2, cz = (A[1] + B[1]) / 2;
    b.box(A[0], G, A[1], B[0], G + .05, B[1], '#2F7A4A', MAT.PLAIN, .2); b.box(A[0] + .8, G + .05, A[1] + .8, B[0] - .8, G + .07, B[1] - .8, XC.court, MAT.PLAIN, .2);
    for (const z of [A[1] + .8, B[1] - .8, cz]) b.box(A[0] + .8, G + .07, z - .04, B[0] - .8, G + .075, z + .04, '#F2F2F0');
    for (const x of [A[0] + .8, B[0] - .8]) b.box(x - .04, G + .07, A[1] + .8, x + .04, G + .075, B[1] - .8, '#F2F2F0');
    b.cyl(cx, G + .07, cz, 1.8, G + .074, '#F2F2F0', MAT.PLAIN, 0, 24); b.cyl(cx, G + .074, cz, 1.7, G + .078, XC.court, MAT.PLAIN, 0, 24);
    for (const [z, d] of [[A[1] + .5, 1], [B[1] - .5, -1]]) { b.box(cx - .08, G, z - .08, cx + .08, 3.4, z + .08, '#2E3133', MAT.METAL, .5);
      b.box(cx - .9, 2.9, z + d * .1, cx + .9, 3.95, z + d * .16, '#F4F4F2'); b.cyl(cx, 3.05, z + d * .5, .23, 3.08, '#D9592A', MAT.METAL, .4, 12); }
    for (const [x0, z0, x1, z1] of [[A[0], A[1], B[0], A[1]], [A[0], B[1], B[0], B[1]], [A[0], A[1], A[0], B[1]], [B[0], A[1], B[0], B[1]]]) {
      b.box(Math.min(x0, x1) - .02, G, Math.min(z0, z1) - .02, Math.max(x0, x1) + .02, 3.6, Math.max(z0, z1) + .02, '#5E6A5A', MAT.SCREEN, .5); } }
  // 7 pergola with seating
  { const p = MPX(225, 271); for (const [dx, dz] of [[-2, -.9], [2, -.9], [-2, .9], [2, .9]]) b.box(p[0] + dx - .1, G, p[1] + dz - .1, p[0] + dx + .1, 2.7, p[1] + dz + .1, XC.wood, MAT.WOOD, 2);
    for (let x = -2.2; x < 2.2; x += .45) b.box(p[0] + x, 2.7, p[1] - 1.1, p[0] + x + .1, 2.82, p[1] + 1.1, XC.wood, MAT.WOOD, 1);
    b.rbox(p[0] - 1.6, G, p[1] - .3, p[0] + 1.6, .5, p[1] + .3, .04, '#8A6A4A', MAT.WOOD); }
  // 17 toddlers' play and 16 kids' play: red rubber loops round planted islands, play towers, slides, swings, see-saws
  const track = (cx, cz, rx, rz, w) => { const N = 40; for (let i = 0; i < N; i++) { const a0 = i / N * 6.283, a1 = (i + 1) / N * 6.283;
    const p = (an, r) => [cx + Math.cos(an) * rx * r, cz + Math.sin(an) * rz * r];
    b.prism([p(a0, 1), p(a1, 1), p(a1, 1 - w), p(a0, 1 - w)], G, G + .06, '#B5432E', MAT.PLAIN, .1, 1); } };
  { const p = MPX(230, 335); track(p[0], p[1], 3.6, 4.4, .35); b.prism([[p[0] - 2, p[1] - 2.6], [p[0] + 2, p[1] - 2.6], [p[0] + 2, p[1] + 2.6], [p[0] - 2, p[1] + 2.6]], G, G + .1, XC.lawn, MAT.LAWN, 0, 1);
    shrub(b, p[0], G + .1, p[1], 1.1, R, '#C8336E'); }
  { const p = MPX(240, 435); track(p[0], p[1], 4.6, 5.4, .3);
    b.box(p[0] - 1, G, p[1] - 1, p[0] + 1, 2.2, p[1] + 1, '#E3B23C', MAT.PLAIN, .2); b.box(p[0] - 1.2, 2.2, p[1] - 1.2, p[0] + 1.2, 2.35, p[1] + 1.2, '#C8442F');
    b.prism([[p[0] - 1.25, p[1] - 1.25], [p[0] + 1.25, p[1] - 1.25], [p[0] + 1.25, p[1] + 1.25], [p[0] - 1.25, p[1] + 1.25]], 2.35, 2.45, '#C8442F', MAT.PLAIN, 0, 1);
    b.ell(p[0], 2.45, p[1], 1.3, .9, 1.3, '#2E6DB4', MAT.PLAIN, .2);
    b.push(Builder.RX(.62, p[0], 1.2, p[1] + 2.2)); b.box(-.45, -.04, -1.6, .45, .04, 1.6, '#2E9E5B', MAT.PLAIN, .3); b.pop();
    for (const dx of [-1.6, 1.6]) b.box(p[0] + 2.8 + dx - .06, G, p[1] - .06, p[0] + 2.8 + dx + .06, 2.3, p[1] + .06, '#2E6DB4', MAT.METAL, .4);
    b.box(p[0] + 1.1, 2.25, p[1] - .06, p[0] + 4.5, 2.35, p[1] + .06, '#2E6DB4', MAT.METAL, .4);
    for (const dx of [-.7, .7]) b.box(p[0] + 2.8 + dx - .3, .55, p[1] - .12, p[0] + 2.8 + dx + .3, .6, p[1] + .12, '#C8442F');
    b.box(p[0] - 3.4, .35, p[1] - 2.6, p[0] - 1.6, .45, p[1] - 2.4, '#E3B23C'); b.cyl(p[0] - 2.5, G, p[1] - 2.5, .12, .35, '#2E3133', MAT.METAL, .4, 8);
    shrub(b, p[0] - 3, G, p[1] + 3, 1, R, '#9B5BC8'); tree(b, p[0] + 3.4, G, p[1] - 4, 2.4, R, false, 2, 2); }
  // 15 / 1 / 13 seating nodes
  for (const pp of [[285, 470], [300, 115], [300, 300], [320, 520], [320, 690]]) { const p = MPX(...pp); b.rbox(p[0] - .8, G, p[1] - .3, p[0] + .8, .48, p[1] + .3, .04, '#8A6A4A', MAT.WOOD); }
  // 11 / 12 pavilion (indoor games / party hall): turf roof, timber pergola and the timber ramp up to it (brochure aerial)
  { const A = MPX(197, 542), B = MPX(303, 610);
    b.box(A[0], G, A[1], B[0], 3.6, B[1], FIN_A); b.box(A[0] + .4, .4, B[1], B[0] - .4, 3.2, B[1] + .06, XC.glass, MAT.GLASS, 9);
    b.box(A[0] - .2, 3.6, A[1] - .2, B[0] + .2, 3.85, B[1] + .2, '#D9D4C9'); b.box(A[0], 3.85, A[1], B[0], 3.95, B[1], '#4F8F35', MAT.LAWN);
    const px = (A[0] + B[0]) / 2; for (let x = A[0]; x < px; x += .5) b.box(x, 5.4, A[1] + .3, x + .12, 5.55, B[1] - .3, XC.wood, MAT.WOOD, 1);
    for (const [x, z] of [[A[0] + .2, A[1] + .3], [px, A[1] + .3], [A[0] + .2, B[1] - .3], [px, B[1] - .3]]) b.box(x - .12, 3.95, z - .12, x + .12, 5.4, z + .12, XC.wood, MAT.WOOD, 2);
    const r0 = MPX(305, 600), r1 = MPX(335, 700), { L, ry } = dir(r0, r1);
    at(r0, ry, () => { for (let x = 0; x < L; x += .3) b.box(x, G + (L - x) / L * 3.5, -1.1, x + .26, G + (L - x) / L * 3.5 + .08, 1.1, '#A4774F', MAT.WOOD, 0);
      for (const z of [-1.15, 1.1]) b.box(0, G, z, L, G + 1.1, z + .05, '#9AD4E2', MAT.RAIL); }); }
  // 4 lawn and 5 timber deck (zig-zag) with flowering shrubs, palms
  lawnP([[215, 650], [300, 650], [330, 700], [330, 790], [215, 790]]);
  for (const [p, q] of [[[250, 735], [300, 765]], [[300, 765], [270, 800]], [[270, 800], [330, 812]]]) { const A = MPX(...p), B = MPX(...q), { L, ry } = dir(A, B);
    at(A, ry, () => b.box(0, .11, -.9, L, .3, .9, '#A4774F', MAT.WOOD, 0)); }
  for (let i = 0; i < 18; i++) { const p = MPX(205 + R() * 125, 640 + R() * 180); shrub(b, p[0], .11, p[1], .5 + R() * .4, R, ['#C8336E', '#F2EEE8', '#E07A2E', null, '#9B5BC8'][i % 5]); }
  for (const pp of [[205, 520], [325, 560], [220, 625], [320, 640]]) { const p = MPX(...pp); palm(b, p[0], G, p[1], 6 + R() * 2, R); }
  for (let i = 0; i < 26; i++) { const p = MPX(186 + R() * 150, 60 + R() * 780); if ((p[1] > -16.4 && p[1] < 0 && p[0] < -47.8) || (p[1] > 28.5 && p[1] < 36.6)) continue; grass(b, p[0] - .6, p[1] - .6, p[0] + .6, p[1] + .6, .11, 6, R); }

  /* ---- vehicles on Lullanagar Road and the internal road ---- */
  if (!RCX) at(P, a, () => { for (let i = 0; i < 18; i++) { const lane = RCX ? 0 : i % 2, x = RCX ? -80 + i * 22 + R() * 8 : -280 + R() * 560; car(b, x, ft + (lane ? 17.5 : 6.5), lane ? Math.PI : 0, R); } });
  for (let i = 0; i < 4; i++) car(b, 52.6 + (i % 2) * 6, (RCX ? -38 : -80) + R() * (RCX ? 46 : 90), i % 2 ? Math.PI / 2 : -Math.PI / 2, R);
}
/* a parked or moving car: rounded body, glass cabin, wheels (local +x forward) */
function car(b, x, z, ry, R) { if (typeof vehicle === 'function') { vehicle(b, vxPick(R, false), x, .07, z, ry, R); return; } const cc = ['#20304F', '#E8E8EA', '#9FA3A8', '#2B2B2E', '#7A1F22', '#C9CDD2', '#30445E'][Math.floor(R() * 7)], suv = R() < .35, hb = suv ? .98 : .84, hr = suv ? 1.62 : 1.4;
  b.at(x, .07, z, ry, () => {   // sedan / SUV: body, glasshouse, roof, wheels on their axles, lamps
    b.rbox(-2.2, .26, -.88, 2.2, hb, .88, .16, cc, MAT.METAL, .7); b.rbox(suv ? -1.75 : -1.25, hb - .06, -.8, suv ? 1.05 : .95, hr - .04, .8, .2, '#10161D', MAT.METAL, .95);
    b.rbox(suv ? -1.6 : -1.05, hr - .09, -.74, suv ? .85 : .7, hr, .74, .04, cc, MAT.METAL, .7);
    for (const wx of [-1.42, 1.42]) for (const wz of [-.8, .8]) { b.push(Builder.RX(Math.PI / 2, wx, .32, wz)); b.cyl(0, -.11, 0, .32, .11, '#141414', MAT.PLAIN, 0, 14); b.cyl(0, -.118, 0, .17, .118, '#A9ADB2', MAT.METAL, .4, 10); b.pop(); }
    for (const sz of [-.62, .62]) { b.box(2.17, .56, sz - .16, 2.215, .68, sz + .16, '#FFF4D6', MAT.LED, 1.2); b.box(-2.215, .6, sz - .16, -2.17, .7, sz + .16, '#FF2A1A', MAT.LED, .7); } }); }
