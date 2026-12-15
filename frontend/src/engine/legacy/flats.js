/* ======================= plan-exact flats =======================
   Every residence is built as a whole flat from its brochure unit plan (walls, rooms, openings, finishes and furniture as
   drawn; dimensions calibrated to the labelled room sizes). Tour stops are cameras inside the same flat. */
const LVH = 3.2;                       // floor-to-floor height
const WALLP = .004;   // walls: warm mineral limewash (soft trowelled mottling) instead of flat emulsion
const FIN = {                          // floor finishes as rendered on the plans (brochure specification)
  marble: { c: IC.statuario, m: MAT.MARBLE, p: .55 },
  wood: { c: '#9C7049', m: MAT.HERRING, p: 0 },               // honey oak herringbone (reference bedroom)
  matt: { c: '#E2D5C2', m: MAT.MARBLE, p: 2.6 },              // toilets: large-format crema marble-look tile, honed (matt) finish
  deck: { c: '#8E6C4D', m: MAT.WOOD, p: 0 },
  util: { c: '#B9A88F', m: MAT.TILE, p: .7 },
  refuge: { c: '#C4C1BA', m: MAT.PLAIN, p: 0 } };
const RT = {                           // room type → ceiling height, ceiling style, wall finish
  living: { H: CH, cove: true }, dining: { H: CH, cove: true }, bed: { H: CH, cove: true }, mbed: { H: CH, cove: true }, ht: { H: CH, cove: true }, family: { H: CH, cove: true },
  lobby: { H: CH }, pass: { H: CH }, kitchen: { H: CH }, puja: { H: CH }, sroom: { H: CH }, store: { H: CH }, walkin: { H: CH }, util: { H: 2.7 },
  toilet: { H: 2.55, tiled: true }, deck: { H: 3.0, deck: true }, refuge: { H: LVH - .15, plain: true }, landing: { H: CH }, duct: { none: true } };

