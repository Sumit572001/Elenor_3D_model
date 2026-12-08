import { useState } from 'react';
import { tour, useTour } from '../tour/bridge.js';

/* Residence types (a 3D tour opened without choosing a unit on the tower): the side rail, a drop-down on phones. */
export default function UnitRail() {
  useTour();
  const [expanded, setExpanded] = useState(false);
  const T = tour.api, S = T.S;
  const show = S.mode === 'int' && !S.sel;
  return (
    <aside id="unitRail" aria-label="Residence types" className={[show && 'show', expanded && 'expanded'].filter(Boolean).join(' ') || undefined}>
      <h3>Residences <button id="railToggle" onClick={() => setExpanded(e => !e)}>All types ▾</button></h3>
      <div id="unitList">
        {T.UNITS.map((u, i) => (
          <button key={u.id} className={'unit' + (i === S.unit ? ' on' : '')}
            onPointerEnter={() => T.prefetchUnit && T.prefetchUnit(i)}
            onPointerDown={() => T.prefetchUnit && T.prefetchUnit(i)}
            onClick={() => { T.pickType(i); setExpanded(false); }}>
            <span className="un">{u.name}</span><span className="ua">{u.area}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
