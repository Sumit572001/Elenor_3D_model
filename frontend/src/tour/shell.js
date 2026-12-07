/* Things the page needs before (or without) the 3D engine: the asset paths of the header and loader, the service addresses,
   and a booking form that still opens if the engine cannot load at all. */
import ASSETS from '../engine/assets.json';
import { tour, uiNotify } from './bridge.js';

export const asset = p => (p && !/^(data:|https?:|\/)/.test(p) ? '/' + p : p);   // the manifest's paths are relative to the site root
const IS_PHONE_SHELL = typeof window !== 'undefined' && ((matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600) || window.innerWidth < 600);
export const LOGO = asset(IS_PHONE_SHELL && ASSETS.web ? 'assets/v11/core/phone/logo.png' : ASSETS.logo);
export const PHONE = '+91 89564 19999';
export const PHONE_HREF = 'tel:' + PHONE.replace(/\s/g, '');

/** Where "Book your private tour" requests go (config.js, see main.jsx). Empty: the form says plainly that nothing was sent. */
export function bookingEndpoint() {
  const c = (typeof window !== 'undefined' && window.ELENOR_CONFIG) || {};
  return typeof c.booking === 'string' ? c.booking.trim() : '';
}

// the booking dialog without the engine (it failed to load): React keeps its open state here
export const shell = { book: false, bookN: 0 };
export function openBooking(opts) {
  if (tour.api) { tour.api.openBooking(opts); return; }
  shell.book = true; shell.bookN++; uiNotify();
}
export function closeModals() {
  if (tour.api) { tour.api.closeModals(); return; }
  shell.book = false; uiNotify();
}