/* local fixtures: origin at the wall face (or centre where noted), front = local +z; placed with b.at(x, y, z, ry) */
const FX = {
  bedSet(b, L, pal, x, z, ry, w, l) { b.at(x, 0, z, ry, () => { F.bed(b, 0, 0, 0, w, l, pal); for (const s of [-1, 1]) F.tlamp(b, s * (w / 2 + .37), .53, .25, L); }); },
  wardrobe(b, pal, x0, z0, x1, z1, front) { // front: 'n'|'s'|'e'|'w' = side facing the room
    const c = mixc(pal.wood, '#E8E0D2', .5), H = CH - .02; b.box(x0, 0, z0, x1, H, z1, c, MAT.WOOD, 2);
    const along = front === 'n' || front === 's', a0 = along ? x0 : z0, a1 = along ? x1 : z1, n = Math.max(2, Math.round((a1 - a0) / .55));
    const fz = front === 'n' ? z0 : front === 's' ? z1 : 0, fx = front === 'w' ? x0 : front === 'e' ? x1 : 0, sg = (front === 'n' || front === 'w') ? -1 : 1;
    for (let i = 1; i < n; i++) { const t = a0 + i * (a1 - a0) / n;
      if (along) b.box(t - .003, .05, fz, t + .003, H - .06, fz + sg * .006, '#2A2725'); else b.box(fx, .05, t - .003, fx + sg * .006, H - .06, t + .003, '#2A2725');
      if (i % 2) { if (along) b.box(t - .015, .9, fz, t + .015, 1.9, fz + sg * .03, pal.metal, MAT.METAL, .2); else b.box(fx, .9, t - .015, fx + sg * .03, 1.9, t + .015, pal.metal, MAT.METAL, .2); } } },
  tvUnit(b, pal, x, z, ry, w) { b.at(x, 0, z, ry, () => { b.rbox(-w / 2, .3, 0, w / 2, .62, .45, .015, pal.wood, MAT.WOOD, 2);
    b.box(-w / 2 + .05, .3, .445, w / 2 - .05, .31, .452, pal.metal, MAT.METAL, .2); const tw = Math.min(1.6, w * .7), th = tw * .5625;
    b.box(-tw / 2, 1.05, 0, tw / 2, 1.05 + th, .035, '#000000', MAT.SCREEN, 0); F.vase(b, w / 2 - .25, .62, .22, '#E8E2D6', .28); }); },
  desk(b, pal, L, x, z, ry, w) { b.at(x, 0, z, ry, () => { b.rbox(-w / 2, .72, 0, w / 2, .76, .55, .01, pal.wood, MAT.WOOD, 2);
    for (const s of [-1, 1]) b.box(s * (w / 2 - .04) - .02, 0, .04, s * (w / 2 - .04) + .02, .72, .51, pal.metal, MAT.METAL, .25);
    b.cat('upholstery', () => F.chair(b, 0, .85, 0, mixc(pal.sofa, pal.acc, .3), pal.wood)); F.books(b, -w / 2 + .3, .76, .25, .3); b.ell(w / 2 - .25, .9, .2, .07, .14, .07, '#F4E6CC', MAT.SHADE, 1); L.push({ p: [w / 2 - .25, 1.0, .2], c: [1, .86, .72], k: .25, night: true, t: 1 }); }); },
  counter(b, pal, x0, z0, x1, z1, front, uppers) { // kitchen run: base units, quartz top, splash, wall units with LED (front = side facing the room)
    const cab = pal.cab, top = REF.quartz; b.rbox(x0, .1, z0, x1, .86, z1, .006, cab, MAT.PLAIN, .15); b.box(x0 + .02, 0, z0 + .02, x1 - .02, .1, z1 - .02, '#1A1A1A');
    b.rbox(x0 - .01, .86, z0 - .01, x1 + .01, .9, z1 + .01, .004, top, MAT.MARBLE, 3.2);
    const along = front === 'n' || front === 's', a0 = along ? x0 : z0, a1 = along ? x1 : z1, n = Math.max(1, Math.round((a1 - a0) / .6));
    const fz = front === 'n' ? z0 : front === 's' ? z1 : 0, fx = front === 'w' ? x0 : front === 'e' ? x1 : 0, sg = (front === 'n' || front === 'w') ? -1 : 1;
    for (let i = 1; i < n; i++) { const t = a0 + i * (a1 - a0) / n; if (along) b.box(t - .003, .12, fz, t + .003, .84, fz + sg * .002, '#1B1A19'); else b.box(fx, .12, t - .003, fx + sg * .002, .84, t + .003, '#1B1A19'); }
    if (along) b.box(x0, .82, fz, x1, .84, fz + sg * .004, pal.metal, MAT.METAL, .2); else b.box(fx, .82, z0, fx + sg * .004, .84, z1, pal.metal, MAT.METAL, .2);
    if (!uppers || PLANCUT) return;
    // back wall is opposite the front; wall units hang 0.36 deep from it towards the room
    const up = pal.cab, d = .36;
    if (along) { const zb = front === 'n' ? z1 : z0, zf = zb + sg * d, zs = zb + sg * .015;
      b.box(x0, .9, Math.min(zb, zs), x1, 1.55, Math.max(zb, zs), REF.quartz, MAT.MARBLE, 3.2);
      b.rbox(x0, 1.55, Math.min(zb, zf), x1, 2.3, Math.max(zb, zf), .006, up, MAT.PLAIN, .15); b.box(x0, 1.53, Math.min(zb, zf), x1, 1.55, Math.max(zb, zf), '#FFE8CF', MAT.LED, 1.6);
      ALIGHTS.push({ q: [[x0, 1.528, Math.min(zb, zf)], [x1, 1.528, Math.min(zb, zf)], [x1, 1.528, Math.max(zb, zf)], [x0, 1.528, Math.max(zb, zf)]], n: [0, -1, 0], k: .9 }); }
    else { const xb = front === 'w' ? x1 : x0, xf = xb + sg * d, xs = xb + sg * .015;
      b.box(Math.min(xb, xs), .9, z0, Math.max(xb, xs), 1.55, z1, REF.quartz, MAT.MARBLE, 3.2);
      b.rbox(Math.min(xb, xf), 1.55, z0, Math.max(xb, xf), 2.3, z1, .006, up, MAT.PLAIN, .15); b.box(Math.min(xb, xf), 1.53, z0, Math.max(xb, xf), 1.55, z1, '#FFE8CF', MAT.LED, 1.6);
      ALIGHTS.push({ q: [[Math.min(xb, xf), 1.528, z0], [Math.max(xb, xf), 1.528, z0], [Math.max(xb, xf), 1.528, z1], [Math.min(xb, xf), 1.528, z1]], n: [0, -1, 0], k: .9 }); } },
  bed(b, L, pal, x, z, ry, w, l, ns, bench) { // headboard against the wall at (x, z); ns = nightstand centre offset as drawn
    const ox = x + Math.sin(ry) * .14, oz = z + Math.cos(ry) * .14;
    atw(b, L, ox, 0, oz, ry, () => { const sd = Math.round(Math.abs(x * 13 + z * 29)) + 3;
      b.pillow(-w / 2 - .06, .02, 0, w / 2 + .06, .34, l, .03, '#8A8178', MAT.FABRIC, 0, { puff: .005, side: .006, wr: .0015, seed: sd, n: 3 });   // upholstered base (warm grey)
      b.pillow(-w / 2, .3, .03, w / 2, .58, l - .02, .07, '#F6F3EE', MAT.FABRIC, 0, { puff: .012, side: .008, wr: .002, seed: sd + 1, n: 3 });
      b.cloth(-w / 2 - .005, w / 2 + .005, .62, l - .005, .625, .27, .05, '#F3F0EA', MAT.FABRIC, 0, { seed: sd + 2, wr: .02 });   // white duvet
      b.pillow(-w / 2 - .012, .575, .54, w / 2 + .012, .668, .74, .04, '#F8F5EF', MAT.FABRIC, 0, { ax: 1, puff: .014, side: .02, wr: .003, seed: sd + 3 });
      b.cloth(-w / 2 - .035, w / 2 + .035, l - .7, l - .14, .664, .22, .035, pal.throw, MAT.FABRIC, 0, { foot: false, seed: sd + 4, wr: .009 });   // knitted ochre throw
      for (const s of [-1, 1]) {
        b.push(Builder.compose(Builder.T(s * w * .235, .71, .24), Builder.compose(Builder.RZ(s * .05), Builder.RX(-.5))));
        b.inst('bp1:' + w, () => b.pillow(-w * .2, -.06, -.19, w * .2, .06, .19, .06, '#FBF9F4', MAT.FABRIC, 0, { puff: .045, side: .012, wr: .006, seed: b.useInst ? sd + 5 : sd + 5 + (s > 0 ? 1 : 0) }), 'bedding'); b.pop();
        b.push(Builder.compose(Builder.T(s * w * .2, .73, .44), Builder.compose(Builder.RZ(-s * .06), Builder.RX(-1.15))));
        b.inst('bp2:' + w + ':' + pal.throw, () => b.pillow(-w * .13, -.055, -.17, w * .13, .055, .17, .055, pal.throw, MAT.VELVET, 0, { puff: .04, side: .01, wr: .004, seed: b.useInst ? sd + 8 : sd + 8 + (s > 0 ? 1 : 0) }), 'bedding'); b.pop(); }
      b.push(Builder.compose(Builder.T(0, .7, .6), Builder.RX(-1.25))); b.pillow(-.17, -.05, -.11, .17, .05, .11, .045, mixc(pal.acc, '#FFFFFF', .2), MAT.VELVET, 0, { puff: .035, side: .008, wr: .003, seed: sd + 11 }); b.pop();
      // headboard (reference): fluted walnut panel across the bed, linen panels behind the nightstands, walnut surround
      const hw = Math.max(w / 2 + .3, ns + .3), fw = w / 2 + .06;
      b.box(-hw - .04, 0, -.14, hw + .04, 1.5, -.1, pal.wood, MAT.WOOD, 2);
      b.box(-fw, .04, -.1, fw, 1.44, -.045, '#5A3D29', MAT.FLUTED, 0);
      for (const s of [-1, 1]) { const a = s < 0 ? -hw + .03 : fw + .03, c2 = s < 0 ? -fw - .03 : hw - .03;
        if (c2 - a > .12) b.pillow(a, .56, -.1, c2, 1.44, -.035, .02, pal.head, MAT.FABRIC, 0, { ax: 2, puff: .008, side: .004, wr: .0015, seed: sd + 20 + (s > 0 ? 1 : 0), n: 3 }); }
      const nw = Math.min(.5, Math.max(.36, (ns - w / 2 - .06) * 2));
      for (const s of [-1, 1]) { const c = s * ns; b.rbox(c - nw / 2, 0, .02, c + nw / 2, .5, .46, .012, pal.wood, MAT.WOOD, 2); b.rbox(c - nw / 2, .5, .02, c + nw / 2, .53, .46, .006, pal.wood, MAT.WOOD, 2);
        b.box(c - nw / 2 + .02, .245, .459, c + nw / 2 - .02, .25, .462, '#1E1814'); b.box(c - .07, .33, .461, c + .07, .342, .48, pal.metal, MAT.METAL, .2); F.tlamp(b, c, .53, .24, L); }
      if (bench) b.pillow(-w / 2 + .1, .02, l + .05, w / 2 - .1, .46, l + .45, .04, '#9A9086', MAT.FABRIC, 0, { puff: .012, side: .008, wr: .002, seed: sd + 12, n: 3 }); }); },
  dining(b, L, pal, cx, cz, len, alongX, n, coff, H, ends, pitch, wd) { // table with n chairs a side (and optional end chairs), placed as drawn
    const hw = alongX ? len / 2 : (wd || 1.02) / 2, hd = alongX ? (wd || 1.02) / 2 : len / 2;
    b.rbox(cx - hw, .74, cz - hd, cx + hw, .78, cz + hd, .008, IC.statuario, MAT.MARBLE, 1.5);   // thin statuario top (reference dining)
    const bz = '#4A3D33', ty = hd < hw ? hd : hw;   // dark bronze A-frame legs and a top stretcher
    for (const s of [-1, 1]) { const off = s * ((alongX ? hw : hd) - .42);
      for (const t of [-1, 1]) { const sp = Math.min(.3, ty - .12), th = Math.atan2(sp, .74), Ln = Math.hypot(sp, .74) / 2;
        if (alongX) { b.push(Builder.compose(Builder.T(cx + off, .37, cz + t * sp / 2), Builder.RX(-t * th))); b.box(-.022, -Ln, -.018, .022, Ln, .018, bz, MAT.METAL, .45); b.pop(); }
        else { b.push(Builder.compose(Builder.T(cx + t * sp / 2, .37, cz + off), Builder.RZ(t * th))); b.box(-.018, -Ln, -.022, .018, Ln, .022, bz, MAT.METAL, .45); b.pop(); } } }
    { const e = (alongX ? hw : hd) - .42; if (alongX) b.box(cx - e, .7, cz - .025, cx + e, .74, cz + .025, bz, MAT.METAL, .45); else b.box(cx - .025, .7, cz - e, cx + .025, .74, cz + e, bz, MAT.METAL, .45); }
    const cc = pal.chair || mixc(pal.sofa, pal.acc, .25);
    const pt = pitch || len / n;
    b.cat('upholstery', () => {
      for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * pt;
        if (alongX) { F.chair(b, cx + t, cz - coff, Math.PI, cc, pal.wood); F.chair(b, cx + t, cz + coff, 0, cc, pal.wood); }
        else { F.chair(b, cx - coff, cz + t, -Math.PI / 2, cc, pal.wood); F.chair(b, cx + coff, cz + t, Math.PI / 2, cc, pal.wood); } }
      if (ends) { if (alongX) { F.chair(b, cx - ends, cz, -Math.PI / 2, cc, pal.wood); F.chair(b, cx + ends, cz, Math.PI / 2, cc, pal.wood); }
        else { F.chair(b, cx, cz - ends, Math.PI, cc, pal.wood); F.chair(b, cx, cz + ends, 0, cc, pal.wood); } }
    });
    if (!PLANCUT) F.pendant(b, cx, cz, H, len * .7, alongX, pal, L);
    F.vase(b, cx, .78, cz, '#E8E2D6', .3); b.cat('plants', () => bouquet(b, cx, 1.06, cz, RNG(Math.round(cx * 31 + cz * 7) + 3))); },
  media(b, pal, wall, a0, a1, tv, face, tw) { // long low media console along a wall with the screen where drawn
    const d = .32, sg = (face === 'e' || face === 's') ? 1 : -1, xw = face === 'e' || face === 'w';
    const R = (u0, u1, y0, y1, d0, d1, c, m, p) => { const w0 = wall + sg * d0, w1 = wall + sg * d1; if (xw) b.rbox(Math.min(w0, w1), y0, u0, Math.max(w0, w1), y1, u1, .012, c, m, p); else b.rbox(u0, y0, Math.min(w0, w1), u1, y1, Math.max(w0, w1), .012, c, m, p); };
    const Bx = (u0, u1, y0, y1, d0, d1, c, m, p) => { const w0 = wall + sg * d0, w1 = wall + sg * d1; if (xw) b.box(Math.min(w0, w1), y0, u0, Math.max(w0, w1), y1, u1, c, m, p); else b.box(u0, y0, Math.min(w0, w1), u1, y1, Math.max(w0, w1), c, m, p); };
    R(a0, a1, .22, .52, 0, d, pal.wood, MAT.WOOD, 2); Bx(a0 + .03, a1 - .03, .18, .22, .02, d - .04, '#FFE8CF', MAT.LED, .5);
    const w = tw || 1.65, h = w * .5625; Bx(tv - w / 2, tv + w / 2, 1.0, 1.0 + h, 0, .035, '#000000', MAT.SCREEN, 0);
    if (xw) { F.vase(b, wall + sg * d * .5, .52, a0 + .35, '#E8E2D6', .3); F.books(b, wall + sg * d * .5, .52, a1 - .45, .3); } else { F.vase(b, a0 + .35, .52, wall + sg * d * .5, '#E8E2D6', .3); F.books(b, a1 - .45, .52, wall + sg * d * .5, .3); } },
  roundChair(b, pal, x, z, r, ry) { b.at(x, 0, z, ry, () => { // round lounge chair (bowl seat on a ring base), opening towards local +z
    b.cyl(0, 0, 0, r * .55, .05, pal.metal, MAT.METAL, .25, 28); b.cyl(0, .05, 0, .03, .25, pal.metal, MAT.METAL, .25, 10);
    b.pillow(-r * .78, .25, -r * .78, r * .78, .45, r * .78, r * .3, '#E9E3D7', MAT.FABRIC, 0, { puff: .03, side: .02, sag: .02, wr: .003, seed: 11 });
    b.push(Builder.RX(.35, 0, .42, -r * .55)); b.pillow(-r * .75, 0, -.1, r * .75, .55, .1, .1, '#E9E3D7', MAT.FABRIC, 0, { ax: 2, puff: .04, side: .02, wr: .004, seed: 12 }); b.pop();
    b.push(Builder.compose(Builder.T(0, .6, -r * .25), Builder.RX(-.3))); b.pillow(-.2, -.15, -.06, .2, .15, .06, .05, pal.acc, MAT.VELVET, 0, { ax: 2, puff: .04, side: .01, wr: .004, seed: 13 }); b.pop(); }); },
  stable(b, pal, x, z, w, d) { b.rbox(x - w / 2, .42, z - d / 2, x + w / 2, .46, z + d / 2, .01, '#EDE8E0', MAT.MARBLE, 1.4);
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(x + a * (w / 2 - .04) - .015, 0, z + c * (d / 2 - .04) - .015, x + a * (w / 2 - .04) + .015, .42, z + c * (d / 2 - .04) + .015, pal.metal, MAT.METAL, .25); },
  single(b, pal, x, z, ry, w, l) { // plain single bed, head against the wall at (x, z)
    b.at(x, 0, z, ry, () => { const sd = Math.round(Math.abs(x * 7 + z * 3)) + 5;
      b.rbox(-w / 2, 0, 0, w / 2, .3, l, .02, pal.wood, MAT.WOOD, 2); b.rbox(-w / 2 - .02, 0, -.06, w / 2 + .02, .85, 0, .02, pal.wood, MAT.WOOD, 2);
      b.pillow(-w / 2 + .01, .3, .01, w / 2 - .01, .52, l - .01, .05, '#F6F3EE', MAT.FABRIC, 0, { puff: .01, side: .008, wr: .002, seed: sd });
      b.cloth(-w / 2 + .005, w / 2 - .005, .45, l - .01, .525, .2, .04, '#E9E3D7', MAT.FABRIC, 0, { seed: sd + 1, wr: .015 });
      b.pillow(-w / 2 + .08, .5, .05, w / 2 - .08, .62, .4, .05, '#FBF9F4', MAT.FABRIC, 0, { puff: .04, side: .01, wr: .005, seed: sd + 2 }); }); },
  nest(b, pal, x0, z0, r0, x1, z1, r1) { b.cyl(x0, 0, z0, r0 * .5, .4, pal.metal, MAT.METAL, .25, 24, r0 * .3); b.cyl(x0, .4, z0, r0, .44, '#ECE7DF', MAT.MARBLE, 1.4, 36);
    b.cyl(x1, 0, z1, r1 * .45, .3, pal.metal, MAT.METAL, .25, 24, r1 * .3); b.cyl(x1, .3, z1, r1, .34, pal.wood, MAT.WOOD, 2, 36); F.vase(b, x0, .44, z0, '#2F3A2B', .22); },
  sink(b, pal, x, z, ry) { b.at(x, 0, z, ry, () => { b.box(-.4, .86, .1, .4, .905, .48, '#7E8184', MAT.METAL, .4); b.cyl(0, .9, .07, .022, 1.25, pal.metal, MAT.METAL, .15, 10); b.rbox(-.02, 1.22, .07, .02, 1.26, .29, .015, pal.metal, MAT.METAL, .15); }); },
  hob(b, x, z, ry, hood) { b.at(x, 0, z, ry, () => { b.rbox(-.38, .9, .05, .38, .906, .57, .004, '#0B0B0D', MAT.SCREEN, 0);
    for (const [a, c] of [[-.18, .19], [.18, .19], [-.18, .43], [.18, .43]]) b.cyl(a, .906, c, .09, .909, '#3A3A3D', MAT.METAL, .5, 18);
    if (hood) { b.box(-.45, 1.6, 0, .45, 1.66, .5, '#BFC2C4', MAT.METAL, .45); b.box(-.4, 1.598, .05, .4, 1.602, .45, '#6E7173', MAT.METAL, .6);
      b.push(Builder.compose(Builder.T(0, 1.66, .5), Builder.RX(-.95))); b.box(-.45, 0, -.012, .45, .34, .004, '#0C0C0E', MAT.SCREEN, 0); b.pop();
      b.box(-.15, 1.66, 0, .15, CH, .26, '#BFC2C4', MAT.METAL, .45); } }); },
  fridge(b, pal, x, z, ry) { b.at(x, 0, z, ry, () => { b.rbox(-.42, 0, 0, .42, 1.95, .7, .015, '#BFC2C4', MAT.METAL, .4); b.box(-.003, .2, .7, .003, 1.9, .704, '#5A5C5E');
    for (const s of [-1, 1]) b.box(s * .06 - .012, .9, .7, s * .06 + .012, 1.6, .74, pal.metal, MAT.METAL, .2); }); },
  washer(b, x, z, ry) { b.at(x, 0, z, ry, () => { b.rbox(-.3, 0, 0, .3, .85, .58, .02, '#F2F2F0', MAT.PLAIN, .5); b.ring(circXZ(0, 0, .2, 28).map(([a, c]) => [a, c]), circXZ(0, 0, .15, 28), .58, .6, '#B8BABC', MAT.METAL, .3);
    b.push(Builder.RX(Math.PI / 2, 0, .42, .58)); b.cyl(0, 0, 0, .16, .012, '#3A4552', MAT.WIN, 0, 24); b.pop(); b.box(-.25, .74, .58, .1, .8, .585, '#2A2A2C', MAT.SCREEN, .6); }); },
  wc(b, pal, x, z, ry) { b.at(x, 0, z, ry, () => { b.rbox(-.3, 0, 0, .3, 1.15, .14, .004, REF.crema, MAT.MARBLE, 2.2);
    b.lathe(0, .2, .4, [[0, 0], [.1, .004], [.17, .05], [.21, .14], [.225, .26], [.22, .3], [.2, .315], [.17, .31], [.15, .26], [.1, .18], [0, .16]], '#FBFBF8', MAT.CERAMIC, 0, 32, .78, 1.15);
    b.rbox(-.155, .2, .14, .155, .45, .4, .05, '#FBFBF8', MAT.CERAMIC);
    b.lathe(0, .515, .4, [[0, 0], [.2, 0], [.218, .006], [.22, .02], [.205, .028], [0, .028]], '#FBFBF8', MAT.CERAMIC, 0, 32, .8, 1.16);
    b.rbox(-.125, .93, .13, .125, 1.09, .146, .006, '#2A2725', MAT.METAL, .55); b.box(-.11, .945, .146, -.005, 1.075, .149, '#1E1C1B', MAT.METAL, .5); b.box(.005, .945, .146, .11, 1.075, .149, '#1E1C1B', MAT.METAL, .5); }); },
  vanity(b, pal, L, x, z, ry, w, mirror) { b.at(x, 0, z, ry, () => { const brass = pal.metal;
    b.box(-w / 2 - .15, 0, 0, w / 2 + .15, 2.45, .02, REF.crema, MAT.MARBLE, 2.2);
    b.rbox(-w / 2, .4, .02, w / 2, .82, .52, .015, pal.wood, MAT.WOOD, 2); b.rbox(-w / 2 - .02, .82, .02, w / 2 + .02, .86, .55, .004, REF.quartz, MAT.MARBLE, 3.2);
    b.box(-w / 2 + .02, .38, .4, w / 2 - .02, .39, .5, '#FFE8CF', MAT.LED, .9);
    const nb = w > 1.3 ? 2 : 1; for (let i = 0; i < nb; i++) { const xx = nb === 2 ? (i ? .35 : -.35) : 0; basin(b, xx, .86, .31, true); mixer(b, xx, .86, .085, 0, 1, brass); }
    b.box(-w / 2 + .02, 1.0, .02, w / 2 - .02, 1.95, .05, '#FFE8CF', MAT.LED, 1.5); b.box(-w / 2 + .06, 1.03, .05, w / 2 - .06, 1.92, .065, '#111', MAT.MIRROR); }); },
  shower(b, pal, x0, z0, x1, z1, glass) { // glass: list of sides with glass screens ('n','s','e','w')
    b.box(x0, 0, z0, x1, .015, z1, '#5F5A54', MAT.TILE, .3); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, brass = pal.metal;
    for (const s of glass || []) { if (s === 'n') b.box(x0, .015, z0 - .005, x1, 2.05, z0 + .005, IC.glass, MAT.WIN); if (s === 's') b.box(x0, .015, z1 - .005, x1, 2.05, z1 + .005, IC.glass, MAT.WIN);
      if (s === 'w') b.box(x0 - .005, .015, z0, x0 + .005, 2.05, z1, IC.glass, MAT.WIN); if (s === 'e') b.box(x1 - .005, .015, z0, x1 + .005, 2.05, z1, IC.glass, MAT.WIN); }
    b.cyl(cx, 2.2, cz, .15, 2.23, brass, MAT.METAL, .15, 18); b.box(cx - .01, 2.22, cz - .01, cx + .01, 2.4, cz + .01, brass, MAT.METAL, .15); },
  tub(b, pal, cx, cz, l, w, alongX) { b.push([alongX ? l / 2 : w / 2, 0, 0, 0, 1, 0, 0, 0, alongX ? w / 2 : l / 2, cx, 0, cz]);
    b.cyl(0, 0, 0, 1, .56, '#FBFBF8', MAT.CERAMIC, 1, 40, 1.06, false); b.cyl(0, 0, 0, 1, .02, '#FBFBF8', MAT.CERAMIC, 1, 40);
    const circ = (rr, n = 32) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI * 2) * rr, Math.sin(i / n * Math.PI * 2) * rr]).slice(0, n).reverse();
    b.ring(circ(1.06), circ(.9), .54, .58, '#FBFBF8', MAT.CERAMIC, 1); b.cyl(0, .12, 0, .9, .56, '#F7F6F2', MAT.CERAMIC, 1, 40, .92, false); b.cyl(0, .1, 0, .9, .12, '#F7F6F2', MAT.CERAMIC, 1, 40); b.pop(); },
  sofaSet(b, L, pal, x, z, ry, w) { b.at(x, 0, z, ry, () => F.sofa(b, 0, 0, 0, ry * 0, w, pal.sofa, pal.acc)); },
  puja(b, pal, L, x, z, ry, w) { b.at(x, 0, z, ry, () => { b.rbox(-w / 2, 0, 0, w / 2, .75, .45, .015, pal.wood, MAT.WOOD, 2); b.box(-w / 2, .75, 0, w / 2, .78, .48, '#EDE8E0', MAT.MARBLE, 1.2);
    b.box(-w / 2 + .1, .95, .0, w / 2 - .1, 2.3, .03, '#E8C79A', MAT.ONYX, .6); b.box(-w / 2 + .08, .93, .0, w / 2 - .08, .95, .04, pal.metal, MAT.METAL, .2);
    b.ell(0, .86, .25, .06, .08, .06, '#C9A55C', MAT.METAL, .15); L.push({ p: [0, 1.3, .35], c: [1, .82, .6], k: .25, night: true, t: 1 }); }); },
  ottoman(b, pal, x, z, s) { b.pillow(x - s / 2, .02, z - s / 2, x + s / 2, .44, z + s / 2, .06, mixc(pal.sofa, pal.acc, .35), MAT.VELVET, 0, { puff: .02, side: .012, wr: .003, seed: 7 }); },
  lounger(b, pal, x, z, ry) { b.at(x, 0, z, ry, () => { b.rbox(-.32, .25, 0, .32, .35, 1.9, .03, pal.wood, MAT.WOOD, 0); b.pillow(-.3, .35, .55, .3, .45, 1.88, .04, '#EDE7DC', MAT.FABRIC, 0, { puff: .015, side: .01, wr: .002, seed: 3 });
    b.push(Builder.RX(-.6, 0, .35, .55)); b.pillow(-.3, 0, -.6, .3, .1, 0, .04, '#EDE7DC', MAT.FABRIC, 0, { puff: .015, side: .01, wr: .002, seed: 4 }); b.pop(); }); }
};

