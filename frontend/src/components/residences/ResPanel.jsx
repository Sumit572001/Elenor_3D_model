import { useState } from 'react';
import { tour, useTour } from '../../tour/bridge.js';
import Crumbs from './Crumbs.jsx';

/* The brochure list and floor plans beside the tower (a bottom sheet on phones):
   master plan → tower → floor → floor plan → residence → its 3D tour → enquiry. Every fact comes from INV (inventory.js). */
const st = u => 'st-' + (u.missing ? 'miss' : u.status || 'none');
const keyAct = fn => e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };

function Legend({ T }) {
  if (T.INV.source === 'brochure') return <div className="rp-leg"><span><i className="st-none" />Availability on request</span><span><i className="st-miss" />Not shown in the brochure</span></div>;
  return <div className="rp-leg">{Object.entries(T.STATUS).map(([k, v]) => <span key={k}><i className={'st-' + k} />{v}</span>)}<span><i className="st-none" />Not supplied</span></div>;
}

/* step 1 · master plan and towers */
function TowerStep({ T }) {
  const R = T.RES;
  const card = t => {
    const us = T.towerFloors(t).flatMap(f => f.units).filter(u => !u.missing);
    const cf = [...new Set(us.map(u => u.cfg))].sort((a, b) => T.CFG_ORDER.indexOf(a) - T.CFG_ORDER.indexOf(b));
    const av = T.INV.source !== 'brochure' ? ` · ${us.filter(u => u.status === 'available').length} available${T.INV.sample ? ' (sample)' : ''}` : '';
    return (
      <button key={t} className="rp-card" data-t={t} onClick={() => T.resTower(t)} onPointerEnter={() => T.resHover('hoverT', t)} onPointerLeave={() => T.resHover('hoverT', null)}>
        <span className="rp-cn">{T.TOWERS[t].name}</span><span className="rp-cs">{cf.join(' · ')}</span>
        <span className="rp-cm">Floors 1–30 + duplex level · {us.length} residences in the brochure plans{av}</span>
      </button>
    );
  };
  const tw = t => {
    const TW = T.TOWERS[t], c = T.centroid(TW.mp), go = () => T.resTower(t);
    return (
      <g key={t} className={'rp-tw' + (R.tower === t ? ' on' : '')} data-t={t} tabIndex={0} role="button" aria-label={TW.name}
        onClick={go} onKeyDown={keyAct(go)} onPointerEnter={() => T.resHover('hoverT', t)} onPointerLeave={() => T.resHover('hoverT', null)}>
        <polygon points={T.poly(TW.mp)} /><text x={c[0]} y={c[1] + 12}>{TW.name.toUpperCase()}</text>
      </g>
    );
  };
  return (
    <>
      <div className="rp-h"><h2>Choose a tower</h2><p>Tap a tower on the master plan, on the 3D view, or below.</p></div>
      <div className="rp-mp"><svg viewBox="140 20 940 720" role="group" aria-label="Project master plan"><image href={T.ASSETS.img.masterplan} width="1500" height="947" />{tw('A')}{tw('B')}</svg></div>
      <div className="rp-cards">{card('A')}{card('B')}</div>
      <div className="rp-sub">Or walk through a residence type</div>
      <div className="rp-types">{T.UNITS.map((u, i) => <button key={u.id} className="rp-type" data-ty={i} onClick={() => T.resTourType(i)}><b>{u.name}</b><span>{u.area}</span></button>)}</div>
    </>
  );
}

