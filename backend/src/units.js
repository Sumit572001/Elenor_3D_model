/* The residences of Nyati Elenor, exactly as the tour lists them (generated from the tour's inventory.js by tools/units.js, which
   transcribes the brochure). The backend accepts availability and enquiries only for these units. */
import fs from 'node:fs';

const D = JSON.parse(fs.readFileSync(new URL('./units.json', import.meta.url), 'utf8'));
export const PROJECT = D.project;
export const STATUSES = D.statuses;                                    // { available: 'Available', … }
export const UNITS = Object.fromEntries(D.units.map(u => [u.id, u]));  // id -> { tower, floor, unit, configuration, sqft, page, shown }
export const SHOWN = Object.fromEntries(D.units.filter(u => u.shown).map(u => [u.id, u]));
export const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

const floorKey = u => (u.floor === 'Duplex level' ? 99 : Number(u.floor));
/** Tower A then B, top floor first, units 01–04 */
export function ordered() {
  return Object.values(UNITS).sort((a, b) => (a.tower < b.tower ? -1 : a.tower > b.tower ? 1 : 0) || floorKey(b) - floorKey(a) || (a.unit < b.unit ? -1 : a.unit > b.unit ? 1 : 0));
}
export function label(uid) {
  const u = has(UNITS, uid) ? UNITS[uid] : null;
  if (!u) return uid;
  const fl = u.floor === 'Duplex level' ? u.floor : `Floor ${u.floor}`;
  return `Tower ${u.tower} · ${fl} · Unit ${u.unit} · ${u.configuration || 'not in the brochure'}`;
}
