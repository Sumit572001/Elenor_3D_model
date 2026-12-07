'use strict';
/* =====================================================================
   RESIDENCE INVENTORY · one data source for the master layout, floor selector, floor plans and unit cards.
   Everything below is transcribed from the Nyati Elenor brochure (FINAL_Nyati_Elenor_E-Brochure.pdf, pages 9 and 27–52).
   Nothing here is live sales data: the brochure carries no availability or prices, so every unit's status starts as
   "not supplied". Live availability comes only from INVENTORY_ENDPOINT (see loadInventory) — or, for demonstrations,
   from ?inventory=sample, which is generated, labelled SAMPLE on screen and never mixed with real data.
   ===================================================================== */
const INVENTORY_ENDPOINT = (typeof window !== 'undefined' && window.ELENOR_CONFIG && typeof window.ELENOR_CONFIG.inventory === 'string' && window.ELENOR_CONFIG.inventory.trim()) || '';   // config.js / build.py --inventory → { updated, units: { "A-12-01": { status, price } } }
const PROJECT = { id: 'elenor', name: 'Nyati Elenor', place: 'Lulla Nagar, South Pune', rera: 'P52100078873' };
const SQM_SQFT = 10.7639;

/* Unit plans: one per brochure unit-plan page (areas in sq.m. as printed; sq.ft. as printed on the page).
   pos = the unit highlighted on the page's key plan. tour = the 3D residence built from the brochure (data.js UNITS id),
   hand = how this page relates to the page the 3D residence was built from ('same', 'rotated' = same plan turned 180°,
   'mirror' = mirror image). note = any difference between this page and the modelled page. */
const UNIT_PLANS = {
  29: { tower: 'A', cfg: '3 BHK', title: '3 BHK Refuge Unit Plan', pos: '01', flat: 151.52, bal: 21.54, util: 4.48, total: 177.54, sqft: 1911, tour: 'u3', hand: 'same' },
  30: { tower: 'A', cfg: '3.5 BHK', title: '3.5 BHK Unit Plan (Refuge Floor)', pos: '02', flat: 141.27, bal: 20.91, util: 4.05, total: 166.23, sqft: 1789, tour: 'u35', hand: 'same',
        note: 'The 3D residence is the typical-floor 3.5 BHK (page 31, 1,798 sq.ft.); this refuge-floor version has 0.76 sq.m. less balcony.' },
  31: { tower: 'A', cfg: '3.5 BHK', title: '3.5 BHK Unit Plan', pos: '02', flat: 141.35, bal: 21.67, util: 4.05, total: 167.07, sqft: 1798, tour: 'u35', hand: 'same' },
  32: { tower: 'A', cfg: '3.5 BHK', title: '3.5 BHK Unit Plan', pos: '03', flat: 141.35, bal: 21.67, util: 4.05, total: 167.07, sqft: 1798, tour: 'u35', hand: 'mirror' },
  33: { tower: 'A', cfg: '4.5 BHK', title: '4.5 BHK Unit Plan', pos: '01', flat: 189.99, bal: 21.54, util: 4.48, total: 216.01, sqft: 2325, tour: 'u45', hand: 'same' },
  34: { tower: 'A', cfg: '4.5 BHK', title: '4.5 BHK Unit Plan', pos: '04', flat: 189.99, bal: 21.54, util: 4.48, total: 216.01, sqft: 2325, tour: 'u45', hand: 'mirror' },
  35: { tower: 'A', cfg: '4.5 BHK Duplex', title: '4.5 BHK Duplex', pos: '02', flat: 240.37, bal: 31.65, util: 4.87, total: 276.89, sqft: 2980, tour: 'u45d', hand: 'same' },
  36: { tower: 'A', cfg: '4.5 BHK Duplex', title: '4.5 BHK Duplex', pos: '03', flat: 240.37, bal: 31.65, util: 4.87, total: 276.89, sqft: 2980, tour: 'u45d', hand: 'mirror' },
  37: { tower: 'A', cfg: '6.5 BHK Duplex', title: '6.5 BHK Duplex', pos: '01', flat: 332.94, bal: 33.67, util: 4.48, total: 371.09, sqft: 3994, tour: 'u65d', hand: 'same' },
  38: { tower: 'A', cfg: '6.5 BHK Duplex', title: '6.5 BHK Duplex', pos: '04', flat: 332.94, bal: 33.67, util: 4.48, total: 371.09, sqft: 3994, tour: 'u65d', hand: 'mirror' },
  43: { tower: 'B', cfg: '3 BHK', title: '3 BHK Refuge Unit Plan', pos: '02', flat: 187.22, bal: 25.15, util: 6.71, total: 219.08, sqft: 2358, tour: null, hand: null,
        note: 'This plan differs from the Tower A 3 BHK, and no 3D residence has been built for it yet.' },
  44: { tower: 'B', cfg: '3.5 BHK', title: '3.5 BHK Unit Plan', pos: '01', flat: 141.35, bal: 21.67, util: 4.05, total: 167.07, sqft: 1798, tour: 'u35', hand: 'mirror' },
  45: { tower: 'B', cfg: '3.5 BHK', title: '3.5 BHK Unit Plan', pos: '04', flat: 141.35, bal: 21.67, util: 4.05, total: 167.07, sqft: 1798, tour: 'u35', hand: 'rotated' },
  46: { tower: 'B', cfg: '3.5 BHK', title: '3.5 BHK Unit Plan (Refuge Floor)', pos: '01', flat: 141.27, bal: 20.91, util: 4.05, total: 166.23, sqft: 1789, tour: 'u35', hand: 'mirror',
        note: 'The 3D residence is the typical-floor 3.5 BHK (page 31, 1,798 sq.ft.); this refuge-floor version has 0.76 sq.m. less balcony.' },
  47: { tower: 'B', cfg: '4 BHK', title: '4 BHK Refuge Unit Plan', pos: '02', flat: 190.00, bal: 21.86, util: 6.71, total: 218.57, sqft: 2353, tour: 'u4', hand: 'same' },
  48: { tower: 'B', cfg: '4.5 BHK', title: '4.5 BHK Unit Plan', pos: '03', flat: 189.99, bal: 21.54, util: 4.48, total: 216.01, sqft: 2325, tour: 'u45', hand: 'rotated' },
  49: { tower: 'B', cfg: '4.5 BHK Grand', title: '4.5 BHK Grand Unit Plan', pos: '02', flat: 224.31, bal: 25.15, util: 6.71, total: 256.17, sqft: 2757, tour: 'u45g', hand: 'same' },
  50: { tower: 'B', cfg: '5.5 BHK', title: '5.5 BHK Unit Plan', pos: '02', flat: 227.92, bal: 21.54, util: 6.71, total: 256.17, sqft: 2757, tour: 'u55', hand: 'same' },
  51: { tower: 'B', cfg: '4.5 BHK Duplex', title: '4.5 BHK Duplex', pos: '04', flat: 240.37, bal: 31.65, util: 4.87, total: 276.89, sqft: 2980, tour: 'u45d', hand: 'rotated' },
  52: { tower: 'B', cfg: '6.5 BHK Duplex', title: '6.5 BHK Duplex', pos: '03', flat: 333.12, bal: 33.67, util: 4.48, total: 371.27, sqft: 3996, tour: 'u65d', hand: 'rotated',
        note: 'The 3D residence is the Tower A 6.5 BHK duplex (page 37, 332.94 sq.m. flat carpet); the Tower B plan prints 333.12 sq.m.' }
};