/* step 2 · floors */
function FloorsStep({ T }) {
  const R = T.RES, t = R.tower, fl = T.towerFloors(t);
  const cfgs = [...new Set(fl.flatMap(f => f.units).filter(u => u.cfg).map(u => u.cfg))].sort((a, b) => T.CFG_ORDER.indexOf(a) - T.CFG_ORDER.indexOf(b));
  const filter = R.filter !== 'all' && !cfgs.includes(R.filter) ? 'all' : R.filter;
  const hit = u => filter === 'all' || u.cfg === filter;
  return (
    <>
      <div className="rp-h"><h2>Tower {t} <small>Choose a floor</small></h2><p>Unit types 01 · 02 · 03 · 04 on each floor, as the brochure floor plans list them.</p></div>
      <div className="rp-chips" role="group" aria-label="Filter by configuration">
        {['all', ...cfgs].map(c => <button key={c} className={'rp-chip' + (filter === c ? ' on' : '')} data-fc={c} onClick={() => T.resFilter(c)}>{c === 'all' ? 'All' : c}</button>)}
      </div>
      <div className="rp-floors" role="list">
        {fl.map(f => {
          const any = f.units.some(hit), ft = f.type;
          const tags = [ft.duplex ? 'Floor numbers not printed' : ft.refuge ? 'Refuge floor' : '', f.units[0].terrace ? 'Formed terrace' : ''].filter(Boolean).join(' · ');
          return (
            <button key={f.n} className={'rp-fl' + (any ? '' : ' dim') + (f.n === R.floor ? ' on' : '')} data-f={f.n}
              onClick={() => T.resFloor(f.n)} onPointerEnter={() => T.resHover('hoverF', f.n)} onPointerLeave={() => T.resHover('hoverF', null)}>
              <span className="rp-fn">{f.n === 'D' ? 'D' : f.n}</span>
              <span className="rp-fi"><b>{T.ord(f.n)}</b>{tags && <em>{tags}</em>}</span>
              <span className="rp-fu">{f.units.map(u => <i key={u.id} className={st(u) + (hit(u) ? '' : ' dim')} title={`Unit ${u.pos} · ${u.cfg || 'not shown in the brochure'} · ${T.statusTxt(u)}`}>{T.cfgShort(u.cfg)}</i>)}</span>
            </button>
          );
        })}
      </div>
      <Legend T={T} />
    </>
  );
}