function rsub(r, h) { // rectangle r minus rectangle h -> up to four rectangles (axis-aligned)
  const [x0, z0, x1, z1] = r, [a0, c0, a1, c1] = h;
  if (a0 >= x1 || a1 <= x0 || c0 >= z1 || c1 <= z0) return [r];
  const out = [], e = 1e-4;
  if (c0 > z0 + e) out.push([x0, z0, x1, c0]); if (c1 < z1 - e) out.push([x0, c1, x1, z1]);
  const zz0 = Math.max(z0, c0), zz1 = Math.min(z1, c1);
  if (a0 > x0 + e) out.push([x0, zz0, a0, zz1]); if (a1 < x1 - e) out.push([a1, zz0, x1, zz1]);
  return out;
}

function _saveReg() { return { SPOTS, WINS, COVES, ALIGHTS, FLOORALB, MIRROR, MIRRORS }; }
function _restReg(s) { SPOTS = s.SPOTS; WINS = s.WINS; COVES = s.COVES; ALIGHTS = s.ALIGHTS; FLOORALB = s.FLOORALB; MIRROR = s.MIRROR; MIRRORS = s.MIRRORS; }

/* one storey of a flat at height y0; returns room bookkeeping for lights and stops */
function buildLevel(b, L, spec, u, pal, R, y0, opt) {
  const cut = opt.cut, top = cut || (CH + .42), rooms = spec.rooms, info = {};
  b.cat('walls', () => {
  // floors: rooms with their finish; passages/landings fill the remaining interior
  for (const [k, r] of Object.entries(rooms)) { const t = RT[r.type] || RT.pass; if (t.none) continue;
    const f = FIN[r.fin] || FIN.marble, dy = r.type === 'deck' ? -.08 : 0;
    b.box(r.r[0], -.12 + dy, r.r[1], r.r[2], dy, r.r[3], f.c, f.m, f.p);
    info[k] = { r: r.r, type: r.type, H: t.H, y0 }; }
  for (const p of spec.fill || []) b.box(p[0], -.125, p[1], p[2], -.005, p[3], FIN.marble.c, FIN.marble.m, FIN.marble.p);
  // sub-floor (plans/floorbase.py): door thresholds and the hairline strips between a room's finish and its walls, in the finish of the room beside them
  for (const p of spec.base || []) { const f = FIN[p[4]] || FIN.marble, g = .015; b.box(p[0] - g, -.12 + p[5], p[1] - g, p[2] + g, p[5] - .0015, p[3] + g, f.c, f.m, f.p); }   // lapped 15 mm under the finishes and walls beside it
  // walls (openings cut out), with lintels / sills filled per opening
  let W = spec.walls.map(w => w.slice(0, 4));
  for (const o of spec.ops) { const h = o.r; W = W.flatMap(w => rsub(w, [h[0] - 1e-3, h[1] - 1e-3, h[2] + 1e-3, h[3] + 1e-3])); }
  for (const q of planSeals(spec)) W.push(q);
  for (const w of W) if (w[2] - w[0] > .005 && w[3] - w[1] > .005) b.box(w[0], 0, w[1], w[2], top, w[3], IC.wall, MAT.PLAIN, WALLP);
  for (const o of spec.ops) opening(b, o, top, pal, spec);
  // tiled toilets: full-height lining inside the room (openings left clear)
  for (const [k, r] of Object.entries(rooms)) if ((RT[r.type] || {}).tiled) lining(b, r.r, spec.ops, Math.min(top, RT.toilet.H), pal);
  // kitchens: limewash finish on the wall faces only (sides open to the dining stay open)
  for (const [k, r] of Object.entries(rooms)) if (r.type === 'kitchen') wallFinish(b, r.r, W, Math.min(top, CH), REF.kitchenWall, MAT.PLAIN, .005);
  // ceilings and light registration (skipped in the cut-away plan view)
  if (!cut) {
    const VD = spec.voids || [], cutV = rr => VD.reduce((ps, v) => ps.flatMap(p => rsub(p, v)), [rr]).filter(p => p[2] - p[0] > .02 && p[3] - p[1] > .02);
    for (const [k, r] of Object.entries(rooms)) { const t = RT[r.type] || RT.pass; if (t.none) continue;
      const s0 = SPOTS.length, c0 = COVES.length, ps = cutV(r.r), whole = ps.length === 1 && Math.abs((ps[0][2] - ps[0][0]) * (ps[0][3] - ps[0][1]) - (r.r[2] - r.r[0]) * (r.r[3] - r.r[1])) < 1e-4;
      if (whole) flatCeiling(b, r.r, t, r.type, y0);
      else for (const p of ps) { b.box(p[0], t.H, p[1], p[2], t.H + .1, p[3], IC.ceil); spotGrid(p, t.H); }   // part of a double-height space
      info[k].spots = [s0, SPOTS.length]; info[k].spotIdx = Array.from({ length: SPOTS.length - s0 }, (_, i) => s0 + i); info[k].coves = [c0, COVES.length]; }
    for (const p of spec.fill || []) for (const q of cutV(p)) b.box(q[0], CH, q[1], q[2], CH + .1, q[3], IC.ceil);
    for (const v of spec.vceil || []) { const [x0, z0, x1, z1, h] = v, s0 = SPOTS.length; b.box(x0, h, z0, x1, h + .14, z1, IC.ceil, 0, 0, 0); spotGrid(v, h);   // ceiling of a double-height space
      // each high fitting belongs to the room it hangs over (so a double-height living keeps its own downlights)
      for (let i = s0; i < SPOTS.length; i++) { const q = SPOTS[i]; let best = null, bd = 1e9;
        for (const [k, r] of Object.entries(rooms)) { if (!info[k]) continue; const dx = Math.max(r.r[0] - q[0], 0, q[0] - r.r[2]), dz = Math.max(r.r[1] - q[2], 0, q[2] - r.r[3]), d = dx + dz; if (d < bd) { bd = d; best = k; } }
        if (best) info[best].spotIdx.push(i); } }
  }
  for (const v of spec.rails || []) { b.box(v[0], -.08, v[1], v[2], 1.02, v[3], IC.glass, MAT.RAIL); b.rbox(v[0] - .01, 1.0, v[1] - .01, v[2] + .01, 1.05, v[3] + .01, .01, pal.metal, MAT.METAL, .2); }
  });
  return info;
}

async function buildLevelAsync(b, L, spec, u, pal, R, y0, opt, reg, sliceState, yieldFn, abortFn) {
  const cut = opt.cut, top = cut || (CH + .42), rooms = spec.rooms, info = {};
  const maybeYield = async () => {
    if (!yieldFn) return false;
    if (performance.now() - sliceState.t0 < 1.5) return false;
    const saved = _saveReg();
    await yieldFn();
    _restReg(saved);
    sliceState.t0 = performance.now();
    return !!(abortFn && abortFn());
  };
  const prevCat = b._cat; b._cat = 'walls';
  try {
    for (const [k, r] of Object.entries(rooms)) { const t = RT[r.type] || RT.pass; if (t.none) continue;
      const f = FIN[r.fin] || FIN.marble, dy = r.type === 'deck' ? -.08 : 0;
      b.box(r.r[0], -.12 + dy, r.r[1], r.r[2], dy, r.r[3], f.c, f.m, f.p);
      info[k] = { r: r.r, type: r.type, H: t.H, y0 }; }
    for (const p of spec.fill || []) b.box(p[0], -.125, p[1], p[2], -.005, p[3], FIN.marble.c, FIN.marble.m, FIN.marble.p);
    for (const p of spec.base || []) { const f = FIN[p[4]] || FIN.marble, g = .015; b.box(p[0] - g, -.12 + p[5], p[1] - g, p[2] + g, p[5] - .0015, p[3] + g, f.c, f.m, f.p); }
    let W = spec.walls.map(w => w.slice(0, 4));
    for (const o of spec.ops) { const h = o.r; W = W.flatMap(w => rsub(w, [h[0] - 1e-3, h[1] - 1e-3, h[2] + 1e-3, h[3] + 1e-3])); }
    for (const q of planSeals(spec)) W.push(q);
    for (const w of W) if (w[2] - w[0] > .005 && w[3] - w[1] > .005) b.box(w[0], 0, w[1], w[2], top, w[3], IC.wall, MAT.PLAIN, WALLP);
    if (await maybeYield()) return null;
    for (let i = 0; i < spec.ops.length; i++) {
      b._cat = 'walls';
      opening(b, spec.ops[i], top, pal, spec);
      if ((i & 3) === 3 && await maybeYield()) return null;
    }
    b._cat = 'walls';
    for (const [k, r] of Object.entries(rooms)) if ((RT[r.type] || {}).tiled) lining(b, r.r, spec.ops, Math.min(top, RT.toilet.H), pal);
    for (const [k, r] of Object.entries(rooms)) if (r.type === 'kitchen') wallFinish(b, r.r, W, Math.min(top, CH), REF.kitchenWall, MAT.PLAIN, .005);
    if (await maybeYield()) return null;
    if (!cut) {
      const VD = spec.voids || [], cutV = rr => VD.reduce((ps, v) => ps.flatMap(p => rsub(p, v)), [rr]).filter(p => p[2] - p[0] > .02 && p[3] - p[1] > .02);
      for (const [k, r] of Object.entries(rooms)) { const t = RT[r.type] || RT.pass; if (t.none) continue;
        const s0 = SPOTS.length, c0 = COVES.length, ps = cutV(r.r), whole = ps.length === 1 && Math.abs((ps[0][2] - ps[0][0]) * (ps[0][3] - ps[0][1]) - (r.r[2] - r.r[0]) * (r.r[3] - r.r[1])) < 1e-4;
        if (whole) flatCeiling(b, r.r, t, r.type, y0);
        else for (const p of ps) { b.box(p[0], t.H, p[1], p[2], t.H + .1, p[3], IC.ceil); spotGrid(p, t.H); }
        info[k].spots = [s0, SPOTS.length]; info[k].spotIdx = Array.from({ length: SPOTS.length - s0 }, (_, i) => s0 + i); info[k].coves = [c0, COVES.length]; }
      for (const p of spec.fill || []) for (const q of cutV(p)) b.box(q[0], CH, q[1], q[2], CH + .1, q[3], IC.ceil);
      for (const v of spec.vceil || []) { const [x0, z0, x1, z1, h] = v, s0 = SPOTS.length; b.box(x0, h, z0, x1, h + .14, z1, IC.ceil, 0, 0, 0); spotGrid(v, h);
        for (let i = s0; i < SPOTS.length; i++) { const q = SPOTS[i]; let best = null, bd = 1e9;
          for (const [k, r] of Object.entries(rooms)) { if (!info[k]) continue; const dx = Math.max(r.r[0] - q[0], 0, q[0] - r.r[2]), dz = Math.max(r.r[1] - q[2], 0, q[2] - r.r[3]), d = dx + dz; if (d < bd) { bd = d; best = k; } }
          if (best) info[best].spotIdx.push(i); } }
    }
    for (const v of spec.rails || []) { b.box(v[0], -.08, v[1], v[2], 1.02, v[3], IC.glass, MAT.RAIL); b.rbox(v[0] - .01, 1.0, v[1] - .01, v[2] + .01, 1.05, v[3] + .01, .01, pal.metal, MAT.METAL, .2); }
  } finally { b._cat = prevCat; }
  return info;
}