/* Unit outlines on the brochure floor plans, in the 1010 × 860 frame of img/planNN.jpg (traced from the walls).
   R = refuge area. Duplex levels have no brochure floor plan: their units are placed on the key-plan schematic. */
const _A = { '02': [[552,160],[940,160],[940,445],[632,445],[632,345],[552,345]], '03': [[552,834],[940,834],[940,549],[632,549],[632,649],[552,649]],
             '04': [[45,834],[552,834],[552,649],[500,649],[500,549],[45,549]] };
const _B = { '01': [[45,160],[418,160],[418,340],[340,340],[340,418],[300,418],[300,440],[45,440]],
             '03': [[418,820],[905,820],[905,525],[575,525],[575,540],[520,540],[520,580],[470,580],[470,640],[418,640]],
             '04': [[45,820],[418,820],[418,640],[340,640],[340,562],[300,562],[300,540],[230,540],[230,510],[45,510]] };
const PLAN_OUTLINES = {
  27: Object.assign({ '01': [[45,160],[552,160],[552,345],[500,345],[500,445],[45,445]] }, _A),
  28: Object.assign({ '01': [[45,160],[467,160],[467,322],[432,322],[432,445],[45,445]], R: [[467,160],[552,160],[552,350],[500,350],[500,445],[432,445],[432,322],[467,322]] }, _A),
  39: Object.assign({ '02': [[418,160],[950,160],[950,460],[765,460],[765,440],[520,440],[520,400],[470,400],[470,340],[418,340]] }, _B),
  40: Object.assign({ '02': [[418,160],[950,160],[950,460],[765,460],[765,440],[520,440],[520,400],[470,400],[470,340],[418,340]] }, _B),
  41: Object.assign({ '02': [[502,160],[950,160],[950,460],[765,460],[765,440],[540,440],[540,345],[502,345]], R: [[418,160],[502,160],[502,345],[540,345],[540,420],[472,420],[472,340],[418,340]] }, _B),
  42: Object.assign({ '02': [[502,160],[950,160],[950,460],[765,460],[765,432],[573,432],[573,393],[540,393],[540,300],[502,300]], R: [[418,160],[502,160],[502,300],[540,300],[540,400],[473,400],[473,337],[418,337]] },
                    _B, { '01': [[45,160],[418,160],[418,337],[343,337],[343,407],[307,407],[307,440],[45,440]],
                          '03': [[418,820],[905,820],[905,530],[573,530],[573,545],[520,545],[520,585],[470,585],[470,640],[418,640]],
                          '04': [[45,820],[418,820],[418,640],[343,640],[343,575],[307,575],[307,523],[45,523]] })
};
/* key-plan schematic for the duplex levels (400 × 300 frame): the four positions as the brochure key plans draw them */
const KEY_OUTLINES = { '01': [[20,30],[188,30],[188,128],[150,128],[150,140],[20,140]], '02': [[212,30],[380,30],[380,140],[250,140],[250,128],[212,128]],
                       '04': [[20,160],[150,160],[150,172],[188,172],[188,270],[20,270]], '03': [[250,160],[380,160],[380,270],[212,270],[212,172],[250,172]] };