/* the brochure floor plan with its four residences */
function PlanSVG({ T, f, onLoad, onError }) {
  const O = T.PLAN_OUTLINES[f.type.page], sel = T.RES.unit, su = sel && T.INV.units[sel];
  const c = su && O[su.pos] ? T.centroid(O[su.pos]) : null;
  return (
    <svg viewBox="25 140 945 705" role="group" aria-label={`Floor plan, ${T.ord(f.n)}, Tower ${f.tower}`}>
      <image href={T.ASSETS.img['plan' + f.type.page]} width="1010" height="860" preserveAspectRatio="none" onLoad={onLoad} onError={onError} />
      {O.R && <polygon className="rp-ref" points={T.poly(O.R)} />}
      {f.units.map(u => {
        const pts = O[u.pos]; if (!pts) return null; const go = () => T.resUnit(u.id);
        return <polygon key={u.id} className={'rp-up st-' + (u.status || 'none') + (u.id === sel ? ' on' : '')} data-u={u.id} points={T.poly(pts)} tabIndex={0} role="button"
          aria-label={`Unit ${u.pos}, ${u.cfg}, ${T.statusTxt(u)}`} onClick={go} onKeyDown={keyAct(go)}
          onPointerEnter={() => { T.resHover('hoverU', u.pos); if (u.plan && u.plan.tour && T.prefetchUnit) T.prefetchUnit(u.plan.tour); }}
          onPointerDown={() => { if (u.plan && u.plan.tour && T.prefetchUnit) T.prefetchUnit(u.plan.tour); }}
          onPointerLeave={() => T.resHover('hoverU', null)} />;
      })}
      {c && <g className="rp-tag" transform={`translate(${c[0]},${c[1]})`}><rect x="-118" y="-26" width="236" height="52" rx="4" /><text y="8">Unit {su.pos} · {su.cfg}</text></g>}
    </svg>
  );
}
function KeySVG({ T, f }) { // duplex level: the brochure key plan's four positions
  const side = f.tower === 'A'
    ? <text className="k-s" transform="translate(394 150) rotate(90)">ADJACENT TOWER B</text>
    : <text className="k-s" transform="translate(6 150) rotate(-90)">ADJACENT TOWER A</text>;
  return (
    <svg viewBox="0 0 400 300" role="group" aria-label={`Duplex level key plan, Tower ${f.tower}`}>
      <text className="k-s" x="200" y="18">HILL VIEW</text><text className="k-s" x="200" y="292">CITY VIEW</text>{side}
      <rect className="k-core" x="160" y="132" width="80" height="36" />
      {f.units.map(u => {
        const pts = T.KEY_OUTLINES[u.pos], c = T.centroid(pts), go = () => T.resUnit(u.id);
        const live = u.missing ? {} : { tabIndex: 0, role: 'button', 'aria-label': `Unit ${u.pos}, ${u.cfg}`, onClick: go, onKeyDown: keyAct(go),
          onPointerEnter: () => T.resHover('hoverU', u.pos), onPointerLeave: () => T.resHover('hoverU', null) };
        return (
          <g key={u.id} className={'rp-kg' + (u.missing ? ' miss' : '')}>
            <polygon className={'rp-up ' + st(u) + (u.id === T.RES.unit ? ' on' : '')} data-u={u.missing ? '' : u.id} points={T.poly(pts)} {...live} />
            <text x={c[0]} y={c[1] - 4}>{u.pos}</text><text className="k-c" x={c[0]} y={c[1] + 16}>{u.missing ? 'not shown' : u.cfg.replace(' Duplex', ' duplex')}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* "Loading the floor plan…" until the plan image is in (a retry if it fails) */
function PlanLoad({ T, href, retry }) {
  const state = T.RES.imgState[href];
  if (state === 'ok') return null;
  if (state === 'err') return <div className="rp-load err" id="rpLoad">The floor plan image could not be loaded. <button onClick={() => { delete T.RES.imgState[href]; T.RES.imgTry = (T.RES.imgTry || 0) + 1; retry(); }}>Try again</button></div>;
  return <div className="rp-load" id="rpLoad">Loading the floor plan…</div>;
}

function UnitDetail({ T, u }) {
  const P = u.plan;
  const hand = P.hand === 'mirror' ? 'This residence is the mirror image of the plan its 3D tour was built from, so the 3D view is shown mirrored to match it.'
    : P.hand === 'rotated' ? 'Same plan as the 3D tour, turned to face this unit’s side of the tower.' : '';
  const plan = () => T.openMedia(T.ASSETS.img['plan' + u.page], `Tower ${u.tower} · ${P.title}`, `${T.unitTitle(u)} · ${T.fmtSqft(P.sqft)} sq.ft. total carpet · Nyati Elenor brochure p. ${u.page}`);
  return (
    <section className="rp-unit" id="rpUnit" aria-label={T.unitTitle(u)}>
      <div className="rp-uk">Tower {u.tower} · {T.ord(u.floor)}</div>
      <h3>Unit {u.pos} <span>{u.cfg}</span></h3>
      <div className={'rp-st st-' + (u.status || 'none')}>{T.statusTxt(u)}</div>
      <table className="rp-ar"><tbody>
        <tr><td>Flat carpet</td><td>{P.flat.toFixed(2)} sq.m.</td></tr><tr><td>Balcony</td><td>{P.bal.toFixed(2)} sq.m.</td></tr>
        <tr><td>Utility</td><td>{P.util.toFixed(2)} sq.m.</td></tr><tr className="tot"><td>Total carpet</td><td>{P.total.toFixed(2)} sq.m. · <b>{T.fmtSqft(P.sqft)} sq.ft.</b></td></tr>
      </tbody></table>
      <ul className="rp-fx">
        <li>{T.viewTxt(u)} <small>(brochure key plan)</small></li>
        {u.terrace && <li>Formed terrace on this floor <small>(position and area not given)</small></li>}
        <li>{T.priceTxt(u)}</li>
      </ul>
      <button className="rp-pl" data-pg={u.page} onClick={plan}><img src={T.ASSETS.img['plan' + u.page]} alt="" loading="lazy" /><span>{P.title}<small>Brochure p. {u.page} · view plan</small></span></button>
      <div className="rp-act">
        {P.tour ? <button className="rp-go" data-go3d="plan"
          onPointerEnter={() => T.prefetchUnit && T.prefetchUnit(P.tour)}
          onPointerDown={() => T.prefetchUnit && T.prefetchUnit(P.tour)}
          onClick={() => T.resEnter3D(T.RES.unit, 'plan')}>Explore in 3D</button> : <button className="rp-go" disabled>No 3D tour for this plan yet</button>}
        <button className="rp-enq" onClick={() => T.openBooking()}>Enquire about this residence</button>
      </div>
      {(hand || P.note) && <p className="rp-note">{[hand, P.note || ''].filter(Boolean).join(' ')}</p>}
    </section>
  );
}

/* step 3 · the floor plan, its residences, and the chosen one */
function PlanStep({ T }) {
  const R = T.RES, f = T.INV.floors[R.tower + '-' + R.floor], ft = f.type, [, redraw] = useState(0);
  const kind = ft.duplex ? 'Duplex level' : ft.refuge ? 'Refuge floor' : 'Typical floor';
  const pages = ft.page ? 'brochure p. ' + ft.page : 'unit plans pp. ' + Object.values(ft.units).sort((a, b) => a - b).join(', ');
  const href = ft.page ? T.ASSETS.img['plan' + ft.page] : null;
  const u = R.unit && T.INV.units[R.unit];
  const notes = [ft.duplex ? 'The brochure shows the duplex residences on unit plans with a key plan, not on a floor plan, and does not print their floor numbers.' : '',
    ft.unshown ? 'Units ' + ft.unshown.join(' and ') + ' of the Tower B duplex level are not shown in the brochure.' : '',
    f.units[0].terrace ? 'The brochure notes a formed terrace on this floor; it does not show its position or area.' : ''].filter(Boolean);
  const loaded = ok => () => { if (R.imgState[href] === 'ok') return; R.imgState[href] = ok ? 'ok' : 'err'; redraw(n => n + 1); };
  return (
    <>
      <div className="rp-h"><h2>{T.ord(R.floor)} <small>Tower {R.tower} · {kind}</small></h2><p>Select a residence on the plan ({pages}).</p></div>
      <div className={'rp-plan' + (ft.page ? '' : ' key')} id="rpPlan">
        {ft.page ? <PlanSVG key={href + (R.imgTry || 0)} T={T} f={f} onLoad={loaded(true)} onError={loaded(false)} /> : <KeySVG T={T} f={f} />}
        {href && <PlanLoad T={T} href={href} retry={() => redraw(n => n + 1)} />}
      </div>
      <Legend T={T} />
      <div className="rp-units">
        {f.units.map(x => (
          <button key={x.id} className={'rp-ur' + (x.id === R.unit ? ' on' : '') + (x.missing ? ' miss' : '')} data-u={x.id} disabled={x.missing}
            onClick={() => T.resUnit(x.id)}
            onPointerEnter={() => { T.resHover('hoverU', x.pos); if (x.plan && x.plan.tour && T.prefetchUnit) T.prefetchUnit(x.plan.tour); }}
            onPointerDown={() => { if (x.plan && x.plan.tour && T.prefetchUnit) T.prefetchUnit(x.plan.tour); }}
            onPointerLeave={() => T.resHover('hoverU', null)}>
            <span className="rp-un">{x.pos}</span>
            <span className="rp-ui"><b>{x.cfg || 'Not shown in the brochure'}</b><em>{x.plan ? T.fmtSqft(x.plan.sqft) + ' sq.ft. carpet · ' + (x.view === 'hill' ? 'Hill view' : 'City view') : 'Ask our sales team'}</em></span>
            <span className={'rp-us ' + st(x)}>{T.statusTxt(x)}</span>
          </button>
        ))}
      </div>
      {notes.length > 0 && <p className="rp-note">{notes.join(' ')}</p>}
      {u ? <UnitDetail T={T} u={u} /> : <p className="rp-empty">Choose a residence to see its brochure plan, areas and 3D tour.</p>}
    </>
  );
}

function Foot({ T }) {
  const I = T.INV;
  const cls = 'rp-foot' + (I.sample ? ' sample' : '') + (I.error ? ' err' : '');
  const body = I.error ? <><b>Availability unavailable</b>{I.error}</>
    : I.sample ? <><b>Sample availability</b>Demonstration data generated for this preview — not Nyati Elenor’s live inventory.</>
    : I.source === 'live' ? <><b>Live availability</b>{I.updated ? 'Updated ' + T.fmtUpdated(I.updated) + ' · ' : ''}Plans and areas from the Nyati Elenor brochure.</>
    : <><b>Plans &amp; areas from the Nyati Elenor brochure</b>The brochure does not publish availability or prices — our sales team will confirm both.</>;
  return <div id="rpFoot" className={cls} role="note">{body}</div>;
}

export default function ResPanel() {
  useTour();
  const T = tour.api, R = T.RES;
  const cls = [R.pIn && 'in', R.sheetMin && 'min'].filter(Boolean).join(' ') || undefined;
  const body = R.pHidden ? null : R.step === 'tower' || !R.tower ? <TowerStep T={T} /> : R.step === 'floor' ? <FloorsStep T={T} /> : <PlanStep T={T} />;
  return (
    <aside id="resPanel" aria-label="Find your residence" hidden={R.pHidden} className={cls} data-step={R.step}>
      <button className="rp-grab" id="rpGrab" aria-label="Expand or collapse the residence panel" onClick={() => T.resGrab()}><i /></button>
      <div className="rp-top"><div className="rp-kick">Residences · Nyati Elenor</div><button className="rp-x" id="rpClose" aria-label="Close residences" onClick={() => T.resList(false)}>×</button></div>
      <nav id="rpCrumbs" className="rp-crumbs" aria-label="Your selection">{!R.pHidden && <Crumbs T={T} first="Master plan" />}</nav>
      <div id="rpBody" className="rp-body">{body}</div>
      {!R.pHidden && <Foot T={T} />}
      {R.pHidden && <div id="rpFoot" className="rp-foot" role="note" />}
    </aside>
  );
}
