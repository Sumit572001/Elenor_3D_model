import { tour, useTour } from '../../tour/bridge.js';

const st = u => 'st-' + (u.missing ? 'miss' : u.status || 'none');
const NUM = ['', 'one', 'two', 'three', 'four'];

function ChooseCard({ T }) {
  const R = T.RES, fl = T.INV.floors[R.tower + '-' + R.floor], pick = fl.units.filter(x => !x.missing), nd = pick.filter(x => !T.unitXf(x));
  const one = nd.length === 1;
  return (
    <>
      <div className="uc-k">Tower {R.tower} · {T.ord(R.floor)}</div>
      <h3>Choose a residence</h3>
      <p>Tap one of the {NUM[pick.length] || pick.length} residences on the open floor, or a number above.</p>
      {nd.length > 0 && <p className="uc-ar">{one ? 'Unit' : 'Units'} {nd.map(x => x.pos).join(' and ')} {one ? 'has' : 'have'} no 3D model yet and {one ? 'is' : 'are'} not drawn on the floor; {one ? 'its' : 'their'} brochure plan and areas are still here.</p>}
      {pick.length < fl.units.length && <p className="uc-ar">The brochure does not show unit {fl.units.filter(x => x.missing).map(x => x.pos).join(' or ')} on this level.</p>}
    </>
  );
}

function ResidenceCard({ T, u }) {
  const P = u.plan, chosen = u.id === T.RES.unit;
  const plan = () => T.openMedia(T.ASSETS.img['plan' + u.page], `Tower ${u.tower} · ${P.title}`, `${T.unitTitle(u)} · ${T.fmtSqft(P.sqft)} sq.ft. total carpet · Nyati Elenor brochure p. ${u.page}`);
  return (
    <>
      <div className="uc-k">Tower {u.tower} · {T.ord(u.floor)} · Unit {u.pos}</div>
      <h3>{u.cfg || 'Not shown in the brochure'}</h3>
      {P ? (
        <>
          <p><b>{T.fmtSqft(P.sqft)} sq.ft.</b> total carpet · {u.view === 'hill' ? 'Hill-view side' : 'City-view side'}</p>
          <p className="uc-ar uc-areas">Flat carpet {P.flat.toFixed(2)} sq.m. · Balcony {P.bal.toFixed(2)} sq.m.{P.util ? ` · Utility ${P.util.toFixed(2)} sq.m.` : ''}</p>
        </>
      ) : <p>Ask our sales team</p>}
      <div className={'uc-st ' + st(u)}>{T.statusTxt(u)}</div><span className="uc-pr">{T.priceTxt(u)}</span>
      {chosen && P && !T.unitXf(u) && <p className="uc-ar">{P.tour ? 'This residence is not placed on the open floor in 3D.' : 'No 3D model of this plan has been built yet, so it is not drawn on the open floor.'}</p>}
      {chosen ? (
        <div className="uc-a">
          {P && P.tour
            ? <button className="uc-go" data-a="3d" onClick={() => T.resEnter3D(u.id)}>Explore residence</button>
            : <button className="uc-go" disabled>No 3D tour for this plan yet</button>}
          {P && <button data-a="plan" onClick={plan}><span className="lg">Floor plan</span><span className="sm">Plan</span></button>}
          <button data-a="det" onClick={() => T.resList(true)}><span className="lg">Unit details</span><span className="sm">Details</span></button>
          <button data-a="enq" onClick={() => T.openBooking()}>Enquire</button>
          <button data-a="visit" onClick={() => T.openBooking({ date: true })}><span className="lg">Book site visit</span><span className="sm">Visit</span></button>
        </div>
      ) : <div className="uc-hint">Tap to select</div>}
    </>
  );
}

/* The residence under the pointer, or the chosen one, beside it on the open floor (the engine moves the card with it). */
export default function UnitCard() {
  useTour();
  const T = tour.api, R = T.RES, S = T.S;
  const show = R.open && S.mode === 'ext' && !R.list && R.step === 'plan';
  const id = show ? R.unit || (R.hoverU && R.tower && R.floor != null ? R.tower + '-' + R.floor + '-' + R.hoverU : null) : null;
  const u = id && T.INV.units[id];
  return (
    <section id="unitCard" hidden={!show} aria-live="polite" data-u={u ? u.id : ''}>
      {show && (u ? <ResidenceCard T={T} u={u} /> : <ChooseCard T={T} />)}
    </section>
  );
}
