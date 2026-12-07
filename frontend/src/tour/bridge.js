/* The bridge between the 3D engine and React.

   The engine keeps the tour's state in plain objects (S, RES, INV, QUAL …) and runs its own frame loop, so React never
   renders on a frame. When the engine changes something the page shows, it calls uiNotify(); React components that use
   useTour() then render again from that state.

   uiNotify() renders synchronously (flushSync): the engine measures the panels React has just drawn (to frame the camera
   beside them) straight after asking for them. Engine actions are therefore only ever called from event handlers,
   timers and the frame loop — never while React is rendering. */
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

let version = 0;
let depth = 0;
const listeners = new Set();

export function uiNotify() {
  version++;
  if (depth) return;                    // already drawing: the outer pass picks up this change too
  depth++;
  try { flushSync(() => { for (const l of listeners) l(); }); }
  finally { depth--; }
}

function subscribe(l) { listeners.add(l); return () => listeners.delete(l); }
const getVersion = () => version;

/** Re-render this component whenever the tour's state changes; returns the change counter. */
export function useTour() { return useSyncExternalStore(subscribe, getVersion, getVersion); }

/** The loaded engine (set once its module has run), or null while the page is still opening. */
export const tour = { api: null };
export function setTourApi(api) { tour.api = api; uiNotify(); }
