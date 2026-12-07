import { tour, useTour } from '../tour/bridge.js';

const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export default function Hint() {
  useTour();
  const T = tour.api, gone = !!(T && T.S.hintGone);
  return <div id="hint" className={gone ? 'gone' : undefined}>{touch && T && T.S.ready ? 'Drag to explore · Pinch to zoom' : 'Drag to explore · Scroll to zoom'}</div>;
}