function spotGrid(r, h) { // downlights on a ~1.6 m grid inside a rectangle
  const nx = Math.max(1, Math.round((r[2] - r[0]) / 1.6)), nz = Math.max(1, Math.round((r[3] - r[1]) / 1.6));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) SPOTS.push([r[0] + (i + .5) * (r[2] - r[0]) / nx, h - .01, r[1] + (j + .5) * (r[3] - r[1]) / nz]); }
function flatCeiling(b, r, t, type, y0) {
  const o = { x0: r[0], z0: r[1], x1: r[2], z1: r[3], cove: !!t.cove };
  if (t.deck) { b.box(r[0], t.H, r[1], r[2], t.H + .12, r[3], '#A8764D', MAT.SOFFIT); return; }
  if (t.plain) { b.box(r[0], t.H, r[1], r[2], t.H + .1, r[3], '#D9D6D0'); return; }
  ceiling(b, o, t.H);
  if (t.H < CH) b.box(r[0] - .04, t.H + .1, r[1] - .04, r[2] + .04, CH + .42, r[3] + .04, IC.ceil, 0, 0, 2);   // service void above a lower ceiling
}

function wallFinish(b, r, W, H, c, m, p) { // a finish layer on the room-facing faces of the wall rectangles bounding room r
  const t = .006, e = .04, [x0, z0, x1, z1] = r;
  for (const w of W) {
    const ox = [Math.max(w[0], x0), Math.min(w[2], x1)], oz = [Math.max(w[1], z0), Math.min(w[3], z1)];
    if (ox[1] - ox[0] > .02) { if (Math.abs(w[3] - z0) < e) b.box(ox[0], 0, z0, ox[1], H, z0 + t, c, m, p); if (Math.abs(w[1] - z1) < e) b.box(ox[0], 0, z1 - t, ox[1], H, z1, c, m, p); }
    if (oz[1] - oz[0] > .02) { if (Math.abs(w[2] - x0) < e) b.box(x0, 0, oz[0], x0 + t, H, oz[1], c, m, p); if (Math.abs(w[0] - x1) < e) b.box(x1 - t, 0, oz[0], x1, H, oz[1], c, m, p); } } }
function lining(b, r, ops, H, pal) {
  const c = REF.crema, t = .012, [x0, z0, x1, z1] = r;
  const sides = [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1]];
  for (let s of sides) { let parts = [s];
    for (const o of ops) { const h = o.r, g = .03; parts = parts.flatMap(p => rsub(p, [h[0] - g, h[1] - g, h[2] + g, h[3] + g])); }
    for (const p of parts) if (p[2] - p[0] > .02 || p[3] - p[1] > .02) b.box(p[0], 0, p[1], p[2], H, p[3], c, MAT.MARBLE, 2.6); }   // honed, like the floor: no mirror hot-spots from the downlights
}

/* The drawings leave a frame's width (one or two drawing units, 26–53 mm) between an opening and the wall beside it, and do not draw
   the corner where two windows meet at right angles. Built as drawn, those are slits and holes one can see through (the utility
   window, the ends of the sliders). Each is closed with wall: a jamb beside the opening, a post at the corner. */
function planSeals(spec) {
  if (spec._seals) return spec._seals; const S = [], W = spec.walls, O = spec.ops, EPS = .004, MAXG = .16, ends = [];
  O.forEach((o, i) => { const [x0, z0, x1, z1] = o.r, ax = (x1 - x0) >= (z1 - z0), c0 = ax ? z0 : x0, c1 = ax ? z1 : x1;
    for (const hi of [0, 1]) { const e = hi ? (ax ? x1 : z1) : (ax ? x0 : z0); let g = Infinity;
      const probe = r => { const b0 = ax ? r[0] : r[1], b1 = ax ? r[2] : r[3], d0 = ax ? r[1] : r[0], d1 = ax ? r[3] : r[2];
        if (Math.min(c1, d1) - Math.max(c0, d0) < Math.min(.03, (c1 - c0) * .3)) return;   // not in this opening's wall band
        const d = hi ? b0 - e : e - b1; if (d >= -EPS) g = Math.min(g, Math.max(d, 0)); else if ((hi ? b1 - e : e - b0) > EPS) g = 0; };
      W.forEach(probe); O.forEach((p, j) => { if (j !== i) probe(p.r); });
      if (g > EPS && g <= MAXG) S.push(ax ? (hi ? [e, c0, e + g, c1] : [e - g, c0, e, c1]) : (hi ? [c0, e, c1, e + g] : [c0, e - g, c1, e]));
      else if (g > MAXG && (o.t === 'win' || o.t === 'glass' || o.t === 'slide')) ends.push({ ax, hi, e, c0, c1 }); } });
  for (const A of ends) if (A.ax) for (const B of ends) if (!B.ax) {   // A runs along x and stops at x = A.e; B runs along z and stops at z = B.e
    const X = A.hi ? [A.e, B.c1] : [B.c0, A.e], Z = B.hi ? [B.e, A.c1] : [A.c0, B.e], dx = X[1] - X[0], dz = Z[1] - Z[0];
    if (dx > .01 && dz > .01 && dx < .7 && dz < .7) S.push([X[0], Z[0], X[1], Z[1]]); }
  return (spec._seals = S); }

/* an opening in a wall band: window / slider / door / main door / plain passage */
function opening(b, o, top, pal, spec) {
  const [x0, z0, x1, z1] = o.r, alongX = (x1 - x0) >= (z1 - z0), fr = IC.frame;
  let head = o.head != null ? o.head : o.t === 'door' ? 2.1 : o.t === 'main' ? 2.4 : o.t === 'open' ? 2.4 : o.t === 'slide' ? 2.45 : o.t === 'vent' ? 2.4 : 2.4;
  let sill = o.sill != null ? o.sill : (o.t === 'win' ? .45 : 0);
  if (head > top) head = top; if (sill > top) sill = top;   // cut-away plan model
  if (head < top - .005) b.box(x0, head, z0, x1, top, z1, IC.wall, MAT.PLAIN, WALLP);   // lintel
  if (sill > .005) b.box(x0, 0, z0, x1, sill, z1, IC.wall, MAT.PLAIN, WALLP);
  if (o.t === 'win' || o.t === 'slide' || o.t === 'glass') {
    const mid = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, L = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / (o.t === 'slide' ? 1.5 : 1.1)));
    const mk = (u0, u1, a, c, col, m, prm, d) => { if (alongX) b.box(u0, a, mid - d, u1, c, mid + d, col, m, prm); else b.box(mid - d, a, u0, mid + d, c, u1, col, m, prm); };
    const u0 = alongX ? x0 : z0, u1 = alongX ? x1 : z1;
    mk(u0, u1, sill, sill + .045, fr, MAT.METAL, .7, .05); mk(u0, u1, head - .045, head, fr, MAT.METAL, .7, .05);
    for (let i = 0; i <= n; i++) { const u = u0 + i * L / n; mk(u - .022, u + .022, sill, head, fr, MAT.METAL, .7, .05); }
    mk(u0, u1, sill, head, IC.glass, MAT.WIN, 0, .006);
    if (o.t !== 'glass' && o.n) { const y = o.y || 0, nrm = o.n; // daylight source registered on the inner face (normal points outwards)
      const f = alongX ? (nrm[2] > 0 ? z0 : z1) : (nrm[0] > 0 ? x0 : x1);
      const q = alongX ? [[x0, sill + y, f], [x1, sill + y, f], [x1, head + y, f], [x0, head + y, f]] : [[f, sill + y, z0], [f, sill + y, z1], [f, head + y, z1], [f, head + y, z0]];
      WINS.push({ q, n: nrm, room: o.room, area: L * (head - sill) }); }
    if (sill > .3 && o.t === 'win') { if (alongX) b.box(x0 - .03, sill - .04, z0 - .03, x1 + .03, sill, z1 + .03, '#ECE7DF', MAT.MARBLE, .9); else b.box(x0 - .03, sill - .04, z0 - .03, x1 + .03, sill, z1 + .03, '#ECE7DF', MAT.MARBLE, .9); }
    drapes(b, o, alongX, sill, top, pal, spec);
    return; }
  if (o.t === 'vent') { const yb = Math.min(top, o.sill != null ? o.sill : 1.95), yt = Math.min(top, o.head != null ? o.head : 2.4);
    if (alongX) { b.box(x0, 0, z0, x1, yb, z1, IC.wall); b.box(x0, yb, (z0 + z1) / 2 - .02, x1, yt, (z0 + z1) / 2 + .02, '#C9C6C0', MAT.LOUVER, 0); }
    else { b.box(x0, 0, z0, x1, yb, z1, IC.wall); b.box((x0 + x1) / 2 - .02, yb, z0, (x0 + x1) / 2 + .02, yt, z1, '#C9C6C0', MAT.LOUVER, 0); }
    return; }
  if (o.t === 'door' || o.t === 'main') { // architrave + leaf (open against the wall on its swing side; main door closed)
    const ar = o.t === 'main' ? '#3B2A1E' : mixc(pal.wood, '#2A2320', .3), lf = o.t === 'main' ? '#5A3B26' : mixc(pal.wood, '#E8E0D2', .12), t = .05;
    const lp = .004;   // the frame laps the reveal and the head of the opening: none of its faces lies in the plane of a wall face (which flickered)
    if (alongX) { b.box(x0 - .06, 0, z0 - .01, x0 + lp, head + .06, z1 + .01, ar, MAT.WOOD, 2); b.box(x1 - lp, 0, z0 - .01, x1 + .06, head + .06, z1 + .01, ar, MAT.WOOD, 2); b.box(x0, head - lp, z0 - .01, x1, head + .06, z1 + .01, ar, MAT.WOOD, 2); }
    else { b.box(x0 - .01, 0, z0 - .06, x1 + .01, head + .06, z0 + lp, ar, MAT.WOOD, 2); b.box(x0 - .01, 0, z1 - lp, x1 + .01, head + .06, z1 + .06, ar, MAT.WOOD, 2); b.box(x0 - .01, head - lp, z0, x1 + .01, head + .06, z1, ar, MAT.WOOD, 2); }
    const Lw = alongX ? x1 - x0 : z1 - z0;
    if (o.t === 'main' || o.closed) { if (alongX) b.box(x0, 0, (z0 + z1) / 2 - t / 2, x1, head, (z0 + z1) / 2 + t / 2, lf, MAT.WOOD, 2); else b.box((x0 + x1) / 2 - t / 2, 0, z0, (x0 + x1) / 2 + t / 2, head, z1, lf, MAT.WOOD, 2);
      if (o.t === 'main') { const hx = alongX ? x1 - .12 : (x0 + x1) / 2, hz = alongX ? (z0 + z1) / 2 : z1 - .12; b.rbox(hx - .025, .55, hz - .025, hx + .025, 1.75, hz + .025, .02, pal.metal, MAT.METAL, .15); }
      return; }
    // open leaf: hinge at end h ('a' = low coordinate, 'b' = high), swinging to side sw (+1 = towards +z / +x)
    const h = o.h || 'a', sw = o.sw || 1;
    if (alongX) { const hx = h === 'a' ? x0 : x1, z = sw > 0 ? z1 : z0, zz = z + sw * Lw; b.box(hx + (h === 'a' ? 0 : -t), 0, Math.min(z, zz), hx + (h === 'a' ? t : 0), head - .01, Math.max(z, zz), lf, MAT.WOOD, 2); }
    else { const hz = h === 'a' ? z0 : z1, x = sw > 0 ? x1 : x0, xx = x + sw * Lw; b.box(Math.min(x, xx), 0, hz + (h === 'a' ? 0 : -t), Math.max(x, xx), head - .01, hz + (h === 'a' ? t : 0), lf, MAT.WOOD, 2); }
  }
}

/* soft furnishing at the glazing of living rooms and bedrooms: a sheer and a lined drape stacked at each end of the opening on a ceiling
   track (furnishing only — walls, openings and the glass stay exactly as drawn; the view stays clear) */