/* Floor types exactly as the brochure lists them. 'D' = the duplex level (the brochure does not print its floor numbers). */
const FLOOR_TYPES = [
  { id: 'A-typ', tower: 'A', page: 27, floors: [1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14, 15, 17, 18, 19, 20, 22, 23, 24, 25, 27, 28, 29], terrace: [1, 8, 9],
    units: { '01': 33, '02': 31, '03': 32, '04': 34 } },
  { id: 'A-ref', tower: 'A', page: 28, floors: [7, 11, 16, 21, 26, 30], terrace: [7], refuge: true, units: { '01': 29, '02': 30, '03': 32, '04': 34 } },
  { id: 'A-dup', tower: 'A', page: null, floors: ['D'], duplex: true, units: { '01': 37, '02': 35, '03': 36, '04': 38 } },
  { id: 'B-low', tower: 'B', page: 39, floors: [1, 2, 3, 4, 5, 6, 8], terrace: [1, 8], units: { '01': 44, '02': 50, '03': 48, '04': 45 } },
  { id: 'B-7', tower: 'B', page: 42, floors: [7], terrace: [7], refuge: true, units: { '01': 46, '02': 47, '03': 48, '04': 45 } },
  { id: 'B-typ', tower: 'B', page: 40, floors: [9, 10, 12, 13, 14, 15, 17, 18, 19, 20, 22, 23, 24, 25, 27, 28, 29], terrace: [9], units: { '01': 44, '02': 49, '03': 48, '04': 45 } },
  { id: 'B-ref', tower: 'B', page: 41, floors: [11, 16, 21, 26, 30], refuge: true, units: { '01': 46, '02': 43, '03': 48, '04': 45 } },
  { id: 'B-dup', tower: 'B', page: null, floors: ['D'], duplex: true, units: { '03': 52, '04': 51 }, unshown: ['01', '02'] }
];
const TOWERS = {
  A: { id: 'A', name: 'Tower A', x0: -37.98, x1: 0, outer: ['01', '04'], adj: 'Tower B',
       mp: [[307, 105], [645, 105], [645, 352], [307, 352]] },        // master-plan outline (img/masterplan.jpg, 1500 × 947)
  B: { id: 'B', name: 'Tower B', x0: 0, x1: 40.63, outer: ['02', '03'], adj: 'Tower A',
       mp: [[645, 105], [990, 105], [990, 352], [645, 352]] }
};
/* the 3D model's floor stack (scenes.js buildExterior): first residential floor at 10 m, 3.2 m floor to floor, duplex level = the two levels above floor 30 */
const STACK = { FL0: 7.8, FH: 3.3, levels: 30, dupLevels: 2 };   // DWG sections: 1st residential floor RL 107.10 (ground floor RL 99.30 = 0), 3.30 m floor to floor

