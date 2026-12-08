/* Builds the 3D engine into one ES module: `import tour from 'virtual:elenor-engine'`.

   The engine files share one scope (they were written as one script: each uses the others' top-level names), so they are
   joined in their load order rather than imported one by one. The module receives the asset manifest and the UI notifier,
   and exports one object with the state and actions React uses. Vite then minifies and code-splits it like any module,
   so the engine downloads in parallel with the poster, after the page has already drawn. */
import fs from 'node:fs';
import path from 'node:path';

const ORDER = [
  'legacy/engine.js', 'legacy/data.js', 'legacy/inventory.js', 'legacy/context.js', 'legacy/vehicles.js',
  'legacy/scenes.js', 'legacy/site.js', 'legacy/flats.js', 'legacy/core_data.js',
  'core/app-core.js', 'core/explorer-core.js',
];

// what React reads (state, data, helpers) and calls (actions)
const API = {
  state: ['S', 'RES', 'INV', 'DEV', 'QUAL', 'MEDIA', 'BOOK', 'NOGL', 'RV', 'ASSETS', 'TOD'],
  data: ['UNITS', 'ROOM_KEYS', 'ROOM_NAMES', 'EXTERIOR_VIEWS', 'TOWERS', 'STATUS', 'CFG_ORDER', 'PLAN_OUTLINES', 'KEY_OUTLINES', 'QNAME',
    'PHONE', 'BOOKING_ENDPOINT', 'STEP_HINT', 'TOUR_LITE'],
  helpers: ['ord', 'fmtSqft', 'statusTxt', 'priceTxt', 'viewTxt', 'unitTitle', 'cfgShort', 'centroid', 'poly', 'towerFloors', 'unitXf', 'fmtUpdated',
    'captionData', 'viewChips', 'selCardData', 'planView', 'inTower', 'bookingSelection', 'sheetMode', 'fsEl', 'modalOpen'],
  actions: ['boot', 'setMode', 'goView', 'goRoom', 'pickChip', 'pickType', 'setTod', 'setShot', 'toggleAuto', 'toggleFS', 'setQuality',
    'openCapMedia', 'openMedia', 'mediaShow', 'openBooking', 'closeModals', 'resTower', 'resFloor', 'resUnit', 'resGoto', 'resCrumb', 'resList',
    'resClose', 'resGrab', 'resHover', 'resFilter', 'resTourType', 'resEnter3D', 'selBack', 'diveTo', 'stopAuto', 'startAuto',
    'prefetchUnit', 'prefetchRoom'],
};
/* Debugging and automated tests: with ?debug=1, or in a browser driven by automation (navigator.webdriver), every top-level name of
   the engine is reachable from the console as a global, as it was when the tour was one classic script. Visitors get a clean window. */
function topLevelNames(ast) {
  const out = [], pat = n => { if (!n) return;
    if (n.type === 'Identifier') out.push(n.name);
    else if (n.type === 'ObjectPattern') n.properties.forEach(p => pat(p.type === 'RestElement' ? p.argument : p.value));
    else if (n.type === 'ArrayPattern') n.elements.forEach(pat);
    else if (n.type === 'AssignmentPattern') pat(n.left);
    else if (n.type === 'RestElement') pat(n.argument); };
  for (const n of ast.body) {
    if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id) out.push(n.id.name);
    else if (n.type === 'VariableDeclaration') n.declarations.forEach(d => pat(d.id));
  }
  return [...new Set(out)];
}

