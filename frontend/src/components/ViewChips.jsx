import { useLayoutEffect, useRef } from 'react';
import { tour, useTour } from '../tour/bridge.js';

export default function ViewChips() {
  useTour();
  const T = tour.api, nav = useRef(null);
  const chips = T && T.S.ready ? T.viewChips() : [];
  const on = (chips.find(c => c.on) || {}).key || '';
  useLayoutEffect(() => {   // phones: keep the active chip in view
    const vw = nav.current, el = vw && vw.querySelector('.on');
    if (el && vw.scrollWidth > vw.clientWidth) vw.scrollLeft = el.offsetLeft - (vw.clientWidth - el.offsetWidth) / 2;
  }, [on, chips.length]);
  return (
    <nav id="views" ref={nav} aria-label="Views">
      {chips.map(c => (
        <button key={c.key} className={'chip' + (c.on ? ' on' : '')}
          onPointerEnter={() => c.key[0] !== 'v' && T.prefetchRoom && T.prefetchRoom(c.key)}
          onPointerDown={() => c.key[0] !== 'v' && T.prefetchRoom && T.prefetchRoom(c.key)}
          onClick={() => T.pickChip(c.key)}>
          <span className="n">{c.n}</span>{c.label}
        </button>
      ))}
    </nav>
  );
}