const DRAPE_ROOMS = { living: 1, dining: 1, bed: 1, mbed: 1, family: 1, ht: 1, sroom: 1 };
function drapes(b, o, alongX, sill, top, pal, spec) {
  const room = spec.rooms[o.room]; if (!room || !DRAPE_ROOMS[room.type] || !o.n || sill > 1.2 || top < CH - .01) return;   // not in the cut-away model
  const [x0, z0, x1, z1] = o.r, n = o.n, d = [-n[0], 0, -n[2]], ry = Math.atan2(d[0], d[2]), H = (RT[room.type] || RT.living).H;
  const f = alongX ? (n[2] > 0 ? z0 : z1) : (n[0] > 0 ? x0 : x1), c = alongX ? (x0 + x1) / 2 : (z0 + z1) / 2, hl = (alongX ? x1 - x0 : z1 - z0) / 2;
  const sx = alongX ? Math.cos(ry) : -Math.sin(ry), rr = room.r, ra = alongX ? [rr[0], rr[2]] : [rr[1], rr[3]];
  const lim = [(ra[0] - c) * sx, (ra[1] - c) * sx].sort((p, q) => p - q); lim[0] += .03; lim[1] -= .03;
  const bed = room.type === 'bed' || room.type === 'mbed', dc = bed ? mixc(pal.head, '#5C4B3D', .28) : mixc(pal.sofa, '#8C8274', .38);
  b.cat('curtains', () => b.at(alongX ? c : f, 0, alongX ? f : c, ry, () => {
    const ta = Math.max(lim[0], -hl - .24), tb = Math.min(lim[1], hl + .24);
    b.box(ta, H - .035, .02, tb, H - .005, .12, '#2A2826', MAT.METAL, .5);   // recessed track
    const w = clamp(hl * .22, .3, .55), k = b.lowGeo ? 1.9 : 1;   // stacked width inside the opening (the view stays clear); low/phone: coarser folds
    for (const s of [-1, 1]) { const e0 = s < 0 ? ta : hl - w - .12, e1 = s < 0 ? -hl + w + .12 : tb; if (e1 - e0 < .12) continue;
      b.pleat(e0, e1, .045, .02, H - .05, .03, .09 * k, '#F2EDE4', MAT.SHEER, 0, Math.round(Math.abs(c) * 7 + 3 + s));
      const g0 = s < 0 ? ta : hl - w, g1 = s < 0 ? -hl + w : tb; if (g1 - g0 > .1) b.pleat(g0, g1, .095, .012, H - .05, .045, .15 * k, dc, MAT.VELVET, 0, Math.round(Math.abs(c) * 5 + 11 + s)); } }));
}

/* styling on coffee tables and consoles: a stack of art books and a hand-thrown ceramic bowl (or a vase on consoles) */
function tableDecor(b, x, y, z, w, d, pal, tall) {
  if (Math.min(w, d) < .3 || Math.max(w, d) < .55) return; const R = RNG(Math.round(x * 131 + z * 71) + 5), along = w >= d, L = Math.max(w, d);
  const P = t => along ? [x + t * L / 2, z] : [x, z + t * L / 2], bk = P(-.42), bw = P(.38);
  const cov = ['#E9E2D6', '#7A5C45', '#2F3A3A', '#B59E80', '#8A3B2E', '#3D4A5C'];
  b.at(bk[0], y, bk[1], (R() - .5) * .5 + (along ? 0 : Math.PI / 2), () => { let h = 0;
    for (let i = 0; i < 3; i++) { const bw2 = .25 - i * .025, bd = .19 - i * .02, t = .028 + R() * .014, c = cov[Math.floor(R() * cov.length)];
      b.at(0, 0, 0, (R() - .5) * .25, () => { b.rbox(-bw2 / 2, h, -bd / 2, bw2 / 2, h + t, bd / 2, .004, c, MAT.FABRIC, 0); b.box(-bw2 / 2 + .006, h + .004, -bd / 2 - .001, bw2 / 2 - .006, h + t - .004, bd / 2 - .006, '#F4F0E8', MAT.PLAIN, 0); }); h += t; } });
  if (tall) b.lathe(bw[0], y, bw[1], [[0, 0], [.07, 0], [.1, .08], [.09, .2], [.05, .28], [.045, .32], [0, .32]], R() < .5 ? '#D8CFC2' : '#6E5A48', MAT.CERAMIC, .6, 24);
  else b.lathe(bw[0], y, bw[1], [[0, 0], [.06, 0], [.13, .03], [.16, .075], [.15, .08], [.12, .04], [0, .035]], R() < .5 ? '#E3DBCF' : '#5C4B3D', MAT.CERAMIC, .6, 28);
}

/* transform helpers for registries (lights, windows) captured inside b.at() blocks */
const xfp = (X, p) => [X[0] * p[0] + X[1] * p[1] + X[2] * p[2] + X[9], X[3] * p[0] + X[4] * p[1] + X[5] * p[2] + X[10], X[6] * p[0] + X[7] * p[1] + X[8] * p[2] + X[11]];
const xfn = (X, n) => [X[0] * n[0] + X[1] * n[1] + X[2] * n[2], X[3] * n[0] + X[4] * n[1] + X[5] * n[2], X[6] * n[0] + X[7] * n[1] + X[8] * n[2]];
function atw(b, L, x, y, z, ry, fn) { // b.at() that also moves lights / area lights registered inside it
  const n0 = L.length, a0 = ALIGHTS.length; let X = null; b.at(x, y, z, ry, () => { fn(); X = b.X; });
  for (let i = n0; i < L.length; i++) L[i].p = xfp(X, L[i].p);
  for (let i = a0; i < ALIGHTS.length; i++) { ALIGHTS[i].q = ALIGHTS[i].q.map(p => xfp(X, p)); ALIGHTS[i].n = xfn(X, ALIGHTS[i].n); } }
const DEG = Math.PI / 180;

const _ITEM_CAT = { bed: 'bedding', single: 'bedding', round: 'upholstery', pouf: 'upholstery', sofa: 'upholstery', arm: 'upholstery', chair: 'upholstery', ottoman: 'upholstery', bench: 'upholstery', lounger: 'upholstery', plant: 'plants', slab: 'walls', stairs: 'walls' };
function _flatItem(b, L, it, pal) {
  b.cat(_ITEM_CAT[it[0]] || 'decor', () => { const [t, ...a] = it;
    switch (t) {
      case 'bed': FX.bed(b, L, pal, a[0], a[1], a[2] * DEG, a[3] || 1.8, a[4] || 1.85, a[5] || (a[3] || 1.8) / 2 + .37, !!a[6]); break;
      case 'single': FX.single(b, pal, a[0], a[1], a[2] * DEG, a[3] || .9, a[4] || 1.9); break;
      case 'nest': FX.nest(b, pal, a[0], a[1], a[2], a[3], a[4], a[5]); break;
      case 'wardrobe': FX.wardrobe(b, pal, a[0], a[1], a[2], a[3], a[4]); break;
      case 'tv': FX.tvUnit(b, pal, a[0], a[1], a[2] * DEG, a[3] || 1.8); break;
      case 'media': FX.media(b, pal, a[0], a[1], a[2], a[3], a[4], a[5]); break;
      case 'round': FX.roundChair(b, pal, a[0], a[1], a[2] || .6, (a[3] || 0) * DEG); break;
      case 'stable': FX.stable(b, pal, a[0], a[1], a[2], a[3]); break;
      case 'pouf': FX.ottoman(b, pal, a[0], a[1], a[2] || .5); break;
      case 'desk': atw(b, L, a[0], 0, a[1], a[2] * DEG, () => FX.desk(b, pal, L, 0, 0, 0, a[3] || 1.2)); break;
      case 'sofa': F.sofa(b, a[0], 0, a[1], a[2] * DEG, a[3] || 2.2, a[4] || pal.sofa, pal.acc, a[5] || .86); break;
      case 'arm': F.armchair(b, a[0], 0, a[1], a[2] * DEG, a[3] || mixc(pal.sofa, pal.acc, .35), pal.acc, !!a[4]); break;
      case 'chair': F.chair(b, a[0], a[1], (a[2] + 180) * DEG, pal.chair || mixc(pal.sofa, pal.acc, .25), pal.wood); break;
      case 'coffee': F.coffee(b, a[0], a[1], a[2] || .48, pal.metal); break;
      case 'ctable': { const [x, z, w, d] = a; tableDecor(b, x, .42, z, w, d, pal); b.rbox(x - w / 2, .34, z - d / 2, x + w / 2, .42, z + d / 2, .02, '#ECE7DF', MAT.MARBLE, 1.4); b.rbox(x - w / 2 + .06, 0, z - d / 2 + .06, x + w / 2 - .06, .34, z + d / 2 - .06, .02, pal.wood, MAT.WOOD, 2);
        F.books(b, x - w * .2, .42, z, .3); F.vase(b, x + w * .25, .42, z, '#2F3A2B', .22); break; }
      case 'side': F.side(b, a[0], a[1], pal.metal); if (a[2]) F.tlamp(b, a[0], .54, a[1], L); break;
      case 'table': b.cyl(a[0], 0, a[1], .05, .55, pal.metal, MAT.METAL, .25, 12); b.cyl(a[0], .55, a[1], a[2] || .35, .59, '#EDE8E0', MAT.MARBLE, 1.4, 28); break;
      case 'rug': F.rug(b, a[0], a[1], a[2], a[3], a[4] || pal.rug); break;
      case 'rugr': b.cyl(a[0], 0, a[1], a[2], .014, a[3] || pal.rug, MAT.FABRIC, 0, 64); b.cyl(a[0], .014, a[1], a[2] - .16, .0155, mixc(a[3] || pal.rug, '#FFFFFF', .18), MAT.FABRIC, 0, 64); break;
      case 'lamp': F.lamp(b, a[0], a[1], 1.65, L); break;
      case 'plant': F.plant(b, a[0], a[1], a[2] || 1.2); break;
      case 'dining': FX.dining(b, L, pal, a[0], a[1], a[2], !!a[3], a[4] || Math.max(2, Math.floor(a[2] / .62)), a[5] || .8, CH, a[6] || 0, a[7] || 0, a[8] || 0); break;
      case 'counter': FX.counter(b, pal, a[0], a[1], a[2], a[3], a[4], a[5] !== false); break;
      case 'island': { const [x0, z0, x1, z1] = a; b.rbox(x0, .1, z0, x1, .86, z1, .006, pal.cab, MAT.PLAIN, .15); b.box(x0 + .06, 0, z0 + .06, x1 - .06, .1, z1 - .06, '#2A2826', MAT.PLAIN, .2);   // recessed plinth (the island stood 10 cm clear of the floor) b.rbox(x0 - .04, .86, z0 - .04, x1 + .04, .92, z1 + .04, .004, REF.quartz, MAT.MARBLE, 3.2);
        if (!PLANCUT) for (let i = 0; i < 2; i++) { const x = x0 + (x1 - x0) * (i + 1) / 3; b.box(x - .004, 1.85, (z0 + z1) / 2 - .004, x + .004, CH + .3, (z0 + z1) / 2 + .004, pal.metal, MAT.METAL, .25); b.ell(x, 1.8, (z0 + z1) / 2, .12, .12, .12, '#FFF0DC', MAT.SHADE, 1.2, 14, 8); }
        L.push({ p: [(x0 + x1) / 2, 1.6, (z0 + z1) / 2], c: [1, .86, .72], k: .7, night: true, t: 2 }); break; }
      case 'sink': FX.sink(b, pal, a[0], a[1], a[2] * DEG); break;
      case 'hob': FX.hob(b, a[0], a[1], a[2] * DEG, a[3] !== false); break;
      case 'fridge': FX.fridge(b, pal, a[0], a[1], a[2] * DEG); break;
      case 'washer': FX.washer(b, a[0], a[1], a[2] * DEG); break;
      case 'wc': FX.wc(b, pal, a[0], a[1], a[2] * DEG); break;
      case 'vanity': { const n0 = MIRRORS.length; atw(b, L, a[0], 0, a[1], a[2] * DEG, () => FX.vanity(b, pal, L, 0, 0, 0, a[3] || .9));
        const r = a[2] % 360, ax = (r === 90 || r === 270) ? 'x' : 'z', dir = r === 90 ? 1 : r === 270 ? -1 : r === 0 ? 1 : -1;
        MIRRORS.push({ axis: ax, pos: (ax === 'x' ? a[0] : a[1]) + dir * .065, dir, at: [a[0], a[1]], w: a[3] || .9, p: [a[0] + (ax === 'x' ? dir * .35 : 0), a[1] + (ax === 'z' ? dir * .35 : 0)] });
        L.push({ p: [a[0] + (ax === 'x' ? dir * .5 : 0), 1.5, a[1] + (ax === 'z' ? dir * .5 : 0)], c: [1, .88, .74], k: .45, night: false }); break; }
      case 'shower': FX.shower(b, pal, a[0], a[1], a[2], a[3], a[4]); break;
      case 'tub': FX.tub(b, pal, a[0], a[1], a[2], a[3], !!a[4]); break;
      case 'puja': atw(b, L, a[0], 0, a[1], a[2] * DEG, () => FX.puja(b, pal, L, 0, 0, 0, a[3] || 1.2)); break;
      case 'ottoman': FX.ottoman(b, pal, a[0], a[1], a[2] || .45); break;
      case 'bench': { const [x0, z0, x1, z1] = a; b.pillow(x0, .02, z0, x1, .46, z1, .05, mixc(pal.sofa, pal.acc, .35), MAT.VELVET, 0, { puff: .015, side: .01, wr: .003, seed: 9 }); break; }
      case 'console': { const [x0, z0, x1, z1, h] = a; tableDecor(b, (x0 + x1) / 2, (h || .9) + .03, (z0 + z1) / 2, x1 - x0, z1 - z0, pal, true); b.rbox(x0, .12, z0, x1, h || .9, z1, .015, pal.wood, MAT.WOOD, 2); b.box(x0, (h || .9), z0, x1, (h || .9) + .03, z1, '#EDE8E0', MAT.MARBLE, 1.2);
        F.vase(b, (x0 + x1) / 2, (h || .9) + .03, (z0 + z1) / 2, '#2F3A2B', .3); break; }
      case 'lounger': FX.lounger(b, pal, a[0], a[1], a[2] * DEG); break;
      case 'slab': { const [x0, z0, x1, z1, y] = a; b.box(x0, y - .16, z0, x1, y - .04, z1, IC.statuario, MAT.MARBLE, .6); b.box(x0, y - .04, z0, x1, y, z1, '#8E6A49', MAT.WOOD, 0); break; }
      case 'stairs': { const [x0, z0, x1, z1, dir, n, rise, base] = a; // straight flight: dir = direction of ascent ('n'|'s'|'e'|'w'), base = height it starts from
        const N = n || 17, h = rise || LVH, st = h / N, yb = base || 0;
        for (let i = 0; i < N; i++) { const f = i / N, g = (i + 1) / N; let r;
          if (dir === 'n') r = [x0, z1 - (z1 - z0) * g, x1, z1 - (z1 - z0) * f]; else if (dir === 's') r = [x0, z0 + (z1 - z0) * f, x1, z0 + (z1 - z0) * g];
          else if (dir === 'e') r = [x0 + (x1 - x0) * f, z0, x0 + (x1 - x0) * g, z1]; else r = [x1 - (x1 - x0) * g, z0, x1 - (x1 - x0) * f, z1];
          b.box(r[0], yb + (i + 1) * st - .05, r[1], r[2], yb + (i + 1) * st, r[3], '#8E6A49', MAT.WOOD, 0); b.box(r[0], yb + i * st, r[1], r[2], yb + (i + 1) * st - .05, r[3], IC.statuario, MAT.MARBLE, .6); }
        break; }
      case 'screen': { const [x, z, rot, w] = a; atw(b, L, x, 0, z, rot * DEG, () => { b.box(-w / 2, .9, 0, w / 2, .9 + w * .5625, .04, '#000000', MAT.SCREEN, 0); b.rbox(-w / 2 - .2, .2, 0, w / 2 + .2, .55, .45, .015, pal.wood, MAT.WOOD, 2); }); break; }
      case 'art': F.art(b, a[0], a[1], a[2], a[3], a[4], a[5], pal.art ? ATLAS.artB : ATLAS.artA, pal.metal); break;
    } });
}
/* furniture and fittings exactly where the plan draws them (positions in plan metres; rot = facing: 0 +z, 90 +x, 180 -z, 270 -x) */
function flatItems(b, L, items, pal, R) {
  for (const it of items) _flatItem(b, L, it, pal, R);
}
async function flatItemsAsync(b, L, items, pal, sliceState, yieldFn, abortFn) {
  for (let i = 0; i < items.length; i++) {
    _flatItem(b, L, items[i], pal);
    if (yieldFn && performance.now() - sliceState.t0 > 1.5) {
      const saved = _saveReg();
      await yieldFn();
      _restReg(saved);
      sliceState.t0 = performance.now();
      if (abortFn && abortFn()) return false;
    }
  }
  return true;
}

