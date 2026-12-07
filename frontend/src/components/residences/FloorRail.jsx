import { tour, useTour } from '../../tour/bridge.js';

const st = u => 'st-' + (u.missing ? 'miss' : u.status || 'none');

/* The floor scale beside the open tower (along the bottom on phones). */
export default function FloorRail() {
  useTour();
  const T = tour.api, R = T.RES, S = T.S;
  const on = R.open && S.mode === 'ext' && !R.list;
  const floors = R.tower && !R.list ? T.towerFloors(R.tower).slice().reverse() : null;
  return (
    <nav id="floorRail" hidden={!(on && R.tower)} aria-label="Floors">
      {floors && (
        <>
          <div className="fr-h">Tower {R.tower}<small>Floors</small></div>
          <div className="fr-l">
            {floors.map(f => (
              <button key={f.n} className={'fr-f' + (f.n === R.floor ? ' on' : '')} data-f={f.n} aria-label={T.ord(f.n)}
                onClick={() => T.resFloor(f.n)} onPointerEnter={() => T.resHover('hoverF', f.n)} onPointerLeave={() => T.resHover('hoverF', null)}>
                <span>{f.n === 'D' ? 'D' : f.n}</span><i>{f.units.map(u => <em key={u.id} className={st(u)} />)}</i>
              </button>
            ))}
          </div>
        </>
      )}
    </nav>
  );
}
