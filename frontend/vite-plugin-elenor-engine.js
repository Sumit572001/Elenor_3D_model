/* Builds the 3D engine into one ES module: `import tour from 'virtual:elenor-engine'`.

   The engine files share one scope (they were written as one script: each uses the others' top-level names), so they are
   joined in their load order rather than imported one by one. The module receives the asset manifest and the UI notifier,
   and exports one object with the state and actions React uses. Vite then minifies and code-splits it like any module,
   so the engine downloads in parallel with the poster, after the page has already drawn. */
import fs from 'node:fs';
import path from 'node:path';

const ORDER = [
  'legacy/engine.js', 'legacy/data.js', 'legacy/inventory.js', 'legacy/context_data.js', 'legacy/context.js', 'legacy/vehicles.js',
  'legacy/scenes.js', 'legacy/site.js', 'legacy/flats.js', 'legacy/plans_data.js', 'legacy/core_data.js',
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
    'resClose', 'resGrab', 'resHover', 'resFilter', 'resTourType', 'resEnter3D', 'selBack', 'diveTo', 'stopAuto', 'startAuto'],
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
  return {
    name: 'elenor-engine',
    resolveId(id) { return id === VID ? RID : null; },
    // the engine chunk and the 3D canvas chunk (React Three Fiber + three.js) start downloading with the page (modulepreload),
    // not after React has drawn it
    transformIndexHtml: { order: 'post', handler(html, ctx) {
      if (!ctx.bundle) return html;
      const want = id => id === RID || /src[\\/]components[\\/]TourCanvas\.jsx$/.test(id || '');
      const cs = Object.values(ctx.bundle).filter(x => x.type === 'chunk' && want(x.facadeModuleId));
      const files = new Set(cs.flatMap(c => [c.fileName, ...c.imports]));
      return [...files].filter(f => !html.includes(f)).map(f => ({ tag: 'link', attrs: { rel: 'modulepreload', href: '/' + f, crossorigin: '' }, injectTo: 'head' })); } },
    load(id) {
      if (id !== RID) return null;
      const parts = ORDER.map(f => { const p = path.join(dir, f); this.addWatchFile(p);
        return `/* ===== ${f} ===== */\n` + fs.readFileSync(p, 'utf8').replace(/^'use strict';\s*/, ''); });
      const assets = path.join(dir, 'assets.json'), bridge = path.join(root, 'src/tour/bridge.js');
      const all = [...API.state, ...API.data, ...API.helpers, ...API.actions];
      const body = [`import ASSETS from ${JSON.stringify(assets)};`, `import { uiNotify } from ${JSON.stringify(bridge)};`, ...parts].join('\n');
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
