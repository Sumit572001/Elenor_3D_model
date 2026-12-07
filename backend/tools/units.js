// Lists every residence in the tour's inventory (frontend/src/engine/legacy/inventory.js, transcribed from the brochure) as JSON.
// Regenerate src/units.json whenever that file changes:  node tools/units.js > src/units.json
import fs from 'node:fs';
import vm from 'node:vm';

const src = process.argv[2] || new URL('../../frontend/src/engine/legacy/inventory.js', import.meta.url);
const ctx = { console, window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(src, 'utf8') + '\nthis.INV = INV; this.buildInventory = buildInventory; this.STATUS = STATUS; this.PROJECT = PROJECT;', ctx);
ctx.buildInventory();
const rows = Object.values(ctx.INV.units).map(u => ({ id: u.id, tower: u.tower, floor: u.floor === 'D' ? 'Duplex level' : u.floor, unit: u.pos,
  configuration: u.cfg || '', sqft: u.plan ? u.plan.sqft : '', page: u.page || '', shown: !u.missing }));
process.stdout.write(JSON.stringify({ project: ctx.PROJECT, statuses: ctx.STATUS, units: rows }));
