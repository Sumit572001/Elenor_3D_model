import { tour, useTour } from '../../tour/bridge.js';
import Crumbs from './Crumbs.jsx';

const st = u => 'st-' + (u.missing ? 'miss' : u.status || 'none');

/* On the tower: the selection trail, the step hint and the residences of the open floor. */
export default function ResBar() {
  useTour();
  const T = tour.api, R = T.RES, S = T.S;
  const show = R.open && S.mode === 'ext';
  const f = R.step === 'plan' && !R.list && R.tower ? T.INV.floors[R.tower + '-' + R.floor] : null;
  return (
    <div id="resBar" hidden={!show}>
      <div className="rb-l">
        <div className="rb-k">Residences · Nyati Elenor</div>
        <nav id="rbCrumbs" className="rb-crumbs" aria-label="Your selection">{show && <Crumbs T={T} first="Towers" />}</nav>
        <p id="rbHint">{show ? T.STEP_HINT[R.step] : ''}</p>
        <div id="rbUnits" className="rb-units" role="group" aria-label="Residences on this floor">
          {f && f.units.map(u => (
            <button key={u.id} className={'rb-u ' + st(u) + (u.id === R.unit ? ' on' : '')} data-u={u.missing ? '' : u.id} disabled={u.missing} title={T.statusTxt(u)}
              onClick={u.missing ? undefined : () => T.resUnit(u.id)}
              onPointerEnter={u.missing ? undefined : () => { T.resHover('hoverU', u.pos); if (u.plan && u.plan.tour && T.prefetchUnit) T.prefetchUnit(u.plan.tour); }}
              onPointerDown={u.missing ? undefined : () => { if (u.plan && u.plan.tour && T.prefetchUnit) T.prefetchUnit(u.plan.tour); }}
              onPointerLeave={u.missing ? undefined : () => T.resHover('hoverU', null)}>
              <b>{u.pos}</b>{T.cfgShort(u.cfg)}
            </button>
          ))}
        </div>
      </div>
      <div className="rb-r">
        <button id="rbList" className="rb-btn" aria-pressed={!!R.list} onClick={() => T.resList(!R.list)}>
          {R.list ? <><span className="lg">Back to the tower</span><span className="sm">Tower</span></> : <><span className="lg">List &amp; floor plans</span><span className="sm">Plans</span></>}
        </button>
        <button id="rbClose" className="rb-x" aria-label="Close residences" onClick={() => T.resClose()}>×</button>
      </div>
    </div>
  );
}