export default function elenorEngine({ root }) {
  const VID = 'virtual:elenor-engine', RID = '\0' + VID, dir = path.join(root, 'src/engine');
  const UNIT_PFX = 'virtual:elenor-unit/', R_UNIT_PFX = '\0' + UNIT_PFX;
  const ZONE_PFX = 'virtual:elenor-ext-zone/', R_ZONE_PFX = '\0' + ZONE_PFX;
  let _flatsCache = null, _ctxCache = null;
  const getFlats = () => {
    if (_flatsCache) return _flatsCache;
    const raw = fs.readFileSync(path.join(dir, 'legacy/plans_data.js'), 'utf8');
    _flatsCache = new Function(raw + '; return FLATS;')();
    return _flatsCache;
  };
  const getCtxZones = () => {
    if (_ctxCache) return _ctxCache;
    const raw = fs.readFileSync(path.join(dir, 'legacy/context_data.js'), 'utf8');
    const c = new Function(raw + '; return CTX;')();
    const nearDist = (pts, r = 380) => pts.some(p => Math.hypot(p[0], p[1]) <= r);
    const roadsNear = [], roadsFar = [], bldNear = [], bldFar = [];
    (c.roads || []).forEach((r, i) => (nearDist(r.p) ? roadsNear : roadsFar).push([i, r]));
    (c.bld || []).forEach((b, i) => (nearDist(b.p) ? bldNear : bldFar).push([i, b]));
    _ctxCache = {
      near: { elev: c.elev, everett: c.everett, trees: c.trees, places: c.places, north: c.north, roads: roadsNear, bld: bldNear },
      far: { roads: roadsFar, bld: bldFar },
    };
    return _ctxCache;
  };
  return {
    name: 'elenor-engine',
    resolveId(id) {
      if (id === VID) return RID;
      if (id.startsWith(UNIT_PFX)) return '\0' + id;
      if (id.startsWith(ZONE_PFX)) return '\0' + id;
      return null;
    },
    // the engine chunk and the 3D canvas chunk (React Three Fiber + three.js) start downloading with the page (modulepreload),
    // not after React has drawn it
    transformIndexHtml: { order: 'post', handler(html, ctx) {
      if (!ctx.bundle) return html;
      const want = id => id === RID || /src[\\/]components[\\/]TourCanvas\.jsx$/.test(id || '');
      const cs = Object.values(ctx.bundle).filter(x => x.type === 'chunk' && want(x.facadeModuleId));
      const files = new Set(cs.flatMap(c => [c.fileName, ...c.imports]));
      return [...files].filter(f => !html.includes(f)).map(f => ({ tag: 'link', attrs: { rel: 'modulepreload', href: '/' + f, crossorigin: '' }, injectTo: 'head' })); } },
    load(id) {
      if (id.startsWith(R_UNIT_PFX)) {
        const uid = id.slice(R_UNIT_PFX.length), p = path.join(dir, 'legacy/plans_data.js');
        this.addWatchFile(p);
        const u = getFlats()[uid];
        if (!u) return 'export default null;';
        return `export default ${JSON.stringify(u)};`;
      }
      if (id.startsWith(R_ZONE_PFX)) {
        const zk = id.slice(R_ZONE_PFX.length), p = path.join(dir, 'legacy/context_data.js');
        this.addWatchFile(p);
        const z = getCtxZones()[zk];
        return `export default ${JSON.stringify(z || {})};`;
      }
      if (id !== RID) return null;
      const plansPath = path.join(dir, 'legacy/plans_data.js'); this.addWatchFile(plansPath);
      const ctxPath = path.join(dir, 'legacy/context_data.js'); this.addWatchFile(ctxPath);
      const F = getFlats(), meta = {};
      for (const [k, v] of Object.entries(F)) {
        const lv0 = (v.levels && v.levels[0]) || v;
        const bx = lv0.walls.reduce((a, w) => [Math.min(a[0], w[0]), Math.min(a[1], w[1]), Math.max(a[2], w[2]), Math.max(a[3], w[3])], [1e9, 1e9, -1e9, -1e9]);
        const lvY = (v.levels || [v]).map(l => l.y || 0);
        meta[k] = { bbox: bx, stops: v.stops, lvY };
      }
      const unitIds = Object.keys(F);
      const splitGlue = `
let CTX = null;
const FLAT_META = ${JSON.stringify(meta)};
const FLATS = {};
const _unitLoaders = { ${unitIds.map(k => `${JSON.stringify(k)}: () => import(${JSON.stringify(UNIT_PFX + k)})`).join(', ')} };
const _unitPending = {};
function ensureUnitSpec(id) {
  if (FLATS[id]) return Promise.resolve(FLATS[id]);
  if (_unitPending[id]) return _unitPending[id];
  const fn = _unitLoaders[id];
  if (!fn) return Promise.resolve(null);
  return (_unitPending[id] = fn().then(m => { FLATS[id] = m.default; delete _unitPending[id]; return FLATS[id]; }));
}
let _ctxPending = null;
function ensureExtContext() {
  if (CTX && CTX._complete) return Promise.resolve(CTX);
  if (_ctxPending) return _ctxPending;
  _ctxPending = Promise.all([
    import(${JSON.stringify(ZONE_PFX + 'near')}),
    import(${JSON.stringify(ZONE_PFX + 'far')}),
  ]).then(([n, f]) => {
    const a = n.default, b = f.default, roads = [], bld = [];
    for (const [i, v] of [...(a.roads || []), ...(b.roads || [])]) roads[i] = v;
    for (const [i, v] of [...(a.bld || []), ...(b.bld || [])]) bld[i] = v;
    CTX = { elev: a.elev, everett: a.everett, trees: a.trees, places: a.places, north: a.north, roads, bld, _complete: true };
    REAL_CTX = true;
    return CTX;
  });
  return _ctxPending;
}
`;
      const parts = ORDER.map(f => { const p = path.join(dir, f); this.addWatchFile(p);
        return `/* ===== ${f} ===== */\n` + fs.readFileSync(p, 'utf8').replace(/^'use strict';\s*/, ''); });
      const assets = path.join(dir, 'assets.json'), bridge = path.join(root, 'src/tour/bridge.js');
      const all = [...API.state, ...API.data, ...API.helpers, ...API.actions];
      const body = [`import ASSETS from ${JSON.stringify(assets)};`, `import { uiNotify } from ${JSON.stringify(bridge)};`, splitGlue, ...parts].join('\n');
      const names = topLevelNames(this.parse(body)).filter(n => n !== 'ASSETS' && n !== 'uiNotify').concat(['ASSETS']);
      const missing = all.filter(n => !names.includes(n));
      if (missing.length) this.error('elenor-engine: the API lists names the engine does not define: ' + missing.join(', '));
      return [
        body,
        '/* ===== exports ===== */',
        `const api = { ${all.join(', ')} };`,
        "if (typeof navigator !== 'undefined' && (navigator.webdriver || /[?&]debug(=|&|$)/.test(location.search))) {",
        `  const g = { ${names.map(k => `${k}: () => ${k}`).join(', ')} };`,
        '  for (const k in g) if (!(k in window)) Object.defineProperty(window, k, { configurable: true, get: g[k] });',
        '}',
        'export default api;',
      ].join('\n');
    },
  };
}