const INV = { units: {}, floors: {}, source: 'brochure', updated: null, error: null, sample: false, loading: false };
const ordSuf = n => { const t = n % 100; return t >= 11 && t <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'; };
const ord = n => n === 'D' ? 'Duplex level' : n + ordSuf(n) + ' floor';
const fmtSqft = v => v.toLocaleString('en-IN');
const VIEW_SIDE = p => p === '01' || p === '02' ? 'hill' : 'city';

function buildInventory() {
  INV.units = {}; INV.floors = {};
  for (const ft of FLOOR_TYPES) for (const f of ft.floors) {
    const fid = ft.tower + '-' + f, floor = { id: fid, tower: ft.tower, n: f, type: ft, units: [] };
    for (const pos of ['01', '02', '03', '04']) {
      const pg = ft.units[pos], P = pg ? UNIT_PLANS[pg] : null, id = fid + '-' + pos;
      const u = { id, project: PROJECT.id, tower: ft.tower, floor: f, floorId: fid, pos, page: pg || null, plan: P,
        cfg: P ? P.cfg : null, missing: !P, view: VIEW_SIDE(pos), outer: TOWERS[ft.tower].outer.includes(pos),
        terrace: !!(ft.terrace && ft.terrace.includes(f)), status: null, price: null };
      INV.units[id] = u; floor.units.push(u);
    }
    INV.floors[fid] = floor;
  }
}
const towerFloors = t => Object.values(INV.floors).filter(f => f.tower === t).sort((a, b) => (b.n === 'D' ? 99 : b.n) - (a.n === 'D' ? 99 : a.n));
const STATUS = { available: 'Available', reserved: 'Reserved', sold: 'Sold', hold: 'On hold' };

/* live availability: only from the configured endpoint (validated), or the labelled sample */
async function loadInventory(q) {
  if (q.get('inventory') === 'sample') { applySample(); return; }
  if (!INVENTORY_ENDPOINT) { INV.source = 'brochure'; return; }
  INV.loading = true;
  const clear = () => { for (const u of Object.values(INV.units)) { u.status = null; u.price = null; } };   // a reload replaces, never merges: a unit taken off the feed goes back to 'on request'
  try {
    const r = await fetch(INVENTORY_ENDPOINT, { cache: 'no-store' });
    if (!r.ok) throw new Error('inventory endpoint answered ' + r.status);
    const j = await r.json(); if (!j || typeof j.units !== 'object') throw new Error('inventory feed has no "units" object');
    let n = 0, bad = 0; clear();
    for (const [id, v] of Object.entries(j.units)) { const u = INV.units[id];
      if (!u || !v || (v.status != null && !STATUS[v.status])) { bad++; continue; }
      u.status = v.status || null; u.price = typeof v.price === 'number' && v.price > 0 ? v.price : null; n++; }
    if (bad) console.warn('inventory: ' + bad + ' entries did not match a brochure unit or a known status and were ignored');
    INV.source = 'live'; INV.updated = j.updated || null; INV.count = n; INV.error = null; INV.loadedAt = Date.now();
  } catch (err) { console.error('inventory:', err); clear(); INV.error = 'Live availability could not be loaded (' + err.message + '). Status is shown as not supplied.'; INV.source = 'brochure'; }
  INV.loading = false;
}
function applySample() { // deterministic demonstration data — flagged on every screen that shows it
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const u of Object.values(INV.units)) { if (u.missing) continue; const r = R(); u.status = r < .55 ? 'available' : r < .7 ? 'reserved' : r < .95 ? 'sold' : 'hold'; }
  INV.source = 'sample'; INV.sample = true;
}

/* consistency checks against the brochure arithmetic (run in the test harness; problems are reported, never hidden) */
function checkInventory() {
  const out = [];
  for (const [pg, P] of Object.entries(UNIT_PLANS)) {
    const sum = +(P.flat + P.bal + P.util).toFixed(2); if (Math.abs(sum - P.total) > .011) out.push(`p${pg}: ${P.flat} + ${P.bal} + ${P.util} = ${sum} ≠ ${P.total}`);
    const ft = Math.round(P.total * SQM_SQFT); if (Math.abs(ft - P.sqft) > 1) out.push(`p${pg}: ${P.total} sq.m. = ${ft} sq.ft. ≠ ${P.sqft}`);
    if (P.tour && typeof UNITS !== 'undefined' && !UNITS.some(u => u.id === P.tour)) out.push(`p${pg}: 3D residence ${P.tour} missing`); }
  for (const ft of FLOOR_TYPES) for (const [pos, pg] of Object.entries(ft.units)) { const P = UNIT_PLANS[pg];
    if (P.tower !== ft.tower) out.push(`${ft.id} ${pos}: page ${pg} is a Tower ${P.tower} plan`);
    if (P.pos !== pos) out.push(`${ft.id} ${pos}: page ${pg} key plan highlights unit ${P.pos}`);
    if (ft.page && !PLAN_OUTLINES[ft.page][pos]) out.push(`${ft.id} ${pos}: no outline on page ${ft.page}`); }
  const seen = new Set(); for (const ft of FLOOR_TYPES) for (const f of ft.floors) { const k = ft.tower + f; if (seen.has(k)) out.push('floor listed twice: ' + k); seen.add(k); }
  for (const t of ['A', 'B']) for (let f = 1; f <= 30; f++) if (!seen.has(t + f)) out.push(`Tower ${t} floor ${f} missing`);
  return out;
}