let MIRRORS = [];
function _sealVceilGaps(b, levels) {
  if (levels.length < 2) return;
  b.cat('walls', () => {
    for (let i = 0; i < levels.length - 1; i++) {
      const lv = levels[i], lvUp = levels[i + 1], hUp = (lvUp.y || 0) + CH;
      const targets = [...(lvUp.fill || []), ...Object.values(lvUp.rooms || {}).map(r => r.r)];
      for (const v of lv.vceil || []) {
        const [x0, z0, x1, z1, h] = v;
        if (Math.abs(h - hUp) > 0.25) continue;
        for (const t of targets) {
          const ox0 = Math.max(x0, t[0]), ox1 = Math.min(x1, t[2]);
          if (ox1 - ox0 > 0.2) {
            if (t[1] > z1 && t[1] - z1 <= 0.6) b.box(ox0, h, z1 - 0.01, ox1, h + 0.14, t[1] + 0.01, IC.ceil, 0, 0, 0);
            if (z0 > t[3] && z0 - t[3] <= 0.6) b.box(ox0, h, t[3] - 0.01, ox1, h + 0.14, z0 + 0.01, IC.ceil, 0, 0, 0);
          }
          const oz0 = Math.max(z0, t[1]), oz1 = Math.min(z1, t[3]);
          if (oz1 - oz0 > 0.2) {
            if (t[0] > x1 && t[0] - x1 <= 0.6) b.box(x1 - 0.01, h, oz0, t[0] + 0.01, h + 0.14, oz1, IC.ceil, 0, 0, 0);
            if (x0 > t[2] && x0 - t[2] <= 0.6) b.box(t[2] - 0.01, h, oz0, x0 + 0.01, h + 0.14, oz1, IC.ceil, 0, 0, 0);
          }
        }
      }
    }
  });
}
/* build the whole flat (every storey) into one builder; registries collected in plan coordinates */
function buildFlat(u, opt = {}) {
  const spec = FLATS[u.id], pal = PALETTES[u.pal], R = RNG(u.id.length * 131 + 7);
  const isLow = typeof DEV !== 'undefined' && (DEV.phone || DEV.tier === 'low');
  SPOTS = []; WINS = []; COVES = []; ALIGHTS = []; FLOORALB = .5; MIRROR = null; MIRRORS = [];
  const b = new Builder(isLow, true), L = [], levels = spec.levels || [spec], info = {}; b.zsep = true;
  b.lod = opt.lod || (isLow ? .38 : .72);   // whole flats: slightly coarser upholstery tessellation keeps every stop light on modest GPUs
  levels.forEach((lv, i) => {
    const y0 = lv.y || 0, o0 = b.o.length, t0 = b.t.length, c = [SPOTS.length, WINS.length, COVES.length, ALIGHTS.length, L.length, MIRRORS.length];
    const ic = new Map(); if (b.insts) for (const [k, r] of b.insts) ic.set(k, r.list.length);
    const inf = buildLevel(b, L, lv, u, pal, R, 0, opt);
    b.cat('walls', () => {
      for (const r of lv.refuge || []) { b.box(r[0], -.12, r[1], r[2], 0, r[3], FIN.refuge.c, FIN.refuge.m, 0); if (!opt.cut) b.box(r[0], LVH - .15, r[1], r[2], LVH - .05, r[3], '#D9D6D0'); }
      for (const d of lv.ducts || []) { b.box(d[0], -.12, d[1], d[2], -.06, d[3], '#6E6A64'); }
    });
    flatItems(b, L, lv.items || [], pal, R);
    if (y0) { // lift this storey: vertices, instances and everything registered while building it
      for (const [buf, n0] of [[b.o, o0], [b.t, t0]]) { const A = buf.a; for (let k = n0 + 1; k < buf.length; k += 13) A[k] += y0; }
      if (b.insts) for (const [k, r] of b.insts) for (let j = ic.get(k) || 0; j < r.list.length; j++) r.list[j][10] += y0;
      for (let k = c[0]; k < SPOTS.length; k++) SPOTS[k] = [SPOTS[k][0], SPOTS[k][1] + y0, SPOTS[k][2]];
      for (let k = c[1]; k < WINS.length; k++) WINS[k].q = WINS[k].q.map(p => [p[0], p[1] + y0, p[2]]);
      for (let k = c[2]; k < COVES.length; k++) COVES[k].y += y0;
      for (let k = c[3]; k < ALIGHTS.length; k++) ALIGHTS[k].q = ALIGHTS[k].q.map(p => [p[0], p[1] + y0, p[2]]);
      for (let k = c[4]; k < L.length; k++) L[k].p = [L[k].p[0], L[k].p[1] + y0, L[k].p[2]];
    }
    for (let k = c[0]; k < SPOTS.length; k++) SPOTS[k].lv = i; for (let k = c[1]; k < WINS.length; k++) WINS[k].lv = i;
    for (let k = c[2]; k < COVES.length; k++) COVES[k].lv = i; for (let k = c[3]; k < ALIGHTS.length; k++) ALIGHTS[k].lv = i;
    for (let k = c[4]; k < L.length; k++) L[k].lv = i; for (let k = c[5]; k < MIRRORS.length; k++) MIRRORS[k].lv = i;
    for (const [k, v] of Object.entries(inf)) info[k + (i ? '@' + i : '')] = Object.assign(v, { lv: i, y0 });
  });
  if (!opt.cut) _sealVceilGaps(b, levels);
  return { b, L, spots: SPOTS.slice(), wins: WINS.slice(), coves: COVES.slice(), alights: ALIGHTS.slice(), mirrors: MIRRORS.slice(), info, spec };
}

async function buildFlatAsync(u, opt = {}, yieldFn, abortFn) {
  const spec = FLATS[u.id], pal = PALETTES[u.pal], R = RNG(u.id.length * 131 + 7);
  const isLow = typeof DEV !== 'undefined' && (DEV.phone || DEV.tier === 'low');
  SPOTS = []; WINS = []; COVES = []; ALIGHTS = []; FLOORALB = .5; MIRROR = null; MIRRORS = [];
  const b = new Builder(isLow, true), L = [], levels = spec.levels || [spec], info = {}; b.zsep = true;
  b.lod = opt.lod || (isLow ? .38 : .72);
  const sliceState = { t0: performance.now() };
  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i], y0 = lv.y || 0, o0 = b.o.length, t0 = b.t.length, c = [SPOTS.length, WINS.length, COVES.length, ALIGHTS.length, L.length, MIRRORS.length];
    const ic = new Map(); if (b.insts) for (const [k, r] of b.insts) ic.set(k, r.list.length);
    const inf = await buildLevelAsync(b, L, lv, u, pal, R, 0, opt, null, sliceState, yieldFn, abortFn);
    if (!inf) return null;
    b.cat('walls', () => {
      for (const r of lv.refuge || []) { b.box(r[0], -.12, r[1], r[2], 0, r[3], FIN.refuge.c, FIN.refuge.m, 0); if (!opt.cut) b.box(r[0], LVH - .15, r[1], r[2], LVH - .05, r[3], '#D9D6D0'); }
      for (const d of lv.ducts || []) { b.box(d[0], -.12, d[1], d[2], -.06, d[3], '#6E6A64'); }
    });
    const ok = await flatItemsAsync(b, L, lv.items || [], pal, sliceState, yieldFn, abortFn);
    if (!ok) return null;
    if (y0) {
      for (const [buf, n0] of [[b.o, o0], [b.t, t0]]) { const A = buf.a; for (let k = n0 + 1; k < buf.length; k += 13) A[k] += y0; }
      if (b.insts) for (const [k, r] of b.insts) for (let j = ic.get(k) || 0; j < r.list.length; j++) r.list[j][10] += y0;
      for (let k = c[0]; k < SPOTS.length; k++) SPOTS[k] = [SPOTS[k][0], SPOTS[k][1] + y0, SPOTS[k][2]];
      for (let k = c[1]; k < WINS.length; k++) WINS[k].q = WINS[k].q.map(p => [p[0], p[1] + y0, p[2]]);
      for (let k = c[2]; k < COVES.length; k++) COVES[k].y += y0;
      for (let k = c[3]; k < ALIGHTS.length; k++) ALIGHTS[k].q = ALIGHTS[k].q.map(p => [p[0], p[1] + y0, p[2]]);
      for (let k = c[4]; k < L.length; k++) L[k].p = [L[k].p[0], L[k].p[1] + y0, L[k].p[2]];
    }
    for (let k = c[0]; k < SPOTS.length; k++) SPOTS[k].lv = i; for (let k = c[1]; k < WINS.length; k++) WINS[k].lv = i;
    for (let k = c[2]; k < COVES.length; k++) COVES[k].lv = i; for (let k = c[3]; k < ALIGHTS.length; k++) ALIGHTS[k].lv = i;
    for (let k = c[4]; k < L.length; k++) L[k].lv = i; for (let k = c[5]; k < MIRRORS.length; k++) MIRRORS[k].lv = i;
    for (const [k, v] of Object.entries(inf)) info[k + (i ? '@' + i : '')] = Object.assign(v, { lv: i, y0 });
  }
  if (!opt.cut) _sealVceilGaps(b, levels);
  return { b, L, spots: SPOTS.slice(), wins: WINS.slice(), coves: COVES.slice(), alights: ALIGHTS.slice(), mirrors: MIRRORS.slice(), info, spec };
}

/* ---------- tour stops inside the plan-exact flat ----------
   The whole flat is built once per unit (plan metres). A stop is a camera plus the lighting region around it; the flat is
   turned by a multiple of 90° so the stop's main glazing faces −z (the interior light transport's window convention). */
const FLATGEO = {}, FLATLRU = [], _flatInflight = {};
function _bakeInst(dst, src, X) {
  for (let i = 0; i < src.length; i += 13) {
    const x = src[i], y = src[i + 1], z = src[i + 2], nx = src[i + 3], ny = src[i + 4], nz = src[i + 5];
    dst.push13(
      X[0] * x + X[1] * y + X[2] * z + X[9], X[3] * x + X[4] * y + X[5] * z + X[10], X[6] * x + X[7] * y + X[8] * z + X[11],
      X[0] * nx + X[1] * ny + X[2] * nz, X[3] * nx + X[4] * ny + X[5] * nz, X[6] * nx + X[7] * ny + X[8] * nz,
      src[i + 6], src[i + 7], src[i + 8], src[i + 9], src[i + 10], src[i + 11], src[i + 12]
    );
  }
}
function _finalizeFlatGeo(fk, r, t0) {
  const insts = [];
  if (r.b.insts) for (const rec of r.b.insts.values()) {
    if (rec.list.length < 2) { const X = rec.list[0]; if (X) { if (rec.o) _bakeInst(r.b.o, rec.o, X); if (rec.t) _bakeInst(r.b.t, rec.t, X); } }
    else insts.push(rec);
  }
  const g = { o: r.b.o.view().slice(), t: r.b.t.view().slice(), insts, L: r.L, spots: r.spots, wins: r.wins, coves: r.coves, alights: r.alights, mirrors: r.mirrors, info: r.info, spec: r.spec, cats: r.b.catVerts };
  FLATGEO[fk] = g;
  const idx = FLATLRU.indexOf(fk); if (idx >= 0) FLATLRU.splice(idx, 1); FLATLRU.push(fk);
  const keep = (typeof DEV !== 'undefined' && (DEV.phone || DEV.tier === 'low')) ? 1 : 2;
  while (FLATLRU.length > keep) delete FLATGEO[FLATLRU.shift()];
  console.log(`flat ${fk}: ${((g.o.length + g.t.length) / 13) | 0} verts, ${insts.length} inst batches, ${(performance.now() - t0) | 0} ms`);
  return g;
}
function flatGeo(u) {
  const isLow = typeof DEV !== 'undefined' && (DEV.phone || DEV.tier === 'low');
  const fk = u.id + ':' + (isLow ? 'L' : 'H');
  if (FLATGEO[fk]) return FLATGEO[fk];
  const t0 = performance.now(), r = buildFlat(u, {});
  return _finalizeFlatGeo(fk, r, t0);
}
function flatGeoAsync(u, yieldFn, abortFn) {
  const isLow = typeof DEV !== 'undefined' && (DEV.phone || DEV.tier === 'low');
  const fk = u.id + ':' + (isLow ? 'L' : 'H');
  if (FLATGEO[fk]) return Promise.resolve(FLATGEO[fk]);
  if (_flatInflight[fk]) return _flatInflight[fk];
  const t0 = performance.now();
  return (_flatInflight[fk] = buildFlatAsync(u, {}, yieldFn, abortFn).then(r => {
    delete _flatInflight[fk];
    return r ? _finalizeFlatGeo(fk, r, t0) : null;
  }).catch(e => { delete _flatInflight[fk]; throw e; }));
}
const ROT = { 0: [1, 0, 0, 1], 90: [0, 1, -1, 0], 180: [-1, 0, 0, -1], 270: [0, -1, 1, 0] };   // (x, z) → (a x + b z, c x + d z)
function rotGeo(src, M) { if (M[0] === 1 && M[3] === 1) return src; const a = new Float32Array(src.length); a.set(src);
  for (let i = 0; i < a.length; i += 13) { const x = a[i], z = a[i + 2], nx = a[i + 3], nz = a[i + 5];
    a[i] = M[0] * x + M[1] * z; a[i + 2] = M[2] * x + M[3] * z; a[i + 3] = M[0] * nx + M[1] * nz; a[i + 5] = M[2] * nx + M[3] * nz; }
  return a; }
function rotInsts(insts, M) {
  if (!insts || !insts.length) return [];
  if (M[0] === 1 && M[3] === 1) return insts;
  return insts.map(bt => ({ o: bt.o, t: bt.t, list: bt.list.map(X => [
    M[0] * X[0] + M[1] * X[6], M[0] * X[1] + M[1] * X[7], M[0] * X[2] + M[1] * X[8],
    X[3], X[4], X[5],
    M[2] * X[0] + M[3] * X[6], M[2] * X[1] + M[3] * X[7], M[2] * X[2] + M[3] * X[8],
    M[0] * X[9] + M[1] * X[11], X[10], M[2] * X[9] + M[3] * X[11]
  ]) }));
}
function roomKey(g, p) { // registry position → room key on its storey
  for (const [k, v] of Object.entries(g.info)) { const r = v.r, y0 = v.y0 || 0;
    if (p[1] < y0 - .2 || p[1] > y0 + LVH + .2) continue;
    if (p[0] >= r[0] - .06 && p[0] <= r[2] + .06 && p[2] >= r[1] - .06 && p[2] <= r[3] + .06) return k; }
  return null; }
const STOPK = { living: { fill: 1 }, bedroom: { fill: 1 }, kitchen: { fill: .75, wallAlb: .62 }, bath: { fill: .45, occMaxY: 2.25, expK: 1.15, wallAlb: .7 }, lobby: { fill: 1, expK: 1.42 } };   // wallAlb: mean wall reflectance for the bounce estimate (dark kitchen joinery, crema toilets)
function _stopParamsFromGeo(g, u, key) {
  const st = g.spec.stops[key], rot = st.rot || 0, M = ROT[rot];
  const P = p => [M[0] * p[0] + M[1] * p[2], p[1], M[2] * p[0] + M[3] * p[2]], N = n => [M[0] * n[0] + M[1] * n[2], n[1], M[2] * n[0] + M[3] * n[2]];
  const box = ks => { let a = [1e9, 1e9, 1e9], c = [-1e9, -1e9, -1e9];
    for (const k of ks) { const v = g.info[k]; if (!v) continue; const y0 = v.y0 || 0, q0 = P([v.r[0], 0, v.r[1]]), q1 = P([v.r[2], 0, v.r[3]]);
      a = [Math.min(a[0], q0[0], q1[0]), Math.min(a[1], y0), Math.min(a[2], q0[2], q1[2])]; c = [Math.max(c[0], q0[0], q1[0]), Math.max(c[1], y0 + (v.H || CH)), Math.max(c[2], q0[2], q1[2])]; }
    return [a, c]; };
  const main = st.main, rooms = Array.from(new Set(main.concat(st.rooms))), inMain = k => main.includes(k), inReg = k => rooms.includes(k);
  const [roomMin, roomMax] = box(main), [occMin, occMax] = box(rooms); roomMax[1] += .3; occMax[1] += .3;
  const rank = k => inMain(k) ? 0 : inReg(k) ? 1 : 2;
  // daylight: glazing of the region, main glazing (facing −z after the turn) first
  const wk = w => w.room + (w.lv ? '@' + w.lv : '');
  const wins = g.wins.filter(w => inReg(wk(w))).map(w => ({ q: w.q.map(P), n: N(w.n), room: wk(w), area: w.area }))
    .sort((a, b) => (rank(a.room) - rank(b.room)) * 10 + ((b.n[2] < -.5) - (a.n[2] < -.5)) * 5 + (b.area - a.area) * .1).slice(0, 4);
  const mw = wins.find(w => w.n[2] < -.5) || wins[0];
  const winZ = mw ? Math.min(...mw.q.map(q => q[2])) : roomMin[2];
  // lamps, downlights, coves and LED strips: main rooms first, then the rest of the region
  const spots = [], spotB = [], coves = [];
  // higher-output fittings in double-height spaces: same floor illuminance as a 2.85 m ceiling (intensity ∝ mounting height²)
  const boost = s => { const lv = g.spec.levels ? g.spec.levels[s.lv || 0] : null, h = s[1] - ((lv && lv.y) || 0); return clamp(Math.pow(h / 2.77, 2) * .8, 1, 3.4); };
  for (const pass of [0, 1]) for (const k of rooms) { if ((rank(k) === 0) !== (pass === 0)) continue; const v = g.info[k]; if (!v || !v.spots) continue;
    for (const i of (v.spotIdx || [])) if (spots.length < 24) { spots.push(P(g.spots[i])); spotB.push(boost(g.spots[i])); }
    for (let i = v.coves[0]; i < v.coves[1]; i++) { const c = g.coves[i], a = P([c.r[0], 0, c.r[1]]), b = P([c.r[2], 0, c.r[3]]); coves.push({ r: [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])], y: c.y, k: rank(k) }); } }
  coves.sort((a, b) => a.k - b.k);
  const eye = P(st.eye), dist = p => Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]);
  const lights = g.L.map(l => ({ l, k: roomKey(g, l.p) })).filter(o => o.k && inReg(o.k)).map(o => Object.assign({}, o.l, { p: P(o.l.p), rk: rank(o.k) }))
    .sort((a, b) => (a.rk - b.rk) * 50 + dist(a.p) - dist(b.p)).slice(0, 8);
  const alights = g.alights.map(a => { const c = a.q.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4, s[2] + q[2] / 4], [0, 0, 0]); return { a, k: roomKey(g, c) }; })
    .filter(o => o.k && inReg(o.k)).sort((a, b) => rank(a.k) - rank(b.k)).slice(0, 6).map(o => ({ q: o.a.q.map(P), n: N(o.a.n), k: o.a.k }));
  let mirror = null; const mm = g.mirrors.find(m => inMain(roomKey(g, [m.p[0], (g.spec.levels[m.lv || 0].y || 0) + 1, m.p[1]]) || ''));
  if (mm) { const nrm = N(mm.axis === 'x' ? [mm.dir, 0, 0] : [0, 0, mm.dir]), pt = P(mm.axis === 'x' ? [mm.pos, 0, mm.at[1]] : [mm.at[0], 0, mm.pos]);
    mirror = Math.abs(nrm[0]) > .5 ? { axis: 'x', pos: pt[0], dir: Math.sign(nrm[0]) } : { axis: 'z', pos: pt[2], dir: Math.sign(nrm[2]) }; }
  const fin = (g.spec.levels[g.info[main[0]].lv || 0].rooms[main[0].split('@')[0]] || {}).fin, floorAlb = fin === 'wood' ? .3 : fin === 'matt' ? .55 : fin === 'deck' ? .3 : .6;
  // camera-style metering as in the per-room scenes
  const dx = occMax[0] - occMin[0], dz = occMax[2] - occMin[2], h = occMax[1] - occMin[1], A = 2 * dx * dz + 2 * h * (dx + dz);
  const d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), Aw = wins.reduce((s, w) => s + d3(w.q[1], w.q[0]) * d3(w.q[3], w.q[0]), 0);
  const K = STOPK[key] || { fill: 1 };
  const params = Object.assign({ interior: true, fill: 1, occMaxY: 2.45 }, K, { lights, spots, spotB, wins, coves: coves.slice(0, 2).map(c => ({ r: c.r, y: c.y })), alights, mirror, floorAlb,
    roomMin, roomMax, occMin, occMax, winZ, cam: { eye, target: P(st.target), fov: st.fov || 72 },
    dayExp: clamp(Math.pow(Math.max(Aw / A, 1e-3) / .09, -.6), .4, 1),   // double-height glass walls meter lower
    shadowMin: [occMin[0] - 1.5, -1, Math.min(occMin[2], winZ) - 3.5], shadowMax: [occMax[0] + 1.5, occMax[1] + .6, occMax[2] + 1] });
  const rKeys = Object.keys(g.info);
  const roomBoxes = rKeys.map(rk => { const v = g.info[rk], y0 = v.y0 || 0, q0 = P([v.r[0], 0, v.r[1]]), q1 = P([v.r[2], 0, v.r[3]]);
    return [[Math.min(q0[0], q1[0]), y0, Math.min(q0[2], q1[2])], [Math.max(q0[0], q1[0]), y0 + (v.H || CH), Math.max(q0[2], q1[2])]]; });
  // Transitive visibility closure across open portals, fill hallways, unwalled boundaries, and duplex voids so no interior sightline opens into culled geometry/sky.
  const visSet = new Set([...rooms, ...main]), visFills = new Set();
  const overlap = (a, b, pad = 0.35) => a[2] >= b[0] - pad && a[0] <= b[2] + pad && a[3] >= b[1] - pad && a[1] <= b[3] + pad;
  const touchesEdge = (a, b, tol = 0.15) => {
    const ox = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    const oz = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    return (ox > 0.4 && oz >= -tol) || (oz > 0.4 && ox >= -tol);
  };
  const blockedByWall = (lv, a, b) => {
    const x0 = Math.max(a[0], b[0]), x1 = Math.min(a[2], b[2]), z0 = Math.max(a[1], b[1]), z1 = Math.min(a[3], b[3]);
    const horiz = (x1 - x0) >= (z1 - z0);
    let covered = 0;
    if (horiz) {
      const zm = (z0 + z1) / 2;
      for (const w of lv.walls || []) if (w[1] <= zm + 0.3 && w[3] >= zm - 0.3) { const ov = Math.min(w[2], x1) - Math.max(w[0], x0); if (ov > 0) covered += ov; }
      return covered >= (x1 - x0) - 0.35;
    }
    const xm = (x0 + x1) / 2;
    for (const w of lv.walls || []) if (w[0] <= xm + 0.3 && w[2] >= xm - 0.3) { const ov = Math.min(w[3], z1) - Math.max(w[1], z0); if (ov > 0) covered += ov; }
    return covered >= (z1 - z0) - 0.35;
  };
  let changed = true;
  while (changed) {
    changed = false;
    for (let li = 0; li < g.spec.levels.length; li++) {
      const lv = g.spec.levels[li], lvRooms = rKeys.filter(rk => (g.info[rk].lv || 0) === li), fills = lv.fill || [];
      for (const o of lv.ops || []) {
        if (o.closed || o.t === 'main' || o.t === 'vent') continue;
        let active = lvRooms.some(rk => visSet.has(rk) && overlap(o.r, g.info[rk].r))
          || fills.some((f, fi) => visFills.has(li + ':' + fi) && overlap(o.r, f));
        if (!active && (o.head || 0) > 3.0) active = rKeys.some(rk => visSet.has(rk) && overlap(o.r, g.info[rk].r));
        if (!active) continue;
        for (const rk of lvRooms) if (!visSet.has(rk) && overlap(o.r, g.info[rk].r)) { visSet.add(rk); changed = true; }
        for (let fi = 0; fi < fills.length; fi++) if (!visFills.has(li + ':' + fi) && overlap(o.r, fills[fi])) { visFills.add(li + ':' + fi); changed = true; }
      }
      for (let i = 0; i < fills.length; i++) if (visFills.has(li + ':' + i))
        for (let j = 0; j < fills.length; j++) if (!visFills.has(li + ':' + j) && touchesEdge(fills[i], fills[j], 0.25)) { visFills.add(li + ':' + j); changed = true; }
      for (const rkA of lvRooms) if (visSet.has(rkA)) {
        for (const rkB of lvRooms) if (!visSet.has(rkB) && touchesEdge(g.info[rkA].r, g.info[rkB].r) && !blockedByWall(lv, g.info[rkA].r, g.info[rkB].r)) { visSet.add(rkB); changed = true; }
        for (let fi = 0; fi < fills.length; fi++) if (!visFills.has(li + ':' + fi) && touchesEdge(g.info[rkA].r, fills[fi], 0.25) && !blockedByWall(lv, g.info[rkA].r, fills[fi])) { visFills.add(li + ':' + fi); changed = true; }
      }
      for (let fi = 0; fi < fills.length; fi++) if (visFills.has(li + ':' + fi))
        for (const rk of lvRooms) if (!visSet.has(rk) && touchesEdge(fills[fi], g.info[rk].r, 0.25) && !blockedByWall(lv, fills[fi], g.info[rk].r)) { visSet.add(rk); changed = true; }
      for (const vd of lv.voids || []) {
        const nextLv = g.spec.levels[li + 1];
        const voidVis = lvRooms.some(rk => visSet.has(rk) && touchesEdge(g.info[rk].r, vd, 0.35))
          || rKeys.some(rk => (g.info[rk].lv || 0) !== li && visSet.has(rk) && touchesEdge(g.info[rk].r, vd, 0.35))
          || fills.some((f, fi) => visFills.has(li + ':' + fi) && touchesEdge(f, vd, 0.35))
          || (nextLv && (nextLv.fill || []).some((f, fi) => visFills.has((li + 1) + ':' + fi) && touchesEdge(f, vd, 0.35)));
        if (!voidVis) continue;
        for (const rk of rKeys) { const rli = g.info[rk].lv || 0;
          if (!visSet.has(rk) && (rli === li || rli === li + 1) && touchesEdge(g.info[rk].r, vd, 0.35) && !blockedByWall(g.spec.levels[rli], g.info[rk].r, vd)) { visSet.add(rk); changed = true; } }
        if (nextLv) for (let fi = 0; fi < (nextLv.fill || []).length; fi++)
          if (!visFills.has((li + 1) + ':' + fi) && touchesEdge(nextLv.fill[fi], vd, 0.35)) { visFills.add((li + 1) + ':' + fi); changed = true; }
      }
    }
  }
  let visLo = 0, visHi = 0;
  rKeys.forEach((rk, i) => { if (visSet.has(rk)) { if (i < 32) visLo |= (1 << i); else visHi |= (1 << (i - 32)); } });
  const hasWin = wins.length > 0;
  return { rot, params, roomBoxes, visMask: [visLo, visHi], hasWin, geo: () => ({ o: rotGeo(g.o, M), t: rotGeo(g.t, M), insts: rotInsts(g.insts, M) }) };
}
function stopParams(u, key) { return _stopParamsFromGeo(flatGeo(u), u, key); }
async function stopParamsAsync(u, key, yieldFn, abortFn) {
  const g = await flatGeoAsync(u, yieldFn, abortFn);
  return g ? _stopParamsFromGeo(g, u, key) : null;
}
function clearFlatCaches() {
  for (const k in FLATGEO) delete FLATGEO[k];
  FLATLRU.length = 0;
  for (const k in PLANGEO) delete PLANGEO[k];
}

/* ---------- 3D plan: the whole flat as a cut-away model on a plinth (duplex storeys side by side, as in the brochure) ---------- */
let PLANCUT = 0;
const PLANGEO = {};
function planGeo(u) {
  const isLow = typeof DEV !== 'undefined' && (DEV.phone || DEV.tier === 'low');
  const pk = u.id + ':' + (isLow ? 'L' : 'H');
  if (PLANGEO[pk]) return PLANGEO[pk];
  const spec = FLATS[u.id], pal = PALETTES[u.pal], R = RNG(u.id.length * 131 + 7), cut = 1.45;
  SPOTS = []; WINS = []; COVES = []; ALIGHTS = []; FLOORALB = .5; MIRROR = null; MIRRORS = [];
  const b = new Builder(isLow, false), L = []; b.lod = isLow ? .28 : .55; b.zsep = true; PLANCUT = cut; let ext = [1e9, 1e9, -1e9, -1e9]; const lv0 = [];
  try {
    spec.levels.forEach((lv, i) => {
      const bx = lv.walls.reduce((a, w) => [Math.min(a[0], w[0]), Math.min(a[1], w[1]), Math.max(a[2], w[2]), Math.max(a[3], w[3])], [1e9, 1e9, -1e9, -1e9]);
      const dx = i ? ext[2] + 3.6 - bx[0] : 0, o0 = b.o.length, t0 = b.t.length;   // upper storey set beside the lower one
      buildLevel(b, L, lv, u, pal, R, 0, { cut });
      for (const r of lv.refuge || []) b.box(r[0], -.12, r[1], r[2], 0, r[3], FIN.refuge.c, FIN.refuge.m, 0);
      flatItems(b, L, lv.items || [], pal, R);
      if (dx) for (const [buf, n0] of [[b.o, o0], [b.t, t0]]) { const A = buf.a; for (let k = n0; k < buf.length; k += 13) A[k] += dx; }
      ext = [Math.min(ext[0], bx[0] + dx), Math.min(ext[1], bx[1]), Math.max(ext[2], bx[2] + dx), Math.max(ext[3], bx[3])]; lv0.push(dx);
    });
  } finally { PLANCUT = 0; }
  const cx = (ext[0] + ext[2]) / 2, cz = (ext[1] + ext[3]) / 2;
  b.box(ext[0] - .45, -.62, ext[1] - .45, ext[2] + .45, -.125, ext[3] + .45, '#8C877F', MAT.PLAIN, .2);   // the model's plinth (floor slab cut at the plate edge)
  b.box(cx - 160, -.9, cz - 160, cx + 160, -.62, cz + 160, '#1A2130', MAT.PLAIN, 0);   // dark studio floor the model stands on
  const g = { o: b.o.view().slice(), t: b.t.view().slice(), ext, dz: lv0 };
  for (const k in PLANGEO) delete PLANGEO[k]; PLANGEO[pk] = g; return g;
}
/* the residence as it stands in the tower: its own storey as a plan-exact cut-away (walls to 1.45 m), without the studio plinth or the
   neighbours' slabs. lite = the three residences beside the selected one: same walls, floors and fittings, coarser soft furnishings. */
function towerGeo(u, lite, noItems) {
  const isLow = typeof DEV !== 'undefined' && (DEV.phone || DEV.tier === 'low');
  const spec = FLATS[u.id], pal = PALETTES[u.pal], R = RNG(u.id.length * 131 + 7), cut = 1.45;
  SPOTS = []; WINS = []; COVES = []; ALIGHTS = []; FLOORALB = .5; MIRROR = null; MIRRORS = [];
  const b = new Builder(isLow || lite, false), L = []; b.lod = lite ? .18 : (isLow ? .28 : .55); b.zsep = true; PLANCUT = cut;
  let extra = null;
  try { const lv = spec.levels[0]; buildLevel(b, L, lv, u, pal, R, 0, { cut });
    if (!noItems && !lite) flatItems(b, L, lv.items || [], pal, R);
    else if (!noItems) { const f = new Builder(); f.lod = .18; f.zsep = true; flatItems(f, L, lv.items || [], pal, R); extra = soupLite(f.o.view(), .085); }   // furniture and fittings, vertex-clustered
  } finally { PLANCUT = 0; }
  let o = b.o.view().slice(); if (extra) { const m = new Float32Array(o.length + extra.length); m.set(o); m.set(extra, o.length); o = m; }
  return { o, t: b.t.view().slice() };
}
function soupLite(a, cell) { // vertex clustering on a triangle soup: fine tessellation collapses, the silhouette of each piece stays
  const out = new Float32Array(a.length), seen = new Set(), q = v => Math.round(v / cell); let m = 0;
  for (let t = 0; t + 39 <= a.length; t += 39) {
    const k = [0, 13, 26].map(d => q(a[t + d]) + ',' + q(a[t + d + 1]) + ',' + q(a[t + d + 2]));
    if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    const id = k.slice().sort().join('|'); if (seen.has(id)) continue; seen.add(id);
    for (let d = 0; d < 39; d += 13) { const s = t + d; out[m] = q(a[s]) * cell; out[m + 1] = Math.max(.004, q(a[s + 1]) * cell); out[m + 2] = q(a[s + 2]) * cell; for (let j = 3; j < 13; j++) out[m + j] = a[s + j]; m += 13; } }
  return out.slice(0, m);
}
/* a tower's lift lobby and core on a typical floor, straight from the CAD plan (CORE_DWG): slab, lobby floor, core walls, lift cars in their
   shafts, the two staircases, service slab and duct shafts. y = 0 is the floor level. Stair flights: footprint and treads are the CAD's;
   which flight rises is not stated on the plan, so the flight on the +z side is drawn rising away from the lobby. */
function coreGeo(t) {
  const C = CORE_DWG[t], b = new Builder(), H = 1.45, rh = .165, xl = t === 'A' ? -17 : 17;
  for (const r of C.plate) b.box(r[0], -.22, r[1], r[2], -.02, r[3], '#A9A6A0', MAT.PLAIN, .3);
  for (const r of C.lifts.concat(C.shafts, CORE_DWG.void.map(v => [Math.max(v[0], t === 'A' ? -99 : 0), v[1], Math.min(v[2], t === 'A' ? 0 : 99), v[3]]))) b.box(r[0], -.22, r[1], r[2], -.022, r[3], '#A9A6A0', MAT.PLAIN, .3);   // slab continued under lift pits, ducts and the light well, so nothing reads as a hole
  for (const r of C.floor) b.box(r[0], -.02, r[1], r[2], .004, r[3], FIN.marble.c, FIN.marble.m, FIN.marble.p);
  for (const r of C.svc) { b.box(r[0], -.02, r[1], r[2], .002, r[3], '#9A9DA0', MAT.PAVER, 0);
    for (let x = r[0] + .25; x < r[2]; x += .25) b.box(x - .012, .002, r[1], x + .012, .016, r[3], '#6F7377', MAT.METAL, .5); }   // service slab with its steel grating
  for (const r of C.walls) b.box(r[0], 0, r[1], r[2], H, r[3], IC.wall, MAT.PLAIN, WALLP);
  for (const r of C.shafts) { b.box(r[0], -.022, r[1], r[2], .0, r[3], '#8B8F92', MAT.METAL, .4); for (let x = r[0] + .15; x < r[2]; x += .15) b.box(x - .008, 0, r[1], x + .008, .012, r[3], '#6C7074', MAT.METAL, .5); }   // duct shafts under a steel grating
  for (const v of CORE_DWG.void) { const x0 = Math.max(v[0], t === 'A' ? -99 : 0), x1 = Math.min(v[2], t === 'A' ? 0 : 99); if (x1 > x0) b.box(x0, -.022, v[1], x1, -.004, v[3], '#B9B6AE', MAT.PAVER, 0); }   // the light well between the towers, closed at this level in the model
  for (const r of C.lifts) { const x0 = r[0] + .12, x1 = r[2] - .12, z0 = r[1] + .15, z1 = r[3] - .08, st = '#B9BEC3', xm = (x0 + x1) / 2;   // lift car at the floor, doors to the lobby (+z)
    b.box(x0, -.02, z0, x1, .03, z1, '#9A958C', MAT.MARBLE, 1.2);
    b.box(x0, .03, z0, x0 + .05, H, z1, st, MAT.METAL, .7); b.box(x1 - .05, .03, z0, x1, H, z1, st, MAT.METAL, .7); b.box(x0, .03, z0, x1, H, z0 + .05, st, MAT.METAL, .7);
    b.box(x0, .03, z1 - .05, xm - .015, H, z1, '#8E7448', MAT.METAL, .6); b.box(xm + .015, .03, z1 - .05, x1, H, z1, '#8E7448', MAT.METAL, .6);
    b.box(x0 + .08, .9, z0 + .07, x1 - .08, .94, z0 + .11, '#D8DADC', MAT.METAL, .8); }
  const X = C.stairs.filter(s => s[0] === 'x'), Zf = C.stairs.filter(s => s[0] === 'z'), tread = '#B7B2A8', done = new Set();
  X.forEach((s, i) => { if (done.has(i)) return; const j = X.findIndex((o, k) => k !== i && !done.has(k) && Math.abs(o[3][0] - s[3][0]) < .05); done.add(i); if (j >= 0) done.add(j);
    const pair = j >= 0 ? [s, X[j]].sort((p, q) => q[1] - p[1]) : [s], up = pair[0], dn = pair[1], xs = up[3], n = xs.length - 1, away = (xs[0] + xs[n]) / 2 > xl ? 1 : -1; let top = 0;
    for (let k = 0; k < n; k++) { const h = (away > 0 ? k + 1 : n - k) * rh; top = Math.max(top, h); if (h <= H + .02) b.box(xs[k], 0, up[1], xs[k + 1], h, up[2], tread); }
    if (dn) { b.box(xs[0], -.02, dn[1], xs[n], .002, dn[2], '#A29D94'); for (const x of dn[3]) b.box(x - .02, .002, dn[1], x + .02, .014, dn[2], '#7C786F');   // the flight to the floor below
      b.box(xs[0], 0, dn[2], xs[n], .95, up[1], '#8E7448', MAT.METAL, .6); }                                                                                      // balustrade between the flights
    for (const m of Zf) { const mx = (m[1] + m[2]) / 2; if ((away > 0 ? mx - xs[n] : xs[0] - mx) < 0 || Math.abs(mx - (away > 0 ? xs[n] : xs[0])) > 2) continue;   // the flight turning at the far end
      const zs = m[3].slice().sort((p, q) => q - p); for (let k = 0; k < zs.length - 1; k++) { const h = top + (k + 1) * rh; if (h <= H + .02) b.box(m[1], 0, zs[k + 1], m[2], h, zs[k], tread); } } });
  return { o: b.o.view().slice(), t: b.t.view().slice() };
}
function planParams(u) {
  const g = planGeo(u), e = g.ext, cx = (e[0] + e[2]) / 2, cz = (e[1] + e[3]) / 2, w = e[2] - e[0], d = e[3] - e[1];
  const lights = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) lights.push({ p: [e[0] + w * (i + .5) / 4, 5.5, e[1] + d * (j + .5) / 2], c: [1, .9, .78], k: 2.6, night: true, t: 2 });
  return { interior: false, aoR: .5, aoS: .95, lights, spots: [], wins: [], shadowMin: [e[0] - 2, -1, e[1] - 2], shadowMax: [e[2] + 2, 3.2, e[3] + 2],
    plan: { centre: [cx, .3, cz], w, d, ext: e } };
}
